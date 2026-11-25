"use client";
import { Suspense } from "react";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { Button, Chip, ErrorNote, Loading, PageHeader, Panel, Seg, Status, rel } from "@/components/ui";
import { errText, t } from "@/i18n";

type Foot = { title: string; points: { day: string; value: number }[] };
type Appt = { by_status: Record<string, number>; total: number; no_show_rate: number | null };
type Dur = { count: number; average: number | null; median: number | null };
type Ai = { drafts: number; confirmed: number; edited_by_doctor: number; edit_rate: number | null; note: string };
type Dev = { devices: { id: string; name: string; status: string; last_seen_at: string | null; online: boolean }[] };
const pct = (n: number | null) => (n == null ? "-" : `${Math.round(n * 100)}%`);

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
    const l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" })); l.download = `consults-${days}d.csv`; l.click(); URL.revokeObjectURL(l.href);
  };
  const pts = f.data?.points ?? [];
  const max = Math.max(1, ...pts.map((p) => p.value));
  const online = (dev.data?.devices ?? []).filter((x) => x.status !== "revoked");
  const up = online.filter((x) => x.online).length;
  return (
    <>
      <PageHeader title={t("reports.title")} sub={t("reports.sub")} action={<><Seg label={t("reports.period")} value={days} onChange={(n) => u.set({ days: String(n) })} options={[7, 30, 90].map((n) => ({ id: n, label: t("reports.days", { n }) }))} /><Button variant="primary" icon="download" disabled={!f.data} onClick={exportCsv}>{t("reports.export")}</Button></>} />
      {err && <div style={{ marginBottom: 16 }}><ErrorNote message={errText(err)} onRetry={() => { f.reload(); a.reload(); d.reload(); ai.reload(); dev.reload(); }} /></div>}
      <Panel title={t("reports.footfall")} sub={t("reports.last_n", { n: days })} className="" >
        {!f.data ? <div className="skel" style={{ height: 180 }} /> : pts.length === 0 ? <p className="muted">{t("reports.no_data")}</p> : (<>
          <div className="bars" role="img" aria-label={pts.map((p) => `${p.day}: ${p.value}`).join(", ")}>
            {pts.map((p, i) => <div key={p.day} className={`b ${i === pts.length - 1 ? "hi" : ""}`} title={`${p.day}: ${p.value}`}><span>{pts.length <= 31 ? p.value : ""}</span><i style={{ height: `${Math.max(2, (p.value / max) * 85)}%` }} /></div>)}
          </div>
          <div className="axis"><span style={{ textAlign: "left" }}>{pts[0].day}</span><span style={{ textAlign: "right" }}>{pts.at(-1)?.day}</span></div></>)}
      </Panel>
      <div className="cols2" style={{ marginTop: 24 }}>
        <Panel title={t("reports.appointments")}>{!a.data ? <div className="skel" style={{ height: 80 }} /> : (<>
          <div className="cols2"><div><p className="sect">{t("reports.total")}</p><div className="big num" style={{ fontSize: 40 }}>{a.data.total}</div></div><div><p className="sect">{t("reports.no_show")}</p><div className="big num" style={{ fontSize: 40 }}>{pct(a.data.no_show_rate)}</div></div></div>
          <div className="track" style={{ marginTop: 12 }} role="img" aria-label={t("reports.no_show")}><i className="f-neem" style={{ width: `${100 - (a.data.no_show_rate ?? 0) * 100}%` }} /><i className="f-draft" style={{ width: `${(a.data.no_show_rate ?? 0) * 100}%` }} /></div>
          <p className="nav-note" style={{ marginTop: 8 }}>{Object.entries(a.data.by_status).map(([k, v]) => `${v} ${k.replace("_", " ")}`).join(", ") || t("reports.no_data")}</p></>)}</Panel>
        <Panel title={t("reports.duration")}>{!d.data ? <div className="skel" style={{ height: 80 }} /> : (
          <div className="cols3"><div><p className="sect">{t("reports.consults")}</p><div className="big num" style={{ fontSize: 40 }}>{d.data.count}</div></div><div><p className="sect">{t("reports.average")}</p><div className="big num" style={{ fontSize: 40 }}>{d.data.average ?? "-"}</div><p className="nav-note">{t("reports.minutes")}</p></div><div><p className="sect">{t("reports.median")}</p><div className="big num" style={{ fontSize: 40 }}>{d.data.median ?? "-"}</div><p className="nav-note">{t("reports.minutes")}</p></div></div>)}</Panel>
        <Panel title={t("reports.ai")} footer={ai.data?.note}>{!ai.data ? <div className="skel" style={{ height: 80 }} /> : (<>
          <div className="track" role="img" aria-label={`${ai.data.confirmed} ${t("reports.confirmed")}, ${ai.data.drafts - ai.data.confirmed} ${t("reports.drafts")}`}><i className="f-neem" style={{ width: `${ai.data.drafts ? (ai.data.confirmed / ai.data.drafts) * 100 : 0}%` }} /><i className="f-draft" style={{ width: `${ai.data.drafts ? ((ai.data.drafts - ai.data.confirmed) / ai.data.drafts) * 100 : 0}%` }} /></div>
          <div className="chips" style={{ margin: "10px 0" }}><Chip tone="confirmed" icon="check">{t("reports.confirmed")} {ai.data.confirmed}</Chip><Chip tone="draft" icon="pencil">{t("reports.drafts")} {ai.data.drafts - ai.data.confirmed}</Chip></div>
          <p className="sect">{t("reports.edit_rate")}</p><div className="big num" style={{ fontSize: 32 }}>{pct(ai.data.edit_rate)}</div></>)}</Panel>
        <Panel title={t("reports.devices")} footer={t("reports.devices_foot")}>{!dev.data ? <div className="skel" style={{ height: 80 }} /> : online.length === 0 ? <p className="muted">{t("devices.empty")}</p> : (<>
          <p className="sect">{t("reports.online_now")}</p><div className="big num" style={{ fontSize: 40 }}>{up} <span className="muted" style={{ fontSize: 20 }}>{t("overview.l.of", { a: "", b: online.length }).trim()}</span></div>
          <ul className="ledger" style={{ marginTop: 8 }}>{online.slice(0, 6).map((x) => <li key={x.id}>{x.name}<span className="muted" style={{ fontSize: 12 }}>{rel(x.last_seen_at)}</span><span className="v"><Status s={x.online ? "online" : "offline"} label={t(x.online ? "devices.online" : "devices.offline")} /></span></li>)}</ul></>)}</Panel>
      </div>
    </>
  );
}
export default function ReportsPage() { return <Suspense fallback={<Loading />}><Reports /></Suspense>; }
