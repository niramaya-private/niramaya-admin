"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { describeShortcut } from "@/lib/shortcuts";
import type { Dash } from "@/lib/types";
import { Icon } from "@/components/app/icons";
import { Notice, useScrollLock } from "@/components/app/primitives";
import { Avatar } from "@/components/app/chip";
import { Wordmark } from "@/components/app/wordmark";
import { APP_ROUTES, OpenPaletteButton, ShortcutHint, ShortcutProvider, routeForPath, type AppRoute } from "@/components/app/shortcuts";
import { useAuth } from "@/components/Auth";
import { t } from "@/i18n";

/**
 * Niramaya Admin · the application shell
 *
 * A dark rail (232px) with grouped navigation, the wordmark and a notification
 * bell on top, the settings link and the user chip at the foot. Below `lg` the
 * rail becomes a left sheet behind a sticky top bar, and the document scrolls.
 * The shell hosts the shortcut system: Cmd/Ctrl+K opens the command palette,
 * `?` lists the shortcuts and `g` then a letter goes to a screen.
 *
 * It also owns the two live facts every screen may need: the counts of things
 * waiting for a person, and the audit chain check (one per ten minutes per tab,
 * because every check writes an audit row).
 */

export type Chain = { ok: boolean; checked: number; first_bad_id?: number; at: string } | null;
type ShellCtx = { chain: Chain; verify: () => Promise<Chain> };
const Ctx = createContext<ShellCtx>({ chain: null, verify: async () => null });
/** Pages that verify the chain tell the shell, so the chip and the banner never lie. */
export const useShell = () => useContext(Ctx);

const CHAIN_KEY = "niramaya.admin.chain";
const CHAIN_TTL_MS = 10 * 60 * 1000;

type Counts = { approvals: number; breakGlass: number; privacy: number; rules: number };

function useCounts(): Counts {
  const dash = useApi<Dash>("/api/admin/dashboard");
  const priv = useApi<unknown[]>("/api/admin/privacy-requests?status=open");
  const rules = useApi<{ rules: unknown[] }>("/api/admin/safety-rules");
  return {
    approvals: dash.data?.pending_approvals ?? 0,
    breakGlass: dash.data?.break_glass_unreviewed ?? 0,
    privacy: priv.data?.length ?? 0,
    rules: rules.data?.rules.length ?? 0,
  };
}

function NavRow({ route, count, current, onNavigate }: { route: AppRoute; count: number; current: boolean; onNavigate?: () => void }) {
  const label = t(route.label);
  return (
    <Link
      href={route.href}
      aria-current={current ? "page" : undefined}
      title={`${label} (${describeShortcut(`g ${route.key}`, "other")})`}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-12 rounded-pill px-12 py-8 text-body-s no-underline",
        "transition-colors duration-hover ease-out",
        current ? "bg-bg font-semibold text-ink" : "text-on-ink hover:bg-on-ink-hair"
      )}
    >
      <Icon name={route.icon} size={17} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count > 0 ? (
        <span className="rounded-pill bg-bucket-guiltfree px-8 py-2 font-num text-micro font-medium leading-none text-ink">{count}</span>
      ) : null}
    </Link>
  );
}

function BellMenu({ counts, align }: { counts: Counts; align: "rail" | "bar" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const items = [
    { href: "/approvals", icon: "approvals" as const, text: t("bell.approvals", { n: counts.approvals }), n: counts.approvals },
    { href: "/break-glass", icon: "breakglass" as const, text: t("bell.break_glass", { n: counts.breakGlass }), n: counts.breakGlass },
    { href: "/privacy", icon: "privacy" as const, text: t("bell.privacy", { n: counts.privacy }), n: counts.privacy },
  ].filter((i) => i.n > 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative flex-none">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={t("bell.label")}
        className={cn(
          "relative grid h-44 w-44 place-items-center rounded-pill border-hair bg-transparent transition-colors duration-hover ease-out",
          align === "rail" ? "border-on-ink-hair text-bg hover:bg-on-ink-hair" : "border-rule-2 text-ink hover:bg-ink-wash"
        )}
      >
        <Icon name="bell" size={17} />
        {items.length > 0 ? <span aria-hidden className="absolute right-12 top-10 h-8 w-8 rounded-pill bg-bucket-guiltfree" /> : null}
      </button>
      {open ? (
        <div
          className={cn(
            "reveal-in fixed z-[55] w-[300px] max-w-[calc(100vw-36px)] rounded-panel border-hair border-rule bg-surface p-14 text-ink",
            align === "rail" ? "left-[226px] top-[64px]" : "right-18 top-[64px]"
          )}
        >
          <p className="m-0 mb-8 px-10 font-num text-label uppercase tracking-label text-dim">{t("bell.title")}</p>
          {items.length === 0 ? (
            <p className="m-0 px-10 py-8 text-body-s text-dim-2">{t("bell.none")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} onClick={() => setOpen(false)} className="flex items-center gap-12 rounded-sm px-10 py-8 text-body-s text-ink no-underline hover:bg-ink-wash">
                    <Icon name={i.icon} size={17} />
                    <span className="min-w-0 flex-1">{i.text}</span>
                    <Icon name="chevronRight" size={14} className="text-dim-2" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Rail({ pathname, counts, onNavigate }: { pathname: string; counts: Counts; onNavigate?: () => void }) {
  const { user, signOut } = useAuth();
  const name = user?.name ?? user?.identifier ?? "";
  const groups = Array.from(new Set(APP_ROUTES.filter((r) => !r.footer).map((r) => r.group)));
  const current = routeForPath(pathname);
  const settings = APP_ROUTES.find((r) => r.footer);
  return (
    <>
      <div className="flex items-center justify-between gap-8 pl-12">
        <Link href="/" onClick={onNavigate} className="no-underline" aria-label={t("brand.admin")}>
          <Wordmark onInk />
        </Link>
        <BellMenu counts={counts} align="rail" />
      </div>
      <p className="m-0 mt-4 pl-[26px] font-num text-label uppercase tracking-label text-on-ink-micro">{t("brand.tag")}</p>

      <nav aria-label={t("nav.label")} className="mt-18 min-h-0 flex-1 overflow-y-auto">
        {groups.map((group, gi) => (
          <div key={group} className={gi > 0 ? "mt-18" : undefined}>
            <p className="m-0 px-12 pb-6 text-caption text-on-ink-micro">{t(group)}</p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {APP_ROUTES.filter((r) => !r.footer && r.group === group).map((route) => (
                <li key={route.href}>
                  <NavRow route={route} count={route.count ? counts[route.count] : 0} current={current?.href === route.href} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-14 flex-none">
        {settings ? <NavRow route={settings} count={0} current={current?.href === settings.href} onNavigate={onNavigate} /> : null}
        <div className="mt-10 border-t border-on-ink-hair pt-14">
          <div className="flex items-center gap-10">
            <Avatar name={name} />
            <div className="min-w-0">
              <p className="m-0 truncate text-caption text-on-ink">{name}</p>
              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-xs bg-transparent p-0 text-caption text-on-ink underline underline-offset-[3px] transition-colors duration-hover ease-out hover:text-bg"
              >
                {t("auth.sign_out")}
              </button>
            </div>
          </div>
          <ShortcutHint className="mt-12 flex text-on-ink-micro hover:text-bg" />
        </div>
      </div>
    </>
  );
}

export function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const counts = useCounts();
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const sheetRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  useScrollLock(sheetOpen);

  // Close the sheet on route change, so tapping a link does not leave it over the new page.
  useEffect(() => setSheetOpen(false), [pathname]);

  // A closed sheet is only translated off screen: `inert` takes its links out of the tab order.
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    if (sheetOpen) el.removeAttribute("inert");
    else el.setAttribute("inert", "");
  });

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSheetOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    sheetRef.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const [chain, setChain] = useState<Chain>(null);
  const verify = useCallback(async () => {
    try {
      const r = (await api<{ ok: boolean; checked: number; first_bad_id?: number }>("/api/admin/audit/verify")).data;
      const c = { ...r, at: new Date().toISOString() };
      setChain(c);
      sessionStorage.setItem(CHAIN_KEY, JSON.stringify(c));
      return c;
    } catch {
      return null;
    }
  }, []);
  useEffect(() => {
    try {
      const c = JSON.parse(sessionStorage.getItem(CHAIN_KEY) ?? "null") as Chain;
      if (c && Date.now() - new Date(c.at).getTime() < CHAIN_TTL_MS) {
        setChain(c);
        return;
      }
    } catch {
      // A bad stored value just means the check runs again.
    }
    void verify();
  }, [verify]);
  const broken = chain && !chain.ok;

  return (
    <Ctx.Provider value={{ chain, verify }}>
      <ShortcutProvider>
        <div className="flex min-h-screen flex-col bg-bg text-ink lg:h-screen lg:flex-row lg:overflow-hidden">
          <a
            href="#main"
            className="sr-only font-sans text-caption font-semibold focus:not-sr-only focus:absolute focus:left-18 focus:top-18 focus:z-[60] focus:rounded-pill focus:border-hair focus:border-ink focus:bg-bg focus:px-18 focus:py-10 focus:text-ink focus:no-underline"
          >
            {t("common.skip")}
          </a>

          {/* mobile top bar: sticky, so the only route out of a page never scrolls away */}
          <header className="sticky top-0 z-30 flex h-[var(--app-bar-h)] flex-none items-center justify-between gap-12 border-b border-rule bg-bg px-18 lg:hidden">
            <Wordmark />
            <div className="flex items-center gap-10">
              <BellMenu counts={counts} align="bar" />
              <OpenPaletteButton />
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setSheetOpen(true)}
                aria-expanded={sheetOpen}
                aria-controls="app-nav-sheet"
                aria-label={t("nav.open")}
                className="grid h-44 w-44 place-items-center rounded-pill border-hair border-rule-2 bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
              >
                <Icon name="menu" size={20} />
              </button>
            </div>
          </header>

          {/* desktop rail */}
          <aside className="hidden w-rail flex-none flex-col bg-ink px-14 pb-14 pt-22 text-on-ink lg:flex">
            <Rail pathname={pathname} counts={counts} />
          </aside>

          {/* mobile sheet */}
          <div
            aria-hidden={!sheetOpen}
            className={cn(
              "fixed inset-0 z-40 bg-ink transition-opacity duration-drawer ease-drawer lg:hidden",
              sheetOpen ? "opacity-[.5]" : "pointer-events-none opacity-0"
            )}
            onClick={closeSheet}
          />
          <div
            id="app-nav-sheet"
            ref={sheetRef}
            role="dialog"
            aria-modal={sheetOpen || undefined}
            aria-label={t("nav.label")}
            tabIndex={-1}
            className={cn(
              "fixed inset-y-0 left-0 z-50 flex w-[288px] max-w-[88vw] flex-col bg-ink px-14 pb-14 pt-22 text-on-ink",
              "transition-[transform,visibility] duration-drawer ease-drawer motion-reduce:transition-none lg:hidden",
              "focus-visible:outline-none",
              sheetOpen ? "visible translate-x-0" : "invisible -translate-x-full"
            )}
          >
            <Rail pathname={pathname} counts={counts} onNavigate={closeSheet} />
          </div>

          {/* the only thing that scrolls, from `lg` up */}
          <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-18 pb-44 pt-22 focus-visible:outline-none lg:overflow-y-auto lg:px-44 lg:pt-32">
            {broken ? (
              <Notice
                className="mb-22 max-w-none"
                title={t("chain.broken_title")}
                body={
                  <>
                    {t("chain.broken_body", { id: chain?.first_bad_id ?? 0 })}{" "}
                    <Link href="/audit" className="text-ink underline underline-offset-[3px]">
                      {t("chain.broken_link")}
                    </Link>
                  </>
                }
              />
            ) : null}
            {children}
            <p className="m-0 mt-44 flex flex-wrap items-center gap-x-8 gap-y-4 font-num text-micro uppercase tracking-micro text-dim">
              <Icon name="info" size={12} />
              <span>{t("brand.disclaimer")}</span>
              <span>{t("brand.disclaimer_admin")}</span>
              <span>v{process.env.NEXT_PUBLIC_APP_VERSION}</span>
            </p>
          </main>
        </div>
      </ShortcutProvider>
    </Ctx.Provider>
  );
}
