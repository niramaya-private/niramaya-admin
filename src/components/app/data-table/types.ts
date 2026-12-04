import type * as React from "react";
import type { ColumnDef, SortingState, VisibilityState } from "@tanstack/react-table";
import type { TableDensity } from "./useTableDensity";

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
  /**
   * Draw the View menu inside this element (a slot in the page's own toolbar) instead of in a row
   * of its own above the table, so filters and View share one line.
   */
  columnMenuTarget?: HTMLElement | null;
  /** Anything to sit at the left of the toolbar row (a count, a filter toggle). */
  toolbar?: React.ReactNode;

  /** Remembers density in this browser under this key. */
  densityStorageKey?: string;
  /** Controlled density; overrides the stored one. */
  density?: TableDensity;

  enableSelection?: boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectedIdsChange?: (next: Set<string>) => void;
  isRowSelectable?: (row: T) => boolean;
  /** Names a row for its checkbox: "Select Swiggy, 4 Sept". */
  rowLabel?: (row: T) => string;

  /** Enter on a focused row, or a click on the row outside any control. */
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  /** J/K/X/Escape plus page row keys; see the header comment. */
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
