import { Link } from "react-router-dom";
import type { Activity } from "../api/types";
import { dateTime, roleName } from "./format";
import { Empty } from "./ui";

export function ActivityTimeline({ items }: { items: Activity[] }) {
  if (!items.length) return <Empty title="No activity yet" />;
  return (
    <ol className="relative ml-2 space-y-4 border-l border-slate-200">
      {items.map((a) => (
        <li key={a.id} className="ml-4">
          <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-teal-500" />
          <p className="text-sm text-slate-800">{a.message}</p>
          <p className="text-xs text-slate-500">
            {a.user.name} ({roleName(a.user.role)}) · {dateTime(a.createdAt)}
            {a.project && <> · <Link className="link" to={`/projects/${a.project.id}`}>{a.project.name}</Link></>}
          </p>
        </li>
      ))}
    </ol>
  );
}
