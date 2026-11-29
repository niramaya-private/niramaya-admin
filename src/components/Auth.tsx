"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError, authEvents, tokenStore, IDLE_MS } from "@/lib/api";
import type { Tokens } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Modal, Skeleton } from "@/components/app/primitives";
import { Mascot } from "@/components/app/mascot";
import { t } from "@/i18n";

type User = Tokens["user"];
type Ctx = { user: User | null; signIn: (tk: Tokens) => void; signOut: () => Promise<void> };
const AuthCtx = createContext<Ctx>({ user: null, signIn: () => undefined, signOut: async () => undefined });
export const useAuth = () => useContext(AuthCtx);
const WARN_MS = 2 * 60 * 1000;  // the warning dialog shows this long before sign out

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const warnT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [warn, setWarn] = useState(false);

  const signOut = useCallback(async () => {
    const cur = tokenStore.get();
    if (cur) await api("/api/auth/logout", { body: { refresh_token: cur.refresh }, retry: false }).catch(() => undefined);
    tokenStore.clear(); setUser(null); router.replace("/login");
  }, [router]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (tokenStore.get()) {
        // The API may be restarting: retry a few times on a server or network failure before giving up the session.
        for (let attempt = 0; attempt < 4 && alive; attempt++) {
          try {
            const me = (await api<User>("/api/me")).data;
            if (alive) { if (me.role === "admin") setUser(me); else tokenStore.clear(); }  // a cancelled check must not touch the session
            break;
          } catch (e) {
            const transient = e instanceof ApiError && (e.status >= 500 || e.code === "NETWORK_ERROR");
            if (transient && attempt < 3) { await new Promise((r) => setTimeout(r, 800)); continue; }
            if (alive) tokenStore.clear();
            break;
          }
        }
      }
      if (alive) setReady(true);
    })();
    const out = () => { setUser(null); router.replace("/login"); };
    const other = (e: StorageEvent) => { if (e.key === "niramaya.admin.tokens" && !e.newValue) out(); };  // another tab signed out
    authEvents.addEventListener("signed-out", out);
    window.addEventListener("storage", other);
    return () => { alive = false; authEvents.removeEventListener("signed-out", out); window.removeEventListener("storage", other); };
  }, [router]);

  useEffect(() => { // an unattended admin screen signs itself out
    if (!user) return;
    let lastTouch = 0;
    const reset = () => { const now = Date.now(); if (now - lastTouch > 10_000) { lastTouch = now; tokenStore.touch(); } clearTimeout(idle.current); clearTimeout(warnT.current); setWarn(false); warnT.current = setTimeout(() => setWarn(true), IDLE_MS - WARN_MS); idle.current = setTimeout(() => { void signOut(); }, IDLE_MS); };
    reset();
    const evs = ["pointerdown", "keydown", "scroll"] as const;
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => { clearTimeout(idle.current); clearTimeout(warnT.current); evs.forEach((e) => window.removeEventListener(e, reset)); };
  }, [user, signOut]);

  useEffect(() => {
    if (!ready) return;
    if (!user && path !== "/login") router.replace("/login");
    if (user && path === "/login") router.replace("/");
  }, [ready, user, path, router]);

  if (!ready || (!user && path !== "/login")) {
    return (
      <main aria-busy="true" aria-label={t("common.redirecting")} className="flex min-h-screen items-center justify-center bg-bg">
        <Skeleton className="h-[22px] w-[160px] rounded-sm" />
      </main>
    );
  }
  return <AuthCtx.Provider value={{ user, signIn: (tk) => { tokenStore.set({ access: tk.access_token, refresh: tk.refresh_token }); setUser(tk.user); }, signOut }}>{children}
    <Modal open={warn && !!user} onClose={() => setWarn(false)} title={t("idle.title")}>
      <div className="flex items-center gap-14">
        <Mascot state="sleeping" size={64} />
        <p className="m-0 text-body-s text-dim-2">{t("idle.body")}</p>
      </div>
      <div className="mt-18 flex flex-wrap items-center justify-end gap-12 border-t border-rule pt-18">
        <Button variant="ghost" size="sm" onClick={() => { void signOut(); }}>{t("auth.sign_out")}</Button>
        <Button size="sm" onClick={() => setWarn(false)}>{t("idle.stay")}</Button>
      </div>
    </Modal>
  </AuthCtx.Provider>;
}
