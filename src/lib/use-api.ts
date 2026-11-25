"use client";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type Envelope } from "./api";

/** Fetch on mount and when the path changes. Keeps the last good data while reloading. */
export function useApi<T>(path: string | null) {
  const [res, setRes] = useState<Envelope<T> | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!path);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true); setError(null);
    try { setRes(await api<T>(path)); } catch (e) { setError(e instanceof ApiError ? e : new ApiError("UNKNOWN", "Something went wrong.", 0)); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data: res?.data ?? null, meta: res?.meta ?? {}, error, loading, reload: load };
}
