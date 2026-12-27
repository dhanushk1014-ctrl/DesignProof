import { beforeAll, describe, expect, it } from "vitest";
import { api, auth, login, PASSWORD, seedWorld } from "./helpers";

let w: Awaited<ReturnType<typeof seedWorld>>;
beforeAll(async () => {
  w = await seedWorld();
});

describe("authentication", () => {
  it("returns a token and never the password hash", async () => {
    const res = await api().post("/api/auth/login").send({ email: "ADMIN@t.test", password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.passwordHash).toBeUndefined();
  });
  it("rejects a wrong password, a missing token and a forged token", async () => {
    expect((await api().post("/api/auth/login").send({ email: "admin@t.test", password: "nope" })).status).toBe(401);
    expect((await api().get("/api/projects")).status).toBe(401);
    expect((await api().get("/api/projects").set(auth("abc.def.ghi"))).status).toBe(401);
  });
  it("revokes the token on logout", async () => {
    const token = await login("outsider@t.test");
    expect((await api().post("/api/auth/logout").set(auth(token))).status).toBe(204);
    expect((await api().get("/api/auth/me").set(auth(token))).status).toBe(401);
  });
  it("changes the password and invalidates the old token", async () => {
    const old = await login("bob@b.test");
    const res = await api().post("/api/auth/change-password").set(auth(old)).send({ currentPassword: PASSWORD, newPassword: "An0ther-pass" });
    expect(res.status).toBe(200);
    expect((await api().get("/api/auth/me").set(auth(old))).status).toBe(401);
    expect((await api().get("/api/auth/me").set(auth(res.body.token))).status).toBe(200);
  });
});

describe("role-based authorization", () => {
  it("limits user, client and project management to admins", async () => {
    for (const token of [w.tokens.team, w.tokens.ann]) {
      expect((await api().get("/api/users").set(auth(token))).status).toBe(403);
      expect((await api().get("/api/clients").set(auth(token))).status).toBe(403);
      expect((await api().post("/api/projects").set(auth(token)).send({ name: "No", clientId: w.a.id })).status).toBe(403);
    }
  });
  it("locks out users of a deactivated client", async () => {
    const token = await login("ann@a.test");
    await api().patch(`/api/clients/${w.a.id}`).set(auth(w.tokens.admin)).send({ isActive: false });
    expect((await api().get("/api/projects").set(auth(token))).status).toBe(401);
    await api().patch(`/api/clients/${w.a.id}`).set(auth(w.tokens.admin)).send({ isActive: true });
  });
});
