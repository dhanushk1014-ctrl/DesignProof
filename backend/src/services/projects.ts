import type { ProjectStatus } from "@prisma/client";
import { HttpError, notFound } from "../lib/http";
import { prisma, type Tx } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";
import { logActivity } from "./events";

async function assertTeamMembers(tx: Tx, ids: string[]) {
  const count = await tx.user.count({ where: { id: { in: ids }, role: "TEAM_MEMBER", isActive: true } });
  if (count !== ids.length) throw new HttpError(400, "Only active team members can be assigned");
}

export function createProject(
  user: AuthUser,
  input: { name: string; description?: string; clientId: string; status?: ProjectStatus; memberIds?: string[] },
) {
  return prisma.$transaction(async (tx) => {
    const client = await tx.client.findUnique({ where: { id: input.clientId } });
    if (!client) throw notFound("Client");
    if (!client.isActive) throw new HttpError(400, "This client is inactive");
    const memberIds = [...new Set(input.memberIds ?? [])];
    await assertTeamMembers(tx, memberIds);
    const project = await tx.project.create({
      data: { name: input.name, description: input.description ?? "", clientId: client.id, status: input.status },
    });
    if (memberIds.length) {
      await tx.projectMember.createMany({ data: memberIds.map((userId) => ({ userId, projectId: project.id })) });
    }
    await logActivity(tx, user, project.id, "PROJECT_CREATED", `Created project "${project.name}"`);
    return project;
  });
}

export function updateProject(user: AuthUser, id: string, input: { name?: string; description?: string; status?: ProjectStatus }) {
  return prisma.$transaction(async (tx) => {
    const project = await tx.project.update({ where: { id }, data: input });
    await logActivity(tx, user, id, "PROJECT_UPDATED", `Updated project "${project.name}" (${project.status})`);
    return project;
  });
}

export function setMembers(user: AuthUser, projectId: string, userIds: string[]) {
  const ids = [...new Set(userIds)];
  return prisma.$transaction(async (tx) => {
    if (!(await tx.project.findUnique({ where: { id: projectId } }))) throw notFound("Project");
    await assertTeamMembers(tx, ids);
    await tx.projectMember.deleteMany({ where: { projectId } });
    await tx.projectMember.createMany({ data: ids.map((userId) => ({ userId, projectId })) });
    await logActivity(tx, user, projectId, "PROJECT_UPDATED", `Updated the assigned team (${ids.length} member(s))`);
  });
}
