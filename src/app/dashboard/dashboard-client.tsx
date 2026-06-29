"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Lock, Save } from "lucide-react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/status-badge";
import { apiError, apiFetch } from "@/lib/api";
import {
  formatPretty,
  getDayName,
  getPreviousWorkDay,
  getTodayStr,
} from "@/lib/dates";
import { TASK_STATUSES, type SessionUser, type Task } from "@/lib/types";
import { cn } from "@/lib/utils";

type Which = "today" | "previous" | "backfill";

interface FormState {
  status: string;
  total_pages_done: string;
  assign_website: string;
  task_assign_no: string;
  other_tasks: string;
  task_updates: string;
  additional: string;
  note: string;
}

function taskToForm(t: Partial<Task> | null): FormState {
  return {
    status: t?.status || "Not Started",
    total_pages_done: t?.total_pages_done ? String(t.total_pages_done) : "",
    assign_website: t?.assign_website || "",
    task_assign_no: t?.task_assign_no || "",
    other_tasks: t?.other_tasks || "",
    task_updates: t?.task_updates || "",
    additional: t?.additional || "",
    note: t?.note || "",
  };
}

function isExisting(t: Partial<Task> | null): boolean {
  if (!t) return false;
  return Boolean(
    t.updated_at ||
      t.task_updates ||
      (t.total_pages_done ?? 0) > 0 ||
      (t.status && t.status !== "Not Started"),
  );
}

export function DashboardClient({ user }: { user: SessionUser }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [which, setWhich] = useState<Which>("today");

  const [todayStr, setTodayStr] = useState("");
  const [prevStr, setPrevStr] = useState("");
  const [todayTask, setTodayTask] = useState<Partial<Task> | null>(null);
  const [prevTask, setPrevTask] = useState<Partial<Task> | null>(null);
  const [form, setForm] = useState<FormState>(taskToForm(null));

  // Admin-granted missed days the user may fill.
  const [backfillDates, setBackfillDates] = useState<string[]>([]);
  const [backfillDate, setBackfillDate] = useState("");
  const [backfillTask, setBackfillTask] = useState<Partial<Task> | null>(null);

  const [missedDate, setMissedDate] = useState("");
  const [missedOpen, setMissedOpen] = useState(false);

  const ownerName = user.name || user.email;

  const checkMissed = useCallback(async () => {
    const prevWork = getPreviousWorkDay();
    if (!prevWork) return;
    if (localStorage.getItem(`missedDay_skipped_${prevWork}`)) return;

    const res = await apiFetch<{ exists: boolean }>(
      `/api/tasks/today?date=${prevWork}`,
    );
    if (res.ok && res.data?.exists) return;

    setMissedDate(prevWork);
    setMissedOpen(true);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const today = getTodayStr();
    setTodayStr(today);

    // Today
    const tRes = await apiFetch<{ exists: boolean; task: Partial<Task> | null }>(
      `/api/tasks/today?date=${today}`,
    );
    let tTask: Partial<Task> | null = tRes.data?.task ?? null;
    if (tTask && tRes.data && !tRes.data.exists) tTask = { ...tTask, status: "Not Started" };
    setTodayTask(tTask);

    // Previous
    const pRes = await apiFetch<{ exists: boolean; task: Partial<Task> | null }>(
      `/api/tasks/previous?before_date=${today}`,
    );
    let pStr: string;
    let pTask: Partial<Task> | null;
    if (pRes.data?.exists && pRes.data.task) {
      pTask = pRes.data.task;
      pStr = pTask.date as string;
    } else {
      pStr = getPreviousWorkDay() || today;
      pTask = { date: pStr };
    }
    setPrevStr(pStr);
    setPrevTask(pTask);

    // Admin-granted missed days
    const bRes = await apiFetch<{ dates: string[] }>("/api/tasks/backfill");
    setBackfillDates(Array.isArray(bRes.data?.dates) ? bRes.data.dates : []);

    setForm(taskToForm(tTask));
    setWhich("today");
    setLoading(false);

    void checkMissed();
  }, [checkMissed]);

  async function selectBackfill(date: string) {
    setWhich("backfill");
    setBackfillDate(date);
    const res = await apiFetch<{ task: Partial<Task> | null }>(
      `/api/tasks/today?date=${date}`,
    );
    const task = res.data?.task ?? { date };
    setBackfillTask(task);
    setForm(taskToForm(task));
  }

  useEffect(() => {
    void load();
  }, [load]);

  function switchTab(next: Which) {
    setWhich(next);
    setForm(taskToForm(next === "today" ? todayTask : prevTask));
  }

  function onMissedYes() {
    setMissedOpen(false);
    const empty: Partial<Task> = { date: missedDate };
    setPrevTask(empty);
    setPrevStr(missedDate);
    setWhich("previous");
    setForm(taskToForm(empty));
  }

  function onMissedNo() {
    setMissedOpen(false);
    localStorage.setItem(`missedDay_skipped_${missedDate}`, "true");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const date =
      which === "today" ? todayStr : which === "previous" ? prevStr : backfillDate;
    const payload = {
      date,
      ...form,
      total_pages_done: Number(form.total_pages_done) || 0,
    };

    const res = await apiFetch("/api/tasks/save", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setSaving(false);

    if (res.ok) {
      toast.success("Task saved successfully");
      const base =
        which === "today" ? todayTask : which === "previous" ? prevTask : backfillTask;
      const merged = { ...base, ...payload };
      if (which === "today") setTodayTask(merged);
      else if (which === "previous") setPrevTask(merged);
      else setBackfillTask(merged);
    } else {
      toast.error(apiError(res, "Failed to save task"));
    }
  }

  const activeDate =
    which === "today" ? todayStr : which === "previous" ? prevStr : backfillDate;
  const currentTask =
    which === "today" ? todayTask : which === "previous" ? prevTask : backfillTask;
  const saveLabel = isExisting(currentTask) ? "Update Task" : "Save Task";
  const hasAssignment =
    form.assign_website || form.task_assign_no || form.other_tasks;

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="text-muted-foreground flex items-center justify-center gap-2 py-20">
          <Loader2 className="size-5 animate-spin" />
          Loading your tasks…
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      {/* Date toggle + info */}
      <div className="glass-card mb-6 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-muted inline-flex rounded-lg p-1">
              {(["today", "previous"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  suppressHydrationWarning
                  onClick={() => switchTab(tab)}
                  className={cn(
                    "rounded-md px-4 py-1.5 text-sm font-medium capitalize transition-colors",
                    which === tab
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>

            {backfillDates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground text-xs font-medium">
                  Missed days:
                </span>
                {backfillDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    suppressHydrationWarning
                    onClick={() => selectBackfill(d)}
                    title="Admin granted you access to fill this day"
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      which === "backfill" && backfillDate === d
                        ? "border-amber-400 bg-amber-200 text-amber-900"
                        : "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100",
                    )}
                  >
                    {formatPretty(d)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 text-sm">
            <StatusBadge status={form.status} />
            <div className="text-muted-foreground">
              <span className="text-foreground font-medium">
                {getDayName(activeDate)}
              </span>{" "}
              · {formatPretty(activeDate)}
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={save} className="space-y-6">
        {/* Admin assignment (read-only) — shown first */}
        <div className="border-primary/15 bg-primary/[0.04] rounded-2xl border p-5 backdrop-blur-sm">
          <div className="mb-3 flex items-center gap-2">
            <Lock className="text-muted-foreground size-3.5" />
            <h3 className="text-muted-foreground text-sm font-semibold">
              Assigned by Admin
            </h3>
          </div>
          {hasAssignment ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <ReadonlyField label="Assign Website" value={form.assign_website} />
              <ReadonlyField label="Task Assign" value={form.task_assign_no} />
              <ReadonlyField label="Other Tasks" value={form.other_tasks} />
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              No tasks assigned yet.
            </p>
          )}
        </div>

        {/* Status + pages */}
        <div className="glass-card rounded-2xl p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={form.status}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, status: v ?? "Not Started" }))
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
              <Label htmlFor="pages">Total Pages Done</Label>
              <Input
                id="pages"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="0"
                value={form.total_pages_done}
                onFocus={(e) => e.target.select()}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    total_pages_done: e.target.value
                      .replace(/\D/g, "")
                      .replace(/^0+(?=\d)/, ""),
                  }))
                }
              />
            </div>
          </div>
        </div>

        {/* Editable work */}
        <div className="glass-card space-y-4 rounded-2xl p-5">
          <div className="space-y-2">
            <Label htmlFor="updates">Task Updates</Label>
            <Textarea
              id="updates"
              rows={8}
              placeholder="Enter task updates, URLs, and notes…"
              value={form.task_updates}
              onChange={(e) =>
                setForm((f) => ({ ...f, task_updates: e.target.value }))
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="additional">Additional Work</Label>
              <Textarea
                id="additional"
                rows={3}
                placeholder="Any additional information…"
                value={form.additional}
                onChange={(e) =>
                  setForm((f) => ({ ...f, additional: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Note</Label>
              <Textarea
                id="note"
                rows={3}
                placeholder="Add a note…"
                value={form.note}
                onChange={(e) =>
                  setForm((f) => ({ ...f, note: e.target.value }))
                }
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={saving}>
            {saving ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            {saveLabel}
          </Button>
        </div>
      </form>

      {/* Missed day modal */}
      <Dialog open={missedOpen} onOpenChange={setMissedOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="bg-amber-100 mx-auto mb-2 flex size-12 items-center justify-center rounded-full">
              <AlertTriangle className="size-6 text-amber-600" />
            </div>
            <DialogTitle className="text-center">
              Missed Entry Detected
            </DialogTitle>
            <DialogDescription className="text-center">
              You haven&apos;t filled your task for{" "}
              <span className="text-foreground font-medium">
                {missedDate && getDayName(missedDate)}, {formatPretty(missedDate)}
              </span>
              . Do you want to fill it now?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-center">
            <Button variant="outline" onClick={onMissedNo}>
              No, Skip
            </Button>
            <Button onClick={onMissedYes}>Yes, Fill Now</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function ReadonlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <div className="text-muted-foreground text-xs font-medium">{label}</div>
      <div className="bg-background min-h-9 rounded-md border px-3 py-2 text-sm whitespace-pre-wrap">
        {value || <span className="text-muted-foreground">—</span>}
      </div>
    </div>
  );
}
