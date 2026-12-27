import { z } from "zod";
import { handler, notFound, param } from "../lib/http";
import { prisma } from "../lib/prisma";
import { projectScope } from "../services/access";
import * as service from "../services/feedback";

const text = z.string().trim().min(1, "Required").max(3000);
const status = z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]);
const person = { select: { id: true, name: true, role: true } } as const;
const include = {
  submission: { select: { id: true, title: true, project: { select: { id: true, name: true } } } },
  version: { select: { versionNumber: true } },
  comment: { select: { body: true } },
  createdBy: person,
  resolvedBy: person,
  responses: { orderBy: { createdAt: "asc" as const }, include: { author: person } },
};

export const comment = handler(async (req, res) => {
  const input = z.object({ body: text, versionId: z.string().optional(), isRevision: z.boolean().optional() }).parse(req.body);
  res.status(201).json(await service.addComment(req.user!, param(req), input));
});

export const fromComment = handler(async (req, res) => {
  res.status(201).json(await service.revisionFromComment(req.user!, param(req)));
});

export const listRevisions = handler(async (req, res) => {
  const q = z.object({ status: status.optional(), submissionId: z.string().optional() }).parse(req.query);
  res.json(
    await prisma.revisionRequest.findMany({
      where: { ...q, submission: { project: projectScope(req.user!) } },
      include,
      orderBy: { createdAt: "desc" },
    }),
  );
});

export const revision = handler(async (req, res) => {
  const item = await prisma.revisionRequest.findFirst({
    where: { id: param(req), submission: { project: projectScope(req.user!) } },
    include,
  });
  if (!item) throw notFound("Revision request");
  res.json(item);
});

export const respond = handler(async (req, res) => {
  const input = z.object({ message: text, status: status.optional() }).parse(req.body);
  res.status(201).json(await service.respondToRevision(req.user!, param(req), input));
});

export const decide = handler(async (req, res) => {
  const input = z
    .object({ decision: z.enum(["APPROVED", "REJECTED", "CHANGES_REQUESTED"]), explanation: z.string().max(3000).optional() })
    .parse(req.body);
  res.status(201).json(await service.decide(req.user!, param(req), input));
});

export const approvals = handler(async (req, res) => {
  res.json(
    await prisma.approval.findMany({
      where: { version: { submission: { project: projectScope(req.user!) } } },
      include: {
        decidedBy: person,
        version: {
          select: { versionNumber: true, submission: { select: { id: true, title: true, project: { select: { name: true } } } } },
        },
      },
      orderBy: { decidedAt: "desc" },
    }),
  );
});
