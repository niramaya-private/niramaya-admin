import type { IconName } from "@/components/app/icons";

/**
 * Every screen behind the sign-in, in rail order, with its "go to" letter.
 *
 * One list for the rail, the command palette and the `g` shortcuts, so a
 * route added to the app cannot be reachable from one and missing from the
 * others. Labels, group names and keywords are i18n keys, never literal text.
 */
export type RouteGroup = "menu" | "trust" | "operations" | "settings";
export type NavCount = "approvals" | "breakGlass" | "privacy" | "rules";

export interface AppRoute {
  href: string;
  /** i18n key of the rail label. */
  label: string;
  icon: IconName;
  /** The second key of its `g` sequence. */
  key: string;
  /** The rail group it sits under. Settings sits alone below the groups. */
  group: RouteGroup;
  /** i18n key of the other words a person might type in the palette to find it. */
  keywords: string;
  /** Which live count the rail shows at the end of the row. */
  count?: NavCount;
}

export const APP_ROUTES: AppRoute[] = [
  { href: "/", label: "nav.overview", icon: "overview", key: "o", group: "menu", keywords: "kw.overview" },
  { href: "/approvals", label: "nav.approvals", icon: "approvals", key: "a", group: "menu", keywords: "kw.approvals", count: "approvals" },
  { href: "/staff", label: "nav.staff", icon: "staff", key: "s", group: "menu", keywords: "kw.staff" },
  { href: "/departments", label: "nav.departments", icon: "departments", key: "d", group: "menu", keywords: "kw.departments" },
  { href: "/devices", label: "nav.devices", icon: "devices", key: "v", group: "menu", keywords: "kw.devices" },
  { href: "/patients", label: "nav.patients", icon: "patients", key: "p", group: "menu", keywords: "kw.patients" },
  { href: "/audit", label: "nav.audit", icon: "audit", key: "t", group: "trust", keywords: "kw.audit" },
  { href: "/break-glass", label: "nav.break_glass", icon: "breakglass", key: "b", group: "trust", keywords: "kw.break_glass", count: "breakGlass" },
  { href: "/consents", label: "nav.consents", icon: "consents", key: "c", group: "trust", keywords: "kw.consents" },
  { href: "/privacy", label: "nav.privacy", icon: "privacy", key: "y", group: "trust", keywords: "kw.privacy", count: "privacy" },
  { href: "/safety-rules", label: "nav.safety_rules", icon: "rules", key: "f", group: "trust", keywords: "kw.safety_rules", count: "rules" },
  { href: "/drugs", label: "nav.drugs", icon: "drugs", key: "m", group: "operations", keywords: "kw.drugs" },
  { href: "/reports", label: "nav.reports", icon: "reports", key: "r", group: "operations", keywords: "kw.reports" },
  { href: "/system", label: "nav.system", icon: "system", key: "x", group: "operations", keywords: "kw.system" },
  { href: "/settings", label: "nav.settings", icon: "settings", key: ",", group: "settings", keywords: "kw.settings" },
];

export function routeForPath(pathname: string): AppRoute | undefined {
  return APP_ROUTES.find((r) => pathname === r.href || pathname.startsWith(`${r.href}/`));
}

/** How a recently visited page is named in the palette, or null for a page not worth listing. */
export function recentPage(path: string): { label: string; icon: IconName } | null {
  // An open insight lives at /insights/view?id=..., and only the path is kept, so
  // it cannot be reopened from here; it is deliberately not listed.
  const route = APP_ROUTES.find((r) => r.href === path);
  return route ? { label: route.label, icon: route.icon } : null;
}

const RECENT_KEY = "sorted:recent-pages";
const RECENT_MAX = 6;

/**
 * Recently visited pages, newest first, in this browser only.
 *
 * Every storage access is wrapped: `localStorage` throws in some private
 * windows and when site data is blocked, and a convenience list is never worth
 * a crashed shell. Only the path is kept, never a query string, so nothing a
 * person searched for is written to disk.
 */
export function readRecentPages(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((p): p is string => typeof p === "string" && recentPage(p) !== null)
      : [];
  } catch {
    return [];
  }
}

export function recordRecentPage(path: string): void {
  if (!recentPage(path)) return;
  try {
    const next = [path, ...readRecentPages().filter((p) => p !== path)].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the palette simply has no recent pages.
  }
}
