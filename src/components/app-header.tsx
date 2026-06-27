"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarCheck,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/notification-bell";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/types";

type NavLink = { href: string; label: string; icon: React.ElementType };

const USER_LINKS: NavLink[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/history", label: "History", icon: History },
];

const ADMIN_LINKS: NavLink[] = [
  { href: "/admin", label: "Tasks", icon: ListChecks },
  { href: "/admin/users", label: "Manage Users", icon: Users },
];

export function AppHeader({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);
  const links = user.role === "admin" ? ADMIN_LINKS : USER_LINKS;

  async function logout() {
    setLoggingOut(true);
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  }

  return (
    <header className="glass-header sticky top-0 z-30">
      <div className="flex h-14 w-full items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href={links[0].href} className="flex items-center gap-2">
          <span className="brand-gradient flex size-8 items-center justify-center rounded-xl text-white shadow-md ring-1 ring-white/30">
            <CalendarCheck className="size-5" />
          </span>
          <span className="hidden text-sm leading-tight font-semibold sm:block">
            <span className="font-display tracking-tight">JRS Task Planner</span>
            {user.role === "admin" && (
              <span className="text-muted-foreground ml-1.5 text-xs font-normal">
                Admin
              </span>
            )}
          </span>
        </Link>

        <nav className="ml-2 flex items-center gap-1">
          {links.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/admin" && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <NotificationBell />
          <div className="hidden text-right leading-tight md:block">
            <div className="text-sm font-medium">{user.name || "—"}</div>
            <div className="text-muted-foreground text-xs">{user.email}</div>
          </div>
          <span className="bg-muted text-muted-foreground flex size-8 items-center justify-center rounded-full text-xs font-semibold uppercase">
            {(user.name || user.email || "?").charAt(0)}
          </span>
          <Button
            variant="destructive"
            size="sm"
            onClick={logout}
            disabled={loggingOut}
            className="bg-red-600 text-white shadow-sm ring-1 ring-inset ring-red-700/20 hover:bg-red-700"
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Logout</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
