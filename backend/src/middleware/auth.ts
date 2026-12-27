import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { forbidden, HttpError } from "../lib/http";
import { prisma } from "../lib/prisma";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  clientId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const signToken = (user: { id: string; tokenVersion: number }) =>
  jwt.sign({ sub: user.id, v: user.tokenVersion }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
    algorithm: "HS256",
  });

/** The user is re-read on every request so deactivation and logout take effect immediately. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new HttpError(401, "Authentication required");
    let payload: jwt.JwtPayload;
    try {
      payload = jwt.verify(header.slice(7), env.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload;
    } catch {
      throw new HttpError(401, "Your session has expired. Please sign in again.");
    }
    const user = await prisma.user.findUnique({ where: { id: String(payload.sub) }, include: { client: true } });
    if (!user || !user.isActive || user.tokenVersion !== payload.v || (user.client && !user.client.isActive)) {
      throw new HttpError(401, "Your session is no longer valid. Please sign in again.");
    }
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role, clientId: user.clientId };
    next();
  } catch (e) {
    next(e);
  }
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) =>
    next(req.user && roles.includes(req.user.role) ? undefined : forbidden());
