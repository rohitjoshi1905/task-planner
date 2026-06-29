"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { formatPretty } from "@/lib/dates";
import type { Task } from "@/lib/types";

export function HistoryClient() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const res = await apiFetch<Task[]>("/api/tasks/history?limit=100");
      setTasks(Array.isArray(res.data) ? res.data : []);
      setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => (from ? t.date >= from : true))
      .filter((t) => (to ? t.date <= to : true))
      .filter((t) =>
        q
          ? [
              t.planner,
              t.assign_website,
              t.task_assign_no,
              t.other_tasks,
              t.task_updates,
              t.additional,
              t.note,
            ].some((v) => String(v ?? "").toLowerCase().includes(q))
          : true,
      )
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [tasks, from, to, search]);

  const totalPages = useMemo(
    () => filtered.reduce((s, t) => s + (Number(t.total_pages_done) || 0), 0),
    [filtered],
  );

  const hasActiveFilters = Boolean(from) || Boolean(to) || Boolean(search.trim());

  function clearFilters() {
    setFrom("");
    setTo("");
    setSearch("");
  }

  async function downloadExcel() {
    if (filtered.length === 0) {
      toast.error("No tasks to export");
      return;
    }
    setDownloading(true);
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    try {
      const res = await fetch(`/api/tasks/export?${params.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.detail || "Failed to export");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const cd = res.headers.get("Content-Disposition") || "";
      const match = cd.match(/filename="?([^"]+)"?/);
      const a = document.createElement("a");
      a.href = url;
      a.download = match?.[1] || "my_tasks.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <main className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            My Task History
          </h1>
          <p className="text-muted-foreground text-sm">
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"} ·{" "}
            {totalPages} pages total
          </p>
        </div>
        <Button onClick={downloadExcel} disabled={downloading}>
          {downloading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Download className="size-4" />
          )}
          Download Excel
        </Button>
      </div>

      {/* Filters */}
      <div className="glass-card mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search website, task, updates, notes…"
            className="bg-background/70 pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs font-medium">From</span>
          <Input
            type="date"
            aria-label="From date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-auto bg-background/70"
          />
          <span className="text-muted-foreground text-xs font-medium">To</span>
          <Input
            type="date"
            aria-label="To date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-auto bg-background/70"
          />
        </div>
        {hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            className="border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200 hover:text-amber-900"
          >
            <X className="size-4" />
            Clear filters
          </Button>
        )}
      </div>

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Planner</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Assign Website</TableHead>
                <TableHead>Task Assign</TableHead>
                <TableHead>Other Tasks</TableHead>
                <TableHead className="min-w-64">Task Updates</TableHead>
                <TableHead>Additional Work</TableHead>
                <TableHead className="text-center">Pages</TableHead>
                <TableHead>Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-32 text-center">
                    <span className="text-muted-foreground inline-flex items-center gap-2">
                      <Loader2 className="size-4 animate-spin" /> Loading
                      history…
                    </span>
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-32 text-center">
                    <span className="text-muted-foreground inline-flex flex-col items-center gap-1">
                      <Search className="size-5" />
                      No history found.
                    </span>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((t) => (
                  <TableRow key={`${t.user_id}-${t.date}`} className="align-top">
                    <TableCell className="font-medium">
                      {t.planner || "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatPretty(t.date)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <Wrap>{t.assign_website}</Wrap>
                    <Wrap>{t.task_assign_no}</Wrap>
                    <Wrap>{t.other_tasks}</Wrap>
                    <Wrap className="min-w-64">{t.task_updates}</Wrap>
                    <Wrap>{t.additional}</Wrap>
                    <TableCell className="text-center font-semibold">
                      {t.total_pages_done ?? 0}
                    </TableCell>
                    <Wrap>{t.note}</Wrap>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </main>
  );
}

function Wrap({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <TableCell className={className}>
      <div className="max-w-xs whitespace-pre-wrap text-sm">
        {children || <span className="text-muted-foreground">—</span>}
      </div>
    </TableCell>
  );
}
