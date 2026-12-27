import { useState } from "react";
import { api, token } from "../api/client";
import type { User } from "../api/types";
import { date, roleName } from "../components/format";
import { Field, Form, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export function Profile() {
  const { user, setUser } = useAuth();
  const [message, setMessage] = useState("");
  return (
    <>
      <PageHeader title="Profile & settings" subtitle={`${roleName(user!.role)} · member since ${date(user!.createdAt)}`} />
      {message && <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{message}</div>}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 font-semibold">Profile</h2>
          <Form submit="Save profile" onSubmit={async (d) => { setUser(await api.patch<User>("/auth/me", { name: d.get("name") })); setMessage("Profile saved."); }}>
            <Field label="Full name"><input className="input" name="name" defaultValue={user!.name} required minLength={2} /></Field>
            <Field label="Email"><input className="input bg-slate-100!" value={user!.email} readOnly /></Field>
            {user!.client && <Field label="Company"><input className="input bg-slate-100!" value={user!.client.companyName} readOnly /></Field>}
          </Form>
        </section>
        <section className="card p-6">
          <h2 className="mb-4 font-semibold">Change password</h2>
          <Form submit="Update password" onSubmit={async (d, form) => {
            if (d.get("newPassword") !== d.get("confirm")) throw new Error("The new passwords do not match");
            const res = await api.post<{ token: string }>("/auth/change-password", { currentPassword: d.get("currentPassword"), newPassword: d.get("newPassword") });
            token.set(res.token);
            form.reset();
            setMessage("Password updated. Other sessions have been signed out.");
          }}>
            <Field label="Current password"><input className="input" type="password" name="currentPassword" autoComplete="current-password" required /></Field>
            <Field label="New password"><input className="input" type="password" name="newPassword" autoComplete="new-password" minLength={8} required /></Field>
            <Field label="Confirm new password"><input className="input" type="password" name="confirm" autoComplete="new-password" minLength={8} required /></Field>
          </Form>
        </section>
      </div>
    </>
  );
}
