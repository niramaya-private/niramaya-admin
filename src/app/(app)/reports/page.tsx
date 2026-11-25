"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Badge, Button, Card, ErrorNote, Kpi, Loading, PageHeader, when } from "@/components/ui";
import { errText, t } from "@/i18n";

type Foot = { title: string; points: { day: string; value: number }[] };
type Appt = { by_status: Record<string, number>; total: number; no_show_rate: number | null };
type Dur = { count: number; average: number | null; median: number | null };
type Ai = { drafts: number; confirmed: number; edited_by_doctor: number; edit_rate: number | null; note: string };
type Dev = { devices: { id: string; name: string; status: string; last_seen_at: string | null; online: boolean }[] };

function Bars({ points, label }: { points: { day: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <figure aria-label={label}>
      <div className="flex h-40 items-end gap-1" role="img" aria-label={points.map((p) => `${p.day}: ${p.value}`).join(", ")}>
        {points.map((p) => <div key={p.day} title={`${p.day}: ${p.value}`} className="max-w-12 flex-1 rounded-t bg-brand-600" style={{ height: `${Math.max(4, (p.value / max) * 100)}%` }} />)}
      </div>
      <figcaption className="mt-1 flex justify-between text-xs text-muted"><span>{points[0]?.day}</span><span>{points.at(-1)?.day}</span></figcaption>
    </figure>
  );
}
const pct = (n: number | null) => (n == null ? "-" : `${Math.round(n * 100)}%`);

export default function Reports() {
  const [days, setDays] = useState(14);
  const f = useApi<Foot>(`/api/admin/reports/footfall?days=${days}`);
  const a = useApi<Appt>(`/api/admin/reports/appointments?days=${days}`);
  const d = useApi<Dur>(`/api/admin/reports/consult_duration?days=${days}`);
  const ai = useApi<Ai>(`/api/admin/reports/ai_review?days=${days}`);
  const dev = useApi<Dev>("/api/admin/reports/devices");
  const err = f.error ?? a.error ?? d.error ?? ai.error ?? dev.error;
  return (
    <>
      <PageHeader title={t("reports.title")} sub={t("reports.sub")} action={<div className="flex gap-1">{[7, 14, 30, 90].map((n) => <Button key={n} size="sm" variant={days === n ? "primary" : "outline"} onClick={() => setDays(n)}>{t("reports.days", { n })}</Button>)}</div>} />
      {err && <ErrorNote message={errText(err)} onRetry={() => { f.reload(); a.reload(); d.reload(); ai.reload(); dev.reload(); }} retryLabel={t("common.retry")} />}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={t("reports.footfall")}>{!f.data ? <Loading rows={2} /> : f.data.points.length === 0 ? <p className="text-muted">{t("reports.no_data")}</p> : <Bars points={f.data.points} label={t("reports.footfall")} />}</Card>
        <Card title={t("reports.appointments")}>{!a.data ? <Loading rows={2} /> : <div className="grid grid-cols-2 gap-3"><Kpi label={t("reports.total")} value={a.data.total} /><Kpi label={t("reports.no_show")} value={pct(a.data.no_show_rate)} hint={Object.entries(a.data.by_status).map(([k, v]) => `${v} ${k.replace("_", " ")}`).join(", ")} /></div>}</Card>
        <Card title={t("reports.duration")}>{!d.data ? <Loading rows={2} /> : <div className="grid grid-cols-3 gap-3"><Kpi label={t("reports.consults")} value={d.data.count} /><Kpi label={t("reports.average")} value={d.data.average ?? "-"} hint={t("reports.minutes")} /><Kpi label={t("reports.median")} value={d.data.median ?? "-"} hint={t("reports.minutes")} /></div>}</Card>
        <Card title={t("reports.ai")}>{!ai.data ? <Loading rows={2} /> : <><div className="grid grid-cols-3 gap-3"><Kpi label={t("reports.drafts")} value={ai.data.drafts} /><Kpi label={t("reports.confirmed")} value={ai.data.confirmed} /><Kpi label={t("reports.edit_rate")} value={pct(ai.data.edit_rate)} /></div><p className="mt-2 text-xs text-muted">{ai.data.note}</p></>}</Card>
        <Card title={t("reports.devices")} className="lg:col-span-2">{!dev.data ? <Loading rows={2} /> : dev.data.devices.length === 0 ? <p className="text-muted">{t("devices.empty")}</p> :
          <ul className="grid gap-2 sm:grid-cols-2">{dev.data.devices.slice(0, 12).map((x) => <li key={x.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2"><span>{x.name}<span className="block text-xs text-muted">{when(x.last_seen_at)}</span></span>{x.status === "revoked" ? <Badge tone="danger">{t("devices.revoked")}</Badge> : x.online ? <Badge tone="ok">{t("devices.online")}</Badge> : <Badge>{t("devices.offline")}</Badge>}</li>)}</ul>}</Card>
      </div>
    </>
  );
}
