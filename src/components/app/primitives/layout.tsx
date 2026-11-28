import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Page and panel furniture: the containers everything else sits in.
 *
 * Depth comes from surface and hairline, never from shadows: a panel is a
 * half-step lighter than the page (--surface) with a 1px --rule hairline.
 */

export function Panel({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-panel border-hair border-rule bg-surface p-24 max-sm:p-18",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A small quiet label: sentence case, Geist, --dim-2 (5.71:1, so it can hold a
 * real sentence). For the title of a panel use `PanelHeader`, which sets the
 * title as a display heading and keeps this for the supporting meta text.
 */
export function SectionLabel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("block font-sans text-caption font-medium text-dim-2", className)}
      {...props}
    >
      {children}
    </span>
  );
}

/** The colour a hero field is drawn in. `ink` is the neutral one; the four buckets are the only loud colours. */
export type HeaderTone = "ink" | "fixed" | "invest" | "savings" | "guiltfree";

/**
 * Button classes for something sitting ON a header field. The field is dark ink or a saturated
 * bucket, so the usual ink-on-cream pill would vanish: `solid` inverts, `ghost` outlines in the
 * field's own text colour.
 */
export function heroButtonClass(tone: HeaderTone, variant: "solid" | "ghost" = "solid"): string {
  const base =
    "inline-flex items-center gap-8 rounded-pill px-18 py-8 font-sans text-body-s font-semibold no-underline transition-colors duration-hover ease-out max-sm:min-h-44";
  if (variant === "ghost")
    return cn(base, "border-hair border-current bg-transparent hover:bg-black/10");
  return tone === "ink"
    ? cn(base, "bg-rail-ink text-rail hover:opacity-90")
    : cn(base, "bg-on-bucket text-rail-ink hover:opacity-90");
}

/**
 * Buttons that sit on an ink (dark pine) bar, such as the bulk bar and the unsaved changes bar. The normal ghost button is ink on
 * transparent, which vanishes there, and the default focus ring is ink too. These keep 4.5:1 text and a mint focus ring.
 */
export const onInkOutline = "border-bg bg-transparent text-bg hover:bg-rail-wash focus-visible:outline-mint";
export const onInkSolid = "border-bg bg-bg text-ink hover:bg-ink-wash focus-visible:outline-mint";
export const onInkBare = "text-bg hover:text-bg underline-offset-[3px] hover:underline focus-visible:outline-mint";

/**
 * The slim top of an Instrument, Ledger or Index page: the one `h1`, an optional
 * meta line under it, actions on the right and an optional `leading` slot above the
 * title (the month switcher sits there on a month-scoped page).
 */
export function TitleBar({
  title,
  meta,
  actions,
  leading,
  className,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  leading?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-26", className)}>
      {leading ? <div className="mb-10">{leading}</div> : null}
      <div className="flex flex-wrap items-start justify-between gap-x-22 gap-y-14">
        <div className="min-w-0 max-w-[72ch]">
          <h1 className="m-0 font-serif text-h2 leading-[1.15] text-ink sm:text-h1 sm:leading-[1.15]">{title}</h1>
          {meta ? <p className="m-0 mt-8 font-sans text-body-s text-dim-2">{meta}</p> : null}
        </div>
        {actions ? <div className="flex flex-none flex-wrap items-center gap-10">{actions}</div> : null}
      </div>
    </header>
  );
}

/**
 * The heading of a page section: the "Where your income goes" style. An `h2` (or the
 * level you pass in `as`) with an optional right-aligned caption.
 */
export function SectionHead({
  id,
  title,
  caption,
  as: Tag = "h2",
  className,
}: {
  id?: string;
  title: React.ReactNode;
  caption?: React.ReactNode;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-14 flex flex-wrap items-baseline justify-between gap-x-14 gap-y-4",
        className
      )}
    >
      <Tag id={id} className="m-0 font-serif text-h3 text-ink">
        {title}
      </Tag>
      {caption ? <span className="font-sans text-caption text-dim-2">{caption}</span> : null}
    </div>
  );
}
