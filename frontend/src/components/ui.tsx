import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { label } from "./format";

const tones: Record<string, string> = {
  PENDING_REVIEW: "bg-amber-100 text-amber-800",
  CHANGES_REQUESTED: "bg-orange-100 text-orange-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-rose-100 text-rose-800",
  OPEN: "bg-rose-100 text-rose-800",
  IN_PROGRESS: "bg-sky-100 text-sky-800",
  RESOLVED: "bg-emerald-100 text-emerald-800",
  ACTIVE: "bg-teal-100 text-teal-800",
  ON_HOLD: "bg-amber-100 text-amber-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
  ARCHIVED: "bg-slate-200 text-slate-700",
  INACTIVE: "bg-slate-200 text-slate-700",
};

export const Badge = ({ value }: { value: string }) => (
  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tones[value] ?? "bg-slate-100 text-slate-700"}`}>
    {label(value)}
  </span>
);

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export const Spinner = () => (
  <div className="flex justify-center p-10" role="status" aria-label="Loading">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-teal-600" />
  </div>
);

export const ErrorBox = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
    <span>{message}</span>
    {onRetry && (
      <button className="btn-light" onClick={onRetry}>
        Try again
      </button>
    )}
  </div>
);

export const Empty = ({ title, hint }: { title: string; hint?: string }) => (
  <div className="p-10 text-center">
    <p className="font-medium text-slate-700">{title}</p>
    {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
  </div>
);

/** Renders the loading and error states, then the content. */
export function Load<T>({ q, children }: { q: { data?: T; error?: string; reload(): void }; children: (data: T) => ReactNode }) {
  if (q.data !== undefined) {
    return (
      <>
        {q.error && <ErrorBox message={q.error} onRetry={q.reload} />}
        {children(q.data)}
      </>
    );
  }
  return q.error ? <ErrorBox message={q.error} onRetry={q.reload} /> : <Spinner />;
}

export function Table({ head, rows, empty }: { head: string[]; rows: { key: string; cells: ReactNode[] }[]; empty: string }) {
  if (!rows.length) return <div className="card"><Empty title={empty} /></div>;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r) => (
            <tr key={r.key} className="hover:bg-slate-50">
              {r.cells.map((c, i) => <td key={i} className="px-4 py-3 align-top">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="card my-8 w-full max-w-lg p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="cursor-pointer text-slate-400 hover:text-slate-700" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label: text, children }: { label: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1 block text-sm font-medium text-slate-700">{text}</span>
    {children}
  </label>
);

/** A form that disables itself while submitting and shows server errors. */
export function Form({ onSubmit, submit, children, tone = "btn-primary" }: {
  onSubmit(data: FormData, form: HTMLFormElement): Promise<unknown>;
  submit: string;
  children: ReactNode;
  tone?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await onSubmit(new FormData(form), form);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={handle} className="space-y-4">
      {children}
      {error && <ErrorBox message={error} />}
      <button type="submit" className={`${tone} w-full`} disabled={busy}>
        {busy ? "Please wait…" : submit}
      </button>
    </form>
  );
}

/** A button for one-off async actions, with its error shown beside it. */
export function ActionButton({ onClick, children, className = "btn-light" }: { onClick(): Promise<unknown>; children: ReactNode; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await onClick();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {children}
      </button>
      {error && <span className="text-xs text-rose-700" role="alert">{error}</span>}
    </span>
  );
}
