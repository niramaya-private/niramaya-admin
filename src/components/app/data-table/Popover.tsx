"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/app/icons";

/**
 * A small click-to-open panel under a pill button: the column menu, the
 * account picker. Not a dialog (it does not trap focus or dim the page), so
 * it closes on Escape, on a click anywhere outside it, and when focus leaves
 * it, and Escape returns focus to the button that opened it.
 */
export function Popover({
  label,
  icon,
  badge,
  align = "left",
  children,
  className,
  panelClassName,
  buttonLabel,
  buttonClassName,
  chevron = true,
}: {
  /** The visible button text. */
  label: React.ReactNode;
  icon?: IconName;
  /** A short count after the label, e.g. how many are chosen. */
  badge?: React.ReactNode;
  align?: "left" | "right";
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  className?: string;
  panelClassName?: string;
  /** Accessible name, when the visible label alone is not enough. */
  buttonLabel?: string;
  /** Replaces the pill styling, for a trigger that lives inline in a row. */
  buttonClassName?: string;
  chevron?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const panelId = React.useId();
  // Closing from inside (a choice was made) hands focus back to the button:
  // the control that had it is about to unmount, and focus would otherwise
  // fall to the top of the document.
  const close = React.useCallback(() => {
    setOpen(false);
    if (rootRef.current?.contains(document.activeElement)) buttonRef.current?.focus();
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={cn("relative", className)}
      onBlur={(e) => {
        if (open && rootRef.current && !rootRef.current.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={buttonLabel}
        onClick={() => setOpen((v) => !v)}
        className={
          buttonClassName ??
          cn(
            "inline-flex items-center gap-8 rounded-pill border-hair border-rule-2 bg-transparent px-18 py-10",
            "font-sans text-caption font-semibold text-ink",
            "transition-colors duration-hover ease-out hover:bg-ink-wash",
            open && "bg-ink-wash"
          )
        }
      >
        {icon ? <Icon name={icon} size={14} /> : null}
        {label}
        {badge !== undefined && badge !== null ? (
          <span className="font-num text-micro uppercase tracking-micro text-dim-2">{badge}</span>
        ) : null}
        {chevron ? (
          <Icon
            name="chevronDown"
            size={13}
            className={cn("transition-transform duration-hover ease-out", open && "rotate-180")}
          />
        ) : null}
      </button>
      {open ? (
        <div
          id={panelId}
          className={cn(
            "reveal-in absolute top-[calc(100%+6px)] z-30 min-w-[220px] max-w-[min(320px,calc(100vw-36px))]",
            "rounded-panel border-hair border-rule bg-surface p-14",
            align === "right" ? "right-0" : "left-0",
            panelClassName
          )}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      ) : null}
    </div>
  );
}
