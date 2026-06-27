import { cn } from "@/lib/utils";

const STYLES: Record<string, { badge: string; dot: string }> = {
  Completed: {
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  "In Progress": {
    badge: "bg-amber-50 text-amber-700 ring-amber-600/20",
    dot: "bg-amber-500",
  },
  "Not Started": {
    badge: "bg-slate-100 text-slate-600 ring-slate-500/20",
    dot: "bg-slate-400",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status?: string;
  className?: string;
}) {
  const key = status && STYLES[status] ? status : "Not Started";
  const { badge, dot } = STYLES[key];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        badge,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", dot)} />
      {key}
    </span>
  );
}
