import type { ColumnDef, RowData } from "@tanstack/react-table";

/**
 * What a column tells `DataTable` about how to lay itself out. Set on a
 * column definition as `meta: { … }`.
 */
export interface DataTableColumnMeta {
  /** Text alignment in both the header and the cells. Money is "right". */
  align?: "left" | "right";
  /**
   * The stacked-card layout below `sm`:
   *  1 · on the card's top line (the first one names the card, the rest sit
   *      at its right, which is where an amount belongs)
   *  2 · on the card's small second line, each prefixed with its label
   *  3 · not on the card at all (default)
   */
  priority?: 1 | 2 | 3;
  /**
   * The cell holds a row action (Edit, Delete). In the table it is a column like any other; on
   * the card it leaves the top line and joins a row of its own at the bottom, each action in a
   * 44px band. Stacked in the card's right-hand column they sat 20px apart, so their 44px
   * hit areas overlapped and an "Edit" tap could land on the "Delete" button under it.
   */
  actions?: boolean;
  /** Plain-text column name for the column menu and card labels, when the
   * header is not a plain string. */
  label?: string;
  /** Hide the column in the TABLE layout below this breakpoint, so a wide
   * table still fits between `sm` and wherever it has room. */
  hideBelow?: "md" | "lg" | "xl";
  /**
   * This column takes whatever width is left and truncates its text inside
   * it, instead of widening the table. Without one, a long merchant name's
   * min-content width pushes an auto-layout table past its panel (at `xl` the
   * list column is only 7/12 of the page) and under whatever sits beside it.
   * Give it to the one column that names the row.
   */
  grow?: boolean;
  headerClassName?: string;
  cellClassName?: string;
}

declare module "@tanstack/react-table" {
  // Declaration merging needs the exact generic signature (hence the unused
  // TData/TValue) and an interface (hence "no members of its own").
  interface ColumnMeta<TData extends RowData, TValue> extends DataTableColumnMeta {}
}

export function columnLabel<T>(def: ColumnDef<T, unknown>, fallback: string): string {
  if (def.meta?.label) return def.meta.label;
  if (typeof def.header === "string") return def.header;
  return fallback;
}
