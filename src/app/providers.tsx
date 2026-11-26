"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { AuthProvider } from "@/components/Auth";
import { LanguageProvider } from "@/i18n";
import { ToastProvider } from "@/components/ui/Toast";

const MAX_QUERY_RETRIES = 2;

/**
 * Retry a read only when asking again could plausibly give a different answer.
 * A 4xx is the server's considered reply and will say the same thing again; a
 * 5xx, a timeout or a dropped connection is transient and worth two more tries.
 */
function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status > 0 && error.status < 500) return false;
  return failureCount < MAX_QUERY_RETRIES;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: shouldRetryQuery, refetchOnReconnect: true, staleTime: 30_000 },
          // Nearly every mutation is a non-idempotent POST: never retried automatically.
          mutations: { retry: 0 },
        },
      })
  );
  return (
    <QueryClientProvider client={client}>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
