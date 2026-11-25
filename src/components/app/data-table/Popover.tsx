"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { cn, FOCUS_RING } from "@/lib/utils";
import { MENU_CAPTION, MENU_PANEL, MENU_ROW, TRIGGER, TRIGGER_ON } from "@/lib/overlay-styles";
import { Icon, type IconName } from "@/components/app/icons";
import { focusableWithin } from "@/components/app/overlay";

/**
 * A small click-to-open panel under a pill button: the column menu, the
 * account picker. Not a dialog (it does not trap focus), so it closes on
 * Escape, on a click anywhere outside it, and when focus leaves it, and Escape
 * returns focus to the button that opened it.
 *
 * The panel is portalled to `document.body` and placed with `position: fixed` from the trigger's
 * box, so no ancestor can clip it (a dialog's scroll area) or paint over it (a table row's
 * entrance animation makes a stacking context of its own), and it flips above the trigger when
 * there is no room below. Tab from the trigger walks into the panel, since it no longer follows
 * the trigger in the document.
 *
 * On a phone the panel is a sheet standing on the bottom edge over a scrim,
 * with a "Done" in its title row: a menu hanging off a trigger that sits at
 * the right edge of a wrapped row has nowhere to hang.
 */
export function Popover({
  label,
  icon,
  badge,
  align = "left",
  heading,
  children,
  className,
  panelClassName,
  buttonLabel,
  buttonClassName,
  chevron = true,
  active = false,
}: {
  /** The visible button text. */
  label: React.ReactNode;
  icon?: IconName;
  /** A short count after the label, e.g. how many are chosen. Shown in a small pill. */
  badge?: React.ReactNode;
  align?: "left" | "right";
  /** The caption at the head of the panel. Also the sheet's title on a phone. */
  heading?: React.ReactNode;
  /** A control inside may carry `data-autofocus` to take focus when the panel opens. */
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  className?: string;
  panelClassName?: string;
  /** Accessible name, when the visible label alone is not enough. */
  buttonLabel?: string;
  /** Replaces the pill styling, for a trigger that lives inline in a row. */
  buttonClassName?: string;
  chevron?: boolean;
  /** Draw the trigger as "set" even while closed (a filter that is narrowing the list). */
  active?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const panelId = React.useId();
  const [place, setPlace] = React.useState<React.CSSProperties | null>(null);
  // Closing from inside (a choice was made) hands focus back to the button:
  // the control that had it is about to unmount, and focus would otherwise
  // fall to the top of the document.
  const close = React.useCallback(() => {
    setOpen(false);
    const active = document.activeElement;
    if (rootRef.current?.contains(active) || panelRef.current?.contains(active)) {
      buttonRef.current?.focus();
    }
  }, []);

  // Place the panel from the trigger's box: under it, or above it when there is no room below.
  // Re-run on any scroll or resize while open, so it follows the trigger.
  const reposition = React.useCallback(() => {
    const button = buttonRef.current;
    const panel = panelRef.current;
    if (!button || !panel) return;
    const r = button.getBoundingClientRect();
    const h = panel.offsetHeight;
    const w = panel.offsetWidth;
    const gap = 8;
    const margin = 12;
    const below = window.innerHeight - r.bottom - gap - margin;
    const above = r.top - gap - margin;
    const flip = h > below && above > below;
    const room = Math.max(160, flip ? above : below);
    const left = Math.min(
      Math.max(margin, align === "right" ? r.right - w : r.left),
      Math.max(margin, window.innerWidth - w - margin)
    );
    setPlace({
      left,
      maxHeight: room,
      ...(flip ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
    });
  }, [align]);

  React.useLayoutEffect(() => {
    if (!open) {
      setPlace(null);
      return;
    }
    reposition();
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open, reposition]);

  // A field marked `data-autofocus` takes focus once the panel is placed. Not React's
  // `autoFocus`: that runs while the panel is still `visibility: hidden` (it is placed from the
  // trigger's box after it mounts), and a hidden element cannot be focused, so the browser
  // dropped the focus and the person had to click into the box first.
  const placed = place !== null;
  React.useEffect(() => {
    if (!open || !placed) return;
    panelRef.current
      ?.querySelector<HTMLElement>("[data-autofocus]")
      ?.focus({ preventScroll: true });
  }, [open, placed]);

  React.useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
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

  const hasBadge = badge !== undefined && badge !== null && badge !== "";
  // A short count reads as a pill; anything longer is a caption.
  const pillBadge = hasBadge && String(badge).length <= 3;

  return (
    <div
      ref={rootRef}
      className={cn("relative", className)}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        if (open && !rootRef.current?.contains(next) && !panelRef.current?.contains(next)) {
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
        onKeyDown={(e) => {
          // The panel is not next in the document, so Tab is carried into it by hand.
          if (e.key !== "Tab" || e.shiftKey || !open || !panelRef.current) return;
          const first = focusableWithin(panelRef.current)[0];
          if (first) {
            e.preventDefault();
            first.focus();
          }
        }}
        className={
          buttonClassName ?? cn(TRIGGER, FOCUS_RING, (open || active || hasBadge) && TRIGGER_ON)
        }
      >
        {icon ? <Icon name={icon} size={15} /> : null}
        {label}
        {hasBadge ? (
          pillBadge ? (
            <span className="grid h-[20px] min-w-[20px] place-items-center rounded-pill bg-ink px-6 font-sans text-caption font-semibold leading-none text-bg">
              {badge}
            </span>
          ) : (
            <span className="font-sans text-caption font-normal text-dim-2">{badge}</span>
          )
        ) : null}
        {chevron ? (
          <Icon
            name="chevronDown"
            size={14}
            className={cn("transition-transform duration-hover ease-out", open && "rotate-180")}
          />
        ) : null}
      </button>
      {open
        ? createPortal(
            <>
              <div
                aria-hidden
                className="scrim-in fixed inset-0 z-[54] bg-[color-mix(in_srgb,var(--ink)_38%,transparent)] sm:hidden"
                onClick={(e) => {
                  // The trigger can live inside a clickable row; the scrim is not the row.
                  e.stopPropagation();
                  setOpen(false);
                }}
              />
              <div
                ref={panelRef}
                id={panelId}
                data-overlay-popover=""
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key !== "Tab" || !panelRef.current) return;
                  const items = focusableWithin(panelRef.current);
                  if (e.shiftKey && document.activeElement === items[0]) {
                    e.preventDefault();
                    buttonRef.current?.focus();
                  } else if (!e.shiftKey && document.activeElement === items[items.length - 1]) {
                    // Past the last control: close and let Tab carry on from the trigger.
                    setOpen(false);
                    buttonRef.current?.focus();
                  }
                }}
                style={place ?? { visibility: "hidden", top: 0, left: 0 }}
                className={cn(
                  "menu-in fixed z-[56] min-w-[240px] max-w-[min(340px,calc(100vw-24px))] overflow-y-auto",
                  MENU_PANEL,
                  align === "right" && "menu-in-right",
                  // The phone sheet: placed by class, not by the trigger's box.
                  "max-sm:!w-full max-sm:!inset-x-0 max-sm:!bottom-0 max-sm:!left-0 max-sm:!top-auto max-sm:!max-h-[72dvh] max-sm:min-w-0 max-sm:max-w-none",
                  "max-sm:rounded-b-none max-sm:border-b-0 max-sm:p-14 max-sm:pb-[max(14px,env(safe-area-inset-bottom))]",
                  panelClassName
                )}
              >
                {heading ? (
                  <div className="mb-4 flex items-center justify-between gap-12">
                    <p
                      className={cn(MENU_CAPTION, "max-sm:px-6 max-sm:text-body-s max-sm:text-ink")}
                    >
                      {heading}
                    </p>
                    <button
                      type="button"
                      onClick={close}
                      className="tap rounded-pill px-10 py-4 font-sans text-body-s font-semibold text-ink hover:bg-ink-wash sm:hidden"
                    >
                      Done
                    </button>
                  </div>
                ) : null}
                {typeof children === "function" ? children(close) : children}
              </div>
            </>,
            document.body
          )
        : null}
    </div>
  );
}

/**
 * One checkbox choice in a menu: the whole row is the target, 40px (44px on a
 * phone), with the house square and a wash on hover. A real checkbox
 * underneath, so Space toggles it and a screen reader reads its state.
 */
export function MenuCheck({
  id,
  checked,
  disabled,
  onChange,
  children,
}: {
  id: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        MENU_ROW,
        "cursor-pointer select-none",
        disabled && "cursor-default hover:bg-transparent"
      )}
    >
      <span className="relative grid h-[20px] w-[20px] flex-none place-items-center">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className={cn(
            "peer h-[20px] w-[20px] cursor-pointer appearance-none rounded-xs border-panel border-ink bg-surface",
            "checked:bg-ink",
            FOCUS_RING,
            "disabled:cursor-default disabled:opacity-[.55]"
          )}
        />
        <Icon
          name="check"
          size={13}
          className="pointer-events-none absolute text-bg opacity-0 peer-checked:opacity-100"
        />
      </span>
      <span className={cn("min-w-0 flex-1", disabled && "text-dim-2")}>{children}</span>
    </label>
  );
}
