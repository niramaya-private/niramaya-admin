"use client";
import en from "./en.json";
import { ApiError } from "@/lib/api";

const cat = en as Record<string, string>;

/** Key based text. English is the source, adding a language is adding a catalogue file (skill i18n). */
export function t(key: string, vars?: Record<string, string | number>): string {
  const raw = cat[key] ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : raw;
}

/** Stable server error code to friendly text. Unknown codes fall back to the server message. */
export function errText(e: unknown): string {
  if (e instanceof ApiError) return cat[`error.${e.code}`] ?? e.message ?? t("error.generic");
  return t("error.generic");
}
