"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "./en.json";
import hi from "./hi.json";
import { ApiError } from "@/lib/api";

export const LANGUAGES = { en: "English", hi: "हिन्दी" } as const;
export type Lang = keyof typeof LANGUAGES;

const catalogues: Record<Lang, Record<string, string>> = { en: en as Record<string, string>, hi: hi as Record<string, string> };
const STORAGE_KEY = "niramaya.admin.lang";

// The active language lives at module level so `t()` keeps working outside components (palette data, error text).
// A change remounts the tree below the provider, so every `t()` call is read again.
let current: Lang = "en";

/** Key based text. English is the source, a missing Hindi key falls back to English, then to the key. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const raw = catalogues[current][key] ?? catalogues.en[key] ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : raw;
}

/** Stable server error code to friendly text. Unknown codes fall back to the server message. */
export function errText(e: unknown): string {
  if (e instanceof ApiError) {
    const k = `error.${e.code}`;
    return catalogues[current][k] ?? catalogues.en[k] ?? e.message ?? t("error.generic");
  }
  return t("error.generic");
}

type Ctx = { lang: Lang; setLang: (l: Lang) => void };
const LangCtx = createContext<Ctx>({ lang: "en", setLang: () => undefined });
export const useLang = () => useContext(LangCtx);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
    if (saved && saved in LANGUAGES) { current = saved; setLangState(saved); }
    setReady(true);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = useCallback((l: Lang) => { current = l; localStorage.setItem(STORAGE_KEY, l); setLangState(l); }, []);
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  // Children mount once the saved language is known, and again on every switch.
  return <LangCtx.Provider value={value}>{ready ? <div key={lang} className="contents">{children}</div> : null}</LangCtx.Provider>;
}
