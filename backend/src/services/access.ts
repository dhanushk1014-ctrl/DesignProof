import type { Prisma } from "@prisma/client";
import { notFound } from "../lib/http";
import { prisma, type Tx } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";

/** The single source of truth for who can see which project. Every query goes through it. */
export function projectScope(user: AuthUser): Prisma.ProjectWhereInput {
  if (user.role === "ADMIN") return {};
  if (user.role === "TEAM_MEMBER") return { members: { some: { userId: user.id } } };
  return { clientId: user.clientId ?? "__none__" };
}

// Inaccessible records answer 404, so their existence is never revealed.
export async function getProject(user: AuthUser, id: string, db: Tx = prisma) {
  const project = await db.project.findFirst({ where: { AND: [{ id }, projectScope(user)] } });
  if (!project) throw notFound("Project");
  return project;
}

export async function getSubmission(user: AuthUser, id: string, db: Tx = prisma) {
  const submission = await db.designSubmission.findFirst({
    where: { id, project: projectScope(user) },
    include: { project: true },
  });
  if (!submission) throw notFound("Design");
  return submission;
}

export async function getVersion(user: AuthUser, id: string, db: Tx = prisma) {
  const version = await db.designVersion.findFirst({
    where: { id, submission: { project: projectScope(user) } },
    include: { submission: { include: { project: true } } },
  });
  if (!version) throw notFound("Version");
  return version;
}
