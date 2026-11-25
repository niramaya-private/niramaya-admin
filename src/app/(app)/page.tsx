"use client";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import type { ApprovalRow, Dash } from "@/lib/types";
import { Card, Empty, ErrorNote, Kpi, Loading, PageHeader, when } from "@/components/ui";
import { errText, t } from "@/i18n";

export default function Overview() {
  const d = useApi<Dash>("/api/admin/dashboard");
  const a = useApi<ApprovalRow[]>("/api/admin/approvals?status=pending");
  if (d.error) return <ErrorNote message={errText(d.error)} onRetry={d.reload} retryLabel={t("common.retry")} />;
  if (!d.data) return <Loading />;
  const x = d.data;
  const appts = Object.values(x.appointments_today).reduce((s, n) => s + n, 0);
  return (
    <>
      <PageHeader title={t("overview.title")} sub={t("overview.sub")} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label={t("overview.pending")} value={x.pending_approvals} hint={t("overview.pending_hint")} tone={x.pending_approvals ? "warn" : undefined} />
        <Kpi label={t("overview.bg")} value={x.break_glass_unreviewed} hint={t("overview.bg_hint")} tone={x.break_glass_unreviewed ? "danger" : undefined} />
        <Kpi label={t("overview.denials")} value={x.access_denials_24h} hint={t("overview.denials_hint")} />
        <Kpi label={t("overview.consents")} value={x.active_consents} hint={t("overview.consents_hint")} />
        <Kpi label={t("overview.appointments")} value={appts} hint={Object.entries(x.appointments_today).map(([k, v]) => `${v} ${k.replace("_", " ")}`).join(", ") || t("overview.none_today")} />
        <Kpi label={t("overview.consults")} value={x.consults_today} />
        <Kpi label={t("overview.devices")} value={`${x.devices.online} / ${x.devices.active}`} hint={t("overview.devices_hint")} />
        <Kpi label={t("overview.staff")} value={Object.values(x.staff).reduce((s, n) => s + n, 0)} hint={Object.entries(x.staff).map(([k, v]) => `${v} ${k}`).join(", ")} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title={t("overview.waiting")} action={<Link className="text-sm underline" href="/approvals">{t("common.see_all")}</Link>}>
          {!a.data ? <Loading rows={2} /> : a.data.length === 0 ? <Empty title={t("overview.nothing_waiting")} hint={t("overview.nothing_waiting_hint")} /> :
            <ul className="divide-y divide-line">{a.data.slice(0, 5).map((r) => <li key={r.id} className="py-2"><p className="font-medium">{r.summary}</p><p className="text-xs text-muted">{t("approvals.by", { who: r.requested_by ?? "" })} · {when(r.created_at)}</p></li>)}</ul>}
        </Card>
        <Card title={t("overview.trust")}>
          <ul className="space-y-2 text-sm">
            <li>{t("overview.trust_audit")} <Link className="underline" href="/audit?verify=1">{t("overview.verify_now")}</Link></li>
            <li>{t("overview.trust_bg")} <Link className="underline" href="/break-glass">{t("nav.break_glass")}</Link></li>
            <li>{t("overview.trust_admin")}</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
