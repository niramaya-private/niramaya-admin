"use client";

import * as React from "react";
import gsap from "gsap";

import { t } from "@/i18n";

/**
 * Login hero
 *
 * Four coloured orbs (approvals, staff, devices, audit) orbiting the Nirmaya
 * mascot, joined by the dotted connector stroke. This is the one big
 * illustrative moment in the console; everywhere past the login door the
 * system is disciplined.
 *
 * MOTION, all locked:
 *
 *  · The entrance plays ONCE per mount and never loops. A looping hero reads
 *    as a spinner, which is the failure mode for this exact idea.
 *
 *  · The stage gesture: on email → code, the six connectors advance their dash
 *    pattern by exactly one 10-unit cycle (dasharray `4 6`) over 320ms. Because
 *    the pattern is periodic, the final frame is pixel-identical to the first.
 *    That is the whole trick: the gesture can be skipped under reduced motion,
 *    with JS disabled, or on a slow paint, at zero cost. It can never become a
 *    dependency.
 *
 *  · STATIC FALLBACK IS MANDATORY. Nothing here is hidden in markup. The SVG
 *    renders complete and correct with JavaScript off; GSAP only sets the
 *    pre-entrance state at runtime, inside the effect.
 */

const ORBS = [
  { id: "approvals", cx: 96, cy: 84, fill: "var(--bucket-guiltfree)", label: "login.orb_approvals" },
  { id: "staff", cx: 330, cy: 96, fill: "var(--bucket-invest)", label: "login.orb_staff" },
  { id: "devices", cx: 336, cy: 288, fill: "var(--bucket-savings)", label: "login.orb_devices" },
  { id: "audit", cx: 86, cy: 280, fill: "var(--bucket-fixed)", label: "login.orb_audit" },
] as const;

/** Core-edge to orb-edge, so the dots never tuck under a circle. */
const LINKS = ["M163 146 L118 104", "M260 151 L306 115", "M261 229 L312 270", "M158 228 L110 262"] as const;

const ICONS: Record<string, React.ReactNode> = {
  approvals: (
    <>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M8.2 12.4 10.9 15.1 16 9.4" />
    </>
  ),
  staff: (
    <>
      <circle cx="9" cy="8.4" r="3.2" />
      <path d="M3.6 19.6c0-3.1 2.4-5.4 5.4-5.4s5.4 2.3 5.4 5.4" />
      <circle cx="17" cy="9.2" r="2.4" />
      <path d="M16.2 14.4c2.6.1 4.2 2 4.2 5" />
    </>
  ),
  devices: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.6" />
      <path d="M9.4 3.6v3.4M14.6 3.6v3.4M9.4 17v3.4M14.6 17v3.4M3.6 9.4H7M3.6 14.6H7M17 9.4h3.4M17 14.6h3.4" />
    </>
  ),
  audit: (
    <>
      <path d="M5.4 3.8h13.2v16.4H5.4z" />
      <path d="M9 8.6h6M9 12.2h6M9 15.8h3" />
    </>
  ),
};

export function HeroConstellation({ stage }: { stage: "email" | "code" }) {
  const root = React.useRef<SVGSVGElement>(null);
  const played = React.useRef(false);
  const prevStage = React.useRef(stage);

  // Entrance, once, on mount.
  React.useEffect(() => {
    const el = root.current;
    if (!el || played.current) return;
    played.current = true;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
        tl.from(".hc-core", { scale: 0.88, opacity: 0, duration: 0.42, transformOrigin: "210px 190px" })
          .from(".hc-orb", { scale: 0.7, opacity: 0, duration: 0.38, stagger: 0.055, transformOrigin: "center" }, "-=0.22")
          .from(".hc-link", { opacity: 0, duration: 0.3, stagger: 0.05 }, "-=0.34");
        return () => tl.kill();
      });
      return () => mm.revert();
    }, el);

    return () => ctx.revert();
  }, []);

  // Stage gesture: one dash cycle, end frame === start frame.
  React.useEffect(() => {
    if (prevStage.current === stage) return;
    prevStage.current = stage;

    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".hc-link",
        { strokeDashoffset: 0 },
        { strokeDashoffset: -10, duration: 0.32, ease: "power4.inOut", overwrite: "auto" },
      );
    }, el);

    return () => ctx.revert();
  }, [stage]);

  return (
    <svg
      ref={root}
      viewBox="0 0 420 380"
      className="w-full h-auto max-w-[420px]"
      fill="none"
      role="img"
      aria-labelledby="hero-title hero-desc"
    >
      <title id="hero-title">{t("login.hero_title")}</title>
      <desc id="hero-desc">{t("login.hero_desc")}</desc>

      {/* Connectors. This exact stroke is reused as the tether elsewhere in the
          product: the mark for "a connection did this, not you." */}
      <g stroke="var(--ink)" strokeWidth="1.6" strokeDasharray="4 6" strokeLinecap="round">
        {LINKS.map((d) => (
          <path key={d} className="hc-link" d={d} />
        ))}
      </g>

      <g className="hc-core">
        <circle cx="210" cy="190" r="64" fill="var(--bg)" stroke="var(--ink)" strokeWidth="4.5" />
        <image href="/nirmaya/nirmaya-idle.svg" x="162" y="142" width="96" height="96" />
      </g>

      <g fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {ORBS.map((o) => (
          <g key={o.id} className="hc-orb">
            <title>{t(o.label)}</title>
            <circle cx={o.cx} cy={o.cy} r="30" fill={o.fill} stroke="var(--ink)" strokeWidth="4" />
            <g transform={`translate(${o.cx - 12} ${o.cy - 12})`}>{ICONS[o.id]}</g>
          </g>
        ))}
      </g>
    </svg>
  );
}
