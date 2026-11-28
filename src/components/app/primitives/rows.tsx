"use client";

import * as React from "react";

import { createAvatar } from "@dicebear/core";
import * as lorelei from "@dicebear/lorelei";

import { cn } from "@/lib/utils";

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


// Faces come from DiceBear's Lorelei set (artwork CC0 1.0, by Lisa Wischofsky), drawn locally from the seed: no network.
const BACKDROPS = ["d4e9df", "c4f0dc", "f6e3bc", "f7d5cf", "e6f2ec"]; // mint, bright mint, saffron tint, rose tint, paper green
const SKIN = ["f2c9a5", "e0a97e", "c98a5e", "a86b45", "7b4b2f"];
const HAIR = ["1f1a17", "3a2a20", "5b3a25", "8a5a2b"];
const GREY_HAIR = "cfd5d3";
const HAPPY_MOUTHS = Array.from({ length: 18 }, (_, i) => `happy${String(i + 1).padStart(2, "0")}`);
const faces = new Map<string, string | null>();

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

/** The same seed always gives the same face. Null when the picture cannot be made, so the caller shows initials. */
function faceFor(seed: string, older: boolean): string | null {
  const key = `${seed}|${older}`;
  const hit = faces.get(key);
  if (hit !== undefined) return hit;
  let uri: string | null = null;
  try {
    const h = hash(seed);
    uri = createAvatar(lorelei, {
      seed, backgroundColor: [BACKDROPS[h % BACKDROPS.length]], skinColor: [SKIN[(h >>> 4) % SKIN.length]],
      hairColor: [older ? GREY_HAIR : HAIR[(h >>> 8) % HAIR.length]], mouth: HAPPY_MOUTHS as never,
    }).toDataUri();
  } catch { uri = null; }
  faces.set(key, uri);
  return uri;
}

/**
 * One avatar for a person everywhere: a friendly illustrated face drawn from `seed` (the patient id, so it is the same
 * on every screen), or the first letter on a soft tint when no picture can be made.
 */
export function Avatar({ name, seed, age, size = 30, className }: { name: string; seed?: string; age?: number | null; size?: number; className?: string }) {
  const uri = faceFor(seed ?? name, age != null && age >= 60);
  if (uri) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={uri} alt="" aria-hidden width={size} height={size} style={{ width: size, height: size }} className={cn("flex-none rounded-pill", className)} />;
  }
  return (
    <span aria-hidden style={{ width: size, height: size }} className={cn("grid flex-none place-items-center rounded-pill bg-hero-field font-sans text-caption font-semibold uppercase text-pine", className)}>
      {name.trim()[0] ?? "?"}
    </span>
  );
}
