import { prisma } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";
import { projectScope } from "./access";

export async function dashboard(user: AuthUser) {
  const project = projectScope(user);
  const [totalClients, totalProjects, totalSubmissions, reviewGroups, projectGroups, outstandingRevisions, activity, pending] =
    await Promise.all([
      user.role === "CLIENT"
        ? Promise.resolve(null)
        : prisma.client.count({ where: user.role === "ADMIN" ? {} : { projects: { some: project } } }),
      prisma.project.count({ where: project }),
      prisma.designSubmission.count({ where: { project } }),
      prisma.designSubmission.groupBy({ by: ["status"], where: { project }, _count: { _all: true } }),
      prisma.project.groupBy({ by: ["status"], where: project, _count: { _all: true } }),
      prisma.revisionRequest.count({ where: { status: { not: "RESOLVED" }, submission: { project } } }),
      prisma.activityLog.findMany({
        where: { project },
        include: { user: { select: { name: true, role: true } }, project: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.designSubmission.findMany({
        where: { project, status: "PENDING_REVIEW" },
        include: { project: { select: { id: true, name: true } } },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
    ]);
  const review = (s: string) => reviewGroups.find((g) => g.status === s)?._count._all ?? 0;
  return {
    totals: {
      clients: totalClients,
      projects: totalProjects,
      submissions: totalSubmissions,
      pending: review("PENDING_REVIEW"),
      approved: review("APPROVED"),
      changesRequested: review("CHANGES_REQUESTED"),
      outstandingRevisions,
    },
    approvalChart: ["PENDING_REVIEW", "CHANGES_REQUESTED", "APPROVED", "REJECTED"].map((s) => ({ status: s, count: review(s) })),
    projectChart: ["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"].map((s) => ({
      status: s,
      count: projectGroups.find((g) => g.status === s)?._count._all ?? 0,
    })),
    pending,
    activity,
  };
}
