"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  functionalUpdate,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";

import { useMediaQuery } from "@/lib/use-media-query";
import { Skeleton } from "@/components/app/primitives";
import { Button } from "@/components/shadcn/button";
import { CardLayout } from "./CardLayout";
import { ColumnMenu } from "./ColumnMenu";
import type { RowsView } from "./rows-view";
import { TableLayout } from "./TableLayout";
import type { DataTableProps } from "./types";
import { useRowEntrance } from "./useRowEntrance";
import { useRowKeyboard } from "./useRowKeyboard";
import { useRowSelection } from "./useRowSelection";
import { useTableDensity } from "./useTableDensity";
import { useTableVirtualizer } from "./useTableVirtualizer";
import "./column-meta";
import { t } from "@/i18n";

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
 * (`onRowClick`), Space toggles its checkbox. A hundred rows each in the tab
 * order would make everything after the list a hundred presses away.
 *
 * SELECTION is by row id and owned by the caller (`selectedIds`), so a
 * selection can outlive a refetch, include rows not loaded yet ("all N
 * matching", see `BulkBar`), and be cleared by the page after a bulk action.
 * Shift-click selects the range from the last row clicked.
 *
 * KEYBOARD SHORTCUTS (`shortcuts`) ride on the same roving tabindex: J and K
 * move focus down and up exactly as the arrows do, X ticks the focused row,
 * Escape clears the selection, and the page adds its own row keys (E to edit).
 * They answer while focus is inside this list or, for the page's `primary`
 * list, while focus is in no list at all, so J from the top of Transactions
 * lands on the history instead of doing nothing.
 */

export type {
  DataTableColumn,
  DataTableProps,
  DataTableRowShortcut,
  DataTableShortcuts,
} from "./types";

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
  columnMenuTarget,
  toolbar,
  densityStorageKey,
  density: controlledDensity,
  enableSelection = false,
  selectedIds,
  onSelectedIdsChange,
  isRowSelectable,
  rowLabel,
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
  const [innerVisibility, setInnerVisibility] =
    React.useState<VisibilityState>(defaultColumnVisibility);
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

  const rootRef = React.useRef<HTMLDivElement>(null);

  const { selected, selectableRows, allShownSelected, toggleRow, toggleAllShown, headerCheckbox } =
    useRowSelection({ enableSelection, rows, isRowSelectable, selectedIds, onSelectedIdsChange });

  const staggerFor = useRowEntrance(rows.length, staggerKey);

  const { bodyRef, scrollEl, virtualize, virtualizer, paddingTop, paddingBottom, renderedIndexes } =
    useTableVirtualizer({ rootRef, rows, virtualizeAbove, wide, density });

  const { activeIndex, setActiveIndex, onRowKeyDown, onRowClickCapture } = useRowKeyboard({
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
  });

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

  const inPageSlot = Boolean(columnMenu && columnMenuTarget);
  const showToolbar = Boolean(toolbar) || (columnMenu && !inPageSlot);

  const columnMenuEl = columnMenu ? (
    <ColumnMenu
      table={table}
      density={density}
      onDensityChange={setStoredDensity}
      idPrefix={idPrefix}
      defaultVisibility={defaultColumnVisibility}
    />
  ) : null;

  const toolbarRow = showToolbar ? (
    <div className="mb-14 flex flex-wrap items-center justify-between gap-12">
      <div className="min-w-0">{toolbar}</div>
      {inPageSlot ? null : columnMenuEl}
    </div>
  ) : null;
  // Rendered once, whichever branch below draws the table: into the page's own slot when given.
  const slotMenu =
    inPageSlot && columnMenuTarget ? createPortal(columnMenuEl, columnMenuTarget) : null;

  if (loading) {
    return (
      <div
        ref={rootRef}
        className={className}
        aria-busy="true"
        data-shortcut-table={shortcuts ? "" : undefined}
      >
        {toolbarRow}
        {slotMenu}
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
        {slotMenu}
        {emptyState ?? null}
      </div>
    );
  }
  const view: RowsView<T> = {
    table,
    rows,
    visibleColumnCount: visibleColumns.length,
    label,
    caption,
    density,
    enableSelection,
    selected,
    selectableCount: selectableRows.length,
    allShownSelected,
    toggleAllShown,
    toggleRow,
    headerCheckbox,
    isRowSelectable,
    rowLabel,
    bodyRef,
    paddingTop,
    paddingBottom,
    renderedIndexes,
    measureElement: virtualize ? virtualizer.measureElement : undefined,
    staggerFor,
    activeIndex,
    setActiveIndex,
    onRowKeyDown,
    onRowClick,
    onRowClickCapture,
    rowClassName,
    renderCard,
  };

  return (
    <div ref={rootRef} className={className} data-shortcut-table={shortcuts ? "" : undefined}>
      {toolbarRow}
      {slotMenu}
      <div role="region" aria-label={label}>
        {wide ? <TableLayout view={view} /> : <CardLayout view={view} />}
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
