"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, authEvents, tokenStore } from "@/lib/api";
import type { Tokens } from "@/lib/types";
import { Loading } from "./ui";
import { t } from "@/i18n";

type User = Tokens["user"];
type Ctx = { user: User | null; signIn: (tk: Tokens) => void; signOut: () => Promise<void> };
const AuthCtx = createContext<Ctx>({ user: null, signIn: () => undefined, signOut: async () => undefined });
export const useAuth = () => useContext(AuthCtx);
const IDLE_MS = 20 * 60 * 1000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);

  const signOut = useCallback(async () => {
    const cur = tokenStore.get();
    if (cur) await api("/api/auth/logout", { body: { refresh_token: cur.refresh }, retry: false }).catch(() => undefined);
    tokenStore.clear(); setUser(null); router.replace("/login");
  }, [router]);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (tokenStore.get()) {
        try {
          const me = (await api<User>("/api/me")).data;
          if (alive) { if (me.role === "admin") setUser(me); else tokenStore.clear(); }  // a cancelled check must not touch the session
        } catch { if (alive) tokenStore.clear(); }
      }
      if (alive) setReady(true);
    })();
    const out = () => { setUser(null); router.replace("/login"); };
    authEvents.addEventListener("signed-out", out);
    return () => { alive = false; authEvents.removeEventListener("signed-out", out); };
  }, [router]);

  useEffect(() => { // an unattended admin screen signs itself out
    if (!user) return;
    const reset = () => { clearTimeout(idle.current); idle.current = setTimeout(() => { void signOut(); }, IDLE_MS); };
    reset();
    const evs = ["pointerdown", "keydown", "scroll"] as const;
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => { clearTimeout(idle.current); evs.forEach((e) => window.removeEventListener(e, reset)); };
  }, [user, signOut]);

  useEffect(() => {
    if (!ready) return;
    if (!user && path !== "/login") router.replace("/login");
    if (user && path === "/login") router.replace("/");
  }, [ready, user, path, router]);

  if (!ready) return <main className="p-8"><Loading /></main>;
  if (!user && path !== "/login") return <main className="p-8" aria-label={t("common.redirecting")}><Loading /></main>;
  return <AuthCtx.Provider value={{ user, signIn: (tk) => { tokenStore.set({ access: tk.access_token, refresh: tk.refresh_token }); setUser(tk.user); }, signOut }}>{children}</AuthCtx.Provider>;
}
