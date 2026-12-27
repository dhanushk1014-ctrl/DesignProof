import { z } from "zod";
import { handler, notFound, param } from "../lib/http";
import { prisma } from "../lib/prisma";
import { createUser, publicUser, updateUser } from "../services/users";
import { name, password } from "./auth";

const role = z.enum(["ADMIN", "TEAM_MEMBER", "CLIENT"]);

export const listUsers = handler(async (req, res) => {
  const filter = z.object({ role: role.optional(), clientId: z.string().optional() }).parse(req.query);
  res.json(await prisma.user.findMany({ where: filter, select: publicUser, orderBy: { name: "asc" } }));
});

export const addUser = handler(async (req, res) => {
  const input = z.object({ name, email: z.string().email(), password, role, clientId: z.string().nullish() }).parse(req.body);
  res.status(201).json(await createUser(input));
});

export const editUser = handler(async (req, res) => {
  const input = z.object({ name: name.optional(), isActive: z.boolean().optional(), password: password.optional() }).parse(req.body);
  res.json(await updateUser(req.user!, param(req), input));
});

const clientSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  contactName: name,
  contactEmail: z.string().email(),
  phone: z.string().trim().max(30).nullish(),
});

export const listClients = handler(async (_req, res) => {
  res.json(await prisma.client.findMany({ include: { _count: { select: { projects: true, users: true } } }, orderBy: { companyName: "asc" } }));
});

export const getClient = handler(async (req, res) => {
  const client = await prisma.client.findUnique({
    where: { id: param(req) },
    include: { users: { select: publicUser }, projects: true },
  });
  if (!client) throw notFound("Client");
  res.json(client);
});

export const addClient = handler(async (req, res) => {
  res.status(201).json(await prisma.client.create({ data: clientSchema.parse(req.body) }));
});

export const editClient = handler(async (req, res) => {
  const data = clientSchema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body);
  res.json(await prisma.client.update({ where: { id: param(req) }, data }));
});
