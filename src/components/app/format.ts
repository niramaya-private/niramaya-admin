import { t } from "@/i18n";

/** "25 Nov, 14:05": a short date and time for a row. */
export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";

export const clock = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "-";

/** "41 min ago", "3 h ago", "2 days ago", and "in 23 h" for an expiry. */
export function rel(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "-";
  const diff = new Date(iso).getTime() - now;
  if (Math.abs(diff) < 60_000) return t("time.just_now");
  const m = Math.round(diff / 60000);
  const a = Math.abs(m);
  const unit = a < 60 ? `${a} min` : a < 2880 ? `${Math.round(a / 60)} h` : `${Math.round(a / 1440)} days`;
  return m < 0 ? t("time.ago", { v: unit }) : t("time.in", { v: unit });
}
