import { Navigate, useLocation } from "react-router-dom";
import { ErrorBox, Field, Form } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const { user, login, notice } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  if (user) return <Navigate to={from} replace />;
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-center bg-slate-900 p-16 text-white lg:flex">
        <p className="text-xl font-bold"><span className="rounded-lg bg-teal-500 px-2 py-0.5 text-slate-900">✓</span> DesignProof</p>
        <h1 className="mt-8 text-4xl leading-tight font-bold">Every design, every comment, every sign-off in one place.</h1>
        <p className="mt-4 text-slate-400">Share versions, collect feedback, track revisions and record final approval.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="card w-full max-w-sm p-8">
          <h2 className="mb-1 text-2xl font-bold">Sign in</h2>
          <p className="mb-6 text-sm text-slate-500">Accounts are created by your agency administrator.</p>
          {notice && <ErrorBox message={notice} />}
          <Form submit="Sign in" onSubmit={(d) => login(String(d.get("email")), String(d.get("password")))}>
            <Field label="Email"><input className="input" type="email" name="email" autoComplete="username" required /></Field>
            <Field label="Password"><input className="input" type="password" name="password" autoComplete="current-password" required /></Field>
          </Form>
        </div>
      </div>
    </div>
  );
}
