"use client";

import * as React from "react";

import { t } from "@/i18n";

/**
 * Login art: four bucket-colour cards in a fan, one for each part of the console
 * (approvals, staff, desk devices, audit trail).
 *
 * Presentational and driven by two props from the sign-in flow:
 *  - `progress` (0 to 4): how many cards are lit. A lit card lifts a little and its corner
 *    mark fills in, so each step of signing in (a valid email, a code sent, three digits,
 *    six digits) visibly advances the fan.
 *  - `done`: sign-in succeeded. Every card lifts and a tick draws in the middle.
 *
 * All motion is CSS (deal-in, float, lift, pointer drift), each on its own nested group so
 * the transforms never fight. The SVG is complete at rest: with no JavaScript, or with
 * reduced motion, the cards simply sit in their final positions.
 */
const CARDS = [
  { id: "fixed", label: "login.orb_audit", x: 18, y: 176, r: -16, depth: 5 },
  { id: "invest", label: "login.orb_staff", x: 78, y: 132, r: -6, depth: 9 },
  { id: "savings", label: "login.orb_devices", x: 138, y: 88, r: 5, depth: 13 },
  { id: "guiltfree", label: "login.orb_approvals", x: 198, y: 44, r: 15, depth: 17 },
] as const;

const W = 220;
const H = 136;

const CSS = `
.lc-par{transform:translate(calc(var(--px,0) * var(--d) * 1px),calc(var(--py,0) * var(--d) * 1px));transition:transform 260ms cubic-bezier(.2,.8,.2,1)}
.lc-deal{animation:lc-deal 720ms cubic-bezier(.2,.8,.2,1) backwards;animation-delay:calc(var(--i) * 140ms + 120ms)}
.lc-float{animation:lc-float 6s ease-in-out infinite alternate;animation-delay:calc(var(--i) * -1.4s)}
.lc-lift{transform-box:fill-box;transform-origin:center;transition:transform 480ms cubic-bezier(.2,.8,.2,1)}
.lc-card[data-lit="true"] .lc-lift{transform:translateY(-14px) scale(1.03)}
.lc-root[data-done="true"] .lc-lift{transform:translateY(-22px) scale(1.04);transition-delay:calc(var(--i) * 70ms)}
.lc-mark{transition:fill 300ms ease-out,opacity 300ms ease-out}
.lc-tick{opacity:0;transition:opacity 200ms ease-out}
.lc-card[data-lit="true"] .lc-tick,.lc-root[data-done="true"] .lc-tick{opacity:1}
.lc-dots{transition:opacity 300ms ease-out;opacity:.5}
.lc-card[data-lit="true"] .lc-dots{opacity:.9}
.lc-ok{opacity:0;transform-box:fill-box;transform-origin:center;transform:scale(.6);transition:opacity 220ms ease-out,transform 420ms cubic-bezier(.2,1.4,.4,1)}
.lc-root[data-done="true"] .lc-ok{opacity:1;transform:none;transition-delay:260ms}
.lc-ok path{stroke-dasharray:40;stroke-dashoffset:40;transition:stroke-dashoffset 380ms ease-out 480ms}
.lc-root[data-done="true"] .lc-ok path{stroke-dashoffset:0}
@keyframes lc-deal{from{opacity:0;transform:translate(70px,-150px) rotate(18deg) scale(.88)}}
@keyframes lc-float{from{transform:translateY(0)}to{transform:translateY(-7px)}}
@media (prefers-reduced-motion:reduce){
.lc-par,.lc-lift,.lc-mark,.lc-tick,.lc-dots,.lc-ok,.lc-ok path{transition:none!important}
.lc-deal,.lc-float{animation:none!important}
}
`;

export function LoginCards({
  progress,
  done = false,
  className,
}: {
  progress: number;
  done?: boolean;
  className?: string;
}) {
  const root = React.useRef<SVGSVGElement>(null);

  // Pointer drift: set two CSS variables, no React state, so moving the mouse never renders.
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const fine = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    if (!fine.matches) return;
    let raf = 0;
    function move(e: PointerEvent) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const px = (e.clientX / window.innerWidth) * 2 - 1;
        const py = (e.clientY / window.innerHeight) * 2 - 1;
        el?.style.setProperty("--px", px.toFixed(3));
        el?.style.setProperty("--py", py.toFixed(3));
      });
    }
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <svg
      ref={root}
      viewBox="0 4 460 348"
      overflow="visible"
      className={className}
      fill="none"
      role="img"
      aria-labelledby="cards-title cards-desc"
      data-done={done}
      data-progress={progress}
    >
      <title id="cards-title">{t("login.hero_title")}</title>
      <desc id="cards-desc">{t("login.hero_desc")}</desc>
      <style>{CSS}</style>
      <g className="lc-root" data-done={done}>
        {CARDS.map((c, i) => {
          const lit = progress > i || done;
          return (
            <g
              key={c.id}
              className="lc-card"
              data-lit={lit}
              transform={`translate(${c.x} ${c.y}) rotate(${c.r} ${W / 2} ${H / 2})`}
              style={{ ["--i" as string]: i, ["--d" as string]: c.depth }}
            >
              <title>{t(c.label)}</title>
              <g className="lc-par">
                <g className="lc-deal">
                  <g className="lc-float">
                    <g className="lc-lift">
                      <rect width={W} height={H} rx="20" fill={`var(--bucket-${c.id})`} />
                      <rect
                        x="20"
                        y="30"
                        width="36"
                        height="27"
                        rx="7"
                        stroke="var(--ink)"
                        strokeWidth="2.2"
                      />
                      <path
                        d="M38 30v27M20 43.5h36"
                        stroke="var(--ink)"
                        strokeWidth="1.8"
                        opacity=".6"
                      />
                      <g className="lc-dots" fill="var(--ink)">
                        {[0, 1, 2, 3].map((d) => (
                          <circle key={d} cx={24 + d * 16} cy="112" r="3.6" />
                        ))}
                      </g>
                      <g className="lc-mark">
                        <circle
                          cx="190"
                          cy="112"
                          r="12"
                          stroke="var(--ink)"
                          strokeWidth="2.2"
                          fill={lit ? "var(--ink)" : "none"}
                        />
                        <path
                          className="lc-tick"
                          d="M184 112.5l4.2 4.2 7.6-8.6"
                          stroke="var(--bg)"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    </g>
                  </g>
                </g>
              </g>
            </g>
          );
        })}
        <g className="lc-ok">
          <circle cx="250" cy="150" r="40" fill="var(--ink)" />
          <path
            d="M233 151l12 12 24-27"
            stroke="var(--bg)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}
