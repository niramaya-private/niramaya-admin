"use client";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/Auth";
import { useShell } from "@/components/ProtectedLayout";
import type { ApprovalRow, AuditRow, BG, Dash, SafetyRules } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Bar, EmptyState, Notice, Panel, SectionHead, SectionLabel, Skeleton, Stat } from "@/components/app/primitives";
import { HeroPanel, LedgerRow } from "@/components/app/blocks";
import { Chip, Status } from "@/components/app/chip";
import { ColumnChart } from "@/components/app/charts";
import { Icon, type IconName } from "@/components/app/icons";
import { Mascot } from "@/components/app/mascot";
import { clock, rel } from "@/components/app/format";
import { errText, t } from "@/i18n";

type Todo = { key: string; at: string; tone: "info" | "check" | "off"; icon: IconName; kind: string; what: string; meta: string; href: string; cta: string };
type Foot = { points: { day: string; value: number }[] };
type Req = { id: string; patient_ref: string; created_at: string };
type Step = { key: string; done: boolean; title: string; body: string; cta: string; href: string };

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "greeting.morning" : h < 17 ? "greeting.afternoon" : "greeting.evening";
};

const outlineOnHero = "border-ink bg-transparent hover:bg-[rgba(26,26,26,.08)]";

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
  if (err) {
    return (
      <Notice
        title={errText(err)}
        body={t("common.nothing_lost")}
        onRetry={() => {
          d.reload();
          a.reload();
          bg.reload();
          pr.reload();
        }}
      />
    );
  }
  if (!d.data || !a.data || !bg.data || !pr.data) return <OverviewSkeleton />;

  const x = d.data;
  const first = (user?.name ?? user?.identifier ?? "").split(" ")[0];
  const todos: Todo[] = [
    ...[...a.data]
      .sort((p, q) => +new Date(p.expires_at) - +new Date(q.expires_at))
      .map((r) => ({
        key: "a" + r.id, at: r.created_at, tone: "info" as const, icon: "approvals" as IconName, kind: t("overview.k.approval"), what: r.summary,
        meta: t("overview.asked_by", { who: r.requested_by ?? "", ago: rel(r.created_at), exp: rel(r.expires_at) }), href: `/approvals?open=${r.id}`, cta: t("overview.review"),
      })),
    ...bg.data.map((b) => ({
      key: "b" + b.id, at: b.created_at, tone: "check" as const, icon: "breakglass" as IconName, kind: t("overview.k.bg"), what: t("overview.bg_what", { who: b.doctor ?? "" }),
      meta: t("overview.bg_meta", { at: clock(b.created_at) }), href: "/break-glass", cta: t("overview.review"),
    })),
    ...pr.data.map((r) => ({
      key: "p" + r.id, at: r.created_at, tone: "off" as const, icon: "privacy" as IconName, kind: t("overview.k.privacy"), what: t("overview.privacy_what", { ref: r.patient_ref }),
      meta: t("overview.privacy_meta", { ago: rel(r.created_at) }), href: "/privacy", cta: t("overview.open"),
    })),
  ];
  const shown = todos.slice(0, 5);
  const appts = Object.values(x.appointments_today).reduce((s, n) => s + n, 0);
  const staff = Object.values(x.staff).reduce((s, n) => s + n, 0);
  const pts = foot.data?.points ?? [];
  const lastIdx = pts.length - 1;
  const nRules = rules.data?.rules.length ?? 0;
  const nRev = rules.data?.rules.filter((r) => r.review_status === "reviewed").length ?? 0;
  const dateText = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // The checklist is honest: a step is done only when the API says there is nothing left to do.
  const steps: Step[] = [
    { key: "chain", done: Boolean(chain?.ok), title: t("overview.s.chain"), body: t("overview.s.chain_body"), cta: t("overview.verify"), href: "/audit?verify=1" },
    { key: "approvals", done: a.data.length === 0, title: t("overview.s.approvals"), body: t("overview.s.approvals_body", { n: a.data.length }), cta: t("overview.review"), href: "/approvals?open=oldest" },
    { key: "bg", done: bg.data.length === 0, title: t("overview.s.bg"), body: t("overview.s.bg_body", { n: bg.data.length }), cta: t("overview.review"), href: "/break-glass" },
    { key: "privacy", done: pr.data.length === 0, title: t("overview.s.privacy"), body: t("overview.s.privacy_body", { n: pr.data.length }), cta: t("overview.open"), href: "/privacy" },
    { key: "rules", done: rules.data ? nRules > 0 && nRev === nRules : false, title: t("overview.s.rules"), body: t("overview.s.rules_body", { a: nRev, b: nRules }), cta: t("overview.open"), href: "/safety-rules" },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <>
      <HeroPanel aria-labelledby="h-needs">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-14">
          <span className="rounded-pill border-hair border-ink px-14 py-6 font-num text-label uppercase tracking-label">{dateText}</span>
          <span className="inline-flex items-center gap-8 rounded-pill border-hair border-ink px-14 py-6 font-num text-label uppercase tracking-label">
            <Icon name="dash" size={12} />
            {t("brand.clinic")}
          </span>
        </div>
        <h1 className="relative z-10 m-0 mt-26 max-w-[16ch] font-disp text-[40px] leading-[1.02] tracking-disp sm:text-[54px]">{t(greeting(), { name: first })}</h1>
        <p className="relative z-10 m-0 mt-14 max-w-[44ch] text-body">{t("overview.hero_sub")}</p>

        <p className="relative z-10 m-0 mt-26 text-body-s font-semibold">{t("overview.hero_label")}</p>
        <div className="relative z-10 mt-6 flex flex-wrap items-baseline gap-x-22 gap-y-4">
          <span id="h-needs" className="font-num text-[64px] font-medium leading-none tracking-num sm:text-figure-1">{todos.length}</span>
          <span className="font-disp text-h2 leading-[1.1] tracking-disp">{todos.length === 1 ? t("overview.needs_one") : t("overview.needs")}</span>
        </div>

        <div className="relative z-10 mt-26 flex flex-wrap gap-x-32 gap-y-14">
          <Stat label={t("nav.approvals")} value={a.data.length} />
          <Stat label={t("nav.break_glass")} value={bg.data.length} />
          <Stat label={t("nav.privacy")} value={pr.data.length} />
        </div>

        <div className="relative z-10 mt-26 flex flex-wrap gap-12">
          <Button asChild variant="ghost" className={outlineOnHero}>
            <Link href="/approvals?open=oldest">{t("palette.review_oldest")}</Link>
          </Button>
          <Button variant="ghost" className={outlineOnHero} onClick={() => void verify()}>
            {t("overview.verify")}
          </Button>
        </div>
        <p className="relative z-10 mt-14 inline-flex items-center gap-8 rounded-pill bg-ink px-14 py-6 text-caption font-semibold text-bg">
          <Icon name={chain && !chain.ok ? "alert" : "check"} size={13} />
          {chain ? (chain.ok ? t("chain.ok", { time: clock(chain.at) }) : t("chain.broken")) : t("chain.checking")}
        </p>

        <Mascot state={todos.length === 0 ? "done" : "idle"} size={200} className="pointer-events-none absolute -bottom-10 right-22 z-0 hidden opacity-95 lg:block" />
      </HeroPanel>

      <Panel className="mt-22">
        <h2 className="m-0 font-disp text-h3 leading-[1.15] tracking-disp">{t("overview.checks_title")}</h2>
        <p className="m-0 mt-6 max-w-[60ch] text-caption text-dim-2">{t("overview.checks_sub")}</p>
        <p className="m-0 mt-18 text-caption font-semibold">{t("overview.checks_done", { a: doneCount, b: steps.length })}</p>
        <Bar percent={(doneCount / steps.length) * 100} fill="bg-ink" label={t("overview.checks_done", { a: doneCount, b: steps.length })} className="mt-8" />
        <ul className="m-0 mt-14 list-none p-0">
          {steps.map((s, i) => (
            <li key={s.key} className="flex items-center gap-14 border-b border-rule py-14 last:border-b-0">
              <span
                aria-hidden
                className={cn(
                  "grid h-[30px] w-[30px] flex-none place-items-center rounded-pill border-hair font-num text-caption",
                  s.done ? "border-ink bg-ink text-bg" : "border-dashed border-dim-2 text-dim-2"
                )}
              >
                {s.done ? <Icon name="check" size={15} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("m-0 text-body-s", s.done ? "text-dim-2" : "font-semibold text-ink")}>{s.title}</p>
                {!s.done ? <p className="m-0 mt-2 text-caption text-dim-2">{s.body}</p> : null}
              </div>
              {!s.done ? (
                <Button asChild size="sm" variant={s.key === "approvals" ? "primary" : "ghost"}>
                  <Link href={s.href}>{s.cta}</Link>
                </Button>
              ) : (
                <span className="sr-only">{t("overview.step_done")}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="m-0 mt-14 border-t border-rule pt-14 text-caption text-dim-2">{t("overview.checks_note")}</p>
      </Panel>

      <Panel className="mt-22">
        <SectionLabel>{t("overview.queue")}</SectionLabel>
        {todos.length === 0 ? (
          <div className="flex items-center gap-18">
            <Mascot state="done" size={80} />
            <EmptyState title={t("overview.nothing")} body={t("overview.nothing_hint")} />
          </div>
        ) : (
          <ul className="m-0 mt-6 list-none p-0">
            {shown.map((r, i) => (
              <li key={r.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-14 gap-y-4 border-b border-rule py-14 last:border-b-0">
                <Chip tone={r.tone} icon={r.icon}>{r.kind}</Chip>
                <div className="min-w-0">
                  <p className="m-0 truncate text-body-s font-semibold">{r.what}</p>
                  <p className="m-0 mt-2 text-caption text-dim-2">{r.meta}</p>
                </div>
                <Button asChild size="sm" variant={i === 0 ? "primary" : "ghost"}>
                  <Link href={r.href}>{r.cta}</Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
        {todos.length > shown.length ? <p className="m-0 mt-14 text-caption text-dim-2">{t("overview.more", { n: todos.length - shown.length })}</p> : null}
      </Panel>

      <SectionHead title={t("overview.today")} caption={t("overview.updated", { time: clock(new Date().toISOString()) })} />
      <div className="grid gap-22 lg:grid-cols-2">
        <Panel>
          <SectionLabel>{t("overview.trust")}</SectionLabel>
          <ul className="m-0 mt-6 list-none p-0">
            <LedgerRow label={t("overview.l.chain")}>
              {chain ? (
                <Chip tone={chain.ok ? "confirmed" : "stop"} icon={chain.ok ? "check" : "alert"}>{chain.ok ? t("overview.l.sealed", { time: clock(chain.at) }) : t("chain.broken")}</Chip>
              ) : (
                <Chip tone="unknown" icon="dash">{t("chain.checking")}</Chip>
              )}
            </LedgerRow>
            <LedgerRow label={t("overview.l.bg")}>{x.break_glass_unreviewed}</LedgerRow>
            <LedgerRow label={t("overview.l.denials")}>{x.access_denials_24h}</LedgerRow>
            <LedgerRow label={t("overview.l.rules")}>{rules.data ? t("overview.l.of", { a: nRev, b: nRules }) : "-"}</LedgerRow>
            <LedgerRow label={t("overview.l.drugs")}>
              <Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip>
              <span className="text-dim-2">DDInter</span>
            </LedgerRow>
          </ul>
          <p className="m-0 mt-14 text-caption text-dim-2">{t("overview.trust_foot")}</p>
        </Panel>
        <Panel>
          <SectionLabel>{t("overview.clinic")}</SectionLabel>
          <ul className="m-0 mt-6 list-none p-0">
            <LedgerRow label={t("overview.appointments")}>{appts}</LedgerRow>
            <LedgerRow label={t("overview.consults")}>{x.consults_today}</LedgerRow>
            <LedgerRow label={t("overview.devices")}>{t("overview.l.of", { a: x.devices.online, b: x.devices.active })}</LedgerRow>
            <LedgerRow label={t("overview.consents")}>{x.active_consents}</LedgerRow>
            <LedgerRow label={t("overview.staff")}>{staff}</LedgerRow>
          </ul>
        </Panel>
      </div>

      <div className="mt-22 grid gap-22 lg:grid-cols-[1.2fr_1fr]">
        <Panel>
          <div className="flex items-baseline justify-between gap-14">
            <SectionLabel>{t("overview.perday")} · {t("overview.last30")}</SectionLabel>
            <Link href="/reports" className="text-caption text-ink underline underline-offset-[3px]">{t("overview.open_reports")}</Link>
          </div>
          {!foot.data ? (
            <Skeleton className="mt-14 h-[72px] w-full rounded-sm" />
          ) : pts.length === 0 ? (
            <p className="m-0 mt-14 text-body-s text-dim-2">{t("reports.no_data")}</p>
          ) : (
            <>
              <div className="mt-14"><ColumnChart points={pts} /></div>
              <p className="m-0 mt-8 flex justify-between font-num text-micro uppercase tracking-micro text-dim-2">
                <span>{pts[0].day}</span>
                <span>{t("overview.latest_day", { n: pts[lastIdx].value })}</span>
              </p>
            </>
          )}
        </Panel>
        <Panel>
          <div className="flex items-baseline justify-between gap-14">
            <SectionLabel>{t("overview.latest_audit")}</SectionLabel>
            <Link href="/audit" className="text-caption text-ink underline underline-offset-[3px]">{t("common.see_all")}</Link>
          </div>
          {!audit.data ? (
            <Skeleton className="mt-14 h-[72px] w-full rounded-sm" />
          ) : audit.data.length === 0 ? (
            <p className="m-0 mt-14 text-body-s text-dim-2">{t("audit.empty")}</p>
          ) : (
            <ul className="m-0 mt-6 list-none p-0">
              {audit.data.slice(0, 4).map((r) => (
                <LedgerRow key={r.id} label={<span className="block truncate"><span className="font-num text-caption text-dim-2">{clock(r.ts)}</span> {r.actor_role ? t(`role.${r.actor_role}`) : "-"} {r.action}</span>}>
                  <Status s={r.outcome === "allow" ? "allowed" : r.outcome === "deny" ? "denied" : "error"} label={t(`outcome.${r.outcome}`)} />
                </LedgerRow>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label={t("common.loading")}>
      <Skeleton className="h-[420px] w-full rounded-hero opacity-30" />
      <Skeleton className="mt-22 h-[320px] w-full rounded-panel opacity-30" />
    </div>
  );
}
