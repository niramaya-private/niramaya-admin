"use client";

import type { Row } from "@tanstack/react-table";
import { t } from "@/i18n";

// The 18px box is wrapped in a label with a 44px hit area (`.tap`), so a
// thumb can land it on a phone without the box itself growing. The label
// click forwards to the input, and `onRowClickCapture` already treats a
// label as the control's, not the row's.
export function RowCheckbox<T>({
  row,
  index,
  selected,
  isRowSelectable,
  rowLabel,
  toggleRow,
}: {
  row: Row<T>;
  index: number;
  selected: ReadonlySet<string>;
  isRowSelectable?: (row: T) => boolean;
  rowLabel?: (row: T) => string;
  toggleRow: (index: number, shiftKey: boolean) => void;
}) {
  const selectable = isRowSelectable ? isRowSelectable(row.original) : true;
  return (
    <label className="tap inline-flex">
      <input
        type="checkbox"
        aria-label={rowLabel ? t("table.select_row_named", { name: rowLabel(row.original) }) : t("table.select_row")}
        checked={selected.has(row.id)}
        disabled={!selectable}
        // `onClick`, not `onChange`: only the click carries `shiftKey`.
        onClick={(e) => toggleRow(index, e.shiftKey)}
        onChange={() => {}}
        className="h-[18px] w-[18px] accent-ink disabled:opacity-[.35]"
      />
    </label>
  );
}
