import { beforeAll, describe, expect, it } from "vitest";
import { api, auth, pdf, png, seedWorld, uploadDesign } from "./helpers";

let w: Awaited<ReturnType<typeof seedWorld>>;
beforeAll(async () => {
  w = await seedWorld();
});

const send = (token: string, data: Buffer, filename: string, contentType: string) =>
  api().post(`/api/projects/${w.project.id}/submissions`).set(auth(token)).field("title", "Upload").attach("file", data, { filename, contentType });

describe("file upload validation", () => {
  it("accepts a PNG and a PDF", async () => {
    expect((await send(w.tokens.team, png, "a.png", "image/png")).status).toBe(201);
    expect((await send(w.tokens.admin, pdf, "a.pdf", "application/pdf")).status).toBe(201);
  });
  it("rejects wrong types, spoofed content, oversize and empty files", async () => {
    expect((await send(w.tokens.team, png, "a.gif", "image/gif")).status).toBe(415);
    expect((await send(w.tokens.team, Buffer.from("<script>"), "a.png", "image/png")).status).toBe(415);
    expect((await send(w.tokens.team, Buffer.concat([png, Buffer.alloc(2 * 1024 * 1024)]), "big.png", "image/png")).status).toBe(413);
    expect((await send(w.tokens.team, Buffer.alloc(0), "a.png", "image/png")).status).toBe(400);
  });
  it("rejects uploads from clients and unassigned team members", async () => {
    expect((await send(w.tokens.ann, png, "a.png", "image/png")).status).toBe(403);
    expect((await send(w.tokens.outsider, png, "a.png", "image/png")).status).toBe(404);
  });
});

describe("version management", () => {
  it("keeps every version, numbers them and marks the newest", async () => {
    const d = await uploadDesign(w.tokens.team, w.project.id);
    const upload = () =>
      api().post(`/api/submissions/${d.id}/versions`).set(auth(w.tokens.team)).attach("file", png, { filename: "v.png", contentType: "image/png" });
    const results = await Promise.all([upload(), upload()]);
    expect(results.map((r) => r.body.versionNumber).sort()).toEqual([2, 3]);
    const detail = (await api().get(`/api/submissions/${d.id}`).set(auth(w.tokens.ann))).body;
    expect(detail.latestVersion).toBe(3);
    expect(detail.versions.map((v: { versionNumber: number }) => v.versionNumber)).toEqual([3, 2, 1]);
    const old = await api().get(`/api/versions/${d.versionId}/file`).set(auth(w.tokens.ann)).buffer(true);
    expect(old.status).toBe(200);
  });
  it("blocks client downloads when disabled but allows preview", async () => {
    const d = await uploadDesign(w.tokens.team, w.project.id, { allowDownload: "false" });
    expect((await api().get(`/api/versions/${d.versionId}/file`).set(auth(w.tokens.ann))).status).toBe(200);
    expect((await api().get(`/api/versions/${d.versionId}/file?download=1`).set(auth(w.tokens.ann))).status).toBe(403);
    expect((await api().get(`/api/versions/${d.versionId}/file?download=1`).set(auth(w.tokens.team))).status).toBe(200);
  });
});
