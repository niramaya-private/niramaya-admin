"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./Auth";
import { Avatar, Button, Chip, Dialog, Icon, cx, clock } from "./ui";
import type { IconName } from "./icons";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Dash } from "@/lib/types";
import { t } from "@/i18n";

type NavItem = { href: string; key: string; icon: IconName; group: string; k: string; count?: "approvals" | "bg" | "privacy" | "rules" };
const NAV: NavItem[] = [
  { href: "/", key: "nav.overview", icon: "home", group: "g.clinic", k: "o" }, { href: "/approvals", key: "nav.approvals", icon: "approve", group: "g.clinic", k: "a", count: "approvals" },
  { href: "/staff", key: "nav.staff", icon: "users", group: "g.people", k: "s" }, { href: "/departments", key: "nav.departments", icon: "building", group: "g.people", k: "d" }, { href: "/patients", key: "nav.patients", icon: "idcard", group: "g.people", k: "p" },
  { href: "/devices", key: "nav.devices", icon: "cpu", group: "g.operations", k: "v" }, { href: "/drugs", key: "nav.drugs", icon: "pill", group: "g.operations", k: "m" }, { href: "/reports", key: "nav.reports", icon: "chart", group: "g.operations", k: "r" },
  { href: "/audit", key: "nav.audit", icon: "list", group: "g.trust", k: "t" }, { href: "/break-glass", key: "nav.break_glass", icon: "buoy", group: "g.trust", k: "b", count: "bg" },
  { href: "/consents", key: "nav.consents", icon: "filecheck", group: "g.trust", k: "c" }, { href: "/privacy", key: "nav.privacy", icon: "lock", group: "g.trust", k: "y", count: "privacy" },
  { href: "/safety-rules", key: "nav.safety_rules", icon: "shield", group: "g.trust", k: "f", count: "rules" },
  { href: "/settings", key: "nav.settings", icon: "sliders", group: "g.system", k: "," }, { href: "/system", key: "nav.system", icon: "activity", group: "g.system", k: "x" },
];
const ACTIONS = [
  { label: "palette.add_staff", href: "/staff?new=1", icon: "plus" as IconName }, { label: "palette.register_device", href: "/devices?new=1", icon: "cpu" as IconName },
  { label: "palette.verify_audit", href: "/audit?verify=1", icon: "shield" as IconName }, { label: "palette.review_oldest", href: "/approvals?open=oldest", icon: "approve" as IconName },
  { label: "palette.export_audit", href: "/audit?export=1", icon: "download" as IconName },
];

export type Chain = { ok: boolean; checked: number; first_bad_id?: number; at: string } | null;
type ShellCtx = { chain: Chain; verify: () => Promise<Chain>; reloadCounts: () => void };
const Ctx = createContext<ShellCtx>({ chain: null, verify: async () => null, reloadCounts: () => undefined });
/** Pages that verify the chain or change counts tell the shell, so the top bar chip never lies. */
export const useShell = () => useContext(Ctx);

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  useEffect(() => { const s = localStorage.getItem("niramaya.admin.theme"); if (s === "light" || s === "dark") setTheme(s); }, []);
  useEffect(() => {
    if (theme) { document.documentElement.dataset.theme = theme; localStorage.setItem("niramaya.admin.theme", theme); }
  }, [theme]);
  const toggle = () => setTheme((x) => { const dark = x ? x === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; return dark ? "light" : "dark"; });
  return toggle;
}

function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const prev = useRef<HTMLElement | null>(null);
  const recent = useMemo(() => { if (!open) return []; try { return JSON.parse(localStorage.getItem("niramaya.admin.recent") ?? "[]") as string[]; } catch { return []; } }, [open]);
  const groups = useMemo(() => {
    const pages = NAV.map((n) => ({ label: t(n.key), href: n.href, icon: n.icon, key: n.k }));
    const acts = ACTIONS.map((a) => ({ label: t(a.label), href: a.href, icon: a.icon, key: "" }));
    const rec = recent.map((h) => pages.find((p) => p.href === h)).filter(Boolean).slice(0, 3) as typeof pages;
    const f = (x: { label: string }) => x.label.toLowerCase().includes(q.toLowerCase());
    return [[t("palette.pages"), pages.filter(f)], [t("palette.actions"), acts.filter(f)], ...(q ? [] : [[t("palette.recent"), rec]])] as [string, typeof pages][];
  }, [q, recent]);
  const flat = groups.flatMap(([, x]) => x);
  useEffect(() => {
    if (open) { prev.current = document.activeElement as HTMLElement | null; setQ(""); setI(0); setTimeout(() => ref.current?.focus(), 0); }
    else prev.current?.focus?.();
  }, [open]);
  if (!open) return null;
  const go = (h: string) => { onClose(); router.push(h); };
  let n = -1;
  return (
    <div className="modal open" style={{ alignItems: "start", paddingTop: "12vh" }} onClick={onClose}>
      <div className="palette" role="dialog" aria-modal="true" aria-label={t("palette.title")} onClick={(e) => e.stopPropagation()}>
        <div className="q"><Icon name="search" />
          <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder={t("palette.placeholder")} aria-label={t("palette.placeholder")} role="combobox" aria-expanded aria-controls="pal-list"
            onKeyDown={(e) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(x + 1, flat.length - 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); } if (e.key === "Enter" && flat[i]) go(flat[i].href); }} />
          <span className="kbd">Esc</span></div>
        <div id="pal-list" role="listbox" style={{ maxHeight: 360, overflow: "auto", paddingBottom: 6 }}>
          {groups.map(([g, items]) => items.length > 0 && <div key={g}><div className="grpl">{g}</div>
            {items.map((x) => { n++; const k = n; return <div key={g + x.href + x.label} role="option" aria-selected={k === i} className={cx("it", k === i && "sel")} onMouseEnter={() => setI(k)} onClick={() => go(x.href)}><Icon name={x.icon} />{x.label}{x.key && <span className="kbd">g {x.key}</span>}</div>; })}</div>)}
          {flat.length === 0 && <p className="muted" style={{ textAlign: "center", padding: 24 }}>{t("palette.none")}</p>}
        </div>
        <footer><span><span className="kbd">Up</span> <span className="kbd">Down</span> {t("palette.move")}</span><span><span className="kbd">Enter</span> {t("palette.open")}</span><span><span className="kbd">Esc</span> {t("common.close")}</span></footer>
      </div>
    </div>
  );
}

function Cheats({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title={t("keys.title")} footer={<Button variant="primary" onClick={onClose}>{t("common.close")}</Button>}>
      <p>{t("keys.intro")}</p>
      <dl className="dl" style={{ gridTemplateColumns: "120px 1fr" }}>
        <dt><span className="kbd">Ctrl K</span></dt><dd>{t("keys.palette")}</dd>
        <dt><span className="kbd">?</span></dt><dd>{t("keys.sheet")}</dd>
        {NAV.map((n) => <Fragment key={n.k}><dt><span className="kbd">g {n.k}</span></dt><dd>{t(n.key)}</dd></Fragment>)}
        <dt><span className="kbd">Up Down</span></dt><dd>{t("keys.rows")}</dd>
        <dt><span className="kbd">Enter</span></dt><dd>{t("keys.open")}</dd>
        <dt><span className="kbd">x</span></dt><dd>{t("keys.select")}</dd>
        <dt><span className="kbd">Esc</span></dt><dd>{t("keys.esc")}</dd>
      </dl>
    </Dialog>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const toggleTheme = useTheme();
  const [palette, setPalette] = useState(false);
  const [cheats, setCheats] = useState(false);
  const dash = useApi<Dash>("/api/admin/dashboard");
  const priv = useApi<unknown[]>("/api/admin/privacy-requests?status=open");
  const rules = useApi<{ rules: unknown[] }>("/api/admin/safety-rules");
  const [chain, setChain] = useState<Chain>(null);
  const verify = useCallback(async () => {
    try { const r = (await api<{ ok: boolean; checked: number; first_bad_id?: number }>("/api/admin/audit/verify")).data; const c = { ...r, at: new Date().toISOString() }; setChain(c); sessionStorage.setItem("niramaya.admin.chain", JSON.stringify(c)); return c; } catch { return null; }
  }, []);
  // One check per ten minutes per tab: every check writes an audit row, so page loads must not each add one.
  useEffect(() => {
    try { const c = JSON.parse(sessionStorage.getItem("niramaya.admin.chain") ?? "null") as Chain; if (c && Date.now() - new Date(c.at).getTime() < 10 * 60 * 1000) { setChain(c); return; } } catch { /* ignore */ }
    void verify();
  }, [verify]);
  const reloadCounts = useCallback(() => { dash.reload(); priv.reload(); }, [dash, priv]);

  const gKey = useRef(0);
  useEffect(() => {
    const map = Object.fromEntries(NAV.map((n) => [n.k, n.href]));
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((x) => !x); return; }
      const el = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "?") { setCheats((x) => !x); return; }
      if (gKey.current && map[e.key]) { e.preventDefault(); gKey.current = 0; router.push(map[e.key]); return; }
      gKey.current = e.key === "g" ? Date.now() : 0;
      if (gKey.current) setTimeout(() => { gKey.current = 0; }, 1200);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [router]);
  useEffect(() => { // recent pages for the palette
    try { const r = JSON.parse(localStorage.getItem("niramaya.admin.recent") ?? "[]") as string[]; const base = "/" + path.split("/")[1]; localStorage.setItem("niramaya.admin.recent", JSON.stringify([base, ...r.filter((x) => x !== base)].slice(0, 5))); } catch { /* ignore */ }
  }, [path]);

  const counts = { approvals: dash.data?.pending_approvals ?? 0, bg: dash.data?.break_glass_unreviewed ?? 0, privacy: priv.data?.length ?? 0, rules: rules.data?.rules.length ?? 0 };
  const groups = [...new Set(NAV.map((n) => n.group))];
  const here = NAV.find((n) => (n.href === "/" ? path === "/" : path.startsWith(n.href)));
  const name = user?.name ?? user?.identifier ?? "";
  const broken = chain && !chain.ok;
  return (
    <Ctx.Provider value={{ chain, verify, reloadCounts }}>
      <a href="#main" className="skip">{t("common.skip")}</a>
      <div className="app">
        <aside className="rail" aria-label={t("nav.label")}>
          <Link href="/" className="brand" title={t("brand.admin")}><span className="mark"><Icon name="leaf" /></span><span className="brand-name">Niramaya</span><span className="tag-admin">{t("brand.tag")}</span></Link>
          <div className="clinic">{t("brand.clinic")}</div>
          {groups.map((g) => (
            <div key={g}>
              <div className="grp"><span>{t(g)}</span></div>
              {NAV.filter((n) => n.group === g).map((n) => {
                const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
                const c = n.count ? counts[n.count] : 0;
                const amber = n.count === "approvals" || n.count === "bg";
                return (
                  <Link key={n.href} href={n.href} className="item" title={t(n.key)} aria-current={on ? "page" : undefined}>
                    <Icon name={n.icon} /><span className="lbl">{t(n.key)}</span>
                    {c > 0 && <span className={cx("n", amber && "warn")}>{c}</span>}<span className="k">g {n.k}</span>
                  </Link>
                );
              })}
            </div>
          ))}
          <div className="rail-foot"><div className="me"><Avatar name={name} saf /><div><b>{name}</b><span>{t("role.admin")}</span></div></div></div>
        </aside>
        <div className="wrapcol">
          <header className="topbar">
            <div className="crumb"><span className="first">{t("brand.clinic")}</span> <Icon name="chev" /> <b>{here ? t(here.key) : ""}</b></div>
            <button className="search" onClick={() => setPalette(true)} aria-label={t("palette.placeholder")}><Icon name="search" />{t("palette.placeholder")}<span className="kbd">Ctrl K</span></button>
            <div className="right row">
              {chain === null ? <Chip tone="unknown" icon="dash">{t("chain.checking")}</Chip>
                : <Link href="/audit" title={t("chain.title")} className={cx("chip", broken ? "stop" : "confirmed")}><Icon name={broken ? "alert" : "shield"} />{broken ? t("chain.broken") : t("chain.ok", { time: clock(chain.at), n: 0 })}</Link>}
              <Chip tone="off" icon="key">{t("brand.mfa")}</Chip>
              <Button variant="ghost" size="sm" onClick={toggleTheme} aria-label={t("theme.toggle")}><Icon name="moon" /></Button>
              <Button size="sm" icon="logout" onClick={() => { void signOut(); }}>{t("auth.sign_out")}</Button>
            </div>
          </header>
          {broken && <div style={{ padding: "12px 32px 0" }}><div className="notice stop" role="alert"><Icon name="alert" /><div><b>{t("chain.broken_title")}</b><p>{t("chain.broken_body", { id: chain?.first_bad_id ?? 0 })} <Link href="/audit">{t("chain.broken_link")}</Link></p></div></div></div>}
          <main className="main" id="main" tabIndex={-1}>{children}</main>
          <div className="disclaimer"><Icon name="info" />{t("brand.disclaimer")} {t("brand.disclaimer_admin")}<span className="mono">v{process.env.NEXT_PUBLIC_APP_VERSION} admin</span></div>
        </div>
      </div>
      <Palette open={palette} onClose={() => setPalette(false)} />
      <Cheats open={cheats} onClose={() => setCheats(false)} />
    </Ctx.Provider>
  );
}
