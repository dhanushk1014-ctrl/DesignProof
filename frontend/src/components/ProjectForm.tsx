import { api } from "../api/client";
import type { Client, Project, ProjectStatus, User } from "../api/types";
import { useApi } from "../hooks/useApi";
import { label } from "./format";
import { Field, Form } from "./ui";

const STATUSES: ProjectStatus[] = ["ACTIVE", "ON_HOLD", "COMPLETED", "ARCHIVED"];

export function ProjectForm({ project, onSaved }: {
  project?: Pick<Project, "id" | "name" | "description" | "status">;
  onSaved(): void | Promise<void>;
}) {
  const clients = useApi<Client[]>("/clients");
  const team = useApi<User[]>("/users?role=TEAM_MEMBER");

  async function save(data: FormData) {
    const body = { name: data.get("name"), description: data.get("description"), status: data.get("status") };
    if (project) await api.patch(`/projects/${project.id}`, body);
    else await api.post("/projects", { ...body, clientId: data.get("clientId"), memberIds: data.getAll("memberIds") });
    await onSaved();
  }

  return (
    <Form submit="Save project" onSubmit={save}>
      {!project && (
        <Field label="Client">
          <select className="input" name="clientId" required>
            <option value="">Select a client…</option>
            {clients.data?.filter((c) => c.isActive).map((c) => <option key={c.id} value={c.id}>{c.companyName}</option>)}
          </select>
        </Field>
      )}
      <Field label="Project name"><input className="input" name="name" defaultValue={project?.name} required minLength={2} /></Field>
      <Field label="Description"><textarea className="input" name="description" rows={3} defaultValue={project?.description} /></Field>
      <Field label="Status">
        <select className="input" name="status" defaultValue={project?.status ?? "ACTIVE"}>
          {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </Field>
      {!project && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Assign team members</legend>
          {team.data?.filter((u) => u.isActive).map((u) => (
            <label key={u.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="memberIds" value={u.id} /> {u.name}</label>
          ))}
          {team.data && !team.data.length && <p className="text-sm text-slate-500">No team members yet.</p>}
        </fieldset>
      )}
    </Form>
  );
}
