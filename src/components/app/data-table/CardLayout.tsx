"use client";

import { columnLabel } from "./column-meta";
import { renderSlot } from "./render-slot";
import { RowCheckbox } from "./RowCheckbox";
import type { RowsView } from "./rows-view";
import { cn } from "@/lib/utils";

/**
 * Below `sm` a table either scrolls sideways behind an invisible affordance or
 * crushes every cell, so the rows become stacked cards built from the same
 * cells: each column's `meta.priority` says whether it names the card, sits on
 * its second line, or is left off the card entirely.
 */
export function CardLayout<T>({ view }: { view: RowsView<T> }) {
  const {
    rows,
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
    renderCard,
  } = view;

  return (
    <div>
      {enableSelection ? (
        <label className="mb-8 flex items-center gap-10 border-b border-rule pb-8 font-sans text-caption font-medium text-dim-2 max-sm:min-h-44">
          <input
            ref={headerCheckbox}
            type="checkbox"
            checked={allShownSelected}
            onChange={toggleAllShown}
            disabled={selectableCount === 0}
            className="h-[18px] w-[18px] accent-ink"
          />
          Select all shown
        </label>
      ) : null}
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
          const actions = cells.filter((c) => c.column.columnDef.meta?.actions);
          const top = cells.filter(
            (c) => c.column.columnDef.meta?.priority === 1 && !c.column.columnDef.meta?.actions
          );
          const second = cells.filter((c) => c.column.columnDef.meta?.priority === 2);
          const [title, ...trailing] = top.length > 0 ? top : cells.slice(0, 1);
          return (
            <div
              key={row.id}
              role="listitem"
              ref={measureElement}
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
                selected.has(row.id) && "bg-ink-wash",
                staggered && "row-stagger",
                rowClassName?.(row.original)
              )}
              style={staggered ? { ["--i" as string]: index } : undefined}
            >
              {enableSelection ? (
                <span className="pt-2">
                  <RowCheckbox
                    row={row}
                    index={index}
                    selected={selected}
                    isRowSelectable={isRowSelectable}
                    rowLabel={rowLabel}
                    toggleRow={toggleRow}
                  />
                </span>
              ) : null}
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
                          <div key={cell.id}>
                            {renderSlot(cell.column.columnDef.cell, cell.getContext())}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  {second.length > 0 ? (
                    <dl className="m-0 mt-6 flex flex-wrap gap-x-14 gap-y-4">
                      {second.map((cell) => (
                        <div key={cell.id} className="flex min-w-0 items-baseline gap-6">
                          <dt className="font-sans text-caption text-dim-2">
                            {columnLabel(cell.column.columnDef, cell.column.id)}
                          </dt>
                          <dd className="m-0 min-w-0">
                            {renderSlot(cell.column.columnDef.cell, cell.getContext())}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {actions.length > 0 ? (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-x-18">
                      {actions.map((cell) => (
                        <div key={cell.id} className="flex min-h-44 items-center">
                          {renderSlot(cell.column.columnDef.cell, cell.getContext())}
                        </div>
                      ))}
                    </div>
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
}
