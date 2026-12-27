import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import type { Notification, Notifications } from "../api/types";
import { useApi } from "../hooks/useApi";
import { dateTime } from "./format";

export function NotificationBell() {
  const { data, reload } = useApi<Notifications>("/notifications");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    const timer = setInterval(reload, 30000);
    window.addEventListener("notifications-changed", reload);
    return () => {
      clearInterval(timer);
      window.removeEventListener("notifications-changed", reload);
    };
  }, [reload]);
  useEffect(() => {
    setOpen(false);
    reload();
  }, [pathname, reload]);

  async function openItem(n: Notification) {
    if (!n.readAt) await api.patch(`/notifications/${n.id}/read`).catch(() => undefined);
    setOpen(false);
    await reload();
    navigate(n.link);
  }

  return (
    <div className="relative">
      <button className="btn-light relative" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Notifications">
        🔔
        {!!data?.unread && (
          <span className="absolute -top-1.5 -right-1.5 rounded-full bg-rose-600 px-1.5 text-xs font-bold text-white">{data.unread}</span>
        )}
      </button>
      {open && (
        <div className="card absolute right-0 z-40 mt-2 w-80 max-w-[85vw] shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <strong className="text-sm">Notifications</strong>
            <button
              className="link cursor-pointer text-xs disabled:opacity-50"
              disabled={!data?.unread}
              onClick={async () => {
                await api.post("/notifications/read-all").catch(() => undefined);
                reload();
              }}
            >
              Mark all read
            </button>
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {data?.items.slice(0, 8).map((n) => (
              <li key={n.id}>
                <button className={`block w-full cursor-pointer px-4 py-2.5 text-left hover:bg-slate-50 ${n.readAt ? "" : "bg-teal-50"}`} onClick={() => openItem(n)}>
                  <span className="block text-sm font-medium">{n.title}</span>
                  <span className="block text-xs text-slate-600">{n.message}</span>
                  <span className="block text-xs text-slate-400">{dateTime(n.createdAt)}</span>
                </button>
              </li>
            ))}
            {data && !data.items.length && <li className="p-4 text-center text-sm text-slate-500">You're all caught up.</li>}
          </ul>
          <Link to="/notifications" className="link block border-t border-slate-100 py-2 text-center text-sm">
            View all
          </Link>
        </div>
      )}
    </div>
  );
}
