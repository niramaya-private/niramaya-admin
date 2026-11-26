"use client";

import type { Cell } from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/app/icons";
import { columnLabel } from "./column-meta";
import { renderSlot } from "./render-slot";
import { RowCheckbox } from "./RowCheckbox";
import type { RowsView } from "./rows-view";
import { t } from "@/i18n";

const HIDE_BELOW: Record<"md" | "lg" | "xl", string> = {
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
};
const STICKY_TH = cn(
  // `--app-bar-h` is the app's own sticky top bar, which exists only below
  // `lg` (see globals.css). Without the offset the header row stuck flush to
  // the top of the viewport and slid underneath that bar at tablet widths,
  // where the table is drawn but `<main>` is no longer the scrollport.
  "sticky top-[var(--app-bar-h)] z-[2] bg-surface pb-10 pt-4 align-bottom",
  "border-b border-rule",
  "whitespace-nowrap font-sans text-caption font-medium text-dim-2"
);

/** The real `<table>` layout, from `sm` up: a screen reader can move by column. */
export function TableLayout<T>({ view }: { view: RowsView<T> }) {
  const {
    table,
    rows,
    visibleColumnCount,
    label,
    caption,
    density,
    enableSelection,
    selected,
    selectableCount,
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
    measureElement,
    staggerFor,
    activeIndex,
    setActiveIndex,
    onRowKeyDown,
    onRowClick,
    onRowClickCapture,
    rowClassName,
  } = view;
  // 56px rows comfortable, 44px compact. Cells centre on the row so chips, avatars and text share a line.
  const cellPad = density === "compact" ? "h-[44px] py-2" : "h-[56px] py-4";

  const cellClass = (cell: Cell<T, unknown>) => {
    const meta = cell.column.columnDef.meta;
    return cn(
      cellPad,
      "pr-14 align-middle last:pr-0",
      !meta?.grow && "whitespace-nowrap",
      meta?.align === "right" ? "text-right" : "text-left",
      meta?.hideBelow && HIDE_BELOW[meta.hideBelow],
      meta?.grow && "w-full max-w-0",
      meta?.cellClassName
    );
  };

  return (
    <table className="w-full border-collapse text-body-s">
      <caption className="sr-only">{caption ?? label}</caption>
      <thead>
        {table.getHeaderGroups().map((group) => (
          <tr key={group.id}>
            {enableSelection ? (
              <th scope="col" className={cn(STICKY_TH, "w-[34px] pr-14")}>
                <input
                  ref={headerCheckbox}
                  type="checkbox"
                  aria-label={t("table.select_all")}
                  checked={allShownSelected}
                  onChange={toggleAllShown}
                  disabled={selectableCount === 0}
                  className="h-[18px] w-[18px] accent-ink"
                />
              </th>
            ) : null}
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
                    canSort
                      ? sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : "none"
                      : undefined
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
                        "font-sans text-caption font-medium",
                        "transition-colors duration-hover ease-out hover:text-ink",
                        sorted ? "text-ink" : "text-dim-2",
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
            <td colSpan={visibleColumnCount + (enableSelection ? 1 : 0)} />
          </tr>
        ) : null}
        {renderedIndexes.map((index) => {
          const row = rows[index];
          const staggered = staggerFor(index);
          return (
            <tr
              key={row.id}
              ref={measureElement}
              data-index={index}
              data-row-index={index}
              data-row-id={row.id}
              tabIndex={index === activeIndex ? 0 : -1}
              aria-selected={enableSelection ? selected.has(row.id) : undefined}
              onFocus={(e) => {
                if (e.target === e.currentTarget) setActiveIndex(index);
              }}
              onKeyDown={(e) => onRowKeyDown(e, index, row)}
              onClick={onRowClick ? (e) => onRowClickCapture(e, row) : undefined}
              className={cn(
                "border-b border-rule last:border-b-0",
                "focus-visible:outline-offset-[-2px]",
                "transition-colors duration-hover ease-out hover:bg-ink-wash",
                onRowClick && "cursor-pointer",
                selected.has(row.id) && "bg-ink-wash",
                staggered && "row-stagger",
                rowClassName?.(row.original)
              )}
              style={staggered ? { ["--i" as string]: index } : undefined}
            >
              {enableSelection ? (
                <td className={cn(cellPad, "w-[34px] pr-14 align-middle")}>
                  <RowCheckbox
                    row={row}
                    index={index}
                    selected={selected}
                    isRowSelectable={isRowSelectable}
                    rowLabel={rowLabel}
                    toggleRow={toggleRow}
                  />
                </td>
              ) : null}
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
            <td colSpan={visibleColumnCount + (enableSelection ? 1 : 0)} />
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}
