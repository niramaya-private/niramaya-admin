"use client";

import * as React from "react";

import { rankByQuery, type Platform } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { Icon, type IconName } from "@/components/app/icons";
import { dialogProps, OVERLAY_Z, OverlayPortal, useOverlay } from "@/components/app/overlay";
import { currentTablesDensity, setAllTablesDensity } from "@/components/app/data-table/useTableDensity";
import { useToast } from "@/components/ui/Toast";
import { useAppNavigate } from "@/components/app/motion";
import { LinkButton } from "@/components/app/link-button";
import { KBD_CLASS, Keycaps } from "./Keycaps";
import { APP_ROUTES, readRecentPages, recentPage } from "./nav";

/**
 * The command palette (Cmd/Ctrl+K)
 *
 * One box for "take me there" and "do that": every screen, the handful of actions people reach
 * for across screens (add a staff member, register a desk device, review the oldest approval,
 * verify the audit chain, table density) and recent pages.
 *
 * THE COMBOBOX PATTERN. Focus never leaves the text field: the highlighted result is announced
 * through `aria-activedescendant`, arrows move it, Enter runs it, Escape closes and focus goes back
 * to wherever it was before the palette opened (Escape, the Tab loop, the scroll lock and that
 * focus return come from the shared overlay foundation).
 *
 * ON A PHONE it is a full-screen sheet with a visible Close, because a centred box with the
 * on-screen keyboard up leaves room for two results and there is no Escape key to leave by.
 */

type Group = "recent" | "actions" | "goto";

const GROUP_LABEL: Record<Group, string> = {
  recent: "palette.recent",
  actions: "palette.actions",
  goto: "palette.pages",
};

interface PaletteItem {
  id: string;
  group: Group;
  label: string;
  icon: IconName;
  keywords?: string[];
  /** Shown as keycaps beside the label. */
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenHelp,
  platform,
}: {
  open: boolean;
  onClose: () => void;
  onOpenHelp: () => void;
  platform: Platform;
}) {
  if (!open) return null;
  return (
    <OverlayPortal>
      <PaletteDialog onClose={onClose} onOpenHelp={onOpenHelp} platform={platform} />
    </OverlayPortal>
  );
}

function buildItems({
  navigate,
  showToast,
  onOpenHelp,
}: {
  navigate: (href: string) => void;
  showToast: ReturnType<typeof useToast>["showToast"];
  onOpenHelp: () => void;
}): PaletteItem[] {
  const items: PaletteItem[] = [];
  const pathname = window.location.pathname;
  for (const path of readRecentPages().filter((p) => p !== pathname).slice(0, 4)) {
    const page = recentPage(path);
    if (page) items.push({ id: `recent:${path}`, group: "recent", label: t(page.label), icon: page.icon, run: () => navigate(path) });
  }

  const action = (id: string, label: string, icon: IconName, href: string, keywords: string[] = []): PaletteItem => ({
    id,
    group: "actions",
    label: t(label),
    icon,
    keywords,
    run: () => navigate(href),
  });
  items.push(
    action("add-staff", "palette.add_staff", "plus", "/staff?new=1", ["new", "create", "doctor", "front desk"]),
    action("register-device", "palette.register_device", "devices", "/devices?new=1", ["new", "desk", "camera"]),
    action("review-oldest", "palette.review_oldest", "approvals", "/approvals?open=oldest", ["pending", "second admin"]),
    action("verify-audit", "palette.verify_audit", "audit", "/audit?verify=1", ["chain", "seal", "hash"]),
    action("export-audit", "palette.export_audit", "download", "/audit?export=1", ["csv", "download"])
  );

  const density = currentTablesDensity();
  if (density) {
    const next = density === "compact" ? "comfortable" : "compact";
    items.push({
      id: "density",
      group: "actions",
      label: next === "compact" ? t("palette.density_compact") : t("palette.density_comfortable"),
      icon: "columns",
      keywords: ["density", "table", "rows", "spacing"],
      run: () => {
        setAllTablesDensity(next);
        showToast(next === "compact" ? t("palette.density_compact_done") : t("palette.density_comfortable_done"), "success");
      },
    });
  }

  items.push({ id: "shortcuts", group: "actions", label: t("keys.sheet"), icon: "menu", shortcut: "?", keywords: ["help", "keys", "hotkeys"], run: onOpenHelp });

  for (const route of APP_ROUTES) {
    items.push({
      id: `go:${route.href}`,
      group: "goto",
      label: t(route.label),
      icon: route.icon,
      shortcut: `g ${route.key}`,
      keywords: t(route.keywords).split(","),
      run: () => navigate(route.href),
    });
  }
  return items;
}

function PaletteDialog({
  onClose,
  onOpenHelp,
  platform,
}: {
  onClose: () => void;
  onOpenHelp: () => void;
  platform: Platform;
}) {
  const appNavigate = useAppNavigate();
  const { showToast } = useToast();
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const baseId = React.useId().replace(/:/g, "");
  const listId = `${baseId}-results`;

  // Focus into the field on open, and back on close to whatever had it (the
  // row a person was on, the search box they were in). Mounted only while
  // open, so it is always open here.
  const panelRef = React.useRef<HTMLDivElement>(null);
  useOverlay({ open: true, onClose, panelRef, initialFocus: () => inputRef.current });

  // Built once per opening: recent pages and the table density are read as they are at that moment.
  const items = React.useMemo(
    () => buildItems({ navigate: (href) => appNavigate(href), showToast, onOpenHelp }),
    [appNavigate, showToast, onOpenHelp]
  );

  const trimmed = query.trim();
  const { groups, flat } = React.useMemo(() => {
    const pool = trimmed ? items.filter((i) => i.group !== "recent") : items;
    const ranked = trimmed
      ? rankByQuery(pool, trimmed, (i) => [i.label, ...(i.keywords ?? [])])
      : pool;
    // Groups appear in the order of their best result, so the top match is
    // always the first option (and what Enter runs), whichever group it is in.
    const order: Group[] = [];
    const byGroup = new Map<Group, PaletteItem[]>();
    for (const item of ranked) {
      if (!byGroup.has(item.group)) {
        byGroup.set(item.group, []);
        order.push(item.group);
      }
      byGroup.get(item.group)!.push(item);
    }
    const grouped = order.map((name) => ({ name, items: byGroup.get(name)! }));
    return { groups: grouped, flat: grouped.flatMap((g) => g.items) };
  }, [items, trimmed]);

  const activeIndex = flat.length === 0 ? -1 : Math.min(active, flat.length - 1);
  const optionId = React.useCallback((index: number) => `${baseId}-option-${index}`, [baseId]);

  React.useEffect(() => {
    if (activeIndex >= 0)
      document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, optionId]);

  // Closing first puts focus back where it was; the action then runs a frame
  // later, so one that moves focus itself (into the add form) has the last word.
  const choose = (item: PaletteItem) => {
    onClose();
    requestAnimationFrame(() => item.run());
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (flat.length) setActive((activeIndex + 1) % flat.length);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (flat.length) setActive((activeIndex - 1 + flat.length) % flat.length);
        break;
      case "Enter": {
        e.preventDefault();
        if (activeIndex >= 0) choose(flat[activeIndex]);
        break;
      }
    }
  };

  return (
    <>
      <div
        aria-hidden
        className={cn(
          "scrim-in fixed inset-0",
          OVERLAY_Z.paletteScrim,
          "bg-[color-mix(in_srgb,var(--scrim)_calc(var(--scrim-modal)*100%),transparent)]"
        )}
        onMouseDown={onClose}
      />
      <div
        ref={panelRef}
        {...dialogProps({ label: t("palette.title") })}
        data-shortcuts-surface="palette"
        className={cn(
          "reveal-in fixed inset-0 flex flex-col bg-surface",
          OVERLAY_Z.palettePanel,
          "sm:inset-x-18 sm:bottom-auto sm:top-[12vh] sm:mx-auto sm:max-h-[76vh] sm:max-w-[600px]",
          "sm:rounded-panel sm:border-hair sm:border-rule sm:shadow-[0_24px_60px_-28px_rgb(26_26_26/0.45)]"
        )}
      >
        <div className="flex flex-none items-center gap-12 border-b border-rule px-18 py-14">
          <Icon name="search" size={17} className="flex-none text-dim-2" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-label={t("palette.placeholder")}
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t("palette.input")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            className="min-w-0 flex-1 bg-transparent font-sans text-input text-ink placeholder:text-dim-2 focus-visible:outline-none max-sm:-my-[11px] max-sm:min-h-44"
          />
          <LinkButton onClick={onClose} className="flex-none sm:hidden">
            {t("common.close")}
          </LinkButton>
        </div>

        <div
          id={listId}
          role="listbox"
          aria-label={t("palette.results")}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pb-8 sm:max-h-[min(440px,60vh)]"
        >
          {groups.map((group) => {
            const headingId = `${baseId}-group-${group.name}`;
            return (
              <div key={group.name} role="group" aria-labelledby={headingId} className="pt-10">
                <div
                  id={headingId}
                  className="px-10 pb-4 font-sans text-caption font-semibold text-dim-2"
                >
                  {t(GROUP_LABEL[group.name])}
                </div>
                {group.items.map((item) => {
                  const index = flat.indexOf(item);
                  const selected = index === activeIndex;
                  return (
                    <div
                      key={item.id}
                      id={optionId(index)}
                      role="option"
                      aria-selected={selected}
                      // Keeps focus in the field: a click must not blur it first.
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseMove={() => {
                        if (!selected) setActive(index);
                      }}
                      onClick={() => choose(item)}
                      className={cn(
                        "flex cursor-pointer items-center gap-12 rounded-sm px-10 py-6 text-body-s text-ink max-sm:min-h-44",
                        selected && "bg-ink-wash"
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "grid h-chip w-chip flex-none place-items-center rounded-pill border-panel",
                          selected ? "border-ink" : "border-transparent"
                        )}
                      >
                        <Icon name={item.icon} size={15} />
                      </span>
                      <span className={cn("min-w-0 flex-1 truncate", selected && "font-semibold")}>
                        {item.label}
                      </span>
                      {item.shortcut ? (
                        <span aria-hidden className="hidden flex-none sm:inline-flex">
                          <Keycaps keys={item.shortcut} platform={platform} decorative />
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        <div
          aria-hidden
          className={cn(
            "hidden flex-none flex-wrap items-center gap-x-14 gap-y-4 border-t border-rule px-18 py-10",
            "font-sans text-caption text-dim-2 [@media(hover:hover)_and_(pointer:fine)]:flex"
          )}
        >
          <span className="inline-flex items-center gap-4">
            <kbd className={KBD_CLASS}>↑</kbd>
            <kbd className={KBD_CLASS}>↓</kbd> {t("palette.move")}
          </span>
          <span className="inline-flex items-center gap-4">
            <kbd className={KBD_CLASS}>Enter</kbd> {t("palette.open")}
          </span>
          <span className="inline-flex items-center gap-4">
            <kbd className={KBD_CLASS}>Esc</kbd> {t("palette.close")}
          </span>
        </div>

        <p className="sr-only" aria-live="polite">
          {t("palette.count", { n: flat.length })}
        </p>
      </div>
    </>
  );
}
