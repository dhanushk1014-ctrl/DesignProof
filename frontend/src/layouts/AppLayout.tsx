import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import type { Role } from "../api/types";
import { roleName } from "../components/format";
import { NotificationBell } from "../components/NotificationBell";
import { useAuth } from "../context/AuthContext";

const NAV: Record<Role, [string, string][]> = {
  ADMIN: [["/", "Dashboard"], ["/clients", "Clients"], ["/users", "Users"], ["/projects", "Projects"], ["/designs", "Design submissions"], ["/revisions", "Revisions"], ["/approvals", "Approval history"], ["/reports", "Reports"]],
  TEAM_MEMBER: [["/", "My work"], ["/projects", "Assigned projects"], ["/designs", "Design submissions"], ["/revisions", "Revisions"], ["/approvals", "Approval history"], ["/reports", "Reports"]],
  CLIENT: [["/", "Overview"], ["/projects", "My projects"], ["/designs", "Designs to review"], ["/revisions", "My revision requests"], ["/approvals", "Decision history"], ["/reports", "Reports"]],
};
const WORKSPACE: Record<Role, string> = { ADMIN: "Agency admin", TEAM_MEMBER: "Design team", CLIENT: "Client portal" };

export function AppLayout() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setMenu(false), [pathname]);
  if (!user) return null;

  return (
    <div className="min-h-screen lg:flex">
      {menu && <div className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" onClick={() => setMenu(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menu ? "" : "-translate-x-full"}`}>
        <Link to="/" className="flex items-center gap-2 px-5 py-5 text-lg font-bold text-white">
          <span className="rounded-lg bg-teal-500 px-2 py-0.5 text-slate-900">✓</span> DesignProof
        </Link>
        <p className="px-5 pb-2 text-xs font-semibold tracking-wider text-teal-400 uppercase">{WORKSPACE[user.role]}</p>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {[...NAV[user.role], ["/notifications", "Notifications"], ["/profile", "Profile & settings"]].map(([to, text]) => (
            <NavLink key={to} to={to!} end={to === "/"} className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm ${isActive ? "bg-teal-600 font-medium text-white" : "hover:bg-slate-800 hover:text-white"}`}>
              {text}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-800 p-4">
          <p className="truncate text-sm font-medium text-white">{user.name}</p>
          <p className="truncate text-xs text-slate-400">{user.client?.companyName ?? roleName(user.role)}</p>
          <button className="mt-3 cursor-pointer text-sm text-teal-400 hover:text-teal-300" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:px-8">
          <button className="btn-light lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">☰</button>
          <span className="hidden text-sm text-slate-500 lg:block">Design review and approval portal</span>
          <NotificationBell />
        </header>
        <main className="mx-auto max-w-7xl p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
