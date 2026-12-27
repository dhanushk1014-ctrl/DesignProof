import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { env } from "../config/env";
import { HttpError } from "../lib/http";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`);
    return res.status(400).json({ error: details.join("; ") });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === "LIMIT_FILE_SIZE";
    return res.status(tooBig ? 413 : 400).json({ error: tooBig ? `File exceeds the ${env.MAX_FILE_MB} MB limit` : "Invalid upload" });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return res.status(409).json({ error: "A record with these details already exists" });
    if (err.code === "P2025") return res.status(404).json({ error: "Record not found" });
  }
  if ((err as { type?: string })?.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON" });
  if (env.NODE_ENV !== "test") console.error(err);
  return res.status(500).json({ error: "Something went wrong on the server" });
}
