import { cn } from "@/lib/utils";

/** Hairline graphics: the progress bar and the sparkline. */

/**
 * A progress bar with shadcn Progress's mechanics: the indicator is full width
 * and slides in from the left with `translateX`. Transform only: never width,
 * because animating width is a layout property and a layout property in a list
 * of forty rows is a jank generator.
 *
 * It renders at its final value on first paint. The transition is opt-in
 * (`live`), so the bar never fills from zero on load; only a real mid-session
 * change moves it.
 *
 * OVER BUDGET. `Math.min(100, …)` clamps the fill, so the bar physically
 * cannot say how far past the line you went. Three signals carry it instead:
 * the fill runs to 100%, it hits a 7px INK WALL inside the clipped track, and
 * the overage is named in words. The wall is a SHAPE, so it survives greyscale
 * and deuteranopia, and the total is never tinted, because a total is ink.
 */
export function Bar({
  percent,
  fill,
  over = false,
  live = false,
  label,
  className,
}: {
  percent: number;
  /** A Tailwind background utility: always a bucket token, never a raw hex. */
  fill: string;
  over?: boolean;
  live?: boolean;
  label: string;
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "relative h-track overflow-hidden rounded-pill border-panel border-ink bg-transparent",
        className
      )}
    >
      <div
        className={cn(
          "h-full w-full",
          fill,
          live && "transition-transform duration-dropdown ease-in-out",
          "motion-reduce:transition-none"
        )}
        style={{ transform: `translateX(${clamped - 100}%)` }}
      />
      {over ? <span aria-hidden className="absolute inset-y-0 right-0 w-[7px] bg-ink" /> : null}
    </div>
  );
}

