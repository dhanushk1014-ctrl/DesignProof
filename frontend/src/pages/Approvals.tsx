import { Link } from "react-router-dom";
import type { ApprovalRecord } from "../api/types";
import { dateTime } from "../components/format";
import { Badge, Load, PageHeader, Table } from "../components/ui";
import { useApi } from "../hooks/useApi";

export function Approvals() {
  const q = useApi<ApprovalRecord[]>("/approvals");
  return (
    <>
      <PageHeader title="Approval history" subtitle="Every recorded decision, newest first" />
      <Load q={q}>
        {(items) => (
          <Table
            head={["Decision", "Design", "Version", "Decided by", "Date", "Explanation"]}
            empty="No decisions recorded yet"
            rows={items.map((a) => ({
              key: a.id,
              cells: [
                <Badge value={a.decision} />,
                <><Link className="link" to={`/designs/${a.version.submission.id}`}>{a.version.submission.title}</Link><div className="text-xs text-slate-500">{a.version.submission.project.name}</div></>,
                `v${a.version.versionNumber}`,
                a.decidedBy.name,
                dateTime(a.decidedAt),
                a.explanation ?? "—",
              ],
            }))}
          />
        )}
      </Load>
    </>
  );
}
