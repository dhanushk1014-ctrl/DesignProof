import { crc32, deflateSync } from "node:zlib";
import PDFDocument from "pdfkit";
import type { ValidFile } from "../middleware/upload";

/** Draws a simple website wireframe so demo previews have something to show. */
export function mockupPng(fileName: string, accent: [number, number, number]): ValidFile {
  const w = 960, h = 600;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  const rect = (x: number, y: number, rw: number, rh: number, c: number[]) => {
    for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) raw.set(c, j * (w * 3 + 1) + 1 + i * 3);
  };
  rect(0, 0, w, h, [248, 250, 252]);
  rect(0, 0, w, 64, [15, 23, 42]);
  rect(32, 24, 120, 16, [255, 255, 255]);
  [640, 730, 820].forEach((x) => rect(x, 27, 60, 10, [148, 163, 184]));
  rect(48, 112, 400, 36, [30, 41, 59]);
  rect(48, 160, 320, 36, [30, 41, 59]);
  rect(48, 224, 380, 12, [148, 163, 184]);
  rect(48, 248, 340, 12, [148, 163, 184]);
  rect(48, 292, 160, 48, accent);
  rect(512, 112, 400, 240, accent);
  [48, 344, 640].forEach((x) => {
    rect(x, 400, 272, 160, [226, 232, 240]);
    rect(x + 20, 420, 48, 48, accent);
    rect(x + 20, 492, 180, 12, [100, 116, 139]);
    rect(x + 20, 516, 220, 10, [148, 163, 184]);
  });
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const buffer = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { buffer, fileName, extension: ".png", mime: "image/png", size: buffer.length };
}

export function brochurePdf(fileName: string): Promise<ValidFile> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4" });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => {
      const buffer = Buffer.concat(chunks);
      resolve({ buffer, fileName, extension: ".pdf", mime: "application/pdf", size: buffer.length });
    });
    doc.fontSize(28).text("Brand guidelines (demo)");
    doc.moveDown().fontSize(12).text("Primary colour: teal. Typeface: Inter. This file is sample data.");
    doc.rect(72, 200, 450, 160).fill("#0d9488");
    doc.end();
  });
}
