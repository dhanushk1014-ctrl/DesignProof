import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { Activity, ProjectDetail as Data, User } from "../api/types";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { date } from "../components/format";
import { ProjectForm } from "../components/ProjectForm";
import { Badge, Empty, Field, Form, Load, Modal, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";

export function ProjectDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const q = useApi<Data>(`/projects/${id}`);
  const activity = useApi<Activity[]>(`/projects/${id}/activity`);
  const [modal, setModal] = useState<"edit" | "team" | "upload" | null>(null);

  async function done() {
    setModal(null);
    await Promise.all([q.reload(), activity.reload()]);
  }

  async function upload(data: FormData) {
    data.set("allowDownload", data.has("allowDownload") ? "true" : "false");
    const created = await api.post<{ id: string }>(`/projects/${id}/submissions`, data);
    navigate(`/designs/${created.id}`);
  }

  return (
    <Load q={q}>
      {(p) => (
        <>
          <PageHeader title={p.name} subtitle={`${p.client.companyName} · contact ${p.client.contactName}`}>
            <Badge value={p.status} />
            {user!.role === "ADMIN" && (
              <>
                <button className="btn-light" onClick={() => setModal("edit")}>Edit project</button>
                <button className="btn-light" onClick={() => setModal("team")}>Manage team</button>
              </>
            )}
            {user!.role !== "CLIENT" && p.status !== "ARCHIVED" && <button className="btn-primary" onClick={() => setModal("upload")}>Upload design</button>}
          </PageHeader>
          {p.description && <p className="card mb-6 p-4 text-sm">{p.description}</p>}
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="space-y-3 lg:col-span-2">
              <h2 className="font-semibold">Design submissions</h2>
              {p.submissions.map((s) => (
                <Link key={s.id} to={`/designs/${s.id}`} className="card flex items-center justify-between gap-3 p-4 hover:border-teal-500">
                  <div>
                    <p className="font-medium">{s.title}</p>
                    <p className="text-xs text-slate-500">Version {s.latestVersion} · {s.versions[0]?.fileType === "application/pdf" ? "PDF" : "Image"} · {date(s.updatedAt)}</p>
                  </div>
                  <Badge value={s.status} />
                </Link>
              ))}
              {!p.submissions.length && <div className="card"><Empty title="No designs submitted yet" /></div>}
            </section>
            <aside className="space-y-6">
              <section className="card p-5">
                <h2 className="mb-2 font-semibold">Project team</h2>
                {p.members.map((m) => <p key={m.user.id} className="text-sm">{m.user.name} <span className="text-slate-400">{m.user.email}</span></p>)}
                {!p.members.length && <p className="text-sm text-slate-500">No team members assigned.</p>}
              </section>
              <section className="card max-h-[32rem] overflow-y-auto p-5">
                <h2 className="mb-4 font-semibold">Activity history</h2>
                <Load q={activity}>{(a) => <ActivityTimeline items={a} />}</Load>
              </section>
            </aside>
          </div>
          {modal === "edit" && <Modal title="Edit project" onClose={() => setModal(null)}><ProjectForm project={p} onSaved={done} /></Modal>}
          {modal === "team" && (
            <Modal title="Manage team" onClose={() => setModal(null)}>
              <TeamForm projectId={p.id} assigned={p.members.map((m) => m.user.id)} onSaved={done} />
            </Modal>
          )}
          {modal === "upload" && (
            <Modal title="Upload design" onClose={() => setModal(null)}>
              <Form submit="Upload and notify client" onSubmit={upload}>
                <Field label="Title"><input className="input" name="title" required minLength={2} /></Field>
                <Field label="Description"><textarea className="input" name="description" rows={3} /></Field>
                <Field label="File (JPG, PNG, WEBP or PDF)"><input className="input" type="file" name="file" accept=".jpg,.jpeg,.png,.webp,.pdf" required /></Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allowDownload" defaultChecked /> Allow the client to download</label>
              </Form>
            </Modal>
          )}
        </>
      )}
    </Load>
  );
}

function TeamForm({ projectId, assigned, onSaved }: { projectId: string; assigned: string[]; onSaved(): Promise<void> }) {
  const q = useApi<User[]>("/users?role=TEAM_MEMBER");
  return (
    <Load q={q}>
      {(team) => (
        <Form submit="Save team" onSubmit={async (d) => { await api.put(`/projects/${projectId}/members`, { userIds: d.getAll("userIds") }); await onSaved(); }}>
          <div>
            {team.filter((u) => u.isActive).map((u) => (
              <label key={u.id} className="flex items-center gap-2 py-1 text-sm">
                <input type="checkbox" name="userIds" value={u.id} defaultChecked={assigned.includes(u.id)} /> {u.name}
              </label>
            ))}
            {!team.length && <p className="text-sm text-slate-500">Create a team member under Users first.</p>}
          </div>
        </Form>
      )}
    </Load>
  );
}
