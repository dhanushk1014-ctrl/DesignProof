import bcrypt from "bcrypt";
import { z } from "zod";
import { handler, HttpError } from "../lib/http";
import { prisma } from "../lib/prisma";
import { signToken } from "../middleware/auth";
import { hashPassword, publicUser } from "../services/users";

export const password = z.string().min(8, "Use at least 8 characters").max(72)
  .regex(/[A-Za-z]/, "Include a letter").regex(/\d/, "Include a number");
export const name = z.string().trim().min(2).max(100);

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const dummyHash = bcrypt.hashSync("unused-placeholder", 12);

export const login = handler(async (req, res) => {
  const input = z.object({ email: z.string().email(), password: z.string().min(1).max(200) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() }, include: { client: true } });
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? dummyHash);
  if (!user || !ok || !user.isActive || (user.client && !user.client.isActive)) {
    throw new HttpError(401, "Incorrect email or password");
  }
  const profile = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: publicUser });
  res.json({ token: signToken(user), user: profile });
});

export const logout = handler(async (req, res) => {
  await prisma.user.update({ where: { id: req.user!.id }, data: { tokenVersion: { increment: 1 } } });
  res.status(204).end();
});

export const me = handler(async (req, res) => {
  res.json(await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: publicUser }));
});

export const updateProfile = handler(async (req, res) => {
  const data = z.object({ name }).parse(req.body);
  res.json(await prisma.user.update({ where: { id: req.user!.id }, data, select: publicUser }));
});

export const changePassword = handler(async (req, res) => {
  const input = z.object({ currentPassword: z.string().min(1), newPassword: password }).parse(req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) throw new HttpError(400, "Current password is incorrect");
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(input.newPassword), tokenVersion: { increment: 1 } },
  });
  res.json({ token: signToken(updated) });
});
