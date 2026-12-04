"use client";

import * as React from "react";
import { useStaggerCutoff } from "@/components/app/primitives";

/** Long enough for the capped stagger (12 steps × 24ms + 190ms) to finish. */
const ENTRANCE_MS = 520;

/**
 * Which row indexes get the entrance stagger.
 */
export function useRowEntrance(rowCount: number, staggerKey: string | undefined) {
  // The stagger belongs to the first paint of a list only. `useStaggerCutoff`
  // keeps appended pages out of it; `entered` also keeps it off rows that
  // REmount later, which a virtualized list does constantly as it scrolls.
  const staggerCutoff = useStaggerCutoff(rowCount, staggerKey);
  const entered = React.useRef(false);
  React.useEffect(() => {
    entered.current = false;
  }, [staggerKey]);
  React.useEffect(() => {
    if (rowCount === 0 || entered.current) return;
    const t = setTimeout(() => {
      entered.current = true;
    }, ENTRANCE_MS);
    return () => clearTimeout(t);
  }, [rowCount, staggerKey]);
  const staggerFor = (index: number) => !entered.current && index < staggerCutoff;

  return staggerFor;
}
