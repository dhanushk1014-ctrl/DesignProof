import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Notifications as Data } from "../api/types";
import { dateTime } from "../components/format";
import { ActionButton, Empty, Load, PageHeader } from "../components/ui";
import { useApi } from "../hooks/useApi";

export function Notifications() {
  const q = useApi<Data>("/notifications");
  const changed = async () => {
    await q.reload();
    window.dispatchEvent(new Event("notifications-changed"));
  };
  return (
    <Load q={q}>
      {(d) => (
        <>
          <PageHeader title="Notifications" subtitle={`${d.unread} unread`}>
            {d.unread > 0 && <ActionButton onClick={async () => { await api.post("/notifications/read-all"); await changed(); }}>Mark all read</ActionButton>}
          </PageHeader>
          <div className="card divide-y divide-slate-100">
            {d.items.map((n) => (
              <div key={n.id} className={`flex flex-wrap items-center justify-between gap-3 p-4 ${n.readAt ? "" : "bg-teal-50"}`}>
                <div>
                  <Link className="link" to={n.link} onClick={() => !n.readAt && api.patch(`/notifications/${n.id}/read`).catch(() => undefined)}>{n.title}</Link>
                  <p className="text-sm">{n.message}</p>
                  <p className="text-xs text-slate-500">{dateTime(n.createdAt)}</p>
                </div>
                {!n.readAt && <ActionButton onClick={async () => { await api.patch(`/notifications/${n.id}/read`); await changed(); }}>Mark as read</ActionButton>}
              </div>
            ))}
            {!d.items.length && <Empty title="No notifications yet" />}
          </div>
        </>
      )}
    </Load>
  );
}
