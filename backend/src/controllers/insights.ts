import { z } from "zod";
import { handler, notFound, param } from "../lib/http";
import { prisma } from "../lib/prisma";
import { dashboard } from "../services/dashboard";
import { buildReport, REPORT_TYPES, toCsv, toPdf } from "../services/reports";

export const summary = handler(async (req, res) => {
  res.json(await dashboard(req.user!));
});

export const report = handler(async (req, res) => {
  const type = z.enum(REPORT_TYPES).parse(param(req, "type"));
  const q = z.object({ format: z.enum(["json", "csv", "pdf"]).default("json"), projectId: z.string().optional() }).parse(req.query);
  const data = await buildReport(req.user!, type, q.projectId);
  if (q.format === "json") return res.json(data);
  const body = q.format === "csv" ? toCsv(data) : await toPdf(data);
  res.set("Content-Type", q.format === "csv" ? "text/csv; charset=utf-8" : "application/pdf");
  res.set("Content-Disposition", `attachment; filename="designproof-${type}.${q.format}"`);
  res.send(body);
});

export const notifications = handler(async (req, res) => {
  const userId = req.user!.id;
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  res.json({ items, unread });
});

export const readOne = handler(async (req, res) => {
  const { count } = await prisma.notification.updateMany({
    where: { id: param(req), userId: req.user!.id },
    data: { readAt: new Date() },
  });
  if (!count) throw notFound("Notification");
  res.status(204).end();
});

export const readAll = handler(async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } });
  res.status(204).end();
});
