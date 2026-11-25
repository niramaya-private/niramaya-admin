"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { useScrollLock } from "@/components/app/primitives";
import { t } from "@/i18n";

/**
 * A right-hand drawer for the detail of one row. It uses the same slide curve
 * and duration as the mobile navigation sheet, closes on Escape or a click on
 * the scrim, moves focus in on open and gives it back to whatever opened it.
 *
 * The page behind holds still (scroll lock) and is inert to assistive tech
 * through `aria-modal`. Content mounts only while open, so a drawer never
 * fetches or renders for a row nobody looked at.
 */
export function Drawer({
  open,
  onClose,
  title,
  chips,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  chips?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const panelRef = React.useRef<HTMLElement>(null);
  const titleId = React.useId();
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  // Stays mounted through the close transition, then unmounts.
  const [mounted, setMounted] = React.useState(open);
  const [shown, setShown] = React.useState(false);
  useScrollLock(open);

  React.useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
    const timer = setTimeout(() => setMounted(false), 320);
    return () => clearTimeout(timer);
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKey);
    const first = panelRef.current?.querySelector<HTMLElement>("[data-autofocus], input:not([disabled]), select:not([disabled]), textarea:not([disabled])");
    (first ?? panelRef.current)?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [open]);

  if (!mounted) return null;
  return createPortal(
    <>
      <div
        aria-hidden
        onClick={onClose}
        className={cn("fixed inset-0 z-50 bg-ink transition-opacity duration-drawer ease-drawer motion-reduce:transition-none", shown ? "opacity-[.34]" : "opacity-0")}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "fixed inset-y-0 right-0 z-[51] flex w-full max-w-[480px] flex-col border-l border-rule bg-surface",
          "transition-transform duration-drawer ease-drawer motion-reduce:transition-none focus-visible:outline-none",
          shown ? "translate-x-0" : "translate-x-full"
        )}
      >
        <header className="flex flex-none items-start justify-between gap-14 border-b border-rule px-[24px] py-18">
          <div className="min-w-0">
            <h2 id={titleId} className="m-0 font-disp text-h3 leading-[1.15] tracking-disp text-ink">
              {title}
            </h2>
            {chips ? <div className="mt-8 flex flex-wrap items-center gap-8">{chips}</div> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="grid h-32 w-32 flex-none place-items-center rounded-pill border-hair border-rule-2 bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
          >
            <Icon name="close" size={15} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-[24px] py-18">{children}</div>
        {footer ? <footer className="flex flex-none flex-wrap items-center justify-end gap-12 border-t border-rule px-[24px] py-14">{footer}</footer> : null}
      </aside>
    </>,
    document.body
  );
}

/** Label and value pairs inside a drawer or a card: mono label above, value below. */
export function Facts({ items, className }: { items: { label: React.ReactNode; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("m-0 grid gap-14", className)}>
      {items.map((item, i) => (
        <div key={i} className="min-w-0">
          <dt className="font-num text-micro uppercase tracking-micro text-dim">{item.label}</dt>
          <dd className="m-0 mt-2 break-words text-body-s text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A titled block inside a drawer: a soft card with a mono label. */
export function Block({ title, children, className }: { title?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("mb-14 rounded-sm border-hair border-rule bg-bg p-14", className)}>
      {title ? <h3 className="m-0 mb-10 font-num text-label font-normal uppercase tracking-label text-dim">{title}</h3> : null}
      {children}
    </section>
  );
}
