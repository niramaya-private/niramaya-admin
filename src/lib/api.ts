/** Every failure arrives as an ApiError carrying the server's stable error code. */
export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number, public details?: unknown, public requestId?: string) {
    super(message);
  }
}

// sessionStorage, not localStorage: closing the tab ends an admin session.
const KEY = "niramaya.admin.tokens";
type Stored = { access: string; refresh: string };
export const tokenStore = {
  get(): Stored | null {
    if (typeof window === "undefined") return null;
    try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { return null; }
  },
  set(t: Stored) { sessionStorage.setItem(KEY, JSON.stringify(t)); },
  clear() { sessionStorage.removeItem(KEY); },
};
export const authEvents = new EventTarget();

let refreshing: Promise<boolean> | null = null;
/** One refresh at a time: the server rotates refresh tokens, so parallel refreshes would end the session. */
export function refreshTokens(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const cur = tokenStore.get();
    if (!cur) return false;
    try {
      const r = await fetch("/api/auth/refresh", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ refresh_token: cur.refresh }) });
      const j = await r.json();
      if (!r.ok || !j.data) return false;
      tokenStore.set({ access: j.data.access_token, refresh: j.data.refresh_token });
      return true;
    } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}

/** An image or file that needs the sign in header, so a plain img tag cannot fetch it. */
export async function apiBlob(path: string, withHeaders?: (h: Headers) => void): Promise<Blob> {
  const tok = tokenStore.get();
  let res: Response;
  try { res = await fetch(path, { headers: tok ? { authorization: `Bearer ${tok.access}` } : {}, cache: "no-store" }); } catch { throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (!res.ok) { let code = "UNKNOWN", msg = "Could not load."; try { const j = await res.json(); code = j.error?.code ?? code; msg = j.error?.message ?? msg; } catch { /* not json */ } throw new ApiError(code, msg, res.status); }
  withHeaders?.(res.headers);
  return res.blob();
}

export interface Envelope<T> { data: T; meta: Record<string, unknown> }
type Opts = { method?: string; body?: unknown; retry?: boolean; raw?: boolean };

export async function api<T = unknown>(path: string, opts: Opts = {}): Promise<Envelope<T>> {
  const tok = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(path, { method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers: { ...(opts.body !== undefined ? { "content-type": "application/json" } : {}), ...(tok ? { authorization: `Bearer ${tok.access}` } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  } catch { throw new ApiError("NETWORK_ERROR", "Cannot reach the server.", 0); }
  if (opts.raw) {
    if (!res.ok) throw new ApiError("DOWNLOAD_FAILED", "The file could not be downloaded.", res.status);
    return { data: (await res.text()) as unknown as T, meta: {} };
  }
  let j: { data: T; error: { code: string; message: string; details?: unknown } | null; meta: Record<string, unknown> };
  try { j = await res.json(); } catch { throw new ApiError("BAD_RESPONSE", "The server sent something unexpected.", res.status); }
  if (!res.ok || j.error) {
    const code = j.error?.code ?? "UNKNOWN";
    if ((code === "TOKEN_EXPIRED") && opts.retry !== false && await refreshTokens()) return api<T>(path, { ...opts, retry: false });
    if (["TOKEN_EXPIRED", "TOKEN_INVALID", "AUTH_REQUIRED", "REFRESH_INVALID", "MFA_REQUIRED"].includes(code)) { tokenStore.clear(); authEvents.dispatchEvent(new Event("signed-out")); }
    throw new ApiError(code, j.error?.message ?? "Something went wrong.", res.status, j.error?.details, String(j.meta?.request_id ?? ""));
  }
  return { data: j.data, meta: j.meta ?? {} };
}
