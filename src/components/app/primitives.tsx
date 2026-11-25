import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { Icon, type IconName } from "@/components/app/icons";

/**
 * Sorted · the shared surfaces
 *
 * Everything behind the login is built from these. Depth comes from strokes,
 * never from shadows: the only shadow in the whole system is the 2px flat
 * stamp under a primary button, and it is a stamp, not a lift.
 */

// ═══════════════════════════════════════════════════════════════════════════
// Panel · the container
// ═══════════════════════════════════════════════════════════════════════════

export function Panel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-panel border-hair border-rule bg-surface p-[24px]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A `Panel` whose body starts collapsed (or open, via `defaultOpen`) behind
 * a click on its own header. For supporting/audit-detail content that
 * doesn't need to compete with the primary content on a page for attention
 * on first load (a lots table under a holdings summary, a tax deduction
 * editor under the regime comparison a visit is usually actually for) —
 * everything is still one click away, just not fighting for the same amount
 * of visual weight as the thing the page is for. `meta` stays visible even
 * collapsed (e.g. a count), so the header alone answers "is there anything
 * here worth opening."
 */
export function CollapsiblePanel({
  title,
  meta,
  defaultOpen = false,
  children,
  className,
  id,
  open: controlledOpen,
  onOpenChange,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
  /** Forwarded to the root `Panel`: lets another screen deep-link here
   * (e.g. an anchor href="#this-id") the same way a plain `Panel` would. */
  id?: string;
  /**
   * Controlled mode. Pass this when the open state has to outlive the panel
   * itself (a parent that can briefly stop rendering it during a refetch) or
   * be set from outside (a deep link that should land on it opened). Without
   * it the panel keeps its own state, as before.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const open = controlledOpen ?? uncontrolledOpen;
  const bodyId = React.useId();
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  return (
    <Panel id={id} className={className}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={bodyId}
        className="mb-0 flex w-full items-center justify-between gap-14 bg-transparent p-0 text-left"
      >
        <SectionLabel>{title}</SectionLabel>
        <span className="flex items-center gap-10">
          {meta ? <SectionLabel className="text-right">{meta}</SectionLabel> : null}
          <Icon
            name="chevronDown"
            size={14}
            className={cn("transition-transform duration-hover ease-out", open && "rotate-180")}
          />
        </span>
      </button>
      {open ? (
        <div id={bodyId} className="reveal-in mt-14">
          {children}
        </div>
      ) : null}
    </Panel>
  );
}

/**
 * The § label. Mono, uppercase, tracked, --dim.
 *
 * --dim is 4.37:1 and fails AA at body size, which is exactly why it is
 * confined to this: a mono micro-label, never a sentence. If the string you
 * are about to set has a verb in it, you want `<Helper>` instead.
 */
export function SectionLabel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("block font-num text-label uppercase text-dim", className)}
      {...props}
    >
      {children}
    </span>
  );
}

/** Sentence-length secondary text. --dim-2 at 5.71:1: passes AA at any size. */
export function Helper({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("m-0 font-sans text-caption leading-[1.45] text-dim-2", className)} {...props}>
      {children}
    </p>
  );
}

export function PanelHeader({
  title,
  meta,
  id,
  className,
  children,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  id?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("mb-14 flex items-baseline justify-between gap-14", className)}>
      <SectionLabel id={id}>{title}</SectionLabel>
      {meta ? <SectionLabel className="text-right">{meta}</SectionLabel> : null}
      {children}
    </div>
  );
}

/** The footnote strip under a panel's content. Hairline above, mono, --dim. */
export function PanelFooter({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      className={cn(
        "mt-14 flex items-center gap-8 border-t border-rule pt-12",
        "m-0 font-num text-micro uppercase tracking-micro text-dim",
        className
      )}
    >
      {children}
    </p>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Figures · ink colours totals, always
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A font size that lets `text` fit the width of its container, capped at
 * `maxPx` and floored at `minPx`.
 *
 * WHY NOT BREAKPOINTS. A viewport breakpoint says nothing about the box a
 * figure actually sits in: at 1024px the dashboard's 7fr column is about
 * 350px wide, and a 108px "₹93,459" ran out of its panel, while an eight-digit
 * "₹1,23,45,678" overflowed at every width. `cqi` is 1% of the nearest
 * `container-type: inline-size` ancestor (the wrapper `FitFigure` renders),
 * and a rupee figure is set in a monospaced face, so its width is simply
 * characters × advance. 0.62em is Geist Mono's advance plus the tracking and
 * the slightly wider ₹ glyph, measured, with a little room to spare.
 */
export function fitFigureFontSize(text: string, maxPx: number, minPx = 28): string {
  const chars = Math.max(1, Array.from(text).length);
  const perChar = 100 / (chars * 0.62);
  return `clamp(${minPx}px, ${perChar.toFixed(2)}cqi, ${maxPx}px)`;
}

/**
 * The wrapper every big figure sits in: a block-level size container, so the
 * figure inside can be sized against the panel's width (see
 * `fitFigureFontSize`). `sizeText` is what the width is computed from, for a
 * figure whose rendered text changes as it animates (the count-up).
 */
export function FitFigure({
  sizeText,
  maxPx,
  minPx,
  className,
  wrapperClassName,
  children,
  ...props
}: {
  sizeText: string;
  maxPx: number;
  minPx?: number;
  wrapperClassName?: string;
} & React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <div className={cn("w-full min-w-0 [container-type:inline-size]", wrapperClassName)}>
      <p
        className={cn("money m-0 whitespace-nowrap leading-[1.05]", className)}
        style={{ fontSize: fitFigureFontSize(sizeText, maxPx, minPx) }}
        {...props}
      >
        {children}
      </p>
    </div>
  );
}

/**
 * The 108px figure. There is exactly ONE of these on any screen.
 *
 * On the dashboard it is Guilt-Free Money, which is the number that decides
 * whether you order in tonight. Elsewhere it is whatever that screen exists to
 * tell you. It is never tinted: a total is ink, a category is colour.
 */
export function FigurePrimary({
  value,
  className,
  ...props
}: { value: string } & React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <FitFigure sizeText={value} maxPx={108} minPx={32} wrapperClassName="mt-10" className={className} {...props}>
      {value}
    </FitFigure>
  );
}

/** The 52px companion. Half the weight of attention, deliberately. */
export function FigureSecondary({
  value,
  className,
  ...props
}: { value: string } & React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <FitFigure sizeText={value} maxPx={52} minPx={24} className={className} {...props}>
      {value}
    </FitFigure>
  );
}

/** A labelled sub-figure. Used under the primary figure and in stat strips. */
export function Stat({
  label,
  value,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <span className="block font-num text-micro uppercase tracking-micro text-dim">{label}</span>
      <span className="money mt-2 block text-body">{value}</span>
    </div>
  );
}

/** A row of stats separated from what is above it by a hairline. */
export function StatRow({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mt-18 grid gap-22 border-t border-rule pt-14",
        "grid-cols-2",
        className
      )}
    >
      {children}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Rows
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The row: chip · content · amount. The single most repeated layout in the
 * product, and the reason the chip column is a fixed 30px: an untethered row
 * leaves its gutter EMPTY rather than shifting left, so the chip column never
 * wavers as you scan down.
 */
export function Row({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "grid grid-cols-row items-center gap-x-14 gap-y-8 border-b border-rule py-12",
        "last:border-b-0",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * A row's primary name, with an optional mono sub-line under it.
 *
 * The sub-line is --dim-2, not --dim. It carries real information a person
 * reads (a date, the account, what a rule files into), and --dim at 4.37:1
 * fails AA for exactly that kind of text: see the contrast table in
 * tokens.css. --dim stays reserved for § labels, which are furniture.
 */
export function RowName({
  name,
  sub,
  className,
}: {
  name: React.ReactNode;
  sub?: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("min-w-0 pr-14 text-body-s", className)}>
      <span className="block truncate">{name}</span>
      {sub ? (
        <span className="mt-2 block truncate font-num text-micro uppercase tracking-micro text-dim-2">
          {sub}
        </span>
      ) : null}
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// The bar
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A progress bar with shadcn Progress's mechanics: the indicator is full width
 * and slides in from the left with `translateX`. Transform only: never width,
 * because animating width is a layout property and a layout property in a list
 * of forty rows is a jank generator.
 *
 * It renders at its final value on first paint. The transition is opt-in
 * (`live`), so the bar never fills from zero on load; only a real mid-session
 * change moves it.
 *
 * OVER BUDGET. `Math.min(100, …)` clamps the fill, so the bar physically
 * cannot say how far past the line you went. Three signals carry it instead:
 * the fill runs to 100%, it hits a 7px INK WALL inside the clipped track, and
 * the overage is named in words. The wall is a SHAPE, so it survives greyscale
 * and deuteranopia, and the total is never tinted, because a total is ink.
 */
export function Bar({
  percent,
  fill,
  live = false,
  label,
  className,
}: {
  percent: number;
  /** A Tailwind background utility: always a bucket token, never a raw hex. */
  fill: string;
  live?: boolean;
  label: string;
  className?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "relative h-track overflow-hidden rounded-pill border-hair border-rule-2 bg-transparent",
        className
      )}
    >
      <div
        className={cn(
          "h-full w-full",
          fill,
          live && "transition-transform duration-dropdown ease-in-out",
          "motion-reduce:transition-none"
        )}
        style={{ transform: `translateX(${clamped - 100}%)` }}
      />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// States · loading, empty, error
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The skeleton. The ONE keyframe in the system: 1150ms, --ease-in-out,
 * opacity .34 → .72, and the one thing removed outright under reduced motion,
 * because a pulsing block is exactly the kind of unrequested movement that rule
 * exists to stop.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      aria-hidden
      className={cn(
        "block rounded-pill bg-dim",
        "animate-chip-pulse motion-reduce:animate-none motion-reduce:opacity-50",
        className
      )}
      {...props}
    />
  );
}

/**
 * The empty state: one of the few places the authenticated app is allowed a
 * little delight. It is a sentence and a way forward, never a shrug.
 */
export function EmptyState({
  title,
  body,
  action,
  className,
}: {
  title: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-14 py-26", className)}>
      <h3 className="m-0 font-disp text-h3 leading-[1.25] tracking-disp text-ink">{title}</h3>
      {body ? <Helper className="max-w-[42ch]">{body}</Helper> : null}
      {action}
    </div>
  );
}

/**
 * The notice: the only error surface in the product.
 *
 * `role="alert"` announces it. It is programmatically focusable because a
 * keyboard or screen-reader user otherwise has to hunt for the thing that just
 * changed. --alert is 6.90:1 and appears ONLY here and on a named overage: it
 * is not a decorative colour.
 */
export const Notice = React.forwardRef<
  HTMLDivElement,
  {
    title: React.ReactNode;
    body?: React.ReactNode;
    action?: React.ReactNode;
    tone?: "alert" | "quiet";
    className?: string;
    /**
     * A failed read that can simply be asked again. Renders a "Try again"
     * control in the action slot (after any `action` passed alongside it), so
     * "please try again shortly" is something a person can do from where they
     * are instead of reloading the whole page and losing their place.
     */
    onRetry?: () => void;
    /** The retry is in flight: the control holds itself busy rather than
     * being clicked a second time. */
    retrying?: boolean;
  }
>(function Notice({ title, body, action, tone = "alert", className, onRetry, retrying = false }, ref) {
  const retryControl = onRetry ? (
    <button
      type="button"
      onClick={onRetry}
      disabled={retrying}
      aria-busy={retrying || undefined}
      className="rounded-xs bg-transparent p-0 font-sans text-caption text-ink underline underline-offset-[3px] disabled:opacity-[.55]"
    >
      {retrying ? t("common.retrying") : t("common.retry")}
    </button>
  ) : null;
  const actions =
    action && retryControl ? (
      <div className="flex flex-wrap items-center gap-14">
        {action}
        {retryControl}
      </div>
    ) : (
      action ?? retryControl
    );
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className={cn(
        "flex max-w-[560px] items-start gap-12 rounded-notice border-hair border-rule-2 p-14 pr-18",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-2 grid h-22 w-22 flex-none place-items-center rounded-pill border-hair border-rule-2",
          tone === "alert" ? "bg-alert text-bg" : "bg-transparent text-ink"
        )}
      >
        <Icon name="alert" size={13} />
      </span>
      <div className="min-w-0">
        <p className="m-0 text-caption font-semibold leading-[1.25]">{title}</p>
        {body ? <Helper className="mt-2">{body}</Helper> : null}
        {actions ? <div className="mt-12">{actions}</div> : null}
      </div>
    </div>
  );
});

/**
 * A single component for the three states every query has.
 *
 * Every screen routes its loading / error / empty branches through here so the
 * vocabulary cannot drift between pages: the failure mode this replaces is
 * nine screens each inventing their own "Loading…".
 */
export function QueryState<T>({
  query,
  skeleton,
  errorTitle,
  errorBody,
  isEmpty,
  empty,
  children,
}: {
  query: {
    isLoading: boolean;
    isError: boolean;
    data: T | undefined;
    refetch?: () => unknown;
    isFetching?: boolean;
  };
  skeleton: React.ReactNode;
  errorTitle: string;
  errorBody?: React.ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: React.ReactNode;
  children: (data: T) => React.ReactNode;
}) {
  if (query.isLoading) return <>{skeleton}</>;
  if (query.isError || query.data === undefined) {
    const refetch = query.refetch;
    return (
      <Notice
        title={errorTitle}
        body={errorBody ?? t("common.nothing_lost")}
        onRetry={refetch ? () => void refetch() : undefined}
        retrying={query.isFetching}
      />
    );
  }
  if (isEmpty?.(query.data)) return <>{empty}</>;
  return <>{children(query.data)}</>;
}

// ═══════════════════════════════════════════════════════════════════════════
// Page furniture
// ═══════════════════════════════════════════════════════════════════════════

export function PageHeader({
  title,
  sub,
  meta,
  actions,
  className,
}: {
  title: React.ReactNode;
  /** One sentence under the title, in prose. */
  sub?: React.ReactNode;
  /** A mono micro-label under the title. Never a sentence. */
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-22 flex flex-wrap items-end justify-between gap-22", className)}>
      <div className="min-w-0">
        <h1 className="m-0 font-disp text-h2 leading-[1.05] tracking-disp text-ink sm:text-h1">{title}</h1>
        {sub ? <p className="m-0 mt-8 max-w-[72ch] text-body-s text-dim-2">{sub}</p> : null}
        {meta ? <p className="m-0 mt-8 font-num text-micro uppercase tracking-micro text-dim">{meta}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-12">{actions}</div> : null}
    </div>
  );
}

/** A grid of panels. 7fr/5fr on the desktop dashboard, even elsewhere. */
export function PanelGrid({
  className,
  children,
  cols = "even",
}: {
  className?: string;
  children: React.ReactNode;
  cols?: "even" | "wide-left" | "wide-right";
}) {
  return (
    <div
      className={cn(
        "grid gap-22",
        cols === "even" && "lg:grid-cols-2",
        cols === "wide-left" && "lg:grid-cols-[7fr_5fr]",
        cols === "wide-right" && "lg:grid-cols-[5fr_7fr]",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * How many rows of a list get the entrance stagger: the count present the
 * first time the list had any rows at all.
 *
 * The stagger belongs to the skeleton-to-data swap only. Rows appended later
 * by "Load more" or "Show more" mount with the class too, and without this
 * cutoff every one of them faded in from zero on its own delay, which after a
 * few pages meant rows that stayed invisible for seconds. Rows at or past the
 * cutoff render plainly. `resetKey` restarts the count for a genuinely new
 * list (a different filter), which does deserve its own entrance.
 */
export function useStaggerCutoff(count: number, resetKey?: string): number {
  const ref = React.useRef<{ key: string | undefined; cutoff: number | null }>({
    key: resetKey,
    cutoff: null,
  });
  if (ref.current.key !== resetKey) ref.current = { key: resetKey, cutoff: null };
  if (ref.current.cutoff === null && count > 0) ref.current.cutoff = count;
  return ref.current.cutoff ?? 0;
}

/** A small circular icon button: the row-level affordance. */
export const IconButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }
>(function IconButton({ icon, label, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid h-chip w-chip flex-none place-items-center rounded-pill",
        "border-hair border-rule-2 bg-transparent text-ink",
        "transition-colors duration-hover ease-out hover:bg-ink-wash",
        "disabled:cursor-default disabled:opacity-[.55]",
        className
      )}
      {...props}
    >
      <Icon name={icon} size={15} />
    </button>
  );
});

// ═══════════════════════════════════════════════════════════════════════════
// Scroll lock · the page behind a dialog holds still
// ═══════════════════════════════════════════════════════════════════════════

/**
 * How many overlays currently want the page behind them frozen, and the inline
 * styles to put back when the last of them closes. Module scope, not per
 * component: a lightbox opened from inside an edit dialog is two locks on the
 * same page, and the inner one closing must not hand scrolling back while the
 * outer one is still open.
 */
let scrollLocks = 0;
let lockedStyles: { el: HTMLElement; overflow: string; paddingRight: string }[] = [];

/**
 * WHICH ELEMENT ACTUALLY SCROLLS. At `lg` and up the shell is `h-screen` and
 * `<main>` is the scroller, so freezing `document.body` alone does nothing;
 * below `lg` the document scrolls and `<main>` is a plain block. Both are
 * locked, which covers either arrangement without the dialog having to know
 * which one is in force.
 */
function scrollLockTargets(): HTMLElement[] {
  const main = document.querySelector("main");
  return main instanceof HTMLElement ? [document.body, main] : [document.body];
}

/**
 * Holds the page behind an open overlay still, and gives back the width its
 * scrollbar occupied as padding so nothing shifts sideways on open. (On a
 * platform with overlay scrollbars the gutter is zero and this is a no-op.)
 */
export function useScrollLock(active: boolean): void {
  React.useEffect(() => {
    if (!active) return;
    scrollLocks += 1;
    if (scrollLocks === 1) {
      const targets = scrollLockTargets();
      lockedStyles = targets.map((el) => ({
        el,
        overflow: el.style.overflow,
        paddingRight: el.style.paddingRight,
      }));
      for (const el of targets) {
        const gutter =
          el === document.body
            ? window.innerWidth - document.documentElement.clientWidth
            : el.offsetWidth - el.clientWidth;
        if (gutter > 0) {
          const current = Number.parseFloat(window.getComputedStyle(el).paddingRight) || 0;
          el.style.paddingRight = `${current + gutter}px`;
        }
        el.style.overflow = "hidden";
      }
    }
    return () => {
      scrollLocks -= 1;
      if (scrollLocks > 0) return;
      for (const saved of lockedStyles) {
        saved.el.style.overflow = saved.overflow;
        saved.el.style.paddingRight = saved.paddingRight;
      }
      lockedStyles = [];
    };
  }, [active]);
}

// ═══════════════════════════════════════════════════════════════════════════
// Modal · a focused single-item editor, off the flow of whatever list it opened from
// ═══════════════════════════════════════════════════════════════════════════

/**
 * A centred overlay panel: same accessible-dialog mechanics as the mobile
 * nav sheet in `ProtectedLayout.tsx` (Escape closes it, focus moves onto the
 * panel on open and back to whatever opened it on close, a click on the
 * backdrop closes it too), generalized into a reusable primitive instead of
 * being one-off to the nav.
 *
 * Deliberately not a new dependency (no Radix Dialog): this app has exactly
 * one existing accessible-overlay pattern already; this is that pattern with
 * the nav's specific chrome swept off it. `triggerRef` is the element focus
 * should return to on close (typically the button that opened this modal);
 * without it, a keyboard user who closes the modal is dropped back at the
 * top of the document instead of where they were.
 */
/** Open dialogs, oldest first. See `token` inside `Modal`. */
const MODAL_STACK: object[] = [];

export function Modal({
  open,
  onClose,
  title,
  triggerRef,
  initialFocusRef,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  triggerRef?: React.RefObject<HTMLElement | null>;
  /**
   * The control to focus on open, when it is not the first one in the body:
   * an editor opened to change one specific field (the category, from a
   * list's "Categorise" slot) should not make the person tab past five others.
   */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  className?: string;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  // This dialog's place in the stack of open ones. Escape and the Tab trap
  // belong to the TOPMOST dialog only: a confirm opened from inside an editor
  // is two document-level keydown listeners, and `stopPropagation` does
  // nothing about a sibling listener on the same node, so one Escape used to
  // close the question and the editor behind it together.
  const token = React.useRef({});
  // Held in a ref so the effect below can stay keyed on `open` alone: an
  // inline `onClose` is a new function every render, and re-running the
  // effect on each one would re-steal focus mid-typing.
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  // `aria-modal` tells assistive tech the page behind is inert; the scroll
  // lock makes that true for a mouse and a trackpad too.
  useScrollLock(open);

  React.useEffect(() => {
    if (!open) return;
    // Remember where focus was BEFORE the dialog took it, so closing by any
    // route (Escape, backdrop, the close button, or the caller flipping
    // `open` after a save) puts it back. `triggerRef` wins when given, since
    // the element that had focus can be one that is about to re-render away.
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const trigger = triggerRef?.current ?? null;

    // Initial focus goes to the first real control in the BODY (the field
    // the person opened this to change), not the close button in the header;
    // the panel itself only when the body has nothing focusable.
    const first = bodyRef.current ? focusableWithin(bodyRef.current)[0] : undefined;
    (initialFocusRef?.current ?? first ?? panelRef.current)?.focus();

    const mine = token.current;
    MODAL_STACK.push(mine);

    const onKey = (e: KeyboardEvent) => {
      if (MODAL_STACK[MODAL_STACK.length - 1] !== mine) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      // A focus trap: `aria-modal` tells assistive tech the page behind is
      // inert, and Tab has to agree with it, otherwise keyboard focus walks
      // out into controls hidden under the backdrop.
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = focusableWithin(panelRef.current);
      if (items.length === 0) {
        e.preventDefault();
        panelRef.current.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panelRef.current.contains(active);
      if (e.shiftKey && (active === firstItem || active === panelRef.current || outside)) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && (active === lastItem || outside)) {
        e.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const at = MODAL_STACK.indexOf(mine);
      if (at !== -1) MODAL_STACK.splice(at, 1);
      const restoreTo = trigger ?? previouslyFocused;
      if (restoreTo && document.contains(restoreTo)) restoreTo.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  // Portalled to `document.body` rather than rendered where the trigger
  // lives in the tree: `position: fixed` only escapes the DOM for LAYOUT,
  // not for paint/stacking order, which is still resolved by tree position.
  // A `position: sticky` ancestor elsewhere on the page (e.g. `PinnedColumn`)
  // has z-index:auto too, so without a portal it can end up painted (and
  // hit-tested) ABOVE this backdrop the moment it's later in the DOM than
  // wherever this modal happens to be nested — which silently broke both the
  // dimming and the click-blocking on any page with a sticky side column.
  // Rendering at `document.body`'s root sidesteps the whole ancestor chain,
  // so no future positioning change anywhere on the page can repeat this.
  return createPortal(
    <>
      <div aria-hidden className="fixed inset-0 z-50 bg-ink opacity-[.34]" onClick={onClose} />
      {/* A click on the empty area around the panel is a click on the
          backdrop too: this wrapper covers the whole viewport above it. */}
      <div
        className="fixed inset-0 z-[51] flex items-start justify-center overflow-y-auto p-18 pt-[10vh] sm:items-center sm:pt-18"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={cn(
            "reveal-in w-full max-w-[440px] rounded-panel border-hair border-rule bg-surface p-[24px]",
            "focus-visible:outline-none",
            className
          )}
        >
          <div className="mb-18 flex items-center justify-between gap-14">
            <SectionLabel id={titleId}>{title}</SectionLabel>
            <button
              type="button"
              onClick={onClose}
              className="grid h-32 w-32 flex-none place-items-center rounded-pill border-hair border-rule-2 bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-ink-wash"
            >
              <Icon name="close" size={15} title={t("common.close")} />
            </button>
          </div>
          <div ref={bodyRef}>{children}</div>
        </div>
      </div>
    </>,
    document.body
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Confirm · the app's own "are you sure", instead of the browser's
// ═══════════════════════════════════════════════════════════════════════════

export interface ConfirmRequest {
  /** The § heading. Name the thing, so the dialog is not a generic warning. */
  title: string;
  /** A sentence about what happens, and whether it can be undone. */
  body?: React.ReactNode;
  /** The verb on the button that goes ahead. Defaults to "Delete". */
  confirmLabel?: string;
  /** The way out. Defaults to "Cancel". */
  cancelLabel?: string;
}

/**
 * A confirm the product actually owns.
 *
 * `window.confirm` is the browser's, not ours: it is unstyled, it cannot name
 * anything in the product's own voice, it blocks the main thread, and on a
 * phone it arrives as a system sheet with the site's hostname above it. Every
 * destructive flow that cannot be handed an Undo instead asks here.
 *
 * Used as a pair: `confirm(...)` returns a promise that resolves true or
 * false, and `dialog` is rendered somewhere inside the component.
 *
 *   const { confirm, dialog } = useConfirm();
 *   onClick={async () => { if (await confirm({ title: "…" })) remove(); }}
 *   …
 *   {dialog}
 *
 * The CANCEL BUTTON IS THE ONE FOCUSED on open, and it sits away from where
 * the trigger was: nobody should destroy something by pressing Enter twice.
 */
export type Confirm = (request: ConfirmRequest) => Promise<boolean>;

export function useConfirm(): { confirm: Confirm; dialog: React.ReactNode } {
  const [pending, setPending] = React.useState<ConfirmRequest | null>(null);
  const resolveRef = React.useRef<((ok: boolean) => void) | null>(null);
  const cancelRef = React.useRef<HTMLButtonElement>(null);

  const settle = React.useCallback((ok: boolean) => {
    resolveRef.current?.(ok);
    resolveRef.current = null;
    setPending(null);
  }, []);

  const confirm = React.useCallback((request: ConfirmRequest) => {
    // A second question while one is open answers the first with "no" rather
    // than leaving its promise hanging forever.
    resolveRef.current?.(false);
    setPending(request);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const dialog = pending ? (
    <Modal
      open
      onClose={() => settle(false)}
      title={pending.title}
      initialFocusRef={cancelRef}
      className="max-w-[420px]"
    >
      {pending.body ? <Helper className="max-w-[46ch]">{pending.body}</Helper> : null}
      <div className="mt-18 flex flex-wrap items-center justify-end gap-12 border-t border-rule pt-18">
        <button
          ref={cancelRef}
          type="button"
          onClick={() => settle(false)}
          className="tap rounded-xs bg-transparent p-0 font-sans text-caption text-dim-2 underline underline-offset-[3px] transition-colors duration-hover ease-out hover:text-ink"
        >
          {pending.cancelLabel ?? t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={() => settle(true)}
          className="inline-flex items-center justify-center gap-8 whitespace-nowrap rounded-pill border-hair border-ink bg-ink px-22 py-10 font-sans text-caption font-semibold text-bg transition-colors duration-hover ease-out hover:bg-[#333]"
        >
          {pending.confirmLabel ?? t("common.confirm")}
        </button>
      </div>
    </Modal>
  ) : null;

  return { confirm, dialog };
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Tabbable descendants, in DOM order, skipping anything not rendered. */
function focusableWithin(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0 || el === document.activeElement
  );
}


// ═══════════════════════════════════════════════════════════════════════════
// Page sections
// ═══════════════════════════════════════════════════════════════════════════

/** The big pink hero card: the one place a page may shout. */
export function HeroPanel({ className, children, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn("relative overflow-hidden rounded-hero bg-bucket-guiltfree p-[32px] text-ink", className)} {...props}>
      {children}
    </section>
  );
}

/** A section heading with a short sentence of guidance at its right. */
export function SectionHeading({
  title,
  helper,
  className,
}: {
  title: React.ReactNode;
  helper?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-14 mt-44 flex flex-wrap items-baseline justify-between gap-x-22 gap-y-4", className)}>
      <h2 className="m-0 font-disp text-h3 leading-[1.15] tracking-disp text-ink">{title}</h2>
      {helper ? <p className="m-0 text-caption text-dim-2">{helper}</p> : null}
    </div>
  );
}

/** One line of a ledger: a label at the left and a mono value at the right, hairline between. */
export function LedgerRow({ label, children, className }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <li className={cn("flex items-center justify-between gap-14 border-b border-rule py-12 last:border-b-0", className)}>
      <span className="min-w-0 text-body-s text-ink">{label}</span>
      <span className="flex flex-none items-center gap-10 font-num text-body-s tabular-nums">{children}</span>
    </li>
  );
}

/**
 * A quiet card with a short mark, a title and a sentence, and an optional action
 * at the right: the "From your inbox" pattern. `risk` is for real risk only and
 * is the one tone that borrows the alert colour.
 */
export function Callout({
  title,
  children,
  action,
  icon = "info",
  tone = "quiet",
  className,
}: {
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  icon?: IconName;
  tone?: "quiet" | "risk";
  className?: string;
}) {
  return (
    <div
      role={tone === "risk" ? "alert" : undefined}
      className={cn(
        "flex flex-wrap items-center gap-x-18 gap-y-12 rounded-panel border-hair bg-surface px-[24px] py-18",
        tone === "risk" ? "border-alert" : "border-rule",
        className
      )}
    >
      <span aria-hidden className={cn("flex-none", tone === "risk" ? "text-alert" : "text-dim-2")}>
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        {title ? <p className="m-0 text-body-s font-semibold text-ink">{title}</p> : null}
        {children ? <div className={cn("text-caption text-dim-2", title && "mt-2")}>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}
