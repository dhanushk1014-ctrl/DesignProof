import { Link, useSearchParams } from "react-router-dom";
import type { SubmissionListItem } from "../api/types";
import { date, label } from "../components/format";
import { Badge, Load, PageHeader, Table } from "../components/ui";
import { useApi } from "../hooks/useApi";

export function Designs() {
  const [params, setParams] = useSearchParams();
  const q = useApi<SubmissionListItem[]>(`/submissions?${params}`);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  return (
    <>
      <PageHeader title="Design submissions" subtitle="Upload new designs from a project page">
        <input className="input w-52!" placeholder="Search title…" aria-label="Search title" value={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} />
        <select className="input w-52!" aria-label="Filter by status" value={params.get("status") ?? ""} onChange={(e) => set("status", e.target.value)}>
          <option value="">All statuses</option>
          {["PENDING_REVIEW", "CHANGES_REQUESTED", "APPROVED", "REJECTED"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </PageHeader>
      <Load q={q}>
        {(items) => (
          <Table
            head={["Design", "Project", "Version", "Status", "Updated"]}
            empty="No designs match"
            rows={items.map((s) => ({
              key: s.id,
              cells: [
                <Link className="link" to={`/designs/${s.id}`}>{s.title}</Link>,
                <>{s.project.name}<div className="text-xs text-slate-500">{s.project.client.companyName}</div></>,
                `v${s.latestVersion}`,
                <Badge value={s.status} />,
                date(s.updatedAt),
              ],
            }))}
          />
        )}
      </Load>
    </>
  );
}
