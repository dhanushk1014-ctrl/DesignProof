import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard as Data } from "../api/types";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { date, label } from "../components/format";
import { Empty, Load, PageHeader } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useApi } from "../hooks/useApi";

const COLORS = ["#f59e0b", "#f97316", "#10b981", "#e11d48"];

export function Dashboard() {
  const { user } = useAuth();
  const q = useApi<Data>("/dashboard");
  const role = user!.role;
  const heading = {
    ADMIN: ["Dashboard", "Agency-wide review activity"],
    TEAM_MEMBER: ["My work", "Projects assigned to you"],
    CLIENT: [`Welcome, ${user!.name.split(" ")[0]}`, "Designs waiting for your review"],
  }[role];

  return (
    <>
      <PageHeader title={heading[0]!} subtitle={heading[1]} />
      <Load q={q}>
        {(d) => {
          const t = d.totals;
          const stats: [string, number, string][] = [
            ...(role === "ADMIN" ? [["Total clients", t.clients ?? 0, "/clients"] as [string, number, string]] : []),
            ["Total projects", t.projects, "/projects"],
            ["Design submissions", t.submissions, "/designs"],
            ["Pending reviews", t.pending, "/designs?status=PENDING_REVIEW"],
            ["Approved designs", t.approved, "/designs?status=APPROVED"],
            ["Changes required", t.changesRequested, "/designs?status=CHANGES_REQUESTED"],
            ["Outstanding revisions", t.outstandingRevisions, "/revisions"],
          ];
          const waiting = (
            <section className="card p-5">
              <h2 className="mb-3 font-semibold">{role === "CLIENT" ? "Awaiting your decision" : "Awaiting client review"}</h2>
              {d.pending.length ? (
                <ul className="divide-y divide-slate-100">
                  {d.pending.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm font-medium">{s.title} <span className="text-slate-400">v{s.latestVersion}</span></p>
                        <p className="text-xs text-slate-500">{s.project.name} · {date(s.updatedAt)}</p>
                      </div>
                      <Link className={role === "CLIENT" ? "btn-primary" : "btn-light"} to={`/designs/${s.id}`}>{role === "CLIENT" ? "Review" : "Open"}</Link>
                    </li>
                  ))}
                </ul>
              ) : <Empty title="Nothing is waiting for review" />}
            </section>
          );
          return (
            <div className="space-y-6">
              {role === "CLIENT" && waiting}
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {stats.map(([name, value, to]) => (
                  <Link key={name} to={to} className="card p-4 transition hover:border-teal-500">
                    <p className="text-sm text-slate-500">{name}</p>
                    <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
                  </Link>
                ))}
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <section className="card p-5">
                  <h2 className="mb-3 font-semibold">Approval status</h2>
                  {t.submissions ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <PieChart>
                        <Pie data={d.approvalChart.map((x) => ({ name: label(x.status), value: x.count }))} dataKey="value" innerRadius={55} outerRadius={90} isAnimationActive={false}>
                          {d.approvalChart.map((x, i) => <Cell key={x.status} fill={COLORS[i]} />)}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <Empty title="No designs yet" />}
                </section>
                <section className="card p-5">
                  <h2 className="mb-3 font-semibold">Projects by status</h2>
                  {t.projects ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={d.projectChart.map((x) => ({ name: label(x.status), Projects: x.count }))}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" fontSize={12} />
                        <YAxis allowDecimals={false} fontSize={12} width={30} />
                        <Tooltip />
                        <Bar dataKey="Projects" fill="#0d9488" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <Empty title="No projects yet" />}
                </section>
                {role !== "CLIENT" && waiting}
                <section className={`card p-5 ${role === "CLIENT" ? "lg:col-span-2" : ""}`}>
                  <h2 className="mb-4 font-semibold">Recent activity</h2>
                  <ActivityTimeline items={d.activity} />
                </section>
              </div>
            </div>
          );
        }}
      </Load>
    </>
  );
}
