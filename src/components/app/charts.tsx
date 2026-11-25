import { cn } from "@/lib/utils";

/**
 * A column chart of a daily series: ink columns, the latest one in the hero pink.
 * Deliberately axis-less. The exact numbers are in the label and in each title,
 * and the first and last day are named under it.
 */
export function ColumnChart({ points, height = 72, showValues = false }: { points: { day: string; value: number }[]; height?: number; showValues?: boolean }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const last = points.length - 1;
  return (
    <div role="img" aria-label={points.map((p) => `${p.day}: ${p.value}`).join(", ")} className="flex items-end justify-start gap-2" style={{ height }}>
      {points.map((p, i) => (
        <div key={p.day} title={`${p.day}: ${p.value}`} className="flex h-full min-w-0 max-w-[44px] flex-1 flex-col items-center justify-end gap-2">
          {showValues ? <span className="font-num text-[9px] leading-none text-dim-2">{p.value}</span> : null}
          <i className={cn("block w-full rounded-t-[3px]", i === last ? "bg-bucket-guiltfree" : "bg-ink")} style={{ height: `${Math.max(4, (p.value / max) * (showValues ? 80 : 100))}%` }} />
        </div>
      ))}
    </div>
  );
}

/** A proportion bar made of coloured parts, each a share out of 100. */
export function StackBar({ parts, label }: { parts: { pct: number; className: string }[]; label: string }) {
  return (
    <div role="img" aria-label={label} className="flex h-track overflow-hidden rounded-pill border-hair border-rule-2 bg-surface">
      {parts.map((p, i) => (
        <i key={i} className={cn("block h-full", p.className)} style={{ width: `${Math.max(0, Math.min(100, p.pct))}%` }} />
      ))}
    </div>
  );
}
