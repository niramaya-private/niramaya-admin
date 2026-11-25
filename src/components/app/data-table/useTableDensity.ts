"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type TableDensity = "comfortable" | "compact";

const PREFIX = "sorted:table-density:";

/**
 * The remembered-density tables on screen right now, so the command palette's
 * "Use compact rows" can reach them. Each one keeps its own preference (a
 * dense history beside a roomy review queue is a fair choice), and the palette
 * action sets all of them to one value rather than flipping each, which would
 * swap two tables that disagreed.
 */
interface LiveTable {
  get: () => TableDensity;
  set: (next: TableDensity) => void;
}
const liveTables = new Set<LiveTable>();

/** "compact" only when every table on screen is compact; null when there are none. */
export function currentTablesDensity(): TableDensity | null {
  if (liveTables.size === 0) return null;
  return Array.from(liveTables).every((t) => t.get() === "compact") ? "compact" : "comfortable";
}

export function setAllTablesDensity(next: TableDensity): void {
  liveTables.forEach((t) => t.set(next));
}

/**
 * Row density, remembered per table in this browser.
 *
 * Every storage access is wrapped: `localStorage` throws outright in some
 * private windows and when site data is blocked, and a preference is never
 * worth a crashed list. The first render is always "comfortable" and the
 * stored value is applied in an effect, so server and client agree.
 */
export function useTableDensity(storageKey?: string): [TableDensity, (next: TableDensity) => void] {
  const [density, setDensityState] = useState<TableDensity>("comfortable");

  useEffect(() => {
    if (!storageKey) return;
    try {
      const stored = window.localStorage.getItem(PREFIX + storageKey);
      if (stored === "compact" || stored === "comfortable") setDensityState(stored);
    } catch {
      // Storage unavailable: keep the default.
    }
  }, [storageKey]);

  const setDensity = useCallback(
    (next: TableDensity) => {
      setDensityState(next);
      if (!storageKey) return;
      try {
        window.localStorage.setItem(PREFIX + storageKey, next);
      } catch {
        // Storage unavailable: the choice lasts for this visit only.
      }
    },
    [storageKey]
  );

  const densityRef = useRef(density);
  densityRef.current = density;
  useEffect(() => {
    if (!storageKey) return;
    const entry: LiveTable = { get: () => densityRef.current, set: setDensity };
    liveTables.add(entry);
    return () => {
      liveTables.delete(entry);
    };
  }, [storageKey, setDensity]);

  return [density, setDensity];
}
