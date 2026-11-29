/** Every failure arrives as an ApiError carrying the server's stable error code. */
export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number, public details?: unknown, public requestId?: string) {
    super(message);
  }
}

// localStorage, so a reload or a new tab keeps the session, with the idle rule kept: 20 minutes without activity in any tab ends it.
// The last activity time is stored next to the tokens and checked on every read, so a closed laptop cannot be reopened hours later.
const KEY = "niramaya.admin.tokens";
const ACTIVE = "niramaya.admin.active";
export const IDLE_MS = 20 * 60 * 1000;
type Stored = { access: string; refresh: string };
export const tokenStore = {
  get(): Stored | null {
    if (typeof window === "undefined") return null;
    try {
      const tok: Stored | null = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (!tok) return null;
      if (Date.now() - Number(localStorage.getItem(ACTIVE) ?? 0) > IDLE_MS) { this.clear(); return null; }
      return tok;
    } catch { return null; }
  },
  set(t: Stored) { try { localStorage.setItem(KEY, JSON.stringify(t)); this.touch(); } catch { /* storage blocked: the session lasts until the page closes */ } },
  touch() { try { localStorage.setItem(ACTIVE, String(Date.now())); } catch { /* ignore */ } },
  clear() { try { localStorage.removeItem(KEY); localStorage.removeItem(ACTIVE); sessionStorage.removeItem(KEY); } catch { /* ignore */ } },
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
