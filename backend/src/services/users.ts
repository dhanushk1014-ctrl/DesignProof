import type { Role } from "@prisma/client";
import bcrypt from "bcrypt";
import { HttpError, notFound } from "../lib/http";
import { prisma } from "../lib/prisma";
import type { AuthUser } from "../middleware/auth";

export const publicUser = {
  id: true, name: true, email: true, role: true, isActive: true, clientId: true, createdAt: true,
  client: { select: { id: true, companyName: true } },
} as const;

export const hashPassword = (password: string) => bcrypt.hash(password, 12);

export async function createUser(input: { name: string; email: string; password: string; role: Role; clientId?: string | null }) {
  if (input.role === "CLIENT") {
    if (!input.clientId) throw new HttpError(400, "Client users must belong to a client");
    if (!(await prisma.client.findUnique({ where: { id: input.clientId } }))) throw notFound("Client");
  }
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      role: input.role,
      clientId: input.role === "CLIENT" ? input.clientId : null,
      passwordHash: await hashPassword(input.password),
    },
    select: publicUser,
  });
}

export async function updateUser(actor: AuthUser, id: string, input: { name?: string; isActive?: boolean; password?: string }) {
  if (id === actor.id && input.isActive === false) throw new HttpError(400, "You cannot deactivate your own account");
  if (!(await prisma.user.findUnique({ where: { id } }))) throw notFound("User");
  return prisma.user.update({
    where: { id },
    data: {
      name: input.name,
      isActive: input.isActive,
      ...(input.password ? { passwordHash: await hashPassword(input.password), tokenVersion: { increment: 1 } } : {}),
    },
    select: publicUser,
  });
}
