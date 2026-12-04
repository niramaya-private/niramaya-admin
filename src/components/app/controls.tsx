"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Popover } from "@/components/app/data-table/Popover";
import { t } from "@/i18n";

/** A strip of pill tabs with an optional count, for a closed set of views of one list. */
export function Tabs({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: string; label: string; count?: number | string }[];
  value: string;
  onChange: (id: string) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto rounded-pill border-hair border-line bg-surface p-2">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            "inline-flex flex-none items-center gap-8 whitespace-nowrap rounded-pill px-18 py-8 text-body-s transition-colors duration-hover ease-out",
            value === tab.id ? "bg-ink text-bg" : "text-dim-2 hover:text-ink"
          )}
        >
          {tab.label}
          {tab.count !== undefined ? (
            <span className={cn("rounded-pill px-6 py-2 font-num text-micro leading-none", value === tab.id ? "bg-bucket-guiltfree text-ink" : "bg-ink-wash text-ink")}>{tab.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** An on/off switch drawn as a pill with a knob. A real button with `role="switch"`. */
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-[26px] w-[46px] flex-none rounded-pill border-hair transition-colors duration-hover ease-out disabled:cursor-default disabled:opacity-[.55]",
        on ? "border-ink bg-ink" : "border-line bg-ink-wash"
      )}
    >
      <span className={cn("absolute top-[2px] h-[20px] w-[20px] rounded-pill transition-[left] duration-hover ease-out", on ? "left-[22px] bg-bg" : "left-[2px] bg-dim-2")} />
    </button>
  );
}

/** The row filters sit on: selects, search boxes and the like, wrapping on a narrow screen. */
export function FilterRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mb-18 flex flex-wrap items-center gap-12", className)}>{children}</div>;
}

/** Previous and next for a list the server pages by offset. */
export function Pager({ offset, page, total, onPage, note }: { offset: number; page: number; total: number; onPage: (offset: number) => void; note?: string }) {
  return (
    <div className="mt-14 flex flex-wrap items-center justify-between gap-12 border-t border-rule pt-12">
      <span className="font-sans text-caption text-dim-2">
        {total === 0 ? t("common.none_shown") : t("common.range", { from: offset + 1, to: Math.min(offset + page, total), total })}
        {note ? ` · ${note}` : ""}
      </span>
      <span className="flex gap-8">
        <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => onPage(Math.max(0, offset - page))}>{t("common.prev")}</Button>
        <Button size="sm" variant="ghost" disabled={offset + page >= total} onClick={() => onPage(offset + page)}>{t("common.next")}</Button>
      </span>
    </div>
  );
}

/** A labelled field inside the Filters popover. */
export function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-6 font-sans text-caption font-medium text-dim-2">
      {label}
      {children}
    </label>
  );
}

/**
 * The one list header for a screen: segmented status control with counts on the left, then search, a
 * Filters popover (the extra selects live in it, a badge counts how many are set) and, from the table, the
 * column menu in `slotRef`. A page passes `slotRef` into `DataTable columnMenuTarget`.
 */
export function FilterBar({
  tabs,
  search,
  filters,
  activeFilters = 0,
  onReset,
  slotRef,
  className,
}: {
  tabs?: React.ReactNode;
  search?: { value: string; onChange: (v: string) => void; placeholder: string; label: string };
  filters?: React.ReactNode;
  activeFilters?: number;
  onReset?: () => void;
  slotRef?: (el: HTMLElement | null) => void;
  className?: string;
}) {
  return (
    <div className={cn("mb-18 flex flex-wrap items-center gap-x-12 gap-y-10", className)}>
      {tabs}
      <div className="ml-auto flex flex-wrap items-center gap-10">
        {search ? (
          <div className="w-[280px]">
            <Input data-primary-search type="search" className="py-8 text-body-s" aria-label={search.label} placeholder={search.placeholder} value={search.value} onChange={(e) => search.onChange(e.target.value)} />
          </div>
        ) : null}
        {filters ? (
          <Popover label={t("common.filters")} icon="filter" badge={activeFilters > 0 ? `${activeFilters}` : undefined} active={activeFilters > 0} chevron={false} align="right" heading={t("common.filters")} panelClassName="sm:w-[300px]">
            {(close) => (
              <div className="flex flex-col gap-14 p-4">
                {filters}
                {onReset ? (
                  <Button size="sm" variant="ghost" disabled={activeFilters === 0} onClick={() => { onReset(); close(); }}>{t("common.clear_filters")}</Button>
                ) : null}
              </div>
            )}
          </Popover>
        ) : null}
        <span ref={slotRef} className="inline-flex" />
      </div>
    </div>
  );
}
