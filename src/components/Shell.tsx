"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./Auth";
import { Badge, Button, cx } from "./ui";
import { useApi } from "@/lib/use-api";
import type { Dash } from "@/lib/types";
import { t } from "@/i18n";

const NAV = [
  { href: "/", key: "nav.overview", group: "g.clinic" }, { href: "/approvals", key: "nav.approvals", group: "g.clinic" },
  { href: "/staff", key: "nav.staff", group: "g.people" }, { href: "/departments", key: "nav.departments", group: "g.people" }, { href: "/patients", key: "nav.patients", group: "g.people" },
  { href: "/devices", key: "nav.devices", group: "g.operations" }, { href: "/drugs", key: "nav.drugs", group: "g.operations" }, { href: "/reports", key: "nav.reports", group: "g.operations" },
  { href: "/audit", key: "nav.audit", group: "g.trust" }, { href: "/break-glass", key: "nav.break_glass", group: "g.trust" }, { href: "/consents", key: "nav.consents", group: "g.trust" }, { href: "/privacy", key: "nav.privacy", group: "g.trust" },
  { href: "/settings", key: "nav.settings", group: "g.system" }, { href: "/system", key: "nav.system", group: "g.system" },
];

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => { const s = localStorage.getItem("niramaya.admin.theme"); const d = s ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); setTheme(d as "light" | "dark"); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("niramaya.admin.theme", theme); }, [theme]);
  return [theme, () => setTheme((x) => (x === "light" ? "dark" : "light"))] as const;
}

function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const items = useMemo(() => NAV.map((n) => ({ label: t(n.key), href: n.href })).concat([
    { label: t("palette.add_staff"), href: "/staff?new=1" }, { label: t("palette.register_device"), href: "/devices?new=1" }, { label: t("palette.verify_audit"), href: "/audit?verify=1" }]), []);
  const hits = items.filter((x) => x.label.toLowerCase().includes(q.toLowerCase()));
  useEffect(() => { if (open) { setQ(""); setI(0); setTimeout(() => ref.current?.focus(), 0); } }, [open]);
  if (!open) return null;
  const go = (h: string) => { onClose(); router.push(h); };
  return (
    <div role="dialog" aria-modal="true" aria-label={t("palette.title")} className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[15vh]" onClick={onClose}>
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder={t("palette.placeholder")} aria-label={t("palette.placeholder")}
          onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); } if (e.key === "Enter" && hits[i]) go(hits[i].href); }}
          className="h-12 w-full border-b border-line bg-transparent px-4 text-sm outline-none" />
        <ul role="listbox" className="max-h-72 overflow-auto p-1">
          {hits.map((h, n) => <li key={h.label} role="option" aria-selected={n === i}><button onMouseEnter={() => setI(n)} onClick={() => go(h.href)} className={cx("w-full rounded-lg px-3 py-2 text-left text-sm", n === i && "bg-brand-50")}>{h.label}</button></li>)}
          {hits.length === 0 && <li className="px-3 py-6 text-center text-muted">{t("palette.none")}</li>}
        </ul>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const path = usePathname();
  const [theme, toggle] = useTheme();
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const dash = useApi<Dash>("/api/admin/dashboard");
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((x) => !x); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => setMenu(false), [path]);
  const pending = dash.data?.pending_approvals ?? 0;
  const groups = [...new Set(NAV.map((n) => n.group))];
  return (
    <div className="flex min-h-screen">
      <a href="#main" className="skip-link">{t("common.skip")}</a>
      <aside className={cx("fixed inset-y-0 left-0 z-40 w-60 shrink-0 overflow-y-auto bg-sidebar p-4 text-white transition-transform lg:static lg:translate-x-0", menu ? "translate-x-0" : "-translate-x-full")} aria-label={t("nav.label")}>
        <Link href="/" className="mb-6 block text-lg font-semibold tracking-tight">Niramaya <span className="text-xs font-normal opacity-70">{t("brand.admin")}</span></Link>
        {groups.map((g) => (
          <nav key={g} className="mb-5" aria-label={t(g)}>
            <p className="mb-1 px-2 text-[11px] font-medium uppercase tracking-wider opacity-60">{t(g)}</p>
            {NAV.filter((n) => n.group === g).map((n) => {
              const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
                  className={cx("mb-0.5 flex items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-white/10", on && "bg-white/15 font-medium")}>
                  {t(n.key)}{n.href === "/approvals" && pending > 0 && <span className="rounded-full bg-warn-bg px-1.5 text-xs text-warn">{pending}</span>}
                </Link>
              );
            })}
          </nav>
        ))}
      </aside>
      {menu && <button aria-label={t("common.close")} className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-card/90 px-4 backdrop-blur">
          <Button variant="ghost" size="sm" className="lg:hidden" aria-label={t("nav.open")} onClick={() => setMenu(true)}>☰</Button>
          <button onClick={() => setPalette(true)} className="flex h-9 w-full max-w-sm items-center justify-between rounded-lg border border-line bg-paper px-3 text-sm text-muted">
            {t("palette.placeholder")}<kbd className="rounded border border-line px-1.5 text-xs">⌘K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-2">
            <Badge tone="ok">{t("brand.mfa")}</Badge>
            <Button variant="ghost" size="sm" onClick={toggle} aria-label={t("theme.toggle")}>{theme === "light" ? "☾" : "☀"}</Button>
            <span className="hidden text-sm text-muted sm:inline">{user?.name ?? user?.identifier}</span>
            <Button variant="outline" size="sm" onClick={() => { void signOut(); }}>{t("auth.sign_out")}</Button>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
        <footer className="border-t border-line px-6 py-3 text-xs text-muted">{t("brand.disclaimer")} v{process.env.NEXT_PUBLIC_APP_VERSION}</footer>
      </div>
      <Palette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}
