import PDFDocument from "pdfkit";
import { prisma } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";
import { projectScope } from "./access";

export const REPORT_TYPES = ["pending", "approved", "revisions", "projects"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export interface Report {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}

const day = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export async function buildReport(user: AuthUser, type: ReportType, projectId?: string): Promise<Report> {
  const project = { AND: [projectScope(user), projectId ? { id: projectId } : {}] };

  if (type === "pending" || type === "approved") {
    const items = await prisma.designSubmission.findMany({
      where: { project, status: type === "pending" ? "PENDING_REVIEW" : "APPROVED" },
      include: {
        project: { include: { client: true } },
        versions: { orderBy: { versionNumber: "desc" }, take: 1, include: { approvals: { where: { decision: "APPROVED" }, include: { decidedBy: true } } } },
      },
      orderBy: { updatedAt: "desc" },
    });
    const approved = type === "approved";
    return {
      title: approved ? "Approved submissions" : "Pending reviews",
      columns: ["Design", "Project", "Client", "Version", "Uploaded", ...(approved ? ["Approved on", "Approved by"] : [])],
      rows: items.map((s) => {
        const v = s.versions[0];
        return [s.title, s.project.name, s.project.client.companyName, s.latestVersion, day(v?.createdAt),
          ...(approved ? [day(v?.approvals[0]?.decidedAt), v?.approvals[0]?.decidedBy.name ?? ""] : [])];
      }),
    };
  }

  if (type === "revisions") {
    const items = await prisma.revisionRequest.findMany({
      where: { status: { not: "RESOLVED" }, submission: { project } },
      include: { submission: { include: { project: true } }, version: true, comment: true, createdBy: true },
      orderBy: { createdAt: "asc" },
    });
    return {
      title: "Outstanding revision requests",
      columns: ["Design", "Project", "Version", "Status", "Requested by", "Requested on", "Request"],
      rows: items.map((r) => [r.submission.title, r.submission.project.name, r.version.versionNumber, r.status, r.createdBy.name, day(r.createdAt), r.comment.body]),
    };
  }

  const projects = await prisma.project.findMany({
    where: project,
    include: { client: true, submissions: { select: { status: true } } },
    orderBy: { name: "asc" },
  });
  return {
    title: "Project-wise review status",
    columns: ["Project", "Client", "Project status", "Designs", "Pending", "Changes requested", "Approved", "Rejected"],
    rows: projects.map((p) => {
      const n = (s: string) => p.submissions.filter((x) => x.status === s).length;
      return [p.name, p.client.companyName, p.status, p.submissions.length, n("PENDING_REVIEW"), n("CHANGES_REQUESTED"), n("APPROVED"), n("REJECTED")];
    }),
  };
}

export function toCsv({ columns, rows }: Report): string {
  const cell = (value: string | number) => {
    let s = String(value);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stops spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + [columns, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function toPdf({ title, columns, rows }: Report): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    const left = 36;
    const width = doc.page.width - 72;
    const colWidth = width / columns.length;
    const line = (cells: (string | number)[], bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
      const height = Math.max(...cells.map((c) => doc.heightOfString(String(c), { width: colWidth - 8 }))) + 8;
      const capped = Math.min(height, 120);
      if (doc.y + capped > doc.page.height - 36) doc.addPage();
      const y = doc.y;
      cells.forEach((c, i) => doc.text(String(c), left + i * colWidth, y + 4, { width: colWidth - 8, height: capped - 6, ellipsis: true }));
      doc.moveTo(left, y + capped).lineTo(left + width, y + capped).strokeColor("#cbd5e1").stroke();
      doc.x = left;
      doc.y = y + capped;
    };

    doc.font("Helvetica-Bold").fontSize(16).text(`DesignProof: ${title}`);
    doc.font("Helvetica").fontSize(9).text(`Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · ${rows.length} record(s)`);
    doc.moveDown();
    line(columns, true);
    rows.forEach((r) => line(r));
    if (!rows.length) doc.moveDown().text("No records.", left);
    doc.end();
  });
}
