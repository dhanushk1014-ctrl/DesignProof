import type { ApprovalDecision, Comment, RevisionStatus } from "@prisma/client";
import { forbidden, HttpError, notFound } from "../lib/http";
import { prisma, type Tx } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";
import { getSubmission, getVersion, projectScope } from "./access";
import { assertOpen, lockSubmission } from "./designs";
import { logActivity, notify } from "./events";

type Submission = Awaited<ReturnType<typeof getSubmission>>;

/** Turns a comment into a tracked revision request and updates the review status. */
async function openRevision(tx: Tx, user: AuthUser, submission: Submission, comment: Comment, recordDecision: boolean) {
  const current = await lockSubmission(tx, submission.id);
  const version = await tx.designVersion.findUniqueOrThrow({ where: { id: comment.versionId } });
  if (version.versionNumber !== current.latestVersion) {
    throw new HttpError(409, "Revisions can only be requested on the latest version");
  }
  if (version.status === "APPROVED") throw new HttpError(409, "This version is already approved");

  const revision = await tx.revisionRequest.create({
    data: { submissionId: submission.id, versionId: version.id, commentId: comment.id, createdById: user.id },
  });
  if (version.status === "PENDING_REVIEW") {
    await tx.designVersion.update({ where: { id: version.id }, data: { status: "CHANGES_REQUESTED" } });
    await tx.designSubmission.update({ where: { id: submission.id }, data: { status: "CHANGES_REQUESTED" } });
    if (recordDecision && user.role === "CLIENT") {
      await tx.approval.create({
        data: { versionId: version.id, decision: "CHANGES_REQUESTED", explanation: comment.body, decidedById: user.id },
      });
    }
  }
  await logActivity(tx, user, submission.projectId, "REVISION_REQUESTED", `Requested a revision on "${submission.title}" v${version.versionNumber}`);
  await notify(tx, user, submission.project, {
    type: "REVISION_REQUEST",
    title: "Revision requested",
    message: `${user.name}: ${comment.body.slice(0, 120)}`,
    link: `/revisions?open=${revision.id}`,
  });
  return revision;
}

export async function addComment(
  user: AuthUser,
  submissionId: string,
  input: { body: string; versionId?: string; isRevision?: boolean },
) {
  const submission = await getSubmission(user, submissionId);
  assertOpen(submission.project);
  return prisma.$transaction(async (tx) => {
    const version = await tx.designVersion.findFirst({
      where: input.versionId ? { id: input.versionId, submissionId } : { submissionId },
      orderBy: { versionNumber: "desc" },
    });
    if (!version) throw notFound("Version");
    const comment = await tx.comment.create({
      data: { submissionId, versionId: version.id, authorId: user.id, body: input.body },
    });
    if (input.isRevision) {
      await openRevision(tx, user, submission, comment, true);
      return comment;
    }
    const fromClient = user.role === "CLIENT";
    await logActivity(tx, user, submission.projectId, fromClient ? "COMMENT_ADDED" : "TEAM_RESPONSE",
      `${fromClient ? "Commented" : "Responded"} on "${submission.title}" v${version.versionNumber}`);
    await notify(tx, user, submission.project, {
      type: fromClient ? "CLIENT_FEEDBACK" : "TEAM_RESPONSE",
      title: fromClient ? "New client feedback" : "New response from the team",
      message: `${user.name}: ${input.body.slice(0, 120)}`,
      link: `/designs/${submissionId}`,
    });
    return comment;
  });
}

export async function revisionFromComment(user: AuthUser, commentId: string) {
  const comment = await prisma.comment.findFirst({
    where: { id: commentId, submission: { project: projectScope(user) } },
    include: { revision: true, author: true },
  });
  if (!comment) throw notFound("Comment");
  if (comment.author.role !== "CLIENT") throw new HttpError(400, "Revision requests are created from client feedback");
  if (user.role === "CLIENT" && comment.authorId !== user.id) throw forbidden();
  if (comment.revision) throw new HttpError(409, "A revision request already exists for this comment");
  const submission = await getSubmission(user, comment.submissionId);
  assertOpen(submission.project);
  return prisma.$transaction((tx) => openRevision(tx, user, submission, comment, false));
}

export async function respondToRevision(
  user: AuthUser,
  revisionId: string,
  input: { message: string; status?: RevisionStatus },
) {
  const found = await prisma.revisionRequest.findFirst({
    where: { id: revisionId, submission: { project: projectScope(user) } },
    select: { submissionId: true },
  });
  if (!found) throw notFound("Revision request");
  const submission = await getSubmission(user, found.submissionId);
  assertOpen(submission.project);

  return prisma.$transaction(async (tx) => {
    await lockSubmission(tx, submission.id);
    const revision = await tx.revisionRequest.findUniqueOrThrow({ where: { id: revisionId } });
    const next = input.status ?? revision.status;
    const changed = next !== revision.status;
    if (changed && user.role === "CLIENT") throw forbidden("Only the agency team can change revision status");

    if (changed) {
      const resolved = next === "RESOLVED";
      await tx.revisionRequest.update({
        where: { id: revisionId },
        data: { status: next, resolvedAt: resolved ? new Date() : null, resolvedById: resolved ? user.id : null },
      });
    }
    const response = await tx.revisionResponse.create({
      data: { revisionId, authorId: user.id, message: input.message, statusAfter: next },
    });
    await logActivity(
      tx, user, submission.projectId,
      changed ? "REVISION_STATUS_CHANGED" : user.role === "CLIENT" ? "COMMENT_ADDED" : "TEAM_RESPONSE",
      changed ? `Marked a revision on "${submission.title}" as ${next.replace("_", " ").toLowerCase()}` : `Replied to a revision on "${submission.title}"`,
    );
    await notify(tx, user, submission.project, {
      type: user.role === "CLIENT" ? "CLIENT_FEEDBACK" : "TEAM_RESPONSE",
      title: changed ? `Revision ${next.replace("_", " ").toLowerCase()}` : "New reply on a revision",
      message: `${user.name}: ${input.message.slice(0, 120)}`,
      link: `/revisions?open=${revisionId}`,
    });
    return response;
  });
}

export async function decide(user: AuthUser, versionId: string, input: { decision: ApprovalDecision; explanation?: string }) {
  if (user.role !== "CLIENT") throw forbidden("Only the client can approve or reject designs");
  const found = await getVersion(user, versionId);
  const { submission } = found;
  assertOpen(submission.project);
  const explanation = input.explanation?.trim() || null;
  if (input.decision !== "APPROVED" && !explanation) throw new HttpError(400, "Please explain your decision");

  return prisma.$transaction(async (tx) => {
    const current = await lockSubmission(tx, submission.id);
    const version = await tx.designVersion.findUniqueOrThrow({ where: { id: versionId } });
    if (version.versionNumber !== current.latestVersion) throw new HttpError(409, "Only the latest version can be reviewed");
    if (version.status === "APPROVED" || version.status === "REJECTED") {
      throw new HttpError(409, "A final decision has already been recorded for this version");
    }
    const approval = await tx.approval.create({
      data: { versionId, decision: input.decision, explanation, decidedById: user.id },
    });
    await tx.designVersion.update({ where: { id: versionId }, data: { status: input.decision } });
    await tx.designSubmission.update({ where: { id: submission.id }, data: { status: input.decision } });

    if (input.decision === "CHANGES_REQUESTED") {
      const comment = await tx.comment.create({
        data: { submissionId: submission.id, versionId, authorId: user.id, body: explanation! },
      });
      await tx.revisionRequest.create({
        data: { submissionId: submission.id, versionId, commentId: comment.id, createdById: user.id },
      });
    }
    const label = input.decision.replace("_", " ").toLowerCase();
    await logActivity(tx, user, submission.projectId, input.decision, `Decision on "${submission.title}" v${version.versionNumber}: ${label}`);
    await notify(tx, user, submission.project, {
      type: input.decision === "CHANGES_REQUESTED" ? "REVISION_REQUEST" : "DECISION",
      title: `Design ${label}`,
      message: `${user.name} marked ${submission.title} v${version.versionNumber} as ${label}`,
      link: `/designs/${submission.id}`,
    });
    return approval;
  });
}
