"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { OverlayPortal, OVERLAY_Z } from "@/components/app/overlay";

/**
 * A small menu or note anchored above a rail button. Opens on click, closes on Escape or a click outside, and
 * hands focus back to the trigger. Shared by the language menu and the About note.
 */
export function RailPopover({
  trigger,
  children,
  label,
  className,
}: {
  trigger: (p: { ref: React.RefObject<HTMLButtonElement>; open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<{ left: number; bottom: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null) as React.RefObject<HTMLButtonElement>;
  const close = () => { setOpen(false); ref.current?.focus(); };
  const toggle = () => {
    if (open) return setOpen(false);
    const r = ref.current?.getBoundingClientRect();
    if (r) setAt({ left: r.left, bottom: window.innerHeight - r.top + 8 });
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <>
      {trigger({ ref, open, toggle })}
      {open && at && (
        <OverlayPortal>
          <div className={cn("fixed inset-0", OVERLAY_Z.palettePanel)} onClick={() => setOpen(false)} />
          <div role="dialog" aria-label={label} style={{ left: at.left, bottom: at.bottom }}
            className={cn("fixed m-0 rounded-[16px] border-hair border-rule bg-surface p-6", OVERLAY_Z.palettePanel, "menu-in", className)}>
            {children(close)}
          </div>
        </OverlayPortal>
      )}
    </>
  );
}
