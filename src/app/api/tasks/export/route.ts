import { type NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { handle, HttpError, requireUser } from "@/lib/auth";
import { tasksCollection } from "@/lib/mongodb";
import { getTodayStr } from "@/lib/dates";
import type { Filter } from "mongodb";
import type { Task } from "@/lib/types";

const COLUMNS: { key: keyof Task; header: string; width: number }[] = [
  { key: "date", header: "Date", width: 14 },
  { key: "planner", header: "Planner", width: 12 },
  { key: "status", header: "Status", width: 14 },
  { key: "total_pages_done", header: "Total Pages", width: 12 },
  { key: "assign_website", header: "Assign Website", width: 26 },
  { key: "task_assign_no", header: "Task Assign", width: 16 },
  { key: "other_tasks", header: "Other Tasks", width: 26 },
  { key: "task_updates", header: "Task Updates", width: 40 },
  { key: "additional", header: "Additional Work", width: 26 },
  { key: "note", header: "Note", width: 26 },
];

/** Export the current user's own tasks to .xlsx, optionally filtered by date range. */
export const GET = handle(async (request: NextRequest) => {
  const session = await requireUser();
  const sp = request.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");

  const query: Filter<Task> = { user_id: session.uid };
  if (from || to) {
    query.date = {
      ...(from ? { $gte: from } : {}),
      ...(to ? { $lte: to } : {}),
    };
  }

  const tasks = await tasksCollection();
  const rows = await tasks
    .find(query, { projection: { _id: 0 } })
    .sort({ date: -1 })
    .toArray();

  if (rows.length === 0) {
    throw new HttpError(404, "No tasks found");
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("My Tasks");
  ws.columns = COLUMNS.map((c) => ({
    header: c.header,
    key: c.key as string,
    width: c.width,
  }));
  ws.getRow(1).font = { bold: true };

  for (const r of rows) {
    const record = r as Record<string, unknown>;
    ws.addRow(
      Object.fromEntries(COLUMNS.map((c) => [c.key, record[c.key] ?? ""])),
    );
  }

  const buffer = await wb.xlsx.writeBuffer();
  const filename = `my_tasks_${getTodayStr()}.xlsx`;

  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
});
