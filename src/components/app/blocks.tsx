import * as React from "react";

import { cn } from "@/lib/utils";
import { FIELD } from "@/lib/overlay-styles";
import { Icon, type IconName } from "@/components/app/icons";

/**
 * Niramaya Admin blocks: the few shared shapes the console needs that the shared surfaces have no
 * exact counterpart for. They use the kit's tokens only (surface, hairline, ink, the bucket
 * colours) and sit beside, never inside, the copied primitives.
 */

/** The big pink hero card at the top of the overview: the one place a page may shout. */
export function HeroPanel({ className, children, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        "relative isolate overflow-hidden rounded-card bg-bucket-guiltfree px-22 py-24 text-on-bucket sm:px-32 sm:py-32",
        className
      )}
      {...props}
    >
      {children}
    </section>
  );
}

/** One line of a ledger: a label at the left and a mono value at the right, hairline between. */
export function LedgerRow({
  label,
  children,
  className,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "flex items-center justify-between gap-14 border-b border-rule py-12 last:border-b-0",
        className
      )}
    >
      <span className="min-w-0 text-body-s text-ink">{label}</span>
      <span className="flex flex-none items-center gap-10 font-num text-body-s tabular-nums">
        {children}
      </span>
    </li>
  );
}

/**
 * A quiet card with a short mark, a title and a sentence, and an optional action at the right:
 * the "From your inbox" pattern. `risk` is for real risk only and is the one tone that borrows
 * the alert colour.
 */
export function Callout({
  title,
  children,
  action,
  icon = "info",
  tone = "quiet",
  className,
}: {
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  icon?: IconName;
  tone?: "quiet" | "risk";
  className?: string;
}) {
  return (
    <div
      role={tone === "risk" ? "alert" : undefined}
      className={cn(
        "flex flex-wrap items-center gap-x-18 gap-y-12 rounded-panel border-hair bg-surface px-24 py-18",
        tone === "risk" ? "border-alert" : "border-rule",
        className
      )}
    >
      <span aria-hidden className={cn("flex-none", tone === "risk" ? "text-alert" : "text-dim-2")}>
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        {title ? <p className="m-0 text-body-s font-semibold text-ink">{title}</p> : null}
        {children ? (
          <div className={cn("text-caption text-dim-2", title && "mt-2")}>{children}</div>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** A multi-line field drawn like the kit's text field: hairline pill-radius, surface fill. */
export const TextArea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function TextArea({ className, invalid, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        FIELD,
        "resize-y rounded-panel py-14",
        "focus-visible:outline-focus focus-visible:outline-[2.5px] focus-visible:outline-offset-[3px]",
        "disabled:cursor-default disabled:opacity-[.55]",
        invalid && "border-alert",
        className
      )}
      {...props}
    />
  );
});
