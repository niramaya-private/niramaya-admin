"use client";

import * as React from "react";
import type { Row } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { TableDensity } from "./useTableDensity";

const ROW_ESTIMATE: Record<TableDensity, number> = { comfortable: 49, compact: 37 };
const CARD_ESTIMATE = 72;

/**
 * Virtualizes the rows past `virtualizeAbove`, against the page's own scroller
 * (`<main>` or the document). Only the rows in view (plus overscan) are
 * rendered, with spacer rows holding the scroll height.
 */
export function useTableVirtualizer<T>({
  rootRef,
  rows,
  virtualizeAbove,
  wide,
  density,
}: {
  rootRef: React.RefObject<HTMLDivElement>;
  rows: Row<T>[];
  virtualizeAbove: number;
  wide: boolean;
  density: TableDensity;
}) {
  const bodyRef = React.useRef<HTMLElement | null>(null);
  const [scrollEl, setScrollEl] = React.useState<HTMLElement | null>(null);
  const [scrollMargin, setScrollMargin] = React.useState(0);
  const virtualize = rows.length > virtualizeAbove;

  // WHICH ELEMENT ACTUALLY SCROLLS depends on the width. The shell only makes
  // `<main>` a scroller from `lg` up; below that the document scrolls and
  // `<main>` is a plain block (see ProtectedLayout). Handing the virtualizer a
  // `<main>` that does not scroll left it measuring a container whose
  // scrollTop is always 0, so on a phone the rows it chose to render had
  // nothing to do with what was on screen. The computed overflow is the
  // question rather than a hardcoded breakpoint; `matchMedia` is only the cue
  // to ask it again.
  React.useLayoutEffect(() => {
    const pick = () => {
      const main = rootRef.current?.closest("main") as HTMLElement | null;
      if (main && window.getComputedStyle(main).overflowY !== "visible") return main;
      return document.scrollingElement as HTMLElement | null;
    };
    setScrollEl(pick());
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setScrollEl(pick());
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
    // `rootRef` is a stable ref object: listed only so the hook can be read in isolation.
  }, [rootRef]);

  React.useLayoutEffect(() => {
    if (!virtualize || !scrollEl) return;
    const measure = () => {
      const body = bodyRef.current;
      if (!body) return;
      const offset =
        body.getBoundingClientRect().top -
        scrollEl.getBoundingClientRect().top +
        scrollEl.scrollTop;
      setScrollMargin((prev) => (Math.abs(prev - offset) < 1 ? prev : offset));
    };
    measure();
    // Anything above the list changing height (a panel expanding, a notice
    // appearing) moves the list's start; the page's own content box is what
    // grows when that happens.
    const observer = new ResizeObserver(measure);
    for (const child of Array.from(scrollEl.children)) observer.observe(child);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [virtualize, scrollEl, wide]);

  const virtualizer = useVirtualizer({
    count: virtualize ? rows.length : 0,
    getScrollElement: () => scrollEl,
    estimateSize: () => (wide ? ROW_ESTIMATE[density] : CARD_ESTIMATE),
    overscan: 8,
    scrollMargin,
    getItemKey: (index) => rows[index]?.id ?? index,
  });
  const virtualItems = virtualize ? virtualizer.getVirtualItems() : [];
  const paddingTop =
    virtualize && virtualItems.length > 0 ? virtualItems[0].start - scrollMargin : 0;
  const paddingBottom =
    virtualize && virtualItems.length > 0
      ? virtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end
      : 0;
  const renderedIndexes = virtualize ? virtualItems.map((v) => v.index) : rows.map((_, i) => i);

  return {
    bodyRef,
    scrollEl,
    virtualize,
    virtualizer,
    paddingTop,
    paddingBottom,
    renderedIndexes,
  };
}
