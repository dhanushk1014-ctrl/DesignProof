import { useState } from "react";
import { download } from "../api/client";
import type { Project, Report } from "../api/types";
import { label } from "../components/format";
import { ActionButton, Load, PageHeader, Table } from "../components/ui";
import { useApi } from "../hooks/useApi";

const TYPES: [string, string][] = [["pending", "Pending reviews"], ["approved", "Approved submissions"], ["revisions", "Outstanding revisions"], ["projects", "Project-wise status"]];
const isEnum = (v: string | number) => typeof v === "string" && /^[A-Z]+(_[A-Z]+)*$/.test(v) && v.length > 3;

export function Reports() {
  const [type, setType] = useState("pending");
  const [projectId, setProjectId] = useState("");
  const projects = useApi<Project[]>("/projects");
  const query = projectId ? `projectId=${projectId}` : "";
  const q = useApi<Report>(`/reports/${type}?${query}`);
  const exportAs = (format: string) => download(`/reports/${type}?format=${format}&${query}`, `designproof-${type}.${format}`);

  return (
    <>
      <PageHeader title="Reports" subtitle="Live data from the database">
        <select className="input w-56!" aria-label="Filter by project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">All projects</option>
          {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <ActionButton onClick={() => exportAs("csv")}>Export CSV</ActionButton>
        <ActionButton onClick={() => exportAs("pdf")}>Export PDF</ActionButton>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        {TYPES.map(([key, text]) => <button key={key} className={key === type ? "btn-primary" : "btn-light"} onClick={() => setType(key)}>{text}</button>)}
      </div>
      <Load q={q}>
        {(r) => (
          <Table head={r.columns} empty="No records in this report" rows={r.rows.map((row, i) => ({ key: String(i), cells: row.map((c) => (isEnum(c) ? label(String(c)) : c)) }))} />
        )}
      </Load>
    </>
  );
}
