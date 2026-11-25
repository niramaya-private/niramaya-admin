"use client";
import { Suspense } from "react";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { Button } from "@/components/shadcn/button";
import { EmptyState, Notice, Panel, SectionLabel, Skeleton, TitleBar } from "@/components/app/primitives";
import { LedgerRow } from "@/components/app/blocks";
import { Chip, Status } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { ColumnChart, StackBar } from "@/components/app/charts";
import { Tabs } from "@/components/app/controls";
import { rel } from "@/components/app/format";
import { errText, t } from "@/i18n";

type Foot = { title: string; points: { day: string; value: number }[] };
type Appt = { by_status: Record<string, number>; total: number; no_show_rate: number | null };
type Dur = { count: number; average: number | null; median: number | null };
type Ai = { drafts: number; confirmed: number; edited_by_doctor: number; edit_rate: number | null; note: string };
type Dev = { devices: { id: string; name: string; status: string; last_seen_at: string | null; online: boolean }[] };
const pct = (n: number | null) => (n == null ? "-" : `${Math.round(n * 100)}%`);

function Figure({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0">
      <SectionLabel>{label}</SectionLabel>
      <p className="m-0 mt-6 font-num text-[40px] font-medium leading-none tracking-num">{value}</p>
      {sub ? <p className="m-0 mt-4 text-caption text-dim-2">{sub}</p> : null}
    </div>
  );
}

const Block4 = () => <Skeleton className="mt-14 h-[80px] w-full rounded-sm" />;

function Reports() {
  const u = useUrlState({ days: "30" });
  const days = Number(u.get("days"));
  const f = useApi<Foot>(`/api/admin/reports/footfall?days=${days}`);
  const a = useApi<Appt>(`/api/admin/reports/appointments?days=${days}`);
  const d = useApi<Dur>(`/api/admin/reports/consult_duration?days=${days}`);
  const ai = useApi<Ai>(`/api/admin/reports/ai_review?days=${days}`);
  const dev = useApi<Dev>("/api/admin/reports/devices");
  const err = f.error ?? a.error ?? d.error ?? ai.error ?? dev.error;
  const exportCsv = () => {
    const rows = [["day", "consults"], ...(f.data?.points ?? []).map((p) => [p.day, String(p.value)])];
    const l = document.createElement("a");
    l.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" }));
    l.download = `consults-${days}d.csv`;
    l.click();
    URL.revokeObjectURL(l.href);
  };
  const pts = f.data?.points ?? [];
  const online = (dev.data?.devices ?? []).filter((x) => x.status !== "revoked");
  const up = online.filter((x) => x.online).length;
  const noShow = (a.data?.no_show_rate ?? 0) * 100;
  return (
    <>
      <TitleBar
        title={t("reports.title")}
        meta={t("reports.sub")}
        actions={
          <>
            <Tabs label={t("reports.period")} value={String(days)} onChange={(n) => u.set({ days: n })} tabs={[7, 30, 90].map((n) => ({ id: String(n), label: t("reports.days", { n }) }))} />
            <Button disabled={!f.data} onClick={exportCsv}><Icon name="download" size={15} />{t("reports.export")}</Button>
          </>
        }
      />
      {err ? (
        <Notice className="mb-22" title={errText(err)} body={t("common.nothing_lost")} onRetry={() => { f.reload(); a.reload(); d.reload(); ai.reload(); dev.reload(); }} />
      ) : null}
      <Panel>
        <SectionLabel>{t("reports.footfall")} · {t("reports.last_n", { n: days })}</SectionLabel>
        {!f.data ? (
          <Skeleton className="mt-14 h-[180px] w-full rounded-sm" />
        ) : pts.length === 0 ? (
          <EmptyState title={t("reports.no_data")} />
        ) : (
          <>
            <div className="mt-14"><ColumnChart points={pts} height={180} showValues={pts.length <= 31} /></div>
            <p className="m-0 mt-8 flex justify-between font-num text-micro uppercase tracking-micro text-dim-2"><span>{pts[0].day}</span><span>{pts[pts.length - 1].day}</span></p>
          </>
        )}
      </Panel>
      <div className="mt-22 grid items-start gap-22 lg:grid-cols-2">
        <Panel>
          <SectionLabel>{t("reports.appointments")}</SectionLabel>
          {!a.data ? <Block4 /> : (
            <>
              <div className="mt-14 grid grid-cols-2 gap-22">
                <Figure label={t("reports.total")} value={a.data.total} />
                <Figure label={t("reports.no_show")} value={pct(a.data.no_show_rate)} />
              </div>
              <div className="mt-14"><StackBar label={t("reports.no_show")} parts={[{ pct: 100 - noShow, className: "bg-ink" }, { pct: noShow, className: "bg-bucket-fixed" }]} /></div>
              <p className="m-0 mt-8 text-caption text-dim-2">{Object.entries(a.data.by_status).map(([k, v]) => `${v} ${k.replace("_", " ")}`).join(", ") || t("reports.no_data")}</p>
            </>
          )}
        </Panel>
        <Panel>
          <SectionLabel>{t("reports.duration")}</SectionLabel>
          {!d.data ? <Block4 /> : (
            <div className="mt-14 grid grid-cols-3 gap-22">
              <Figure label={t("reports.consults")} value={d.data.count} />
              <Figure label={t("reports.average")} value={d.data.average ?? "-"} sub={t("reports.minutes")} />
              <Figure label={t("reports.median")} value={d.data.median ?? "-"} sub={t("reports.minutes")} />
            </div>
          )}
        </Panel>
        <Panel>
          <SectionLabel>{t("reports.ai")}</SectionLabel>
          {!ai.data ? <Block4 /> : (
            <>
              <div className="mt-14">
                <StackBar
                  label={`${ai.data.confirmed} ${t("reports.confirmed")}, ${ai.data.drafts - ai.data.confirmed} ${t("reports.drafts")}`}
                  parts={[{ pct: ai.data.drafts ? (ai.data.confirmed / ai.data.drafts) * 100 : 0, className: "bg-ink" }, { pct: ai.data.drafts ? ((ai.data.drafts - ai.data.confirmed) / ai.data.drafts) * 100 : 0, className: "bg-ink-wash" }]}
                />
              </div>
              <div className="my-10 flex flex-wrap gap-8">
                <Chip tone="confirmed" icon="check">{t("reports.confirmed")} {ai.data.confirmed}</Chip>
                <Chip tone="draft" icon="pencil">{t("reports.drafts")} {ai.data.drafts - ai.data.confirmed}</Chip>
              </div>
              <Figure label={t("reports.edit_rate")} value={pct(ai.data.edit_rate)} />
              <p className="m-0 mt-14 border-t border-rule pt-12 text-caption text-dim-2">{ai.data.note}</p>
            </>
          )}
        </Panel>
        <Panel>
          <SectionLabel>{t("reports.devices")}</SectionLabel>
          {!dev.data ? <Block4 /> : online.length === 0 ? (
            <p className="m-0 mt-14 text-body-s text-dim-2">{t("devices.empty")}</p>
          ) : (
            <>
              <div className="mt-14"><Figure label={t("reports.online_now")} value={<>{up} <span className="text-[20px] text-dim-2">{t("overview.l.of", { a: "", b: online.length }).trim()}</span></>} /></div>
              <ul className="m-0 mt-10 list-none p-0">
                {online.slice(0, 6).map((x) => (
                  <LedgerRow key={x.id} label={<span>{x.name} <span className="text-caption text-dim-2">{rel(x.last_seen_at)}</span></span>}>
                    <Status s={x.online ? "online" : "offline"} label={t(x.online ? "devices.online" : "devices.offline")} />
                  </LedgerRow>
                ))}
              </ul>
              <p className="m-0 mt-14 border-t border-rule pt-12 text-caption text-dim-2">{t("reports.devices_foot")}</p>
            </>
          )}
        </Panel>
      </div>
    </>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Reports />
    </Suspense>
  );
}
