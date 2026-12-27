import { z } from "zod";
import { forbidden, handler, HttpError, param } from "../lib/http";
import { prisma } from "../lib/prisma";
import { validateFile } from "../middleware/upload";
import { getSubmission, getVersion, projectScope } from "../services/access";
import * as service from "../services/designs";
import { storage } from "../storage";

const description = z.string().trim().max(2000).optional();
const bool = z.enum(["true", "false"]).transform((v) => v === "true");
const person = { select: { id: true, name: true, role: true } } as const;

export const list = handler(async (req, res) => {
  const q = z
    .object({
      status: z.enum(["PENDING_REVIEW", "CHANGES_REQUESTED", "APPROVED", "REJECTED"]).optional(),
      projectId: z.string().optional(),
      q: z.string().max(100).optional(),
    })
    .parse(req.query);
  res.json(
    await prisma.designSubmission.findMany({
      where: {
        project: projectScope(req.user!),
        status: q.status,
        projectId: q.projectId,
        title: q.q ? { contains: q.q, mode: "insensitive" } : undefined,
      },
      include: {
        project: { select: { id: true, name: true, client: { select: { companyName: true } } } },
        versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { id: true, fileType: true, createdAt: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
  );
});

export const detail = handler(async (req, res) => {
  const { id } = await getSubmission(req.user!, param(req));
  const submission = await prisma.designSubmission.findUniqueOrThrow({
    where: { id },
    include: {
      project: { select: { id: true, name: true, status: true, client: { select: { companyName: true } } } },
      versions: {
        orderBy: { versionNumber: "desc" },
        // storageKey is deliberately never sent to the browser
        select: {
          id: true, versionNumber: true, fileName: true, fileType: true, fileSize: true, description: true,
          status: true, createdAt: true, uploadedBy: person,
          approvals: { orderBy: { decidedAt: "desc" }, include: { decidedBy: person } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: person, version: { select: { versionNumber: true } }, revision: { select: { id: true, status: true } } },
      },
    },
  });
  res.json(submission);
});

export const create = handler(async (req, res) => {
  const file = validateFile(req.file);
  const input = z.object({ title: z.string().trim().min(2).max(150), description, allowDownload: bool.optional() }).parse(req.body);
  res.status(201).json(await service.createSubmission(req.user!, param(req), input, file));
});

export const addVersion = handler(async (req, res) => {
  const file = validateFile(req.file);
  const input = z.object({ description }).parse(req.body);
  const { id, versionNumber } = await service.addVersion(req.user!, param(req), input, file);
  res.status(201).json({ id, versionNumber });
});

export const update = handler(async (req, res) => {
  if (req.user!.role === "CLIENT") throw forbidden();
  const data = z.object({ title: z.string().trim().min(2).max(150).optional(), allowDownload: z.boolean().optional() }).parse(req.body);
  const { id, project } = await getSubmission(req.user!, param(req));
  service.assertOpen(project);
  res.json(await prisma.designSubmission.update({ where: { id }, data }));
});

export const file = handler(async (req, res) => {
  const version = await getVersion(req.user!, param(req));
  const download = req.query.download === "1";
  if (download && req.user!.role === "CLIENT" && !version.submission.allowDownload) {
    throw new HttpError(403, "Downloads are disabled for this design");
  }
  const data = await storage(version.storageDriver).get(version.storageKey);
  res.set({
    "Content-Type": version.fileType,
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(version.fileName)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.send(data);
});
