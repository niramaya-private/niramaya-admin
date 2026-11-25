"use client";

import type { Table } from "@tanstack/react-table";

import { Segmented } from "@/components/app/form";
import { SectionLabel } from "@/components/app/primitives";
import { t } from "@/i18n";
import { Popover } from "./Popover";
import type { TableDensity } from "./useTableDensity";
import { columnLabel } from "./column-meta";

/**
 * Which columns show, and how tightly the rows sit. A column marked
 * `enableHiding: false` (the one that names the row) is listed but cannot
 * be switched off, so the table can never be emptied into nothing.
 */
export function ColumnMenu<T>({
  table,
  density,
  onDensityChange,
  idPrefix,
}: {
  table: Table<T>;
  density: TableDensity;
  onDensityChange: (next: TableDensity) => void;
  idPrefix: string;
}) {
  const columns = table.getAllLeafColumns();
  const hidden = columns.filter((c) => !c.getIsVisible()).length;
  return (
    // "2 hidden" sat a few pixels from the toolbar's "Showing 2 of 2" and read
    // as a contradiction about the ROWS. The badge counts columns, so it says
    // so.
    <Popover
      label={t("table.view")}
      icon="menu"
      badge={hidden > 0 ? t("table.hidden_columns", { n: hidden }) : undefined}
      align="right"
    >
      <SectionLabel className="mb-10">{t("table.columns")}</SectionLabel>
      <ul className="m-0 flex list-none flex-col gap-8 p-0">
        {columns.map((column) => {
          const id = `${idPrefix}-col-${column.id}`;
          return (
            <li key={column.id} className="flex items-center gap-10">
              <input
                id={id}
                type="checkbox"
                checked={column.getIsVisible()}
                disabled={!column.getCanHide()}
                onChange={column.getToggleVisibilityHandler()}
                className="h-[18px] w-[18px] accent-ink disabled:opacity-[.55]"
              />
              <label htmlFor={id} className="select-none text-body-s text-ink">
                {columnLabel(column.columnDef, column.id)}
              </label>
            </li>
          );
        })}
      </ul>
      <SectionLabel className="mb-10 mt-14 border-t border-rule pt-12">{t("table.density")}</SectionLabel>
      <Segmented
        name={`${idPrefix}-density`}
        ariaLabel={t("table.density")}
        value={density}
        onChange={onDensityChange}
        options={[
          { value: "comfortable", label: t("table.comfortable") },
          { value: "compact", label: t("table.compact") },
        ]}
      />
    </Popover>
  );
}
