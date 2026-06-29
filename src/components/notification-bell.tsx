"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import { timeAgo } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { NotificationDTO } from "@/lib/types";

const POLL_MS = 45_000;

export function NotificationBell() {
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [unread, setUnread] = useState(0);

  const fetchNotifs = useCallback(async () => {
    const res = await apiFetch<{ items: NotificationDTO[]; unread: number }>(
      "/api/notifications",
    );
    if (res.ok && res.data) {
      setItems(res.data.items);
      setUnread(res.data.unread);
    }
  }, []);

  useEffect(() => {
    void fetchNotifs();
    const id = setInterval(fetchNotifs, POLL_MS);
    const onFocus = () => fetchNotifs();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchNotifs]);

  async function onOpenChange(open: boolean) {
    if (open && unread > 0) {
      // Optimistically clear, then persist.
      setUnread(0);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      await apiFetch("/api/notifications/read", { method: "POST" });
    }
  }

  async function clearAll() {
    // Optimistically empty the list, then delete on the server.
    setItems([]);
    setUnread(0);
    await apiFetch("/api/notifications", { method: "DELETE" });
  }

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={<Button variant="outline" size="icon" className="relative" />}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white shadow-sm">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
        <span className="sr-only">Notifications</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <span className="text-sm font-semibold">Notifications</span>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-muted-foreground hover:text-destructive inline-flex items-center gap-1 text-xs font-medium transition-colors"
            >
              <Trash2 className="size-3.5" />
              Clear all
            </button>
          )}
        </div>
        <DropdownMenuSeparator className="my-0" />
        <div className="max-h-80 overflow-y-auto py-1">
          {items.length === 0 ? (
            <div className="text-muted-foreground flex flex-col items-center gap-2 px-4 py-8 text-center text-sm">
              <Bell className="size-5 opacity-50" />
              You&apos;re all caught up.
            </div>
          ) : (
            items.map((n) => (
              <Link
                key={n.id}
                href={n.link || "/dashboard"}
                className={cn(
                  "hover:bg-muted block px-3 py-2.5 transition-colors",
                  !n.read && "bg-primary/[0.04]",
                )}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      n.read ? "bg-transparent" : "bg-primary",
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-sm leading-snug">{n.message}</p>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {timeAgo(n.created_at)}
                    </p>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
