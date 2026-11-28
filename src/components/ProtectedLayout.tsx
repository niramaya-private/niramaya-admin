"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import type { Dash } from "@/lib/types";
import { Icon } from "@/components/app/icons";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { dialogProps, OVERLAY_Z, useOverlay } from "@/components/app/overlay";
import { Notice } from "@/components/app/primitives";
import { Mark } from "@/components/art/mark";
import { OpenPaletteButton, ShortcutProvider, type NavCount } from "@/components/app/shortcuts";
import { Rail } from "@/components/app/shell/Rail";
import { useAuth } from "@/components/Auth";
import { clock } from "@/components/app/format";
import { t } from "@/i18n";

/**
 * Niramaya Admin · the application shell
 *
 * THE RAIL. Ink: the brand, three groups of screens (Menu, Trust and safety, Operations), Settings
 * and the person's chip (`shell/Rail.tsx`). A pill slides behind the current screen, and the
 * screens that have things waiting carry their count. Screens are ink-stroke glyphs with no fill.
 * It gets no entrance animation: this is a screen opened every morning.
 *
 * MOBILE. The rail becomes a left sheet, not a bottom tab bar. Fifteen routes do not survive five
 * slots.
 *
 * KEYBOARD. The shell hosts the shortcut system (`ShortcutProvider`): Cmd/Ctrl+K for the command
 * palette, `?` for the list of shortcuts, `g` then a letter to go to a screen.
 *
 * It also owns the two live facts any screen may need: the counts of things waiting for a person,
 * and the audit chain check (one per ten minutes per tab, because every check writes an audit row).
 */

export type Chain = { ok: boolean; checked: number; first_bad_id?: number; at: string } | null;
/** `chainFailed`: the last check could not run at all (network or server). That is Unknown, never intact. */
type ShellCtx = { chain: Chain; chainFailed: boolean; verify: () => Promise<Chain> };
const Ctx = createContext<ShellCtx>({ chain: null, chainFailed: false, verify: async () => null });
/** Pages that verify the chain tell the shell, so the chip and the banner never lie. */
export const useShell = () => useContext(Ctx);

const CHAIN_KEY = "niramaya.admin.chain";
const CHAIN_TTL_MS = 10 * 60 * 1000;

function useCounts(): Record<NavCount, number> {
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

export function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const { user, signOut } = useAuth();
  const counts = useCounts();
  const [signingOut, setSigningOut] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const sheetRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  // The drawer is an overlay like any other (`useOverlay`): Escape closes it, Tab stays inside it,
  // the page behind it holds still, and focus goes back to the menu button on any way of closing.
  // A closed drawer is only translated off screen, so `inertWhenClosed` keeps its links out of the
  // tab order.
  useOverlay({ open: sheetOpen, onClose: closeSheet, panelRef: sheetRef, triggerRef: menuButtonRef, inertWhenClosed: true });

  // Close the sheet on route change: otherwise tapping a link leaves it over the new page.
  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  const [chain, setChain] = useState<Chain>(null);
  const [chainFailed, setChainFailed] = useState(false);
  const verify = useCallback(async () => {
    try {
      const r = (await api<{ ok: boolean; checked: number; first_bad_id?: number }>("/api/admin/audit/verify")).data;
      const c = { ...r, at: new Date().toISOString() };
      setChain(c);
      setChainFailed(false);
      sessionStorage.setItem(CHAIN_KEY, JSON.stringify(c));
      return c;
    } catch {
      // The old result stays on screen with its own time; a first check that fails is shown as not checked.
      setChainFailed(true);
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
  // On the audit page the page itself carries the same alert with the Verify button beside it, so the shell does not stack a second copy.
  const broken = chain && !chain.ok && pathname !== "/audit";
  const name = user?.name ?? user?.identifier ?? "";
  const startSignOut = () => {
    setSigningOut(true);
    void signOut();
  };

  return (
    <Ctx.Provider value={{ chain, chainFailed, verify }}>
      <ShortcutProvider>
        {/*
          ONE SCROLLER PER BREAKPOINT. At `lg` and up the shell is exactly the viewport and
          `<main>` scrolls on its own, which keeps the rail fixed beside a long list. Below `lg`
          the DOCUMENT scrolls instead, so the browser's own chrome can collapse. The shell is
          `relative` so absolutely positioned screen-reader labels cannot make the document taller
          than the window.
        */}
        <div className="relative flex min-h-screen flex-col bg-bg text-ink lg:h-screen lg:flex-row lg:overflow-hidden">
          <a
            href="#main"
            className="sr-only font-sans text-caption font-semibold focus:not-sr-only focus:absolute focus:left-18 focus:top-18 focus:z-[60] focus:rounded-pill focus:border-panel focus:border-ink focus:bg-bg focus:px-18 focus:py-10 focus:text-ink focus:no-underline"
          >
            {t("common.skip")}
          </a>

          {/* ── mobile top bar: sticky, so the only route out of a page never scrolls away ── */}
          <header className="sticky top-0 z-30 flex h-[var(--app-bar-h)] flex-none items-center justify-between gap-12 border-b-panel border-ink bg-bg px-18 lg:hidden">
            <p className="m-0 flex items-center gap-8 font-serif text-h3 font-medium leading-none"><Mark size={24} />Niramaya</p>
            <div className="flex items-center gap-10">
              <NotificationsBell counts={counts} />
              <OpenPaletteButton />
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setSheetOpen(true)}
                aria-expanded={sheetOpen}
                aria-label={t("nav.open")}
                aria-controls="app-nav-sheet"
                className="grid h-44 w-44 place-items-center rounded-pill border-panel border-ink bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
              >
                <Icon name="menu" size={20} />
              </button>
            </div>
          </header>

          {/* ── desktop rail ── */}
          <aside className="rail-surface hidden w-rail flex-none flex-col overflow-y-auto px-14 pb-18 pt-[clamp(14px,3vh,26px)] lg:flex">
            <Rail pathname={pathname} name={name} counts={counts} onSignOut={startSignOut} signingOut={signingOut} showBell />
          </aside>

          {/* ── mobile sheet ── */}
          <div
            aria-hidden={!sheetOpen}
            className={cn(
              "fixed inset-0 bg-[var(--scrim)] transition-opacity duration-drawer ease-drawer lg:hidden",
              OVERLAY_Z.drawerScrim,
              sheetOpen ? "opacity-[var(--scrim-drawer)]" : "pointer-events-none opacity-0"
            )}
            onClick={closeSheet}
          />
          <div
            id="app-nav-sheet"
            ref={sheetRef}
            {...dialogProps({ label: t("nav.label"), modal: sheetOpen })}
            tabIndex={-1}
            className={cn(
              "rail-surface fixed inset-y-0 left-0 flex w-[288px] flex-col overflow-y-auto",
              OVERLAY_Z.drawer,
              "px-14 pb-18 pt-18",
              // Visibility transitions with the slide: it stays visible for the whole close
              // animation and flips to hidden only once the drawer is off screen.
              "transition-[transform,visibility] duration-drawer ease-drawer lg:hidden",
              "motion-reduce:transition-none",
              sheetOpen ? "visible translate-x-0" : "invisible -translate-x-full"
            )}
          >
            <div className="mb-18 flex items-center justify-end">
              <button
                type="button"
                onClick={closeSheet}
                aria-label={t("nav.close")}
                className="grid h-44 w-44 place-items-center rounded-pill border-panel border-ink bg-transparent text-ink"
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            <Rail pathname={pathname} name={name} counts={counts} onNavigate={closeSheet} onSignOut={startSignOut} signingOut={signingOut} />
          </div>

          {/* ── the only thing that scrolls, from `lg` up ── */}
          <main id="main" className="min-w-0 flex-1 px-18 pb-44 pt-22 lg:overflow-y-auto lg:px-44 lg:pt-32">
            <div className="mx-auto w-full max-w-[1480px]">
            {broken ? (
              <Notice
                className="mb-22 max-w-none"
                title={chain?.first_bad_id ? t("chain.broken_title", { id: chain.first_bad_id.toLocaleString("en-IN") }) : t("chain.broken_title_unknown")}
                body={
                  <>
                    {chain?.first_bad_id ? t("chain.broken_body", { id: chain.first_bad_id.toLocaleString("en-IN"), time: clock(chain.at) }) : t("chain.broken_body_unknown", { time: clock(chain?.at) })}{" "}
                    <Link href="/audit" className="text-ink underline underline-offset-[3px]">
                      {t("chain.broken_link")}
                    </Link>
                  </>
                }
              />
            ) : null}
            {children}
            </div>
          </main>
        </div>
      </ShortcutProvider>
    </Ctx.Provider>
  );
}
