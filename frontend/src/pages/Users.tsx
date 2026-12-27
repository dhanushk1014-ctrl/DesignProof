import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import type { Client, Role, User } from "../api/types";
import { roleName } from "../components/format";
import { ActionButton, Badge, Field, Form, Load, Modal, PageHeader, Table } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";

const PASSWORD_HINT = "At least 8 characters with a letter and a number";

export function Users() {
  const { user: me } = useAuth();
  const [params] = useSearchParams();
  const clientId = params.get("clientId");
  const q = useApi<User[]>(clientId ? `/users?clientId=${clientId}` : "/users");
  const clients = useApi<Client[]>("/clients");
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const [role, setRole] = useState<Role>("CLIENT");
  const current = editing === "new" ? undefined : editing ?? undefined;

  async function save(data: FormData) {
    const name = data.get("name");
    const password = String(data.get("password") ?? "");
    if (current) await api.patch(`/users/${current.id}`, { name, ...(password && { password }) });
    else await api.post("/users", { name, password, email: data.get("email"), role, clientId: data.get("clientId") });
    setEditing(null);
    await q.reload();
  }

  return (
    <>
      <PageHeader title="Users" subtitle="Admins, team members and client logins">
        <button className="btn-primary" onClick={() => setEditing("new")}>New user</button>
      </PageHeader>
      <Load q={q}>
        {(users) => (
          <Table
            head={["Name", "Role", "Client", "Status", "Actions"]}
            empty="No users found"
            rows={users.map((u) => ({
              key: u.id,
              cells: [
                <><strong>{u.name}</strong><div className="text-xs text-slate-500">{u.email}</div></>,
                roleName(u.role),
                u.client?.companyName ?? "—",
                <Badge value={u.isActive ? "ACTIVE" : "INACTIVE"} />,
                <div className="flex gap-2">
                  <button className="btn-light" onClick={() => setEditing(u)}>Edit</button>
                  {u.id !== me!.id && (
                    <ActionButton onClick={async () => { await api.patch(`/users/${u.id}`, { isActive: !u.isActive }); await q.reload(); }}>
                      {u.isActive ? "Deactivate" : "Activate"}
                    </ActionButton>
                  )}
                </div>,
              ],
            }))}
          />
        )}
      </Load>
      {editing && (
        <Modal title={current ? "Edit user" : "New user"} onClose={() => setEditing(null)}>
          <Form submit="Save user" onSubmit={save}>
            <Field label="Full name"><input className="input" name="name" defaultValue={current?.name} required minLength={2} /></Field>
            {!current && (
              <>
                <Field label="Email"><input className="input" type="email" name="email" required /></Field>
                <Field label="Role">
                  <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                    <option value="CLIENT">Client</option>
                    <option value="TEAM_MEMBER">Team member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </Field>
                {role === "CLIENT" && (
                  <Field label="Client company">
                    <select className="input" name="clientId" defaultValue={clientId ?? ""} key={clients.data?.length} required>
                      <option value="">Select a client…</option>
                      {clients.data?.map((c) => <option key={c.id} value={c.id}>{c.companyName}</option>)}
                    </select>
                  </Field>
                )}
              </>
            )}
            <Field label={current ? "Reset password (optional)" : "Initial password"}>
              <input className="input" type="password" name="password" required={!current} minLength={8} placeholder={PASSWORD_HINT} autoComplete="new-password" />
            </Field>
          </Form>
        </Modal>
      )}
    </>
  );
}
