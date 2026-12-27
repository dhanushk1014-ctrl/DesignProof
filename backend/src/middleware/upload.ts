import path from "node:path";
import multer from "multer";
import { env } from "../config/env";
import { HttpError } from "../lib/http";

const TYPES: Record<string, { mime: string; matches: (b: Buffer) => boolean }> = {
  ".jpg": { mime: "image/jpeg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  ".jpeg": { mime: "image/jpeg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  ".png": { mime: "image/png", matches: (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  ".webp": { mime: "image/webp", matches: (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" },
  ".pdf": { mime: "application/pdf", matches: (b) => b.toString("ascii", 0, 5) === "%PDF-" },
};

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: Math.floor(env.MAX_FILE_MB * 1024 * 1024), files: 1, fields: 10 },
}).single("file");

export interface ValidFile {
  buffer: Buffer;
  fileName: string;
  extension: string;
  mime: string;
  size: number;
}

/** Checks extension, declared MIME type and the file's leading bytes; all three must agree. */
export function validateFile(file?: Express.Multer.File): ValidFile {
  if (!file || file.size === 0) throw new HttpError(400, "A non-empty file is required");
  // multer reads multipart file names as latin1
  const fileName = Buffer.from(file.originalname, "latin1")
    .toString("utf8")
    .replace(/[\u0000-\u001f\u007f/\\"<>|:*?]/g, "_")
    .slice(-180);
  const extension = path.extname(fileName).toLowerCase();
  const type = TYPES[extension];
  if (!type) throw new HttpError(415, "Only JPG, JPEG, PNG, WEBP and PDF files are allowed");
  if (file.mimetype !== type.mime || !type.matches(file.buffer)) {
    throw new HttpError(415, "File content does not match its extension");
  }
  return { buffer: file.buffer, fileName, extension, mime: type.mime, size: file.size };
}
