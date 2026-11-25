"use client";

import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { t } from "@/i18n";
import { KBD_CLASS } from "./Keycaps";
import { useShortcutContext } from "./ShortcutProvider";

/**
 * "Press ? for shortcuts", under the rail's sign-out link.
 *
 * Hidden unless the main pointer can hover and is precise (a mouse or
 * trackpad): on a phone or tablet there is no keyboard to press it on, and a
 * hint about one is noise. It is a real button, so it also opens the overlay
 * for someone who would rather click.
 */
export function ShortcutHint({ className }: { className?: string }) {
  const ctx = useShortcutContext();
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.openHelp}
      className={cn(
        "hidden items-center gap-6 rounded-xs bg-transparent p-0 font-sans text-caption text-on-ink-micro",
        "transition-colors duration-hover ease-out hover:text-bg",
        "[@media(hover:hover)_and_(pointer:fine)]:inline-flex",
        className
      )}
    >
      {t("keys.hint_pre")} <kbd className={cn(KBD_CLASS, "border-on-ink-micro bg-transparent text-bg")}>?</kbd> {t("keys.hint_post")}
    </button>
  );
}

/**
 * The palette's way in on a phone, in the top bar beside the menu: without a
 * keyboard, Cmd/Ctrl+K is not something a person can press.
 */
export function OpenPaletteButton({ className }: { className?: string }) {
  const ctx = useShortcutContext();
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.openPalette}
      aria-haspopup="dialog"
      className={cn(
        "grid h-44 w-44 place-items-center rounded-pill border-hair border-rule-2 bg-transparent text-ink",
        "transition-colors duration-hover ease-out hover:bg-ink-wash",
        className
      )}
    >
      <Icon name="search" size={18} title={t("palette.title")} />
    </button>
  );
}
