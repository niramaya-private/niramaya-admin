"use client";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function Button({ variant = "primary", size = "md", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" | "outline"; size?: "sm" | "md" }) {
  const v = { primary: "bg-brand-600 text-white hover:bg-brand-700", ghost: "text-ink hover:bg-brand-50", outline: "border border-line bg-card text-ink hover:bg-brand-50", danger: "bg-danger text-white hover:opacity-90" }[variant];
  return <button {...p} className={cx("inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50", size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm", v, className)} />;
}

const TONES = { neutral: "bg-brand-50 text-ink border-line", ok: "bg-ok-bg text-ok border-transparent", warn: "bg-warn-bg text-warn border-transparent", danger: "bg-danger-bg text-danger border-transparent", info: "bg-info-bg text-info border-transparent" };
export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium", TONES[tone])}>{children}</span>;
}

export function Card({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-xl border border-line bg-card", className)}>
      {(title || action) && <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3"><h2 className="text-sm font-semibold">{title}</h2>{action}</header>}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-muted">{sub}</p>}</div>
      {action}
    </div>
  );
}

export const inputBase = "h-10 rounded-lg border border-line bg-card px-3 text-sm text-ink placeholder:text-muted disabled:opacity-60";
export const inputCls = `${inputBase} w-full`;
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-muted">{label}</label>
      {children(id)}
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ErrorNote({ message, onRetry, retryLabel = "Try again" }: { message: string; onRetry?: () => void; retryLabel?: string }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">
      <span>{message}</span>{onRetry && <Button variant="outline" size="sm" onClick={onRetry}>{retryLabel}</Button>}
    </div>
  );
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return <div className="flex flex-col items-center gap-2 py-10 text-center"><p className="font-medium">{title}</p>{hint && <p className="max-w-sm text-muted">{hint}</p>}{action}</div>;
}

export function Loading({ rows = 4 }: { rows?: number }) {
  return <div aria-busy="true" aria-label="Loading" className="space-y-2">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-brand-50" />)}</div>;
}

export function Table({ head, children, caption }: { head: string[]; children: React.ReactNode; caption: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-card">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-brand-50 text-xs uppercase tracking-wide text-muted"><tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className }: { children?: React.ReactNode; className?: string }) => <td className={cx("px-3 py-2.5 align-top", className)}>{children}</td>;

/** A native dialog: the browser traps focus and closes it on Escape. */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal(); else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={cx("m-auto w-[min(92vw,34rem)] rounded-xl border border-line bg-card p-0 text-ink backdrop:bg-black/40", wide && "w-[min(92vw,48rem)]")}>
      {open && <div className="p-5"><div className="mb-4 flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{title}</h2>
        <button aria-label="Close" onClick={onClose} className="rounded p-1 text-muted hover:bg-brand-50">✕</button></div>{children}</div>}
    </dialog>
  );
}

type Toast = { id: number; text: string; tone: "ok" | "danger" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "danger") => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: "ok" | "danger" = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex w-80 max-w-[92vw] flex-col gap-2">
        {items.map((t) => <div key={t.id} className={cx("rounded-lg border px-3 py-2 text-sm shadow-lg", t.tone === "ok" ? "border-line bg-card" : "border-transparent bg-danger-bg text-danger")}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}

export function Kpi({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "warn" | "danger" }) {
  return (
    <div className={cx("rounded-xl border bg-card p-4", tone === "warn" ? "border-warn" : tone === "danger" ? "border-danger" : "border-line")}>
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export const when = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";
