import { beforeAll, describe, expect, it } from "vitest";
import { api, auth, seedWorld, uploadDesign } from "./helpers";

let w: Awaited<ReturnType<typeof seedWorld>>;
let design: Awaited<ReturnType<typeof uploadDesign>>;
beforeAll(async () => {
  w = await seedWorld();
  design = await uploadDesign(w.tokens.team, w.project.id);
});

describe("project creation", () => {
  it("creates the project with members and an activity entry", async () => {
    const detail = (await api().get(`/api/projects/${w.project.id}`).set(auth(w.tokens.admin))).body;
    expect(detail.members).toHaveLength(1);
    const log = (await api().get(`/api/projects/${w.project.id}/activity`).set(auth(w.tokens.admin))).body;
    expect(log.map((a: { type: string }) => a.type)).toContain("PROJECT_CREATED");
  });
  it("validates input and rejects duplicate names per client", async () => {
    expect((await api().post("/api/projects").set(auth(w.tokens.admin)).send({ name: "", clientId: w.a.id })).status).toBe(400);
    expect((await api().post("/api/projects").set(auth(w.tokens.admin)).send({ name: "Site", clientId: w.a.id })).status).toBe(409);
  });
});

describe("client project isolation", () => {
  it("hides another client's projects, designs, files and reports", async () => {
    const bob = auth(w.tokens.bob);
    expect((await api().get("/api/projects").set(bob)).body).toEqual([]);
    expect((await api().get("/api/submissions").set(bob)).body).toEqual([]);
    for (const url of [`/api/projects/${w.project.id}`, `/api/projects/${w.project.id}/activity`, `/api/submissions/${design.id}`, `/api/versions/${design.versionId}/file`]) {
      expect((await api().get(url).set(bob)).status, url).toBe(404);
    }
    expect((await api().post(`/api/submissions/${design.id}/comments`).set(bob).send({ body: "hi" })).status).toBe(404);
    expect((await api().post(`/api/versions/${design.versionId}/decision`).set(bob).send({ decision: "APPROVED" })).status).toBe(404);
    expect((await api().get("/api/reports/pending").set(bob)).body.rows).toEqual([]);
    expect((await api().get("/api/dashboard").set(bob)).body.totals.submissions).toBe(0);
  });
  it("hides unassigned projects from team members", async () => {
    const outsider = auth(w.tokens.outsider);
    expect((await api().get(`/api/submissions/${design.id}`).set(outsider)).status).toBe(404);
    expect((await api().get("/api/projects").set(outsider)).body).toEqual([]);
  });
  it("lets the owning client read it without leaking the storage key", async () => {
    const res = await api().get(`/api/submissions/${design.id}`).set(auth(w.tokens.ann));
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain("storageKey");
  });
});

describe("reports", () => {
  it("exports CSV and PDF from database records", async () => {
    const csv = await api().get("/api/reports/pending?format=csv").set(auth(w.tokens.admin));
    expect(csv.text).toContain("Home page");
    const pdfRes = await api().get("/api/reports/projects?format=pdf").set(auth(w.tokens.admin)).buffer(true);
    expect(pdfRes.headers["content-type"]).toBe("application/pdf");
  });
});
