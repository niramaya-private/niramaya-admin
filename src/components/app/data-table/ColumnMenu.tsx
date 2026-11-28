"use client";

import type { Table, VisibilityState } from "@tanstack/react-table";

import { Segmented } from "@/components/app/form";
import { LinkButton } from "@/components/app/link-button";
import { cn } from "@/lib/utils";
import { MENU_CAPTION } from "@/lib/overlay-styles";
import { MenuCheck, Popover } from "./Popover";
import type { TableDensity } from "./useTableDensity";
import { columnLabel } from "./column-meta";
import { t } from "@/i18n";

/**
 * Which columns show, and how tightly the rows sit. A column marked
 * `enableHiding: false` (the one that names the row) is listed but cannot
 * be switched off, so the table can never be emptied into nothing.
 *
 * The badge counts columns that differ from the table's DEFAULT view, not columns that are
 * hidden: a column that ships hidden (Transactions' Source) is the normal state, and counting it
 * made a fresh page look as if a filter were already applied.
 */
export function ColumnMenu<T>({
  table,
  density,
  onDensityChange,
  idPrefix,
  defaultVisibility,
}: {
  table: Table<T>;
  density: TableDensity;
  onDensityChange: (next: TableDensity) => void;
  idPrefix: string;
  /** Columns the table starts without (`{ source: false }`). Anything absent starts shown. */
  defaultVisibility?: VisibilityState;
}) {
  const columns = table.getAllLeafColumns();
  const changed = columns.filter(
    (c) => c.getIsVisible() !== (defaultVisibility?.[c.id] !== false)
  ).length;
  return (
    // The badge counts COLUMNS, so the accessible name says so: a bare number next to the
    // toolbar's "Showing 2 of 2" would read as a statement about the ROWS.
    <Popover
      label={t("table.view")}
      icon="columns"
      heading={t("table.columns")}
      badge={changed > 0 ? `${changed}` : undefined}
      buttonLabel={
        changed > 0
          ? t("table.view_changed", { n: changed })
          : t("table.view")
      }
      align="right"
      panelClassName="sm:w-[280px]"
    >
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {columns.map((column) => (
          <li key={column.id}>
            <MenuCheck
              id={`${idPrefix}-col-${column.id}`}
              checked={column.getIsVisible()}
              disabled={!column.getCanHide()}
              onChange={(checked) => column.toggleVisibility(checked)}
            >
              {columnLabel(column.columnDef, column.id)}
            </MenuCheck>
          </li>
        ))}
      </ul>
      {changed > 0 ? (
        <div className="px-10 pt-8">
          <LinkButton
            onClick={() =>
              table.setColumnVisibility(
                Object.fromEntries(columns.map((c) => [c.id, defaultVisibility?.[c.id] !== false]))
              )
            }
          >
            Back to the default columns
          </LinkButton>
        </div>
      ) : null}
      <p className={cn(MENU_CAPTION, "mt-8 border-t border-rule pt-12")}>{t("table.density")}</p>
      <div className="px-10 pb-6">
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
      </div>
    </Popover>
  );
}
