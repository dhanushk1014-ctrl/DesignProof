import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { Project } from "../api/types";
import { date } from "../components/format";
import { ProjectForm } from "../components/ProjectForm";
import { Badge, Empty, Load, Modal, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";

export function Projects() {
  const { user } = useAuth();
  const clientId = useSearchParams()[0].get("clientId");
  const q = useApi<Project[]>(clientId ? `/projects?clientId=${clientId}` : "/projects");
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageHeader title={user!.role === "CLIENT" ? "My projects" : "Projects"}>
        {clientId && <Link className="btn-light" to="/projects">Show all clients</Link>}
        {user!.role === "ADMIN" && <button className="btn-primary" onClick={() => setCreating(true)}>New project</button>}
      </PageHeader>
      <Load q={q}>
        {(projects) => projects.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((p) => (
              <Link key={p.id} to={`/projects/${p.id}`} className="card block p-5 transition hover:border-teal-500 hover:shadow">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold">{p.name}</h2>
                  <Badge value={p.status} />
                </div>
                <p className="text-sm text-teal-700">{p.client.companyName}</p>
                <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-500">{p.description || "No description"}</p>
                <p className="mt-3 text-xs text-slate-400">{p._count.submissions} design(s) · {p._count.members} team member(s) · updated {date(p.updatedAt)}</p>
              </Link>
            ))}
          </div>
        ) : <div className="card"><Empty title="No projects to show" /></div>}
      </Load>
      {creating && (
        <Modal title="New project" onClose={() => setCreating(false)}>
          <ProjectForm onSaved={async () => { setCreating(false); await q.reload(); }} />
        </Modal>
      )}
    </>
  );
}
