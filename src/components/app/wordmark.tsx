import { cn } from "@/lib/utils";

/**
 * The Niramaya wordmark in the Sorted style: four small dots in the four bucket
 * colours, then the name in Bricolage 800 with the locked display tracking.
 * `onInk` draws the name cream for the dark rail.
 */
export function Wordmark({ onInk = false, className }: { onInk?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-8", className)}>
      <span aria-hidden className="grid grid-cols-2 gap-2">
        <span className="h-6 w-6 rounded-pill bg-bucket-savings" />
        <span className="h-6 w-6 rounded-pill bg-bucket-fixed" />
        <span className="h-6 w-6 rounded-pill bg-bucket-invest" />
        <span className="h-6 w-6 rounded-pill bg-bucket-guiltfree" />
      </span>
      <span className={cn("font-disp text-[26px] leading-none tracking-disp", onInk ? "text-bg" : "text-ink")}>Niramaya</span>
    </span>
  );
}
