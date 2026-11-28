import type * as React from "react";
import type { Row, Table } from "@tanstack/react-table";
import type { TableDensity } from "./useTableDensity";

/**
 * Everything the table and card layouts need from `DataTable`: the rows to
 * draw, how they are selected, virtualized, focused and clicked. The two
 * layouts draw the same rows two ways, so they share one shape.
 */
export interface RowsView<T> {
  table: Table<T>;
  rows: Row<T>[];
  visibleColumnCount: number;
  label: string;
  caption?: string;
  density: TableDensity;

  enableSelection: boolean;
  selected: ReadonlySet<string>;
  selectableCount: number;
  allShownSelected: boolean;
  toggleAllShown: () => void;
  toggleRow: (index: number, shiftKey: boolean) => void;
  headerCheckbox: React.RefObject<HTMLInputElement>;
  isRowSelectable?: (row: T) => boolean;
  rowLabel?: (row: T) => string;

  bodyRef: React.MutableRefObject<HTMLElement | null>;
  paddingTop: number;
  paddingBottom: number;
  renderedIndexes: number[];
  /** Set only when the list is virtualized: measures each rendered row. */
  measureElement?: (node: Element | null) => void;
  staggerFor: (index: number) => boolean;

  activeIndex: number;
  setActiveIndex: (index: number) => void;
  onRowKeyDown: (e: React.KeyboardEvent<HTMLElement>, index: number, row: Row<T>) => void;
  onRowClick?: (row: T) => void;
  onRowClickCapture: (e: React.MouseEvent<HTMLElement>, row: Row<T>) => void;
  rowClassName?: (row: T) => string | undefined;
  renderCard?: (row: T) => React.ReactNode;
}
