"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  APP_ROUTES,
  ShortcutHint,
  type AppRoute,
  type NavCount,
  type RouteGroup,
} from "@/components/app/shortcuts";
import { NotificationsBell } from "@/components/app/NotificationsBell";
import { t } from "@/i18n";
import { Icon } from "@/components/app/icons";
import { RailLink } from "./RailLink";

/**
 * The ink rail: brand, three groups of screens (Menu, Trust and safety,
 * Operations), Settings and the person's own chip. One component for the desktop rail and the phone
 * sheet. A single pill slides behind the current row (transform and height
 * only, measured from refs, so nothing in the layout moves).
 */

const GROUPS: RouteGroup[] = ["menu", "trust"];
/** The less-used screens sit behind one closed group, open on its own while one of them is current. */
const MORE: RouteGroup = "operations";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Rail({
  pathname,
  name,
  counts,
  onNavigate,
  onSignOut,
  signingOut,
  showBell = false,
}: {
  pathname: string;
  /** The signed-in admin's name, or the address they sign in with. */
  name: string;
  /** How many things are waiting on each screen that has a count. */
  counts: Record<NavCount, number>;
  onNavigate?: () => void;
  onSignOut: () => void;
  signingOut: boolean;
  /** The desktop rail carries the bell; the phone sheet does not, its top bar already does. */
  showBell?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ y: number; h: number } | null>(null);
  const [instant, setInstant] = useState(true);

  const measure = useCallback(() => {
    const root = rootRef.current;
    const el = root?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!root || !el || el.offsetHeight === 0) {
      setPill(null);
      return;
    }
    // Rows are `position: relative` descendants of `root`, so offsetTop chains to it.
    let y = 0;
    let node: HTMLElement | null = el;
    while (node && node !== root) {
      y += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    setPill({ y, h: el.offsetHeight });
  }, []);

  useIsoLayoutEffect(() => {
    measure();
  }, [measure, pathname]);

  // The first placement must not slide in from the top; later ones do.
  useEffect(() => {
    const id = requestAnimationFrame(() => setInstant(false));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setInstant(true);
      measure();
      requestAnimationFrame(() => setInstant(false));
    });
    ro.observe(root);
    // Web fonts landing after first paint change the height of the blocks above the links
    // without resizing the rail itself, so watch every block too.
    for (const child of Array.from(root.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [measure]);

  const row = (item: AppRoute) => (
    <li key={item.href}>
      <RailLink
        href={item.href}
        label={t(item.label)}
        icon={item.icon}
        shortcutKey={item.key}
        current={isCurrent(pathname, item.href)}
        waiting={item.count ? counts[item.count] : 0}
        pillOff={!pill}
        onNavigate={onNavigate}
      />
    </li>
  );

  const moreRoutes = APP_ROUTES.filter((r) => r.group === MORE);
  const moreCurrent = moreRoutes.some((r) => isCurrent(pathname, r.href));
  const [moreOpenByHand, setMoreOpenByHand] = useState(false);
  const moreOpen = moreOpenByHand || moreCurrent;

  const settings = APP_ROUTES.find((r) => r.group === "settings");
  const initial = (name.trim()[0] ?? "?").toUpperCase();

  return (
    <div
      ref={rootRef}
      className="relative flex min-h-full flex-1 flex-col gap-[clamp(18px,3.4vh,30px)]"
    >
      <span
        aria-hidden="true"
        className="rail-pill"
        data-ready={pill ? "true" : undefined}
        data-instant={instant ? "true" : undefined}
        style={pill ? { transform: `translateY(${pill.y}px)`, height: pill.h } : undefined}
      />

      <div className="flex items-center justify-between gap-12 px-12">
        <p className="m-0 flex items-center gap-8 font-disp text-[clamp(20px,3.2vh,24px)] font-extrabold leading-none tracking-disp">
          <span
            aria-hidden="true"
            className="grid h-[16px] w-[16px] flex-none grid-cols-2 gap-2 max-[700px]:hidden"
          >
            <b className="rounded-full bg-bucket-fixed" />
            <b className="rounded-full bg-bucket-invest" />
            <b className="rounded-full bg-bucket-savings" />
            <b className="rounded-full bg-bucket-guiltfree" />
          </span>
          Niramaya
        </p>
        {showBell ? <NotificationsBell counts={counts} /> : null}
      </div>


      <nav aria-label={t("nav.label")} className="flex flex-col gap-[clamp(16px,3vh,26px)]">
        {GROUPS.map((group) => (
          <div key={group}>
            <h6 className="rail-group-title">{t(`g.${group}`)}</h6>
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {APP_ROUTES.filter((r) => r.group === group).map(row)}
            </ul>
          </div>
        ))}
        <div>
          <h6 className="rail-group-title">
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-controls="rail-more"
              disabled={moreCurrent}
              onClick={() => setMoreOpenByHand((open) => !open)}
              className="flex w-full cursor-pointer items-center justify-between gap-8 border-0 bg-transparent p-0 text-left font-[inherit] text-[length:inherit] tracking-[inherit] text-[color:inherit] disabled:cursor-default"
            >
              <span>{t(`g.${MORE}`)}</span>
              <span className="flex items-center gap-6">
                {moreOpen ? null : <span className="opacity-70">{moreRoutes.length}</span>}
                <Icon name="chevronDown" size={14} className={moreOpen ? "rotate-180 transition-transform" : "transition-transform"} />
              </span>
            </button>
          </h6>
          <ul id="rail-more" className={`m-0 list-none flex-col gap-4 p-0 ${moreOpen ? "flex" : "hidden"}`}>
            {moreRoutes.map(row)}
          </ul>
        </div>
      </nav>

      <div className="mt-auto flex flex-col gap-[clamp(10px,1.8vh,16px)] border-t-hair border-rule pt-[clamp(10px,1.8vh,16px)]">
        {settings ? <ul className="m-0 list-none p-0">{row(settings)}</ul> : null}
        <div className="rounded-[18px] bg-[color-mix(in_srgb,var(--rail-wash)_55%,transparent)] p-14">
          <div className="flex items-center gap-12">
            <span
              aria-hidden="true"
              className="grid h-[40px] w-[40px] flex-none place-items-center rounded-full bg-bucket-guiltfree font-disp text-body font-extrabold text-on-bucket"
            >
              {initial}
            </span>
            <p
              className="m-0 min-w-0 flex-1 break-words font-disp text-body font-extrabold leading-[1.1] tracking-disp text-ink"
              title={name}
            >
              {name}
            </p>
          </div>
          <div className="mt-14 flex items-center gap-10">
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              className="tap inline-flex min-h-[34px] flex-1 items-center justify-center whitespace-nowrap rounded-pill border-hair border-rule bg-transparent px-10 py-6 font-sans text-caption font-semibold text-ink transition-colors duration-hover ease-out hover:border-ink disabled:cursor-default disabled:opacity-60"
            >
              {signingOut ? t("auth.signing_out") : t("auth.sign_out")}
            </button>
            <ShortcutHint variant="pill" className="max-[760px]:hidden" />
          </div>
        </div>
      </div>
    </div>
  );
}
