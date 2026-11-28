"use client";

import * as React from "react";
import type { Row } from "@tanstack/react-table";
import { isInsideOpenPopup } from "@/lib/shortcuts";
import { useShortcuts, type ShortcutBinding } from "@/components/app/shortcuts/ShortcutProvider";
import type { DataTableShortcuts } from "./types";
import type { useTableVirtualizer } from "./useTableVirtualizer";
import { t } from "@/i18n";

/**
 * One tab stop for the whole list: a roving tabindex with arrow, Home, End,
 * Enter and Space on a focused row, plus the J, K, X, Escape and page-supplied
 * row shortcuts, which answer while focus is in this list (or, for the page's
 * `primary` list, in no list at all).
 */
export function useRowKeyboard<T>({
  rootRef,
  rows,
  virtualize,
  virtualizer,
  onRowClick,
  enableSelection,
  toggleRow,
  shortcuts,
  selected,
  onSelectedIdsChange,
}: {
  rootRef: React.RefObject<HTMLDivElement>;
  rows: Row<T>[];
  virtualize: boolean;
  virtualizer: ReturnType<typeof useTableVirtualizer<T>>["virtualizer"];
  onRowClick?: (row: T) => void;
  enableSelection: boolean;
  toggleRow: (index: number, shiftKey: boolean) => void;
  shortcuts?: DataTableShortcuts<T>;
  selected: ReadonlySet<string>;
  onSelectedIdsChange?: (next: Set<string>) => void;
}) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  React.useEffect(() => {
    if (activeIndex > rows.length - 1) setActiveIndex(Math.max(0, rows.length - 1));
  }, [rows.length, activeIndex]);

  const focusRow = React.useCallback(
    (index: number) => {
      const target = Math.max(0, Math.min(rows.length - 1, index));
      setActiveIndex(target);
      if (virtualize) virtualizer.scrollToIndex(target, { align: "auto" });
      let attempts = 0;
      const tryFocus = () => {
        const el = rootRef.current?.querySelector<HTMLElement>(`[data-row-index="${target}"]`);
        if (el) el.focus({ preventScroll: !virtualize ? false : true });
        else if (attempts++ < 5) requestAnimationFrame(tryFocus);
      };
      requestAnimationFrame(tryFocus);
    },
    [rootRef, rows.length, virtualize, virtualizer]
  );

  const onRowKeyDown = (e: React.KeyboardEvent<HTMLElement>, index: number, row: Row<T>) => {
    if (e.target !== e.currentTarget) return;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        focusRow(index + 1);
        break;
      case "ArrowUp":
        e.preventDefault();
        focusRow(index - 1);
        break;
      case "Home":
        e.preventDefault();
        focusRow(0);
        break;
      case "End":
        e.preventDefault();
        focusRow(rows.length - 1);
        break;
      case "Enter":
        if (onRowClick) {
          e.preventDefault();
          onRowClick(row.original);
        }
        break;
      case " ":
        if (enableSelection) {
          e.preventDefault();
          toggleRow(index, e.shiftKey);
        }
        break;
    }
  };

  const onRowClickCapture = (e: React.MouseEvent<HTMLElement>, row: Row<T>) => {
    if (!onRowClick) return;
    // A click on a control inside the row is that control's, not the row's.
    const interactive = (e.target as HTMLElement).closest("a,button,input,select,textarea,label");
    if (interactive && e.currentTarget.contains(interactive)) return;
    onRowClick(row.original);
  };

  // ── keyboard shortcuts ───────────────────────────────────────────────────
  const shortcutGroup = shortcuts?.group ?? t("table.group");

  /** The row focus is on (or inside, such as its category button), or null. */
  const focusedRowIndex = (): number | null => {
    const root = rootRef.current;
    const focused = document.activeElement;
    if (!root || !focused || !root.contains(focused)) return null;
    const rowEl = focused.closest<HTMLElement>("[data-row-index]");
    if (!rowEl || !root.contains(rowEl)) return null;
    const index = Number(rowEl.dataset.rowIndex);
    return Number.isInteger(index) && rows[index] ? index : null;
  };

  const ownsKeys = (): boolean => {
    const root = rootRef.current;
    if (!root) return false;
    const focused = document.activeElement;
    if (focused && root.contains(focused)) return true;
    return Boolean(shortcuts?.primary) && !focused?.closest("[data-shortcut-table]");
  };

  const onFocusedRow = (run: (index: number, element: HTMLElement) => void | boolean) => () => {
    const index = focusedRowIndex();
    const element =
      index === null
        ? null
        : rootRef.current?.querySelector<HTMLElement>(`[data-row-index="${index}"]`);
    if (index === null || !element) return false;
    return run(index, element);
  };

  const step = (delta: number) => () => {
    if (rows.length === 0) return false;
    const index = focusedRowIndex();
    // From outside the list, the first press lands on the row it last had
    // (the first row, on a fresh page) rather than skipping past it.
    focusRow(index === null ? activeIndex : index + delta);
  };

  useShortcuts([
    {
      keys: "j",
      handler: step(1),
      description: t("table.next_row"),
      group: shortcutGroup,
      enabled: Boolean(shortcuts),
      when: ownsKeys,
      allowRepeat: true,
    },
    {
      keys: "k",
      handler: step(-1),
      description: t("table.prev_row"),
      group: shortcutGroup,
      enabled: Boolean(shortcuts),
      when: ownsKeys,
      allowRepeat: true,
    },
    {
      keys: "x",
      handler: onFocusedRow((index) => toggleRow(index, false)),
      description: t("table.select_toggle"),
      group: shortcutGroup,
      enabled: Boolean(shortcuts) && enableSelection,
      when: ownsKeys,
    },
    {
      keys: "escape",
      handler: () => onSelectedIdsChange?.(new Set()),
      description: t("table.clear_selection"),
      group: shortcutGroup,
      enabled: Boolean(shortcuts) && enableSelection,
      when: () => ownsKeys() && selected.size > 0 && !isInsideOpenPopup(document.activeElement),
    },
    ...(shortcuts?.actions ?? []).map<ShortcutBinding>((action) => ({
      keys: action.keys,
      handler: onFocusedRow((index, element) => action.run(rows[index].original, element)),
      description: action.description,
      group: shortcutGroup,
      when: ownsKeys,
    })),
  ]);

  return { activeIndex, setActiveIndex, onRowKeyDown, onRowClickCapture };
}
