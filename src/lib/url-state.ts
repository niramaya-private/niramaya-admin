"use client";
import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Filters live in the URL so a view can be shared and survives a reload. Changes replace history, they do not push. */
export function useUrlState(defaults: Record<string, string> = {}) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const get = (k: string) => sp.get(k) ?? defaults[k] ?? "";
  const set = useCallback((patch: Record<string, string | null>) => {
    const n = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === "" || v === defaults[k]) n.delete(k); else n.set(k, v); }
    const q = n.toString();
    router.replace(q ? `${path}?${q}` : path, { scroll: false });
  }, [sp, router, path, defaults]);
  const hint = () => { const q = sp.toString(); return q ? `?${q}` : ""; };
  return { get, set, hint, sp };
}
