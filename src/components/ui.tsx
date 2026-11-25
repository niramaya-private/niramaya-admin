"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { ICONS, type IconName } from "./icons";
import { t } from "@/i18n";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function Icon({ name, className, size }: { name: IconName; className?: string; size?: number }) {
  return <svg aria-hidden viewBox="0 0 24 24" className={cx("ic", className)} style={size ? { width: size, height: size } : undefined} dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}

type BtnVariant = "primary" | "outline" | "danger" | "ghost";
/** One filled button per page. Outline is the default look, danger is a red outline (spec 0019, admin notes). */
export function Button({ variant = "outline", size = "md", icon, className, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" | "lg"; icon?: IconName }) {
  return <button type="button" {...p} className={cx("btn", variant !== "outline" && variant, size !== "md" && size, className)}>{icon && <Icon name={icon} />}{children}</button>;
}

type Tone = "on" | "confirmed" | "draft" | "unknown" | "off" | "stop" | "check" | "info" | "fine" | "saf" | "";
/** Every chip has an icon and a word. Colour is never the only signal. */
export function Chip({ tone = "", icon, children, className, sq }: { tone?: Tone; icon?: IconName; children: React.ReactNode; className?: string; sq?: boolean }) {
  return <span className={cx("chip", tone, sq && "sq", className)}>{icon && <Icon name={icon} />}{children}</span>;
}
/** Back compat vocabulary: the status words the console uses everywhere. */
const STATUS: Record<string, [Tone, IconName]> = {
  confirmed: ["confirmed", "check"], reviewed: ["confirmed", "check"], sealed: ["confirmed", "shield"], active: ["on", "check"], online: ["on", "wifi"], allowed: ["on", "check"], live: ["on", "check"], approved: ["on", "check"], done: ["on", "check"], justified: ["on", "check"],
  draft: ["draft", "pencil"], unreviewed: ["draft", "pencil"], not_reviewed: ["draft", "pencil"], partial: ["draft", "pencil"], unknown: ["unknown", "dash"], not_checked: ["unknown", "dash"], not_found: ["unknown", "dash"],
  pending: ["off", "clock"], offline: ["off", "dash"], revoked: ["off", "x"], ended: ["off", "dash"], deactivated: ["off", "x"], expired: ["off", "clock"], rejected: ["off", "x"], declined: ["off", "x"], open: ["check", "alert"], disabled: ["off", "x"],
  stop: ["stop", "alert"], denied: ["stop", "alert"], check: ["check", "alert"], flagged: ["check", "alert"], info: ["info", "info"], unjustified: ["stop", "alert"], error: ["stop", "alert"],
};
export function Status({ s, label }: { s: string; label?: string }) {
  const [tone, icon] = STATUS[s] ?? ["off", "dash"];
  return <Chip tone={tone} icon={icon}>{label ?? s}</Chip>;
}

export function Panel({ title, sub, action, children, footer, tight, className, id }: { title?: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; tight?: boolean; className?: string; id?: string }) {
  return (
    <section className={cx("panel", className)} aria-labelledby={title ? `${id ?? "p"}-h` : undefined}>
      {(title || action) && <header>{title && <h2 id={`${id ?? "p"}-h`}>{title}</h2>}{sub && <span className="sub">{sub}</span>}{action && <span className="right">{action}</span>}</header>}
      <div className={cx("body", tight && "tight")}>{children}</div>
      {footer && <footer>{footer}</footer>}
    </section>
  );
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return <div className="pagehead"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{action && <div className="acts">{action}</div>}</div>;
}

export const inputCls = "input";
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string | null; children: (id: string) => React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <div className={cx("field", className)}>
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span role="alert" className="err"><Icon name="alert" className="" size={12} />{error}</span>}
    </div>
  );
}

export function Notice({ tone = "wash", icon = "info", title, children, action, role }: { tone?: "info" | "check" | "stop" | "neem" | "wash"; icon?: IconName; title?: string; children?: React.ReactNode; action?: React.ReactNode; role?: "alert" | "status" }) {
  return (
    <div className={cx("notice", tone)} role={role ?? (tone === "stop" ? "alert" : undefined)}>
      <Icon name={icon} />
      <div className="grow" style={{ flex: 1 }}>{title && <b>{title}</b>}{children && <p>{children}</p>}</div>
      {action}
    </div>
  );
}
/** Says what happened and that nothing was lost. */
export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <Notice tone="stop" icon="alert" title={message} action={onRetry && <Button size="sm" icon="refresh" onClick={onRetry}>{t("common.retry")}</Button>}>{t("common.nothing_lost")}</Notice>;
}

export function Mascot({ state = "idle", size = 72, ring }: { state?: string; size?: number; ring?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={`/nirmaya/nirmaya-${state}.svg`} alt="" width={size} height={size} />;
  return ring ? <span className="mascot">{img}</span> : img;
}
/** A sentence and an action. Nirmaya when nothing is wrong, a plain icon when a filter hides rows. */
export function Empty({ title, hint, action, mascot, icon = "search" }: { title: string; hint?: string; action?: React.ReactNode; mascot?: string; icon?: IconName }) {
  return (
    <div className="empty">
      {mascot ? <Mascot state={mascot} ring /> : <Icon name={icon} className="lg" size={28} />}
      <h3>{title}</h3>{hint && <p>{hint}</p>}{action}
    </div>
  );
}

/** Skeleton rows with the final column count, so nothing jumps when data lands. */
export function Loading({ rows = 5 }: { rows?: number }) {
  return <div aria-busy="true" aria-label={t("common.loading")} role="status" className="panel" style={{ padding: 14 }}>{Array.from({ length: rows }, (_, i) => <div key={i} className="skel" style={{ height: 14, margin: "14px 0", width: `${92 - (i % 3) * 14}%` }} />)}</div>;
}
export function SkeletonRows({ cols, rows = 6 }: { cols: number; rows?: number }) {
  return <>{Array.from({ length: rows }, (_, r) => <tr key={r} aria-hidden>{Array.from({ length: cols }, (_, c) => <td key={c}><div className="skel" style={{ width: `${55 + ((r + c) % 4) * 11}%` }} /></td>)}</tr>)}</>;
}

/** Table frame: wash header, 38 px rows, honest footer. Children are the body rows. */
export function Table({ head, children, caption, footer, className }: { head: (string | { label: string; cls?: string })[]; children: React.ReactNode; caption: string; footer?: React.ReactNode; className?: string }) {
  return (
    <div className="tablewrap">
      <div className="scrollx">
        <table className={cx("tbl", className)}>
          <caption className="sr">{caption}</caption>
          <thead><tr>{head.map((h, i) => { const o = typeof h === "string" ? { label: h } : h; return <th key={i} scope="col" className={o.cls}>{o.label}</th>; })}</tr></thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      {footer && <div className="tfoot">{footer}</div>}
    </div>
  );
}
export const Td = ({ children, className, colSpan }: { children?: React.ReactNode; className?: string; colSpan?: number }) => <td className={className} colSpan={colSpan}>{children}</td>;

/** A focusable row: Up and Down move between rows, Enter opens, x selects. */
export function Row({ onOpen, onSelect, selected, children }: { onOpen?: () => void; onSelect?: () => void; selected?: boolean; children: React.ReactNode }) {
  return (
    <tr tabIndex={0} aria-selected={selected} onClick={onOpen}
      onKeyDown={(e) => {
        const el = e.currentTarget;
        if (e.target !== el) return;
        if (e.key === "Enter") { e.preventDefault(); onOpen?.(); }
        if (e.key === "x" && onSelect) { e.preventDefault(); onSelect(); }
        if (e.key === "ArrowDown") { e.preventDefault(); (el.nextElementSibling as HTMLElement | null)?.focus(); }
        if (e.key === "ArrowUp") { e.preventDefault(); (el.previousElementSibling as HTMLElement | null)?.focus(); }
      }}>{children}</tr>
  );
}

export function Pager({ offset, page, total, onPage, note }: { offset: number; page: number; total: number; onPage: (o: number) => void; note?: string }) {
  return (
    <>
      <span>{total === 0 ? t("common.none_shown") : t("common.range", { from: offset + 1, to: Math.min(offset + page, total), total })}</span>
      {note && <span>{note}</span>}
      <span className="right"><Button size="sm" disabled={offset === 0} onClick={() => onPage(Math.max(0, offset - page))}>{t("common.prev")}</Button><Button size="sm" disabled={offset + page >= total} onClick={() => onPage(offset + page)}>{t("common.next")}</Button></span>
    </>
  );
}

export function Avatar({ name, size, saf }: { name: string; size?: "sm" | "lg"; saf?: boolean }) {
  const ini = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return <span className={cx("avatar", size, saf && "saf")} aria-hidden>{ini}</span>;
}

export function Tabs({ tabs, value, onChange, label }: { tabs: { id: string; label: string; count?: number | string }[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((x) => <button key={x.id} role="tab" aria-selected={value === x.id} onClick={() => onChange(x.id)}>{x.label}{x.count !== undefined && <span className="pill">{x.count}</span>}</button>)}
    </div>
  );
}
export function Seg<T extends string | number>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map((o) => <button key={String(o.id)} aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>;
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={cx("switch", on && "on")} onClick={() => onChange(!on)} />;
}

function useFocusReturn(open: boolean) {
  const prev = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) prev.current = document.activeElement as HTMLElement | null;
    else if (prev.current) { prev.current.focus?.(); prev.current = null; }
  }, [open]);
}

/** A native dialog: the browser traps focus and Escape closes it. Focus returns to the trigger. */
export function Dialog({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useFocusReturn(open);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); else if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className="sheetdlg" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && <div className="sheet" style={wide ? { width: 720 } : undefined} role="document">
        <header><h2>{title}</h2></header>
        <div className="body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>}
    </dialog>
  );
}

/** Right drawer, 460 px. Scrim click and Escape close it, focus moves in and returns to the trigger. */
export function Drawer({ open, onClose, title, children, footer, chips }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; chips?: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useFocusReturn(open);
  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>("input,select,textarea,button:not([data-close])")?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <>
      <div className={cx("scrim", open && "open")} onClick={onClose} aria-hidden />
      <aside ref={ref} className={cx("drawer", open && "open")} role="dialog" aria-modal={open} aria-label={title} aria-hidden={!open} inert={!open}>
        <header><h2>{title}</h2>{chips}<Button variant="ghost" size="sm" className="right" aria-label={t("common.close")} data-close onClick={onClose}><Icon name="x" /></Button></header>
        <div className="scroll">{open && children}</div>
        {footer && <footer>{footer}</footer>}
      </aside>
    </>
  );
}

type ToastItem = { id: number; text: string; tone: "ok" | "danger"; undo?: () => void };
type ToastFn = (text: string, tone?: "ok" | "danger", undo?: () => void) => void;
const ToastCtx = createContext<ToastFn>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback<ToastFn>((text, tone = "ok", undo) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone, undo }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" style={{ position: "fixed", bottom: 44, right: 20, zIndex: 60, display: "flex", flexDirection: "column", gap: 8, width: 340, maxWidth: "92vw" }}>
        {items.map((i) => <div key={i.id} className={cx("toast", i.tone === "danger" && "bad")}>{i.text}{i.undo && <button style={{ marginLeft: 10, color: "var(--saffron)", fontWeight: 600 }} onClick={i.undo}>{t("common.undo")}</button>}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

export function SourceChip({ label }: { label: string }) { return <span className="chip sq">{label}</span>; }

/** A clinical style banner, kept for family likeness with the doctor app. Real risk only. */
export function SeverityBanner({ severity, title, children }: { severity: "stop" | "check" | "info" | "not_checked"; title: React.ReactNode; children?: React.ReactNode }) {
  const tone = severity === "not_checked" ? "wash" : severity;
  return <Notice tone={tone} icon={severity === "info" ? "info" : severity === "not_checked" ? "dash" : "alert"} title={String(title)}>{children}</Notice>;
}

export const when = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";
export const clock = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "-";
/** "41 min ago", "3 h ago", "2 days ago" and "in 23 h" for expiry. */
export function rel(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "-";
  const m = Math.round((new Date(iso).getTime() - now) / 60000), a = Math.abs(m);
  const u = a < 60 ? `${a} min` : a < 2880 ? `${Math.round(a / 60)} h` : `${Math.round(a / 1440)} days`;
  return m < 0 ? t("time.ago", { v: u }) : t("time.in", { v: u });
}

/** Severity as a chip with an icon and the word. */
export const sevChip = (s: string) => s.startsWith("stop") ? <Chip tone="stop" icon="alert">{t(`sev.${s.replace(/ /g, "_")}`)}</Chip> : s === "check" ? <Chip tone="check" icon="alert">{t("sev.check")}</Chip> : s === "info" ? <Chip tone="info" icon="info">{t("sev.info")}</Chip> : <Chip tone="unknown" icon="dash">{t("sev.not_checked")}</Chip>;
