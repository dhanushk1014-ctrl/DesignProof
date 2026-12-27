import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { createUser } from "../src/services/users";

export const api = () => request(app);
export const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
export const PASSWORD = "Passw0rd!test";
export const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from("test-image")]);
export const pdf = Buffer.from("%PDF-1.4 test document");

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Notification","ActivityLog","Approval","RevisionResponse","RevisionRequest","Comment","DesignVersion","DesignSubmission","ProjectMember","Project","User","Client" CASCADE',
  );
}

export async function login(email: string, password = PASSWORD): Promise<string> {
  const res = await api().post("/api/auth/login").send({ email, password });
  return res.body.token;
}

/** Two clients, so that isolation between them can always be checked. */
export async function seedWorld() {
  await resetDb();
  const a = await prisma.client.create({ data: { companyName: "A Co", contactName: "Ann", contactEmail: "ann@a.test" } });
  const b = await prisma.client.create({ data: { companyName: "B Co", contactName: "Bob", contactEmail: "bob@b.test" } });
  const mk = (email: string, role: "ADMIN" | "TEAM_MEMBER" | "CLIENT", clientId?: string) =>
    createUser({ name: email.split("@")[0]!.padEnd(2, "x"), email, role, clientId, password: PASSWORD });
  await mk("admin@t.test", "ADMIN");
  const team = await mk("team@t.test", "TEAM_MEMBER");
  await mk("outsider@t.test", "TEAM_MEMBER");
  await mk("ann@a.test", "CLIENT", a.id);
  await mk("bob@b.test", "CLIENT", b.id);
  const tokens = {
    admin: await login("admin@t.test"),
    team: await login("team@t.test"),
    outsider: await login("outsider@t.test"),
    ann: await login("ann@a.test"),
    bob: await login("bob@b.test"),
  };
  const project = (
    await api().post("/api/projects").set(auth(tokens.admin)).send({ name: "Site", clientId: a.id, memberIds: [team.id] })
  ).body;
  return { tokens, a, b, team, project };
}

export async function uploadDesign(token: string, projectId: string, extra: Record<string, string> = {}) {
  const req = api().post(`/api/projects/${projectId}/submissions`).set(auth(token)).field("title", "Home page");
  Object.entries(extra).forEach(([k, v]) => req.field(k, v));
  const res = await req.attach("file", png, { filename: "home.png", contentType: "image/png" });
  const detail = (await api().get(`/api/submissions/${res.body.id}`).set(auth(token))).body;
  return { id: res.body.id as string, versionId: detail.versions[0].id as string };
}
