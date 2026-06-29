"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CalendarPlus,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Plus,
  Save,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { apiError, apiFetch } from "@/lib/api";
import { formatPretty, getTodayStr } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Task, User } from "@/lib/types";

interface Draft {
  assign_website: string;
  task_assign_no: string;
  other_tasks: string;
}

export function ManageUsersClient() {
  const [users, setUsers] = useState<User[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [savingRow, setSavingRow] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [creating, setCreating] = useState(false);

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [resetPw, setResetPw] = useState("");
  const [resetting, setResetting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [backfillTarget, setBackfillTarget] = useState<User | null>(null);
  const [backfillDates, setBackfillDates] = useState<string[]>([]);
  const [newDate, setNewDate] = useState("");
  const [savingBackfill, setSavingBackfill] = useState(false);

  const today = getTodayStr();

  async function load() {
    setLoading(true);
    const [uRes, tRes] = await Promise.all([
      apiFetch<User[]>("/api/admin/users"),
      apiFetch<Task[]>(`/api/admin/tasks?date=${today}`),
    ]);
    const list = Array.isArray(uRes.data) ? uRes.data : [];
    const tasks = Array.isArray(tRes.data) ? tRes.data : [];
    const taskMap = new Map(tasks.map((t) => [t.user_id, t]));

    const nextDrafts: Record<string, Draft> = {};
    for (const u of list) {
      const t = taskMap.get(u.uid);
      nextDrafts[u.uid] = {
        assign_website: t?.assign_website || u.assign_website || "",
        task_assign_no: t?.task_assign_no || u.task_assign_no || "",
        other_tasks: t?.other_tasks || u.other_tasks || "",
      };
    }
    setUsers(list);
    setDrafts(nextDrafts);
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateDraft(uid: string, patch: Partial<Draft>) {
    setDrafts((d) => ({ ...d, [uid]: { ...d[uid], ...patch } }));
  }

  async function saveRow(uid: string) {
    setSavingRow(uid);
    const res = await apiFetch(`/api/admin/task/${uid}/${today}`, {
      method: "PUT",
      body: JSON.stringify(drafts[uid]),
    });
    setSavingRow(null);
    if (res.ok) toast.success("Assignment saved");
    else toast.error(apiError(res, "Failed to save"));
  }

  async function createUser() {
    const { name, email, password } = createForm;
    if (!name || !email || !password) {
      toast.error("Please fill all fields");
      return;
    }
    setCreating(true);
    const res = await apiFetch<{ uid: string }>("/api/admin/create-user", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setCreating(false);
    if (res.ok && res.data?.uid) {
      const uid = res.data.uid;
      // Optimistic: add the new user without refetching everything.
      setUsers((prev) => [
        ...prev,
        { uid, name, email, password, role: "user" },
      ]);
      setDrafts((d) => ({
        ...d,
        [uid]: { assign_website: "", task_assign_no: "", other_tasks: "" },
      }));
      toast.success("User created");
      setCreateOpen(false);
      setCreateForm({ name: "", email: "", password: "" });
    } else {
      toast.error(apiError(res, "Failed to create user"));
    }
  }

  async function resetPassword() {
    if (!resetTarget) return;
    if (resetPw.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setResetting(true);
    const res = await apiFetch(`/api/admin/user/${resetTarget.uid}/password`, {
      method: "PUT",
      body: JSON.stringify({ password: resetPw }),
    });
    setResetting(false);
    if (res.ok) {
      const uid = resetTarget.uid;
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, password: resetPw } : u)),
      );
      toast.success("Password updated");
      setResetTarget(null);
      setResetPw("");
    } else {
      toast.error(apiError(res, "Failed to update password"));
    }
  }

  async function deleteUser() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await apiFetch(`/api/admin/user/${deleteTarget.uid}`, {
      method: "DELETE",
    });
    setDeleting(false);
    if (res.ok) {
      const uid = deleteTarget.uid;
      setUsers((prev) => prev.filter((u) => u.uid !== uid));
      toast.success("User deleted");
      setDeleteTarget(null);
    } else {
      toast.error(apiError(res, "Failed to delete user"));
    }
  }

  function openBackfill(u: User) {
    setBackfillTarget(u);
    setBackfillDates(u.backfill_dates ?? []);
    setNewDate("");
  }

  async function persistBackfill(uid: string, dates: string[]) {
    setSavingBackfill(true);
    const res = await apiFetch<{ dates: string[] }>(
      `/api/admin/user/${uid}/backfill`,
      { method: "PUT", body: JSON.stringify({ dates }) },
    );
    setSavingBackfill(false);
    if (res.ok && res.data) {
      setBackfillDates(res.data.dates);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === uid ? { ...u, backfill_dates: res.data!.dates } : u,
        ),
      );
    } else {
      toast.error(apiError(res, "Failed to update access"));
    }
  }

  function addBackfillDate() {
    if (!backfillTarget || !newDate) return;
    if (newDate >= today) {
      toast.error("Pick a past date the user missed");
      return;
    }
    if (backfillDates.includes(newDate)) {
      toast.error("That date is already granted");
      return;
    }
    const next = [...backfillDates, newDate].sort();
    setBackfillDates(next);
    setNewDate("");
    void persistBackfill(backfillTarget.uid, next);
  }

  function removeBackfillDate(date: string) {
    if (!backfillTarget) return;
    const next = backfillDates.filter((d) => d !== date);
    setBackfillDates(next);
    void persistBackfill(backfillTarget.uid, next);
  }

  return (
    <main className="w-full px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Manage Users &amp; Task Assignments
          </h1>
          <p className="text-muted-foreground text-sm">
            {users.length} {users.length === 1 ? "user" : "users"} · assignments
            apply to today ({today})
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <UserPlus className="size-4" />
          Create User
        </Button>
      </div>

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Password</TableHead>
                <TableHead className="min-w-48">Assign Website</TableHead>
                <TableHead className="min-w-48">Task Assign</TableHead>
                <TableHead className="min-w-48">Other Tasks</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center">
                    <span className="text-muted-foreground inline-flex items-center gap-2">
                      <Loader2 className="size-4 animate-spin" /> Loading users…
                    </span>
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground h-32 text-center"
                  >
                    No users found.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((u) => {
                  const d = drafts[u.uid] ?? {
                    assign_website: "",
                    task_assign_no: "",
                    other_tasks: "",
                  };
                  return (
                    <TableRow key={u.uid} className="align-top">
                      <TableCell className="font-medium">{u.name}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {u.email}
                      </TableCell>
                      <TableCell>
                        <code className="bg-muted rounded px-1.5 py-0.5 text-xs">
                          {u.password || "—"}
                        </code>
                      </TableCell>
                      <TableCell>
                        <Textarea
                          rows={2}
                          value={d.assign_website}
                          onChange={(e) =>
                            updateDraft(u.uid, { assign_website: e.target.value })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Textarea
                          rows={2}
                          value={d.task_assign_no}
                          onChange={(e) =>
                            updateDraft(u.uid, { task_assign_no: e.target.value })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Textarea
                          rows={2}
                          value={d.other_tasks}
                          onChange={(e) =>
                            updateDraft(u.uid, { other_tasks: e.target.value })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            onClick={() => saveRow(u.uid)}
                            disabled={savingRow === u.uid}
                          >
                            {savingRow === u.uid ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Save className="size-3.5" />
                            )}
                            Save
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            title="Missed-day access"
                            className={cn(
                              (u.backfill_dates?.length ?? 0) > 0 &&
                                "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800",
                            )}
                            onClick={() => openBackfill(u)}
                          >
                            <CalendarPlus className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            title="Reset password"
                            onClick={() => {
                              setResetTarget(u);
                              setResetPw("");
                            }}
                          >
                            <KeyRound className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            title="Delete user"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(u)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Create user */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New User</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="c-name">Name</Label>
              <Input
                id="c-name"
                value={createForm.name}
                onChange={(e) =>
                  setCreateForm({ ...createForm, name: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-email">Email</Label>
              <Input
                id="c-email"
                type="email"
                autoComplete="off"
                value={createForm.email}
                onChange={(e) =>
                  setCreateForm({ ...createForm, email: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="c-pw">Password</Label>
              <div className="relative">
                <Input
                  id="c-pw"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  className="pr-10"
                  value={createForm.password}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, password: e.target.value })
                  }
                />
                <button
                  type="button"
                  suppressHydrationWarning
                  onClick={() => setShowPw((s) => !s)}
                  className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex w-10 items-center justify-center"
                >
                  {showPw ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={createUser} disabled={creating}>
              {creating && <Loader2 className="size-4 animate-spin" />}
              Create User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset password */}
      <Dialog
        open={!!resetTarget}
        onOpenChange={(o) => !o && setResetTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Set a new password for{" "}
              <span className="text-foreground font-medium">
                {resetTarget?.name}
              </span>
              .
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="r-pw">New password</Label>
            <Input
              id="r-pw"
              value={resetPw}
              onChange={(e) => setResetPw(e.target.value)}
              placeholder="At least 6 characters"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button onClick={resetPassword} disabled={resetting}>
              {resetting && <Loader2 className="size-4 animate-spin" />}
              Update Password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Permanently delete{" "}
              <span className="text-foreground font-medium">
                {deleteTarget?.name}
              </span>{" "}
              ({deleteTarget?.email})? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={deleteUser}
              disabled={deleting}
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Missed-day access */}
      <Dialog
        open={!!backfillTarget}
        onOpenChange={(o) => !o && setBackfillTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Missed-Day Access</DialogTitle>
            <DialogDescription>
              Grant{" "}
              <span className="text-foreground font-medium">
                {backfillTarget?.name}
              </span>{" "}
              permission to fill specific past dates they missed — they can then
              fill those days from their own dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="bf-date">Add a missed date</Label>
                <Input
                  id="bf-date"
                  type="date"
                  max={today}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                />
              </div>
              <Button
                onClick={addBackfillDate}
                disabled={savingBackfill || !newDate}
              >
                <Plus className="size-4" />
                Grant
              </Button>
            </div>

            <div>
              <Label className="text-xs">Granted dates</Label>
              {backfillDates.length === 0 ? (
                <p className="text-muted-foreground mt-2 text-sm">
                  No dates granted yet.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {backfillDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
                    >
                      {formatPretty(d)}
                      <button
                        type="button"
                        onClick={() => removeBackfillDate(d)}
                        className="hover:text-amber-950"
                        title="Revoke"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBackfillTarget(null)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
