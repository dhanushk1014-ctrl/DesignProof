import { beforeAll, describe, expect, it } from "vitest";
import { api, auth, png, seedWorld, uploadDesign } from "./helpers";

let w: Awaited<ReturnType<typeof seedWorld>>;
beforeAll(async () => {
  w = await seedWorld();
});

const detail = async (id: string) => (await api().get(`/api/submissions/${id}`).set(auth(w.tokens.admin))).body;
const decide = (token: string, versionId: string, body: object) =>
  api().post(`/api/versions/${versionId}/decision`).set(auth(token)).send(body);

describe("feedback", () => {
  it("records author, date, version and comment, and team responses", async () => {
    const d = await uploadDesign(w.tokens.team, w.project.id);
    await api().post(`/api/submissions/${d.id}/comments`).set(auth(w.tokens.ann)).send({ body: "Nice start" }).expect(201);
    await api().post(`/api/submissions/${d.id}/comments`).set(auth(w.tokens.team)).send({ body: "Thank you" }).expect(201);
    await api().post(`/api/submissions/${d.id}/comments`).set(auth(w.tokens.ann)).send({ body: "   " }).expect(400);
    const s = await detail(d.id);
    expect(s.comments).toHaveLength(2);
    expect(s.comments[0]).toMatchObject({ body: "Nice start", author: { role: "CLIENT" }, version: { versionNumber: 1 } });
    expect(s.comments[0].createdAt).toBeTruthy();
  });
});

describe("revision tracking", () => {
  it("moves Open → In Progress → Resolved and keeps the response history", async () => {
    const d = await uploadDesign(w.tokens.team, w.project.id);
    await api().post(`/api/submissions/${d.id}/comments`).set(auth(w.tokens.ann)).send({ body: "Change colour", isRevision: true }).expect(201);
    expect((await detail(d.id)).status).toBe("CHANGES_REQUESTED");
    const [rev] = (await api().get(`/api/revisions?submissionId=${d.id}`).set(auth(w.tokens.team))).body;
    expect(rev.status).toBe("OPEN");
    const reply = (token: string, body: object) => api().post(`/api/revisions/${rev.id}/responses`).set(auth(token)).send(body);
    await reply(w.tokens.ann, { message: "Done?", status: "RESOLVED" }).expect(403);
    await reply(w.tokens.team, { message: "Working", status: "IN_PROGRESS" }).expect(201);
    await reply(w.tokens.team, { message: "Fixed", status: "RESOLVED" }).expect(201);
    const after = (await api().get(`/api/revisions/${rev.id}`).set(auth(w.tokens.ann))).body;
    expect(after.status).toBe("RESOLVED");
    expect(after.resolvedAt).toBeTruthy();
    expect(after.resolvedBy.id).toBe(w.team.id);
    expect(after.responses.map((r: { statusAfter: string }) => r.statusAfter)).toEqual(["IN_PROGRESS", "RESOLVED"]);
  });
  it("can be created from an earlier client comment, only once", async () => {
    const d = await uploadDesign(w.tokens.team, w.project.id);
    const c = (await api().post(`/api/submissions/${d.id}/comments`).set(auth(w.tokens.ann)).send({ body: "Bigger logo" })).body;
    await api().post(`/api/comments/${c.id}/revision`).set(auth(w.tokens.team)).expect(201);
    await api().post(`/api/comments/${c.id}/revision`).set(auth(w.tokens.team)).expect(409);
  });
});

describe("approval workflow", () => {
  it("allows only the client, requires a reason and keeps history across versions", async () => {
    const d = await uploadDesign(w.tokens.team, w.project.id);
    await decide(w.tokens.admin, d.versionId, { decision: "APPROVED" }).expect(403);
    await decide(w.tokens.ann, d.versionId, { decision: "REJECTED" }).expect(400);
    await decide(w.tokens.ann, d.versionId, { decision: "CHANGES_REQUESTED", explanation: "Contrast" }).expect(201);
    const v2 = (await api().post(`/api/submissions/${d.id}/versions`).set(auth(w.tokens.team)).attach("file", png, { filename: "v2.png", contentType: "image/png" })).body;
    expect((await detail(d.id)).status).toBe("PENDING_REVIEW");
    await decide(w.tokens.ann, d.versionId, { decision: "APPROVED" }).expect(409);
    await decide(w.tokens.ann, v2.id, { decision: "APPROVED", explanation: "Good" }).expect(201);
    await decide(w.tokens.ann, v2.id, { decision: "REJECTED", explanation: "no" }).expect(409);
    const s = await detail(d.id);
    expect(s.status).toBe("APPROVED");
    expect(s.versions[0].approvals[0]).toMatchObject({ decision: "APPROVED", explanation: "Good" });
    expect(s.versions[1].approvals[0]).toMatchObject({ decision: "CHANGES_REQUESTED" });
  });
  it("makes archived projects read-only", async () => {
    const d = await uploadDesign(w.tokens.team, w.project.id);
    await api().patch(`/api/projects/${w.project.id}`).set(auth(w.tokens.admin)).send({ status: "ARCHIVED" }).expect(200);
    await decide(w.tokens.ann, d.versionId, { decision: "APPROVED" }).expect(409);
    await api().patch(`/api/projects/${w.project.id}`).set(auth(w.tokens.admin)).send({ status: "ACTIVE" }).expect(200);
  });
});

describe("notifications", () => {
  it("reaches the right people and can be marked read by the owner only", async () => {
    const fresh = await seedWorld();
    const list = async (token: string) => (await api().get("/api/notifications").set(auth(token))).body;
    const d = await uploadDesign(fresh.tokens.team, fresh.project.id);
    expect((await list(fresh.tokens.ann)).unread).toBe(1);
    expect((await list(fresh.tokens.bob)).unread).toBe(0);
    await api().post(`/api/submissions/${d.id}/comments`).set(auth(fresh.tokens.ann)).send({ body: "Feedback" });
    expect((await list(fresh.tokens.admin)).items[0].type).toBe("CLIENT_FEEDBACK");
    expect((await list(fresh.tokens.team)).unread).toBe(1);
    const id = (await list(fresh.tokens.ann)).items[0].id;
    await api().patch(`/api/notifications/${id}/read`).set(auth(fresh.tokens.bob)).expect(404);
    await api().patch(`/api/notifications/${id}/read`).set(auth(fresh.tokens.ann)).expect(204);
    expect((await list(fresh.tokens.ann)).unread).toBe(0);
    await api().post("/api/notifications/read-all").set(auth(fresh.tokens.team)).expect(204);
    expect((await list(fresh.tokens.team)).unread).toBe(0);
  });
});
