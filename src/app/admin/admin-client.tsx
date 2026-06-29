"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CalendarDays,
  ChevronDown,
  Download,
  FileText,
  ListChecks,
  Loader2,
  Pencil,
  Search,
  Users as UsersIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { apiError, apiFetch } from "@/lib/api";
import { formatPretty } from "@/lib/dates";
import { TASK_STATUSES, type Task, type User } from "@/lib/types";

interface EditState {
  user_id: string;
  date: string;
  status: string;
  total_pages_done: number;
  assign_website: string;
  task_assign_no: string;
  other_tasks: string;
  task_updates: string;
  additional: string;
  note: string;
}

function toEdit(t: Task): EditState {
  return {
    user_id: t.user_id,
    date: t.date,
    status: t.status || "Not Started",
    total_pages_done: t.total_pages_done ?? 0,
    assign_website: t.assign_website || "",
    task_assign_no: t.task_assign_no || "",
    other_tasks: t.other_tasks || "",
    task_updates: t.task_updates || "",
    additional: t.additional || "",
    note: t.note || "",
  };
}

export function AdminClient() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [downloading, setDownloading] = useState(false);

  const [edit, setEdit] = useState<EditState | null>(null);
  const [saving, setSaving] = useState(false);

  async function reloadTasks() {
    const res = await apiFetch<Task[]>("/api/admin/tasks?limit=500");
    setTasks(Array.isArray(res.data) ? res.data : []);
  }

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [uRes] = await Promise.all([
        apiFetch<User[]>("/api/admin/users"),
        reloadTasks(),
      ]);
      setUsers(Array.isArray(uRes.data) ? uRes.data : []);
      setLoading(false);
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => (selected.size ? selected.has(t.user_id) : true))
      .filter((t) => (from ? t.date >= from : true))
      .filter((t) => (to ? t.date <= to : true))
      .filter((t) =>
        q
          ? [
              t.owner_name,
              t.assign_website,
              t.task_assign_no,
              t.other_tasks,
              t.task_updates,
              t.additional,
              t.note,
            ].some((v) => String(v ?? "").toLowerCase().includes(q))
          : true,
      );
  }, [tasks, selected, from, to, search]);

  const hasActiveFilters =
    selected.size > 0 || Boolean(from) || Boolean(to) || Boolean(search.trim());

  const totalPages = useMemo(
    () => filtered.reduce((s, t) => s + (Number(t.total_pages_done) || 0), 0),
    [filtered],
  );

  function toggleUser(uid: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  function clearFilters() {
    setSelected(new Set());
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
    if (selected.size) params.set("users", Array.from(selected).join(","));

    try {
      const res = await fetch(`/api/admin/export/tasks?${params.toString()}`);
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
      a.download = match?.[1] || "tasks.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  async function saveEdit() {
    if (!edit) return;
    setSaving(true);
    const { user_id, date, ...payload } = edit;
    const res = await apiFetch(`/api/admin/task/${user_id}/${date}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (res.ok) {
      // Optimistic: patch the row in place instead of refetching everything.
      setTasks((prev) =>
        prev.map((t) =>
          t.user_id === user_id && t.date === date ? { ...t, ...payload } : t,
        ),
      );
      toast.success("Task updated");
      setEdit(null);
    } else {
      toast.error(apiError(res, "Failed to update task"));
    }
  }

  const userName = (uid: string) =>
    users.find((u) => u.uid === uid)?.name || "Unknown";

  return (
    <main className="w-full px-4 py-6 sm:px-6 lg:px-8">
      {/* Toolbar header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="brand-gradient flex size-10 items-center justify-center rounded-xl text-white shadow-md ring-1 ring-white/30">
            <ListChecks className="size-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Task Dashboard
            </h1>
            <p className="text-muted-foreground text-sm">
              Review and manage all team tasks
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-card flex items-center gap-2 rounded-xl px-3 py-1.5">
            <ListChecks className="text-primary size-4" />
            <span className="text-sm font-semibold">{filtered.length}</span>
            <span className="text-muted-foreground text-xs">tasks</span>
          </div>
          <div className="glass-card flex items-center gap-2 rounded-xl px-3 py-1.5">
            <FileText className="text-primary size-4" />
            <span className="text-sm font-semibold">
              {totalPages.toLocaleString()}
            </span>
            <span className="text-muted-foreground text-xs">pages</span>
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
      </div>

      {/* Filter toolbar */}
      <div className="glass-card mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search owner, website, task…"
            className="bg-background/70 pl-9"
          />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" className="gap-2" />}
          >
            <UsersIcon className="size-4" />
            {selected.size ? `${selected.size} selected` : "All users"}
            <ChevronDown className="size-4 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="max-h-72 w-64 overflow-y-auto">
            <div className="text-muted-foreground px-1.5 py-1 text-xs font-medium">
              Filter by user
            </div>
            <DropdownMenuSeparator />
            {users.length === 0 && (
              <div className="text-muted-foreground px-2 py-1.5 text-sm">
                No users
              </div>
            )}
            {users.map((u) => (
              <DropdownMenuCheckboxItem
                key={u.uid}
                checked={selected.has(u.uid)}
                onCheckedChange={() => toggleUser(u.uid)}
                closeOnClick={false}
              >
                <span className="truncate">
                  {u.name}{" "}
                  <span className="text-muted-foreground text-xs">
                    ({u.email})
                  </span>
                </span>
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="bg-background/70 flex items-center gap-2 rounded-lg border px-3 py-1.5">
          <CalendarDays className="text-muted-foreground size-4 shrink-0" />
          <input
            type="date"
            aria-label="From date"
            suppressHydrationWarning
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-[120px] bg-transparent text-sm outline-none"
          />
          <span className="text-muted-foreground text-sm">–</span>
          <input
            type="date"
            aria-label="To date"
            suppressHydrationWarning
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-[120px] bg-transparent text-sm outline-none"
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

      {/* Table */}
      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Planner</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Assign Website</TableHead>
                <TableHead>Task Assign</TableHead>
                <TableHead>Other Tasks</TableHead>
                <TableHead className="min-w-64">Task Updates</TableHead>
                <TableHead>Additional</TableHead>
                <TableHead className="text-center">Pages</TableHead>
                <TableHead>Note</TableHead>
                <TableHead className="text-center">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={12} className="h-32 text-center">
                    <span className="text-muted-foreground inline-flex items-center gap-2">
                      <Loader2 className="size-4 animate-spin" /> Loading tasks…
                    </span>
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={12} className="h-32 text-center">
                    <span className="text-muted-foreground inline-flex flex-col items-center gap-1">
                      <Search className="size-5" />
                      No records found.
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
                      <div className="font-medium">
                        {t.owner_name || userName(t.user_id)}
                      </div>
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
                    <TableCell className="text-center">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEdit(toEdit(t))}
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Edit modal */}
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Edit Task{" "}
              {edit && (
                <span className="text-muted-foreground text-sm font-normal">
                  · {userName(edit.user_id)} · {formatPretty(edit.date)}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          {edit && (
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={edit.status}
                    onValueChange={(v) =>
                      setEdit({ ...edit, status: v ?? "Not Started" })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TASK_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Pages Done</Label>
                  <Input
                    type="number"
                    min={0}
                    value={edit.total_pages_done}
                    onChange={(e) =>
                      setEdit({
                        ...edit,
                        total_pages_done: Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
              <Field
                label="Assign Website"
                value={edit.assign_website}
                onChange={(v) => setEdit({ ...edit, assign_website: v })}
              />
              <div className="space-y-2">
                <Label>Task Assign</Label>
                <Input
                  value={edit.task_assign_no}
                  onChange={(e) =>
                    setEdit({ ...edit, task_assign_no: e.target.value })
                  }
                />
              </div>
              <Field
                label="Other Tasks"
                value={edit.other_tasks}
                onChange={(v) => setEdit({ ...edit, other_tasks: v })}
              />
              <Field
                label="Task Updates"
                rows={4}
                value={edit.task_updates}
                onChange={(v) => setEdit({ ...edit, task_updates: v })}
              />
              <Field
                label="Additional Work"
                value={edit.additional}
                onChange={(v) => setEdit({ ...edit, additional: v })}
              />
              <Field
                label="Note"
                value={edit.note}
                onChange={(v) => setEdit({ ...edit, note: v })}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={saving}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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

function Field({
  label,
  value,
  onChange,
  rows = 2,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
