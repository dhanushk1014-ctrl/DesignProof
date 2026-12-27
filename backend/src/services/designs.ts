import type { Project } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { forbidden, HttpError } from "../lib/http";
import { prisma, type Tx } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";
import type { ValidFile } from "../middleware/upload";
import { storage } from "../storage";
import { getProject, getSubmission } from "./access";
import { logActivity, notify } from "./events";

export function assertOpen(project: Project) {
  if (project.status === "ARCHIVED") throw new HttpError(409, "This project is archived and read-only");
}

/** Stores the file, runs the database work, and removes the file again if that work fails. */
async function withStoredFile<T>(projectId: string, file: ValidFile, work: (stored: object) => Promise<T>) {
  const driver = storage();
  const storageKey = `designproof/${projectId}/${randomUUID()}${file.extension}`;
  await driver.put(storageKey, file.buffer, file.mime);
  try {
    return await work({
      storageKey,
      storageDriver: driver.name,
      fileName: file.fileName,
      fileType: file.mime,
      fileSize: file.size,
    });
  } catch (e) {
    await driver.remove(storageKey).catch(() => undefined);
    throw e;
  }
}

export async function createSubmission(
  user: AuthUser,
  projectId: string,
  input: { title: string; description?: string; allowDownload?: boolean },
  file: ValidFile,
) {
  if (user.role === "CLIENT") throw forbidden();
  const project = await getProject(user, projectId);
  assertOpen(project);
  return withStoredFile(projectId, file, (stored) =>
    prisma.$transaction(async (tx) => {
      const submission = await tx.designSubmission.create({
        data: { projectId, title: input.title, allowDownload: input.allowDownload ?? true },
      });
      await tx.designVersion.create({
        data: {
          ...(stored as { storageKey: string; storageDriver: string; fileName: string; fileType: string; fileSize: number }),
          submissionId: submission.id,
          versionNumber: 1,
          description: input.description ?? "",
          uploadedById: user.id,
        },
      });
      await logActivity(tx, user, projectId, "DESIGN_UPLOADED", `Uploaded design "${submission.title}"`);
      await notify(tx, user, project, {
        type: "NEW_DESIGN",
        title: "New design submitted",
        message: `${submission.title} is ready for review in ${project.name}`,
        link: `/designs/${submission.id}`,
      });
      return submission;
    }),
  );
}

export async function addVersion(user: AuthUser, submissionId: string, input: { description?: string }, file: ValidFile) {
  if (user.role === "CLIENT") throw forbidden();
  const { project, title } = await getSubmission(user, submissionId);
  assertOpen(project);
  return withStoredFile(project.id, file, (stored) =>
    prisma.$transaction(async (tx) => {
      // The increment locks the row, so parallel uploads get distinct version numbers.
      const { latestVersion } = await tx.designSubmission.update({
        where: { id: submissionId },
        data: { latestVersion: { increment: 1 }, status: "PENDING_REVIEW" },
      });
      const version = await tx.designVersion.create({
        data: {
          ...(stored as { storageKey: string; storageDriver: string; fileName: string; fileType: string; fileSize: number }),
          submissionId,
          versionNumber: latestVersion,
          description: input.description ?? "",
          uploadedById: user.id,
        },
      });
      await logActivity(tx, user, project.id, "VERSION_UPLOADED", `Uploaded version ${latestVersion} of "${title}"`);
      await notify(tx, user, project, {
        type: "NEW_VERSION",
        title: "New design version",
        message: `Version ${latestVersion} of ${title} is ready for review`,
        link: `/designs/${submissionId}`,
      });
      return version;
    }),
  );
}

/** Locks the submission and re-reads it, so decisions cannot race with new uploads. */
export async function lockSubmission(tx: Tx, id: string) {
  return tx.designSubmission.update({ where: { id }, data: { updatedAt: new Date() } });
}
