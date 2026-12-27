import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Client } from "../api/types";
import { ActionButton, Badge, Field, Form, Load, Modal, PageHeader, Table } from "../components/ui";
import { useApi } from "../hooks/useApi";

export function Clients() {
  const q = useApi<Client[]>("/clients");
  const [editing, setEditing] = useState<Client | "new" | null>(null);
  const current = editing === "new" ? undefined : editing ?? undefined;

  async function save(data: FormData) {
    const body = { ...Object.fromEntries(data), phone: data.get("phone") || null };
    if (current) await api.patch(`/clients/${current.id}`, body);
    else await api.post("/clients", body);
    setEditing(null);
    await q.reload();
  }

  return (
    <>
      <PageHeader title="Clients" subtitle="Companies you design for">
        <button className="btn-primary" onClick={() => setEditing("new")}>New client</button>
      </PageHeader>
      <Load q={q}>
        {(clients) => (
          <Table
            head={["Company", "Contact", "Projects", "Users", "Status", "Actions"]}
            empty="No clients yet. Create your first client."
            rows={clients.map((c) => ({
              key: c.id,
              cells: [
                <strong>{c.companyName}</strong>,
                <>{c.contactName}<div className="text-xs text-slate-500">{c.contactEmail}{c.phone && ` · ${c.phone}`}</div></>,
                <Link className="link" to={`/projects?clientId=${c.id}`}>{c._count.projects}</Link>,
                <Link className="link" to={`/users?clientId=${c.id}`}>{c._count.users}</Link>,
                <Badge value={c.isActive ? "ACTIVE" : "INACTIVE"} />,
                <div className="flex gap-2">
                  <button className="btn-light" onClick={() => setEditing(c)}>Edit</button>
                  <ActionButton onClick={async () => { await api.patch(`/clients/${c.id}`, { isActive: !c.isActive }); await q.reload(); }}>
                    {c.isActive ? "Deactivate" : "Activate"}
                  </ActionButton>
                </div>,
              ],
            }))}
          />
        )}
      </Load>
      {editing && (
        <Modal title={current ? "Edit client" : "New client"} onClose={() => setEditing(null)}>
          <Form submit="Save client" onSubmit={save}>
            <Field label="Company name"><input className="input" name="companyName" defaultValue={current?.companyName} required minLength={2} /></Field>
            <Field label="Contact person"><input className="input" name="contactName" defaultValue={current?.contactName} required minLength={2} /></Field>
            <Field label="Contact email"><input className="input" type="email" name="contactEmail" defaultValue={current?.contactEmail} required /></Field>
            <Field label="Phone (optional)"><input className="input" name="phone" defaultValue={current?.phone ?? ""} /></Field>
          </Form>
        </Modal>
      )}
    </>
  );
}
