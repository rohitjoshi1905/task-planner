/**
 * Date helpers. All dates use UTC to match the original FastAPI backend
 * (datetime.utcnow().strftime("%Y-%m-%d")) and the legacy frontend
 * (new Date().toISOString().split("T")[0]), so records stay consistent.
 */

/** Today's date as YYYY-MM-DD (UTC). */
export function getTodayStr(): string {
  return new Date().toISOString().split("T")[0];
}

/** Weekday name for a YYYY-MM-DD string, e.g. "Monday". */
export function getDayName(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
}

/** Relative time, e.g. "just now", "5m ago", "3h ago", "2d ago". */
export function timeAgo(input: string | Date): string {
  const then = new Date(input).getTime();
  if (Number.isNaN(then)) return "";
  const secs = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (secs < 60) return "just now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(input).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

/** Pretty format, e.g. "18 Jun 2026". */
export function formatPretty(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(`${dateStr}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Previous work day for the "missed entry" check:
 * - Sunday  -> null (no check)
 * - Monday  -> previous Saturday (-2 days)
 * - Tue-Sat -> yesterday (-1 day)
 */
export function getPreviousWorkDay(from: Date = new Date()): string | null {
  const d = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()),
  );
  const dow = d.getUTCDay(); // 0=Sun ... 6=Sat
  if (dow === 0) return null;
  d.setUTCDate(d.getUTCDate() - (dow === 1 ? 2 : 1));
  return d.toISOString().split("T")[0];
}
