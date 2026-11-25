"use client";

import * as React from "react";

/**
 * How many rows of a list get the entrance stagger: the count present the
 * first time the list had any rows at all.
 *
 * The stagger belongs to the skeleton-to-data swap only. Rows appended later
 * by "Load more" or "Show more" mount with the class too, and without this
 * cutoff every one of them faded in from zero on its own delay, which after a
 * few pages meant rows that stayed invisible for seconds. Rows at or past the
 * cutoff render plainly. `resetKey` restarts the count for a genuinely new
 * list (a different filter), which does deserve its own entrance.
 */
export function useStaggerCutoff(count: number, resetKey?: string): number {
  const ref = React.useRef<{ key: string | undefined; cutoff: number | null }>({
    key: resetKey,
    cutoff: null,
  });
  if (ref.current.key !== resetKey) ref.current = { key: resetKey, cutoff: null };
  if (ref.current.cutoff === null && count > 0) ref.current.cutoff = count;
  return ref.current.cutoff ?? 0;
}

