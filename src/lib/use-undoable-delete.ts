"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";

import { useToast } from "@/components/ui/Toast";

/**
 * Delete with a way back, instead of a `window.confirm` in front of it.
 *
 * The row leaves the list at once (an optimistic removal from the query
 * cache), a toast offers Undo, and the real DELETE only goes out once that
 * offer has lapsed. Undo is therefore free: nothing was sent, so nothing has
 * to be recreated, and the item keeps its id and everything hanging off it.
 *
 * THREE WAYS A PENDING DELETE CAN GO WRONG, AND WHAT HAPPENS:
 *
 * - A refetch lands inside the window (window focus, another mutation
 *   invalidating the same key). The server still has the row, so the fresh
 *   data would put it straight back on screen. A cache subscription strips
 *   pending ids out of every successful update to the key until they resolve.
 * - The person leaves before the window closes. Unmount (a client-side
 *   navigation) commits everything pending straight away rather than
 *   dropping it, and `pagehide` (a reload, a closed tab) does too, with
 *   `keepalive` so the browser still delivers the request.
 * - The DELETE itself fails. The item is put back where it was and an error
 *   toast says so: a delete that silently did not happen is worse than one
 *   that asks again.
 *
 * Only for queries whose data is a plain array of items.
 */
export interface UndoableDeleteOptions<T> {
  queryKey: QueryKey;
  getId: (item: T) => string;
  /** Sends the real delete. `keepalive` is set when the page is unloading. */
  commit: (id: string, init: { keepalive: boolean }) => Promise<unknown>;
  /** The toast line, e.g. `"Goal deleted"`. */
  message: (item: T) => string;
  errorMessage?: (item: T) => string;
  /** Other query keys the delete changes (the dashboard, say). */
  invalidate?: QueryKey[];
  delayMs?: number;
}

interface PendingDelete<T> {
  item: T;
  index: number;
  timer: ReturnType<typeof setTimeout>;
}

export const UNDO_WINDOW_MS = 5000;

export function useUndoableDelete<T>({
  queryKey,
  getId,
  commit,
  message,
  errorMessage,
  invalidate = [],
  delayMs = UNDO_WINDOW_MS,
}: UndoableDeleteOptions<T>) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const pending = useRef(new Map<string, PendingDelete<T>>());
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  // Everything the timers and the unmount flush call is read through a ref,
  // so a delete scheduled on one render commits with the options of the
  // latest one, and the effects below never re-subscribe on every render.
  const latest = useRef({ queryKey, getId, commit, message, errorMessage, invalidate, showToast });
  latest.current = { queryKey, getId, commit, message, errorMessage, invalidate, showToast };
  const keyHash = JSON.stringify(queryKey);

  const syncPendingIds = useCallback(() => setPendingIds([...pending.current.keys()]), []);

  const restore = useCallback(
    (id: string) => {
      const entry = pending.current.get(id);
      if (!entry) return;
      pending.current.delete(id);
      const { queryKey: key, getId: idOf } = latest.current;
      queryClient.setQueryData<T[]>(key, (current) => {
        if (!current) return current;
        if (current.some((item) => idOf(item) === id)) return current;
        const next = [...current];
        next.splice(Math.min(entry.index, next.length), 0, entry.item);
        return next;
      });
    },
    [queryClient]
  );

  const send = useCallback(
    (id: string, keepalive: boolean) => {
      const entry = pending.current.get(id);
      if (!entry) return;
      clearTimeout(entry.timer);
      const { commit: run, queryKey: key, invalidate: extra, errorMessage: errorFor, showToast: toast } =
        latest.current;
      run(id, { keepalive })
        .then(() => {
          pending.current.delete(id);
          syncPendingIds();
          void queryClient.invalidateQueries({ queryKey: key });
          for (const k of extra) void queryClient.invalidateQueries({ queryKey: k });
        })
        .catch(() => {
          restore(id);
          syncPendingIds();
          toast(errorFor ? errorFor(entry.item) : "Could not delete that. It is back in the list.", "error");
        });
    },
    [queryClient, restore, syncPendingIds]
  );

  const remove = useCallback(
    (item: T) => {
      const { queryKey: key, getId: idOf, message: messageFor, showToast: toast } = latest.current;
      const id = idOf(item);
      if (pending.current.has(id)) return;
      void queryClient.cancelQueries({ queryKey: key });
      const current = queryClient.getQueryData<T[]>(key) ?? [];
      const index = Math.max(0, current.findIndex((row) => idOf(row) === id));
      queryClient.setQueryData<T[]>(key, (rows) => rows?.filter((row) => idOf(row) !== id));
      const timer = setTimeout(() => send(id, false), delayMs);
      pending.current.set(id, { item, index, timer });
      syncPendingIds();
      toast(messageFor(item), "success", {
        durationMs: delayMs,
        action: {
          label: "Undo",
          onClick: () => {
            const entry = pending.current.get(id);
            if (!entry) return;
            clearTimeout(entry.timer);
            restore(id);
            syncPendingIds();
          },
        },
      });
    },
    [delayMs, queryClient, restore, send, syncPendingIds]
  );

  // Keep pending rows out of any data that arrives for this key meanwhile.
  useEffect(() => {
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "success") return;
      if (pending.current.size === 0) return;
      if (JSON.stringify(event.query.queryKey) !== keyHash) return;
      const data = event.query.state.data as T[] | undefined;
      if (!Array.isArray(data)) return;
      const { getId: idOf } = latest.current;
      if (!data.some((row) => pending.current.has(idOf(row)))) return;
      queryClient.setQueryData<T[]>(event.query.queryKey, data.filter((row) => !pending.current.has(idOf(row))));
    });
  }, [queryClient, keyHash]);

  // Leaving commits, it never cancels: the person asked for the delete and
  // did not take the Undo.
  useEffect(() => {
    const map = pending.current;
    const flush = (keepalive: boolean) => {
      for (const id of [...map.keys()]) send(id, keepalive);
    };
    const onPageHide = () => flush(true);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      flush(false);
    };
  }, [send]);

  return { remove, pendingIds };
}
