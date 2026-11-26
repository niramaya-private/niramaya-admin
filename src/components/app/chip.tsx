import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/app/icons";
import { t } from "@/i18n";
import { Avatar as Face } from "@/components/app/primitives/rows";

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
  confirmed: "border-pine-2 bg-ink-wash text-pine",
  on: "border-transparent bg-ink-wash text-pine",
  draft: "border-dashed border-dim-2 bg-surface text-dim-2",
  unknown: "border-dashed border-line bg-surface text-dim-2",
  off: "border-line bg-surface text-dim-2",
  stop: "border-alert bg-stop-bg text-ink",
  check: "border-bucket-fixed bg-check-bg text-ink",
  info: "border-info bg-info-bg text-ink",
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
        "inline-flex items-center gap-6 whitespace-nowrap rounded-pill border-hair px-10 py-2",
        "font-sans text-caption font-medium",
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
    <span className="inline-flex items-center rounded-pill border-hair border-line bg-surface px-8 py-2 font-sans text-caption text-dim-2">
      {children}
    </span>
  );
}

/** A person: a friendly Lorelei face drawn from the name (the same name, the same face). `initials` draws a role badge instead. */
export function Avatar({ name, size = 30, className, initials = false }: { name: string; size?: number; className?: string; initials?: boolean }) {
  if (!initials) return <Face name={name} size={size} className={className} />;
  const text = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cn("grid flex-none place-items-center rounded-pill bg-ink-wash font-sans text-caption font-semibold text-pine", className)}
    >
      {text}
    </span>
  );
}
