import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import type { Revision } from "../api/types";
import { dateTime, label, roleName } from "../components/format";
import { Badge, Empty, Form, Load, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";

const STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED"];

export function Revisions() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const expanded = params.get("open");
  const q = useApi<Revision[]>(status ? `/revisions?status=${status}` : "/revisions");

  return (
    <>
      <PageHeader title="Revision tracking" subtitle="Requests raised from client feedback">
        {["", ...STATUSES].map((s) => (
          <button key={s} className={status === s ? "btn-primary" : "btn-light"} onClick={() => setParams(s ? { status: s } : {})}>
            {s ? label(s) : "All"}
          </button>
        ))}
      </PageHeader>
      <Load q={q}>
        {(items) => items.length ? (
          <div className="space-y-3">
            {items.map((r) => {
              const isOpen = expanded === r.id;
              return (
                <article key={r.id} className="card p-4">
                  <button className="flex w-full cursor-pointer flex-wrap items-start justify-between gap-2 text-left" aria-expanded={isOpen}
                    onClick={() => setParams({ ...(status && { status }), ...(!isOpen && { open: r.id }) }, { replace: true })}>
                    <span>
                      <span className="block font-medium">{r.comment.body}</span>
                      <span className="block text-xs text-slate-500">{r.submission.title} v{r.version.versionNumber} · {r.submission.project.name} · {r.createdBy.name} · {dateTime(r.createdAt)}</span>
                    </span>
                    <Badge value={r.status} />
                  </button>
                  {isOpen && (
                    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                      <Link className="link text-sm" to={`/designs/${r.submission.id}`}>Open design →</Link>
                      {r.resolvedAt && <p className="text-sm text-emerald-700">Resolved by {r.resolvedBy?.name} on {dateTime(r.resolvedAt)}</p>}
                      {r.responses.map((x) => (
                        <div key={x.id} className="rounded-lg bg-slate-50 p-3">
                          <p className="text-xs text-slate-500">{x.author.name} · {roleName(x.author.role)} · {dateTime(x.createdAt)} · status: {label(x.statusAfter)}</p>
                          <p className="text-sm whitespace-pre-wrap">{x.message}</p>
                        </div>
                      ))}
                      {!r.responses.length && <p className="text-sm text-slate-500">No responses yet.</p>}
                      <Form key={r.status} submit="Add response" onSubmit={async (d, form) => {
                        await api.post(`/revisions/${r.id}/responses`, { message: d.get("message"), ...(d.get("status") && { status: d.get("status") }) });
                        form.reset();
                        await q.reload();
                      }}>
                        <textarea className="input" name="message" rows={2} required maxLength={3000} placeholder="Write a response…" aria-label="Response" />
                        {user!.role !== "CLIENT" && (
                          <select className="input" name="status" defaultValue={r.status} aria-label="Status">
                            {STATUSES.map((s) => <option key={s} value={s}>Status: {label(s)}</option>)}
                          </select>
                        )}
                      </Form>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : <div className="card"><Empty title="No revision requests here" /></div>}
      </Load>
    </>
  );
}
