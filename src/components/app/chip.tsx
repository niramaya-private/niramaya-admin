import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/app/icons";
import { t } from "@/i18n";

/**
 * A status chip: a small pill, an icon and a word. Colour is never the only signal.
 *
 * The vocabulary is honest about machine output. Draft is dashed (a machine wrote
 * it, nobody has confirmed it), Unknown is dashed and quiet (nothing was checked,
 * which is never shown as OK), and only `stop` and `check` carry the alert and
 * amber colours, because those two mean real risk and nothing else does.
 */
export type ChipTone = "confirmed" | "on" | "draft" | "unknown" | "off" | "stop" | "check" | "info";

const TONE: Record<ChipTone, string> = {
  confirmed: "border-ink bg-surface text-ink",
  on: "border-bucket-invest bg-surface text-ink",
  draft: "border-dashed border-dim-2 bg-surface text-dim-2",
  unknown: "border-dashed border-rule-2 bg-surface text-dim-2",
  off: "border-rule-2 bg-surface text-dim-2",
  stop: "border-alert bg-surface text-alert",
  check: "border-bucket-fixed bg-surface text-ink",
  info: "border-bucket-savings bg-surface text-ink",
};

export function Chip({
  tone = "off",
  icon,
  children,
  className,
}: {
  tone?: ChipTone;
  icon?: IconName;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-4 whitespace-nowrap rounded-pill border-hair px-8 py-2",
        "font-num text-micro uppercase tracking-micro",
        TONE[tone],
        className
      )}
    >
      {icon ? <Icon name={icon} size={11} /> : null}
      {children}
    </span>
  );
}

/** The status words the console uses everywhere, each with its tone and icon. */
const STATUS: Record<string, [ChipTone, IconName]> = {
  confirmed: ["confirmed", "check"], reviewed: ["confirmed", "check"], sealed: ["confirmed", "check"],
  active: ["on", "check"], online: ["on", "wifi"], allowed: ["on", "check"], live: ["on", "check"],
  approved: ["on", "check"], done: ["on", "check"], justified: ["on", "check"],
  draft: ["draft", "pencil"], unreviewed: ["draft", "pencil"], not_reviewed: ["draft", "pencil"], partial: ["draft", "pencil"],
  unknown: ["unknown", "dash"], not_checked: ["unknown", "dash"], not_found: ["unknown", "dash"],
  pending: ["off", "clock"], offline: ["off", "dash"], revoked: ["off", "close"], ended: ["off", "dash"],
  deactivated: ["off", "close"], expired: ["off", "clock"], rejected: ["off", "close"], declined: ["off", "close"], disabled: ["off", "close"],
  open: ["check", "alert"], check: ["check", "alert"], flagged: ["check", "alert"],
  stop: ["stop", "alert"], denied: ["stop", "alert"], unjustified: ["stop", "alert"], error: ["stop", "alert"],
  info: ["info", "info"],
};

export function Status({ s, label }: { s: string; label?: string }) {
  const [tone, icon] = STATUS[s] ?? ["off", "dash"];
  return (
    <Chip tone={tone} icon={icon}>
      {label ?? s}
    </Chip>
  );
}

/** Severity as a chip with an icon and the word. Red and amber only ever mean real risk. */
export function SeverityChip({ severity }: { severity: string }) {
  if (severity.startsWith("stop")) return <Chip tone="stop" icon="alert">{t(`sev.${severity.replace(/ /g, "_")}`)}</Chip>;
  if (severity === "check") return <Chip tone="check" icon="alert">{t("sev.check")}</Chip>;
  if (severity === "info") return <Chip tone="info" icon="info">{t("sev.info")}</Chip>;
  return <Chip tone="unknown" icon="dash">{t("sev.not_checked")}</Chip>;
}

/** A neutral source or kind tag: no state, just a label. */
export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-pill border-hair border-rule-2 bg-surface px-8 py-2 font-num text-micro uppercase tracking-micro text-dim-2">
      {children}
    </span>
  );
}

/** Two initials in a pink circle. The user chip and staff rows use it. */
export function Avatar({ name, size = 30, className }: { name: string; size?: number; className?: string }) {
  const initials = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cn("grid flex-none place-items-center rounded-pill bg-bucket-guiltfree font-sans text-caption font-semibold text-ink", className)}
    >
      {initials}
    </span>
  );
}
