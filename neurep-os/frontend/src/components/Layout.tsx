import { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  BookMarked,
  FolderOpen,
  Newspaper,
  BrainCircuit,
} from "lucide-react";
import clsx from "clsx";

const nav = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/bookmarks", icon: BookMarked, label: "Bookmarks" },
  { to: "/topics", icon: FolderOpen, label: "Topics" },
  { to: "/digest", icon: Newspaper, label: "Digest" },
  { to: "/review", icon: BrainCircuit, label: "Review" },
];

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 bg-surface-1 border-r border-surface-2 flex flex-col">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-surface-2">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center text-white font-bold text-sm">
              N
            </div>
            <span className="font-semibold text-text-primary tracking-tight">Neurep OS</span>
          </div>
          <p className="text-xs text-muted mt-1">Knowledge System</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-0.5">
          {nav.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                clsx(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                  isActive
                    ? "bg-accent/20 text-accent font-medium"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface-2"
                )
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-surface-2">
          <p className="text-xs text-muted">
            Your second brain,<br />always growing.
          </p>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto bg-surface-0">{children}</main>
    </div>
  );
}
