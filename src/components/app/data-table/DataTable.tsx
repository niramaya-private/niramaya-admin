"use client";

import * as React from "react";
import {
  functionalUpdate,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type Cell,
  type ColumnDef,
  type Row,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";

import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/lib/use-media-query";
import { Icon } from "@/components/app/icons";
import { Skeleton, useStaggerCutoff } from "@/components/app/primitives";
import { useShortcuts, type ShortcutBinding } from "@/components/app/shortcuts/ShortcutProvider";
import { Button } from "@/components/shadcn/button";
import { t } from "@/i18n";
import { ColumnMenu } from "./ColumnMenu";
import { columnLabel } from "./column-meta";
import { useTableDensity, type TableDensity } from "./useTableDensity";
import "./column-meta";

/**
 * Sorted · DataTable
 *
 * One list component for every screen that is really a table: headless
 * TanStack Table underneath, the house furniture on top.
 *
 * TWO LAYOUTS, NOT ONE SQUEEZED. From `sm` up it is a real `<table>` (so a
 * screen reader can move by column and a sighted person can scan a money
 * column down its right edge). Below `sm` a six-column table either scrolls
 * sideways behind an invisible affordance or crushes every cell, so it
 * becomes stacked cards instead, built from the same cells: each column's
 * `meta.priority` says whether it names the card, sits on its second line,
 * or is left off the card entirely.
 *
 * THE HEADER STICKS TO `<main>`. `ProtectedLayout`'s `<main>` is the only
 * thing that scrolls, so the header cells are `position: sticky` against it.
 * That only works if nothing between them is a scroll container, which is
 * why this table does NOT sit in an `overflow-x: auto` wrapper (that would
 * silently make the wrapper the sticky ancestor, which never scrolls
 * vertically, and the header would never stick). Wide tables fit instead by
 * dropping less important columns at narrower widths (`meta.hideBelow`).
 *
 * VIRTUALIZED PAST 100 ROWS, AGAINST THE SAME `<main>`. Only the rows in
 * view (plus overscan) are in the DOM, with spacer rows holding the scroll
 * height. `scrollMargin` is the list's own offset inside `<main>`, re-measured
 * when the page above it changes height.
 *
 * ONE TAB STOP FOR THE WHOLE LIST. Rows use a roving tabindex: Tab lands on
 * the list once, arrows move between rows, Home/End jump, Enter opens a row
 * (`onRowClick`). A hundred rows each in the tab
 * order would make everything after the list a hundred presses away.
 *
 * KEYBOARD SHORTCUTS (`shortcuts`) ride on the same roving tabindex: J and K
 * move focus down and up exactly as the arrows do, and the page adds its own
 * row keys (O to open).
 * They answer while focus is inside this list or, for the page's `primary`
 * list, while focus is in no list at all, so J from the top of a page
 * lands on its list instead of doing nothing.
 */

// A column list mixes value types (a string column beside a number column),
// which `ColumnDef<T, unknown>` cannot hold: TanStack's own docs use `any` here.
export type DataTableColumn<T> = ColumnDef<T, any>;

export interface DataTableRowShortcut<T> {
  keys: string;
  description: string;
  /** Runs on the focused row. Return `false` when it does not apply, so the key falls through. */
  run: (row: T, element: HTMLElement) => void | boolean;
}

export interface DataTableShortcuts<T> {
  /** The heading these keys are listed under in the `?` overlay. */
  group: string;
  /** The list J and K reach when focus is in no list at all. One per page. */
  primary?: boolean;
  actions?: DataTableRowShortcut<T>[];
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  /** Accessible name for the list region, and its caption. */
  label: string;
  /** A longer caption for screen readers; defaults to `label`. */
  caption?: string;

  /** "client" sorts the loaded rows itself; "server" hands sorting to the caller. */
  mode?: "client" | "server";
  /** Controlled sort. Required in server mode. Single column only. */
  sorting?: SortingState;
  onSortingChange?: (next: SortingState) => void;
  /** Uncontrolled starting sort (client mode). */
  defaultSorting?: SortingState;

  /** Controlled column visibility (e.g. from the URL's `cols`). */
  columnVisibility?: VisibilityState;
  onColumnVisibilityChange?: (next: VisibilityState) => void;
  defaultColumnVisibility?: VisibilityState;
  /** Show the "View" menu (columns + density) above the table. */
  columnMenu?: boolean;
  /** Anything to sit at the left of the toolbar row (a count, a filter toggle). */
  toolbar?: React.ReactNode;

  /** Remembers density in this browser under this key. */
  densityStorageKey?: string;
  /** Controlled density; overrides the stored one. */
  density?: TableDensity;

  /** Enter on a focused row, or a click on the row outside any control. */
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  /** J and K plus page row keys; see the header comment. */
  shortcuts?: DataTableShortcuts<T>;

  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  loadMoreLabel?: string;
  /** Also load the next page when the end of the list scrolls into view. */
  autoLoadMore?: boolean;

  /** Skeleton rows instead of data. */
  loading?: boolean;
  /** Rendered instead of the table when there are no rows. */
  emptyState?: React.ReactNode;

  /** Replaces the default card for the stacked layout below `sm`. */
  renderCard?: (row: T) => React.ReactNode;

  /** A new key gives the list a fresh entrance stagger (a new filter). */
  staggerKey?: string;
  /** Rows above this count are virtualized. */
  virtualizeAbove?: number;
  className?: string;
}

const HIDE_BELOW: Record<"md" | "lg" | "xl", string> = {
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
};

const ROW_ESTIMATE: Record<TableDensity, number> = { comfortable: 49, compact: 37 };
const CARD_ESTIMATE = 72;
/** Long enough for the capped stagger (12 steps × 24ms + 190ms) to finish. */
const ENTRANCE_MS = 520;

export function DataTable<T>({
  data,
  columns,
  getRowId,
  label,
  caption,
  mode = "client",
  sorting: controlledSorting,
  onSortingChange,
  defaultSorting = [],
  columnVisibility: controlledVisibility,
  onColumnVisibilityChange,
  defaultColumnVisibility = {},
  columnMenu = false,
  toolbar,
  densityStorageKey,
  density: controlledDensity,
  onRowClick,
  rowClassName,
  shortcuts,
  hasMore = false,
  onLoadMore,
  loadingMore = false,
  loadMoreLabel,
  autoLoadMore = false,
  loading = false,
  emptyState,
  renderCard,
  staggerKey,
  virtualizeAbove = 100,
  className,
}: DataTableProps<T>) {
  const idPrefix = React.useId().replace(/:/g, "");
  const wide = useMediaQuery("(min-width: 640px)");

  const [storedDensity, setStoredDensity] = useTableDensity(densityStorageKey);
  const density = controlledDensity ?? storedDensity;

  const [innerSorting, setInnerSorting] = React.useState<SortingState>(defaultSorting);
  const sorting = controlledSorting ?? innerSorting;
  const [innerVisibility, setInnerVisibility] = React.useState<VisibilityState>(defaultColumnVisibility);
  const columnVisibility = controlledVisibility ?? innerVisibility;

  const table = useReactTable<T>({
    data,
    columns,
    getRowId: (row) => getRowId(row),
    state: { sorting, columnVisibility },
    onSortingChange: (updater) => {
      const next = functionalUpdate(updater, sorting);
      if (controlledSorting === undefined) setInnerSorting(next);
      onSortingChange?.(next);
    },
    onColumnVisibilityChange: (updater) => {
      const next = functionalUpdate(updater, columnVisibility);
      if (controlledVisibility === undefined) setInnerVisibility(next);
      onColumnVisibilityChange?.(next);
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: mode === "client" ? getSortedRowModel() : undefined,
    manualSorting: mode === "server",
    enableMultiSort: false,
    // On the server there is always an order (date, newest first), so a
    // third click has nothing honest to go back to. Locally it returns the
    // rows to the order they arrived in.
    enableSortingRemoval: mode === "client",
  });

  const rows = table.getRowModel().rows;
  const visibleColumns = table.getVisibleLeafColumns();

  // ── entrance ─────────────────────────────────────────────────────────────
  // The stagger belongs to the first paint of a list only. `useStaggerCutoff`
  // keeps appended pages out of it; `entered` also keeps it off rows that
  // REmount later, which a virtualized list does constantly as it scrolls.
  const staggerCutoff = useStaggerCutoff(rows.length, staggerKey);
  const entered = React.useRef(false);
  React.useEffect(() => {
    entered.current = false;
  }, [staggerKey]);
  React.useEffect(() => {
    if (rows.length === 0 || entered.current) return;
    const timer = setTimeout(() => {
      entered.current = true;
    }, ENTRANCE_MS);
    return () => clearTimeout(timer);
  }, [rows.length, staggerKey]);
  const staggerFor = (index: number) => !entered.current && index < staggerCutoff;

  // ── virtualization ───────────────────────────────────────────────────────
  const rootRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLElement | null>(null);
  const [scrollEl, setScrollEl] = React.useState<HTMLElement | null>(null);
  const [scrollMargin, setScrollMargin] = React.useState(0);
  const virtualize = rows.length > virtualizeAbove;

  // WHICH ELEMENT ACTUALLY SCROLLS depends on the width. The shell only makes
  // `<main>` a scroller from `lg` up; below that the document scrolls and
  // `<main>` is a plain block (see ProtectedLayout). Handing the virtualizer a
  // `<main>` that does not scroll left it measuring a container whose
  // scrollTop is always 0, so on a phone the rows it chose to render had
  // nothing to do with what was on screen. The computed overflow is the
  // question rather than a hardcoded breakpoint; `matchMedia` is only the cue
  // to ask it again.
  React.useLayoutEffect(() => {
    const pick = () => {
      const main = rootRef.current?.closest("main") as HTMLElement | null;
      if (main && window.getComputedStyle(main).overflowY !== "visible") return main;
      return document.scrollingElement as HTMLElement | null;
    };
    setScrollEl(pick());
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setScrollEl(pick());
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  React.useLayoutEffect(() => {
    if (!virtualize || !scrollEl) return;
    const measure = () => {
      const body = bodyRef.current;
      if (!body) return;
      const offset = body.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top + scrollEl.scrollTop;
      setScrollMargin((prev) => (Math.abs(prev - offset) < 1 ? prev : offset));
    };
    measure();
    // Anything above the list changing height (a panel expanding, a notice
    // appearing) moves the list's start; the page's own content box is what
    // grows when that happens.
    const observer = new ResizeObserver(measure);
    for (const child of Array.from(scrollEl.children)) observer.observe(child);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [virtualize, scrollEl, wide]);

  const virtualizer = useVirtualizer({
    count: virtualize ? rows.length : 0,
    getScrollElement: () => scrollEl,
    estimateSize: () => (wide ? ROW_ESTIMATE[density] : CARD_ESTIMATE),
    overscan: 8,
    scrollMargin,
    getItemKey: (index) => rows[index]?.id ?? index,
  });
  const virtualItems = virtualize ? virtualizer.getVirtualItems() : [];
  const paddingTop = virtualize && virtualItems.length > 0 ? virtualItems[0].start - scrollMargin : 0;
  const paddingBottom =
    virtualize && virtualItems.length > 0
      ? virtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end
      : 0;
  const renderedIndexes = virtualize ? virtualItems.map((v) => v.index) : rows.map((_, i) => i);

  // ── keyboard ─────────────────────────────────────────────────────────────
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
    [rows.length, virtualize, virtualizer]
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
    const element = index === null ? null : rootRef.current?.querySelector<HTMLElement>(`[data-row-index="${index}"]`);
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
    ...(shortcuts?.actions ?? []).map<ShortcutBinding>((action) => ({
      keys: action.keys,
      handler: onFocusedRow((index, element) => action.run(rows[index].original, element)),
      description: action.description,
      group: shortcutGroup,
      when: ownsKeys,
    })),
  ]);

  // ── load more────────────────────────────────────────────────────────────
  const sentinelRef = React.useRef<HTMLDivElement>(null);
  const loadMoreRef = React.useRef(onLoadMore);
  loadMoreRef.current = onLoadMore;
  React.useEffect(() => {
    if (!autoLoadMore || !hasMore || loadingMore || !sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMoreRef.current?.();
      },
      { root: scrollEl, rootMargin: "400px 0px" }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [autoLoadMore, hasMore, loadingMore, scrollEl]);

  // ── render ───────────────────────────────────────────────────────────────
  const cellPad = density === "compact" ? "py-6" : "py-12";
  const showToolbar = Boolean(toolbar) || columnMenu;

  const toolbarRow = showToolbar ? (
    <div className="mb-14 flex flex-wrap items-center justify-between gap-12">
      <div className="min-w-0">{toolbar}</div>
      {columnMenu ? (
        <ColumnMenu
          table={table}
          density={density}
          onDensityChange={setStoredDensity}
          idPrefix={idPrefix}
        />
      ) : null}
    </div>
  ) : null;

  if (loading) {
    return (
      <div ref={rootRef} className={className} aria-busy="true" data-shortcut-table={shortcuts ? "" : undefined}>
        {toolbarRow}
        <div className="flex flex-col gap-12">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[22px] w-full rounded-sm opacity-40" />
          ))}
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div ref={rootRef} className={className} data-shortcut-table={shortcuts ? "" : undefined}>
        {toolbarRow}
        {emptyState ?? null}
      </div>
    );
  }

  const cellClass = (cell: Cell<T, unknown>) => {
    const meta = cell.column.columnDef.meta;
    return cn(
      cellPad,
      "pr-14 align-middle last:pr-0",
      meta?.align === "right" ? "text-right" : "text-left",
      meta?.hideBelow && HIDE_BELOW[meta.hideBelow],
      meta?.grow ? "w-full max-w-0 overflow-hidden" : "whitespace-nowrap",
      meta?.cellClassName
    );
  };

  const tableLayout = (
    <table className="w-full border-collapse text-body-s">
      <caption className="sr-only">{caption ?? label}</caption>
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {group.headers.map((header) => {
              const meta = header.column.columnDef.meta;
              const canSort = header.column.getCanSort();
              const sorted = header.column.getIsSorted();
              const right = meta?.align === "right";
              const text = columnLabel(header.column.columnDef, header.column.id);
              return (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={
                    canSort ? (sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none") : undefined
                  }
                  className={cn(
                    STICKY_TH,
                    "pr-14 last:pr-0",
                    right ? "text-right" : "text-left",
                    meta?.hideBelow && HIDE_BELOW[meta.hideBelow],
                    meta?.grow && "w-full",
                    meta?.headerClassName
                  )}
                >
                  {header.isPlaceholder ? null : canSort ? (
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      title={t("table.sort_by", { column: text })}
                      className={cn(
                        "inline-flex items-center gap-4 rounded-xs bg-transparent p-0",
                        "font-num text-label font-medium uppercase tracking-label",
                        "transition-colors duration-hover ease-out hover:text-ink",
                        sorted ? "text-ink" : "text-dim",
                        right && "flex-row-reverse"
                      )}
                    >
                      {renderSlot(header.column.columnDef.header, header.getContext())}
                      <Icon
                        name="chevronDown"
                        size={11}
                        className={cn(
                          "transition-transform duration-hover ease-out",
                          sorted === "asc" && "rotate-180",
                          !sorted && "opacity-0"
                        )}
                      />
                    </button>
                  ) : (
                    renderSlot(header.column.columnDef.header, header.getContext())
                  )}
                </th>
              );
            })}
          </tr>
        ))}
      </thead>
      <tbody
        ref={(el) => {
          bodyRef.current = el;
        }}
        data-stagger
      >
        {paddingTop > 0 ? (
          <tr aria-hidden style={{ height: paddingTop }}>
            <td colSpan={visibleColumns.length} />
          </tr>
        ) : null}
        {renderedIndexes.map((index) => {
          const row = rows[index];
          const staggered = staggerFor(index);
          return (
            <tr
              key={row.id}
              ref={virtualize ? virtualizer.measureElement : undefined}
              data-index={index}
              data-row-index={index}
              data-row-id={row.id}
              tabIndex={index === activeIndex ? 0 : -1}
              onFocus={(e) => {
                if (e.target === e.currentTarget) setActiveIndex(index);
              }}
              onKeyDown={(e) => onRowKeyDown(e, index, row)}
              onClick={onRowClick ? (e) => onRowClickCapture(e, row) : undefined}
              className={cn(
                "border-b border-rule last:border-b-0",
                "focus-visible:outline-offset-[-2px]",
                onRowClick && "cursor-pointer transition-colors duration-hover ease-out hover:bg-ink-wash",
                staggered && "row-stagger",
                rowClassName?.(row.original)
              )}
              style={staggered ? { ["--i" as string]: index } : undefined}
            >
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id} className={cellClass(cell)}>
                  {renderSlot(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          );
        })}
        {paddingBottom > 0 ? (
          <tr aria-hidden style={{ height: paddingBottom }}>
            <td colSpan={visibleColumns.length} />
          </tr>
        ) : null}
      </tbody>
    </table>
  );

  const cardLayout = (
    <div>
      <div
        role="list"
        ref={(el) => {
          bodyRef.current = el;
        }}
        data-stagger
      >
        {paddingTop > 0 ? <div aria-hidden style={{ height: paddingTop }} /> : null}
        {renderedIndexes.map((index) => {
          const row = rows[index];
          const staggered = staggerFor(index);
          const cells = row.getVisibleCells();
          const top = cells.filter((c) => c.column.columnDef.meta?.priority === 1);
          const second = cells.filter((c) => c.column.columnDef.meta?.priority === 2);
          const [title, ...trailing] = top.length > 0 ? top : cells.slice(0, 1);
          return (
            <div
              key={row.id}
              role="listitem"
              ref={virtualize ? virtualizer.measureElement : undefined}
              data-index={index}
              data-row-index={index}
              data-row-id={row.id}
              tabIndex={index === activeIndex ? 0 : -1}
              onFocus={(e) => {
                if (e.target === e.currentTarget) setActiveIndex(index);
              }}
              onKeyDown={(e) => onRowKeyDown(e, index, row)}
              onClick={onRowClick ? (e) => onRowClickCapture(e, row) : undefined}
              className={cn(
                "flex items-start gap-12 border-b border-rule last:border-b-0",
                density === "compact" ? "py-8" : "py-12",
                onRowClick && "cursor-pointer",
                staggered && "row-stagger",
                rowClassName?.(row.original)
              )}
              style={staggered ? { ["--i" as string]: index } : undefined}
            >
              {renderCard ? (
                <div className="min-w-0 flex-1">{renderCard(row.original)}</div>
              ) : (
                <div className="min-w-0 flex-1 text-body-s">
                  <div className="flex items-start justify-between gap-12">
                    <div className="min-w-0">
                      {title ? renderSlot(title.column.columnDef.cell, title.getContext()) : null}
                    </div>
                    {trailing.length > 0 ? (
                      <div className="flex flex-none flex-col items-end gap-2 text-right">
                        {trailing.map((cell) => (
                          <div key={cell.id}>{renderSlot(cell.column.columnDef.cell, cell.getContext())}</div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  {second.length > 0 ? (
                    <dl className="m-0 mt-6 flex flex-wrap gap-x-14 gap-y-4">
                      {second.map((cell) => (
                        <div key={cell.id} className="flex min-w-0 items-baseline gap-6">
                          <dt className="font-num text-micro uppercase tracking-micro text-dim">
                            {columnLabel(cell.column.columnDef, cell.column.id)}
                          </dt>
                          <dd className="m-0 min-w-0">{renderSlot(cell.column.columnDef.cell, cell.getContext())}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
        {paddingBottom > 0 ? <div aria-hidden style={{ height: paddingBottom }} /> : null}
      </div>
    </div>
  );

  return (
    <div ref={rootRef} className={className} data-shortcut-table={shortcuts ? "" : undefined}>
      {toolbarRow}
      <div role="region" aria-label={label}>
        {wide ? tableLayout : cardLayout}
      </div>
      {hasMore && onLoadMore ? (
        <div ref={sentinelRef} className="mt-14 flex justify-center">
          <Button size="sm" variant="ghost" busy={loadingMore} onClick={() => onLoadMore()}>
            {loadingMore ? t("common.loading") : (loadMoreLabel ?? t("common.load_more"))}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Renders a column's `header` or `cell`.
 *
 * NOT `flexRender`. TanStack's helper mounts a function slot as a React
 * COMPONENT, so its identity is the component type: a page that builds its
 * column list inline (a new arrow function on every render) unmounted and
 * remounted every cell on every render. Controls inside a cell lost focus
 * mid-choice, and a button was never still long enough to be clicked
 * reliably. Calling the slot as a plain function keeps the DOM stable
 * whatever the caller does with identity. The cost: a cell renderer must not
 * call hooks itself (render a component from it if one needs state).
 */
function renderSlot<P>(slot: unknown, props: P): React.ReactNode {
  if (typeof slot === "function") return (slot as (p: P) => React.ReactNode)(props);
  return (slot ?? null) as React.ReactNode;
}

const STICKY_TH = cn(
  // `--app-bar-h` is the app's own sticky top bar, which exists only below
  // `lg` (see globals.css). Without the offset the header row stuck flush to
  // the top of the viewport and slid underneath that bar at tablet widths,
  // where the table is drawn but `<main>` is no longer the scrollport.
  "sticky top-[var(--app-bar-h)] z-[2] whitespace-nowrap bg-surface pb-8 pt-8 align-bottom",
  "border-b border-rule",
  "font-num text-label font-medium uppercase tracking-label text-dim"
);
