"use client";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api";

/** Query key of a GET through the API wrapper, so a page can refresh or invalidate it by path. */
const NO_META: Record<string, unknown> = {};

export const apiKey = (path: string) => ["api", path] as const;

/**
 * One GET through the API wrapper, cached by path. The last good data stays on
 * screen while a new path or a refetch loads, `loading` is true only until the
 * first answer, and `reload` asks again.
 */
export function useApi<T>(path: string | null) {
  const q = useQuery({
    queryKey: apiKey(path ?? ""),
    queryFn: () => api<T>(path as string),
    enabled: !!path,
    placeholderData: keepPreviousData,
  });
  const error = q.error instanceof ApiError ? q.error : q.error ? new ApiError("UNKNOWN", "Something went wrong.", 0) : null;
  return {
    data: q.data?.data ?? null,
    meta: q.data?.meta ?? NO_META,
    error,
    loading: q.isLoading,
    fetching: q.isFetching,
    reload: () => void q.refetch(),
  };
}

/** Refresh the live counts in the rail and the bell after an action changed them. */
export function useRefreshCounts() {
  const client = useQueryClient();
  return () => {
    for (const path of ["/api/admin/dashboard", "/api/admin/privacy-requests?status=open", "/api/admin/safety-rules"]) {
      void client.invalidateQueries({ queryKey: apiKey(path) });
    }
  };
}
