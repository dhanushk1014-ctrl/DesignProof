import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, download } from "../api/client";
import type { Decision, Submission, Version } from "../api/types";
import { FilePreview } from "../components/FilePreview";
import { date, dateTime, fileSize, label, roleName } from "../components/format";
import { ActionButton, Badge, Empty, Field, Form, Load, Modal, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";

export function Review() {
  const { id } = useParams();
  const { user } = useAuth();
  const q = useApi<Submission>(`/submissions/${id}`);
  const [selected, setSelected] = useState<string | null>(null);
  const [modal, setModal] = useState<Decision | "upload" | null>(null);
  const isClient = user!.role === "CLIENT";

  return (
    <Load q={q}>
      {(s) => {
        const latest = s.versions[0]!;
        const v: Version = s.versions.find((x) => x.id === selected) ?? latest;
        const isLatest = v.id === latest.id;
        const open = s.project.status !== "ARCHIVED";
        const canDecide = isClient && open && isLatest && (v.status === "PENDING_REVIEW" || v.status === "CHANGES_REQUESTED");
        const canRevise = open && isLatest && v.status !== "APPROVED";
        const comments = s.comments.filter((c) => c.versionId === v.id);
        const approvals = s.versions.flatMap((x) => x.approvals.map((a) => ({ ...a, n: x.versionNumber }))).sort((a, b) => b.decidedAt.localeCompare(a.decidedAt));

        async function refresh() {
          setModal(null);
          await q.reload();
        }

        return (
          <>
            <Link className="link text-sm" to={`/projects/${s.project.id}`}>← {s.project.name}</Link>
            <PageHeader title={s.title} subtitle={`${s.project.client.companyName} · Version ${v.versionNumber}${isLatest ? " (latest)" : " (older)"}`}>
              <Badge value={v.status} />
              {(!isClient || s.allowDownload) && <ActionButton onClick={() => download(`/versions/${v.id}/file?download=1`, v.fileName)}>Download</ActionButton>}
              {!isClient && open && (
                <>
                  <ActionButton onClick={async () => { await api.patch(`/submissions/${s.id}`, { allowDownload: !s.allowDownload }); await q.reload(); }}>
                    {s.allowDownload ? "Disable client download" : "Enable client download"}
                  </ActionButton>
                  <button className="btn-primary" onClick={() => setModal("upload")}>Upload new version</button>
                </>
              )}
            </PageHeader>

            {!isLatest && (
              <div className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
                You are viewing an older version. <button className="link cursor-pointer" onClick={() => setSelected(null)}>Go to latest (v{latest.versionNumber})</button>
              </div>
            )}
            {!open && <div className="mb-4 rounded-lg bg-slate-200 px-4 py-3 text-sm">This project is archived and read-only.</div>}

            <div className="grid gap-6 xl:grid-cols-3">
              <div className="space-y-6 xl:col-span-2">
                <section className="card p-4">
                  <FilePreview versionId={v.id} fileType={v.fileType} fileName={v.fileName} />
                  <p className="mt-3 text-sm">{v.description || <span className="text-slate-400">No description</span>}</p>
                  <p className="mt-1 text-xs text-slate-500">{v.fileName} · {v.fileType} · {fileSize(v.fileSize)} · uploaded by {v.uploadedBy.name} on {dateTime(v.createdAt)}</p>
                </section>

                {canDecide && (
                  <section className="card flex flex-wrap items-center justify-between gap-3 border-teal-300 p-4">
                    <p className="font-medium">Your decision on version {v.versionNumber}</p>
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-primary" onClick={() => setModal("APPROVED")}>Approve</button>
                      {v.status === "PENDING_REVIEW" && <button className="btn-light" onClick={() => setModal("CHANGES_REQUESTED")}>Request changes</button>}
                      <button className="btn-danger" onClick={() => setModal("REJECTED")}>Reject</button>
                    </div>
                  </section>
                )}

                <section className="card p-5">
                  <h2 className="mb-3 font-semibold">Comments and feedback on v{v.versionNumber}</h2>
                  <ul className="space-y-3">
                    {comments.map((c) => (
                      <li key={c.id} className={`rounded-lg p-3 ${c.author.role === "CLIENT" ? "bg-slate-50" : "bg-teal-50"}`}>
                        <p className="text-xs text-slate-500"><strong className="text-slate-700">{c.author.name}</strong> · {roleName(c.author.role)} · {dateTime(c.createdAt)}</p>
                        <p className="mt-1 text-sm whitespace-pre-wrap">{c.body}</p>
                        <div className="mt-2 flex items-center gap-2">
                          {c.revision ? (
                            <Link to={`/revisions?open=${c.revision.id}`} className="flex items-center gap-2 text-xs"><span className="link">Revision request</span><Badge value={c.revision.status} /></Link>
                          ) : c.author.role === "CLIENT" && canRevise && (!isClient || c.author.id === user!.id) ? (
                            <ActionButton className="link cursor-pointer text-xs" onClick={async () => { await api.post(`/comments/${c.id}/revision`); await q.reload(); }}>
                              Create revision request
                            </ActionButton>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {!comments.length && <Empty title="No comments on this version yet" />}
                  {open && (
                    <div className="mt-4">
                      <Form key={v.id} submit={isClient ? "Send feedback" : "Send response"} onSubmit={async (d, form) => {
                        await api.post(`/submissions/${s.id}/comments`, { body: d.get("body"), versionId: v.id, isRevision: d.has("isRevision") });
                        form.reset();
                        await q.reload();
                      }}>
                        <textarea className="input" name="body" rows={3} required maxLength={3000} aria-label="Comment" placeholder={isClient ? "Share your feedback…" : "Reply to the client…"} />
                        {isClient && canRevise && (
                          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isRevision" /> Submit as a revision request</label>
                        )}
                      </Form>
                    </div>
                  )}
                </section>
              </div>

              <aside className="space-y-6">
                <section className="card p-5">
                  <h2 className="mb-3 font-semibold">Version history</h2>
                  <ul className="space-y-2">
                    {s.versions.map((x) => (
                      <li key={x.id}>
                        <button onClick={() => setSelected(x.id)} aria-current={x.id === v.id} className={`w-full cursor-pointer rounded-lg border p-3 text-left ${x.id === v.id ? "border-teal-500 bg-teal-50" : "border-slate-200 hover:bg-slate-50"}`}>
                          <span className="flex items-center justify-between gap-2">
                            <strong className="text-sm">Version {x.versionNumber}{x.id === latest.id && <span className="ml-2 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-white">LATEST</span>}</strong>
                            <Badge value={x.status} />
                          </span>
                          <span className="mt-1 block text-xs text-slate-500">{x.uploadedBy.name} · {date(x.createdAt)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="card p-5">
                  <h2 className="mb-3 font-semibold">Approval history</h2>
                  {approvals.map((a) => (
                    <div key={a.id} className="border-b border-slate-100 py-2 last:border-0">
                      <div className="flex items-center justify-between gap-2"><Badge value={a.decision} /><span className="text-xs text-slate-500">v{a.n}</span></div>
                      <p className="mt-1 text-xs text-slate-500">{a.decidedBy.name} · {dateTime(a.decidedAt)}</p>
                      {a.explanation && <p className="text-sm">{a.explanation}</p>}
                    </div>
                  ))}
                  {!approvals.length && <p className="text-sm text-slate-500">No decisions recorded yet.</p>}
                </section>
              </aside>
            </div>

            {modal === "upload" && (
              <Modal title={`Upload version ${latest.versionNumber + 1}`} onClose={() => setModal(null)}>
                <Form submit="Upload new version" onSubmit={async (d) => { await api.post(`/submissions/${s.id}/versions`, d); setSelected(null); await refresh(); }}>
                  <Field label="What changed?"><textarea className="input" name="description" rows={3} /></Field>
                  <Field label="File (JPG, PNG, WEBP or PDF)"><input className="input" type="file" name="file" accept=".jpg,.jpeg,.png,.webp,.pdf" required /></Field>
                </Form>
              </Modal>
            )}
            {modal && modal !== "upload" && (
              <Modal title={`${modal === "APPROVED" ? "Approve" : modal === "REJECTED" ? "Reject" : "Request changes to"} version ${latest.versionNumber}`} onClose={() => setModal(null)}>
                <Form tone={modal === "REJECTED" ? "btn-danger" : "btn-primary"} submit={`Confirm: ${label(modal)}`} onSubmit={async (d) => {
                  await api.post(`/versions/${latest.id}/decision`, { decision: modal, explanation: d.get("explanation") });
                  await refresh();
                }}>
                  <p className="text-sm text-slate-600">This decision is recorded with your name and the date.</p>
                  <Field label={modal === "APPROVED" ? "Note (optional)" : "Explanation"}>
                    <textarea className="input" name="explanation" rows={3} required={modal !== "APPROVED"} />
                  </Field>
                </Form>
              </Modal>
            )}
          </>
        );
      }}
    </Load>
  );
}
