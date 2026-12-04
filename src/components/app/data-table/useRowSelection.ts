"use client";

import * as React from "react";
import type { Row } from "@tanstack/react-table";

const EMPTY_SET: ReadonlySet<string> = new Set();

/**
 * Row selection by id, owned by the caller (`selectedIds`), so it can outlive a
 * refetch and include rows not loaded yet. Shift-click selects the range from
 * the last row clicked.
 */
export function useRowSelection<T>({
  enableSelection,
  rows,
  isRowSelectable,
  selectedIds,
  onSelectedIdsChange,
}: {
  enableSelection: boolean;
  rows: Row<T>[];
  isRowSelectable?: (row: T) => boolean;
  selectedIds?: ReadonlySet<string>;
  onSelectedIdsChange?: (next: Set<string>) => void;
}) {
  const selected = selectedIds ?? EMPTY_SET;
  const selectableRows = React.useMemo(
    () =>
      enableSelection
        ? rows.filter((r) => (isRowSelectable ? isRowSelectable(r.original) : true))
        : [],
    [enableSelection, rows, isRowSelectable]
  );
  const selectedShown = selectableRows.filter((r) => selected.has(r.id)).length;
  const allShownSelected = selectableRows.length > 0 && selectedShown === selectableRows.length;
  const someShownSelected = selectedShown > 0 && !allShownSelected;
  const lastToggled = React.useRef<number | null>(null);

  const toggleRow = React.useCallback(
    (index: number, shiftKey: boolean) => {
      if (!onSelectedIdsChange) return;
      const row = rows[index];
      if (!row || (isRowSelectable && !isRowSelectable(row.original))) return;
      const next = new Set(selected);
      const turnOn = !selected.has(row.id);
      if (shiftKey && lastToggled.current !== null && lastToggled.current !== index) {
        const [a, b] = [Math.min(lastToggled.current, index), Math.max(lastToggled.current, index)];
        for (let i = a; i <= b; i++) {
          const r = rows[i];
          if (!r || (isRowSelectable && !isRowSelectable(r.original))) continue;
          if (turnOn) next.add(r.id);
          else next.delete(r.id);
        }
      } else if (turnOn) {
        next.add(row.id);
      } else {
        next.delete(row.id);
      }
      lastToggled.current = index;
      onSelectedIdsChange(next);
    },
    [rows, selected, onSelectedIdsChange, isRowSelectable]
  );

  const toggleAllShown = () => {
    if (!onSelectedIdsChange) return;
    const next = new Set(selected);
    if (allShownSelected) for (const r of selectableRows) next.delete(r.id);
    else for (const r of selectableRows) next.add(r.id);
    onSelectedIdsChange(next);
  };

  const headerCheckbox = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (headerCheckbox.current) headerCheckbox.current.indeterminate = someShownSelected;
  }, [someShownSelected]);

  return { selected, selectableRows, allShownSelected, toggleRow, toggleAllShown, headerCheckbox };
}
