import { z } from "zod";
import { handler, param } from "../lib/http";
import { prisma } from "../lib/prisma";
import { getProject, projectScope } from "../services/access";
import * as service from "../services/projects";

const status = z.enum(["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"]);
const fields = z.object({ name: z.string().trim().min(2).max(120), description: z.string().trim().max(2000).optional(), status: status.optional() });
const memberIds = z.array(z.string()).max(50);

export const list = handler(async (req, res) => {
  const q = z.object({ clientId: z.string().optional(), status: status.optional() }).parse(req.query);
  res.json(
    await prisma.project.findMany({
      where: { AND: [projectScope(req.user!), q] },
      include: { client: { select: { id: true, companyName: true } }, _count: { select: { submissions: true, members: true } } },
      orderBy: { updatedAt: "desc" },
    }),
  );
});

export const detail = handler(async (req, res) => {
  const { id } = await getProject(req.user!, param(req));
  const project = await prisma.project.findUniqueOrThrow({
    where: { id },
    include: {
      client: { select: { id: true, companyName: true, contactName: true } },
      members: { include: { user: { select: { id: true, name: true, email: true } } } },
      submissions: {
        orderBy: { updatedAt: "desc" },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { id: true, fileType: true, createdAt: true } } },
      },
    },
  });
  res.json(project);
});

export const create = handler(async (req, res) => {
  const input = fields.extend({ clientId: z.string(), memberIds: memberIds.optional() }).parse(req.body);
  res.status(201).json(await service.createProject(req.user!, input));
});

export const update = handler(async (req, res) => {
  res.json(await service.updateProject(req.user!, param(req), fields.partial().parse(req.body)));
});

export const members = handler(async (req, res) => {
  const { userIds } = z.object({ userIds: memberIds }).parse(req.body);
  await service.setMembers(req.user!, param(req), userIds);
  res.status(204).end();
});

export const activity = handler(async (req, res) => {
  const { id } = await getProject(req.user!, param(req));
  res.json(
    await prisma.activityLog.findMany({
      where: { projectId: id },
      include: { user: { select: { name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  );
});
