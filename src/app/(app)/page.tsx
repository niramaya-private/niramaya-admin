"use client";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/components/Auth";
import { useShell } from "@/components/Shell";
import type { ApprovalRow, AuditRow, BG, Dash, SafetyRules } from "@/lib/types";
import { Button, Chip, ErrorNote, Empty, Loading, PageHeader, Panel, Status, clock, rel } from "@/components/ui";
import type { IconName } from "@/components/icons";
import { errText, t } from "@/i18n";

type Todo = { key: string; at: string; chip: "info" | "check" | "off"; icon: IconName; kind: string; what: string; meta: string; href: string; cta: string };
type Foot = { points: { day: string; value: number }[] };
type Req = { id: string; patient_ref: string; created_at: string };

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "greeting.morning" : h < 17 ? "greeting.afternoon" : "greeting.evening"; };

export default function Overview() {
  const { user } = useAuth();
  const { chain, verify } = useShell();
  const d = useApi<Dash>("/api/admin/dashboard");
  const a = useApi<ApprovalRow[]>("/api/admin/approvals?status=pending");
  const bg = useApi<BG[]>("/api/admin/break-glass?unreviewed=true");
  const pr = useApi<Req[]>("/api/admin/privacy-requests?status=open");
  const rules = useApi<SafetyRules>("/api/admin/safety-rules");
  const foot = useApi<Foot>("/api/admin/reports/footfall?days=30");
  const audit = useApi<AuditRow[]>("/api/admin/audit?limit=4");
  const err = d.error ?? a.error ?? bg.error ?? pr.error;
  if (err) return <><PageHeader title={t("overview.title")} /><ErrorNote message={errText(err)} onRetry={() => { d.reload(); a.reload(); bg.reload(); pr.reload(); }} /></>;
  if (!d.data || !a.data || !bg.data || !pr.data) return <><PageHeader title={t("overview.title")} /><Loading rows={6} /></>;
  const x = d.data;
  const first = (user?.name ?? user?.identifier ?? "").split(" ")[0];
  const todos: Todo[] = [
    ...[...a.data].sort((p, q) => +new Date(p.expires_at) - +new Date(q.expires_at)).map((r) => ({ key: "a" + r.id, at: r.created_at, chip: "info" as const, icon: "approve" as IconName, kind: t("overview.k.approval"), what: r.summary,
      meta: t("overview.asked_by", { who: r.requested_by ?? "", ago: rel(r.created_at), exp: rel(r.expires_at) }), href: `/approvals?open=${r.id}`, cta: t("overview.review") })),
    ...bg.data.map((b) => ({ key: "b" + b.id, at: b.created_at, chip: "check" as const, icon: "buoy" as IconName, kind: t("overview.k.bg"), what: t("overview.bg_what", { who: b.doctor ?? "" }), meta: t("overview.bg_meta", { at: clock(b.created_at) }), href: "/break-glass", cta: t("overview.review") })),
    ...pr.data.map((r) => ({ key: "p" + r.id, at: r.created_at, chip: "off" as const, icon: "lock" as IconName, kind: t("overview.k.privacy"), what: t("overview.privacy_what", { ref: r.patient_ref }), meta: t("overview.privacy_meta", { ago: rel(r.created_at) }), href: "/privacy", cta: t("overview.open") })),
  ];
  const shown = todos.slice(0, 5);
  const oldest = shown.reduce<string | null>((m, x2) => (m === null || x2.at < (shown.find((y) => y.key === m)?.at ?? "") ? x2.key : m), null);
  const appts = Object.values(x.appointments_today).reduce((s, n) => s + n, 0);
  const staff = Object.values(x.staff).reduce((s, n) => s + n, 0);
  const pts = foot.data?.points ?? [];
  const max = Math.max(1, ...pts.map((p) => p.value));
  const lastIdx = pts.length - 1;
  const nRules = rules.data?.rules.length ?? 0, nRev = rules.data?.rules.filter((r) => r.review_status === "reviewed").length ?? 0;
  return (
    <>
      <PageHeader title={t(greeting(), { name: first })} sub={t("overview.sub", { date: new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) })}
        action={<Button icon="shield" onClick={() => void verify()}>{t("overview.verify")}</Button>} />
      <div className="hero">
        <section className="panel hero-card" aria-labelledby="h-needs">
          <div className="hero-top">
            <div className="big num">{todos.length}</div>
            <div><h2 id="h-needs">{todos.length === 1 ? t("overview.needs_one") : t("overview.needs")}</h2>
              <p>{todos.length === 0 ? t("overview.needs_none_sub") : t("overview.needs_sub", { a: a.data.length, b: bg.data.length, p: pr.data.length })}</p></div>
          </div>
          {todos.length === 0 ? <Empty mascot="done" title={t("overview.nothing")} hint={t("overview.nothing_hint")} /> : (
            <ul className="todo">{shown.map((r) => (
              <li key={r.key}><span><Chip tone={r.chip === "info" ? "info" : r.chip === "check" ? "check" : "off"} icon={r.icon}>{r.kind}</Chip></span>
                <div className="what"><b>{r.what}</b><span>{r.meta}</span></div>
                <Link className={`btn sm ${r.key === oldest ? "primary" : ""}`} href={r.href}>{r.cta}</Link></li>))}
            </ul>)}
          {todos.length > shown.length && <p className="nav-note" style={{ padding: "0 0 14px" }}>{t("overview.more", { n: todos.length - shown.length })}</p>}
        </section>
        <div className="stack">
          <Panel title={t("overview.trust")} footer={t("overview.trust_foot")}>
            <ul className="ledger">
              <li>{t("overview.l.chain")} {chain ? <Chip tone={chain.ok ? "confirmed" : "stop"} icon={chain.ok ? "shield" : "alert"}>{chain.ok ? t("overview.l.sealed", { time: clock(chain.at) }) : t("chain.broken")}</Chip> : <Chip tone="unknown" icon="dash">{t("chain.checking")}</Chip>}<span className="v">{chain ? (chain.ok ? t("overview.l.breaks0") : t("overview.l.breaks_bad")) : "-"}</span></li>
              <li>{t("overview.l.bg")}<span className="v">{x.break_glass_unreviewed}</span></li>
              <li>{t("overview.l.denials")}<span className="v">{x.access_denials_24h}</span></li>
              <li>{t("overview.l.rules")} <Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip><span className="v">{rules.data ? t("overview.l.of", { a: nRev, b: nRules }) : "-"}</span></li>
              <li>{t("overview.l.drugs")} <Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip><span className="v">DDInter</span></li>
            </ul>
          </Panel>
          <Panel title={t("overview.today")} sub={t("overview.updated", { time: clock(new Date().toISOString()) })}>
            <ul className="ledger">
              <li>{t("overview.appointments")}<span className="v">{appts}</span></li><li>{t("overview.consults")}<span className="v">{x.consults_today}</span></li>
              <li>{t("overview.devices")}<span className="v">{t("overview.l.of", { a: x.devices.online, b: x.devices.active })}</span></li>
              <li>{t("overview.consents")}<span className="v">{x.active_consents}</span></li><li>{t("overview.staff")}<span className="v">{staff}</span></li>
            </ul>
          </Panel>
        </div>
      </div>
      <div className="cols2" style={{ marginTop: 24, gridTemplateColumns: "1.2fr 1fr" }}>
        <Panel title={t("overview.perday")} sub={t("overview.last30")} action={<Link href="/reports" style={{ fontSize: 13 }}>{t("overview.open_reports")}</Link>}>
          {!foot.data ? <div className="skel" style={{ height: 72 }} /> : pts.length === 0 ? <p className="muted">{t("reports.no_data")}</p> : (<>
            <div className="spark" style={{ height: 72 }} role="img" aria-label={pts.map((p) => `${p.day}: ${p.value}`).join(", ")}>
              {pts.map((p, i) => <i key={p.day} className={i === lastIdx ? "hi" : ""} style={{ height: `${Math.max(4, (p.value / max) * 100)}%` }} title={`${p.day}: ${p.value}`} />)}
            </div>
            <div className="row muted" style={{ fontSize: 12, marginTop: 6 }}><span>{pts[0].day}</span><span className="right">{t("overview.latest_day", { n: pts[lastIdx].value })}</span></div></>)}
        </Panel>
        <Panel title={t("overview.latest_audit")} action={<Link href="/audit" style={{ fontSize: 13 }}>{t("common.see_all")}</Link>} tight>
          {!audit.data ? <div style={{ padding: 16 }}><div className="skel" /></div> : audit.data.length === 0 ? <Empty title={t("audit.empty")} /> : (
            <table className="tbl"><tbody>{audit.data.slice(0, 4).map((r) => <tr key={r.id}><td className="mono muted">{clock(r.ts)}</td><td>{r.actor_role ? t(`role.${r.actor_role}`) : "-"} {r.action}</td><td><Status s={r.outcome === "allow" ? "allowed" : r.outcome === "deny" ? "denied" : "error"} label={t(`outcome.${r.outcome}`)} /></td></tr>)}</tbody></table>)}
        </Panel>
      </div>
    </>
  );
}
