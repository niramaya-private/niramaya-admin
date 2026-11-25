"use client";
import { Suspense } from "react";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { Consent } from "@/lib/types";
import { Chip, Empty, ErrorNote, Loading, PageHeader, Seg, SkeletonRows, Status, Table, Td, when } from "@/components/ui";
import { errText, t } from "@/i18n";

function Consents() {
  const u = useUrlState({ show: "active" });
  const active = u.get("show") === "active";
  const { data, error, reload } = useApi<Consent[]>(`/api/admin/consents?active_only=${active}&limit=100`);
  return (
    <>
      <PageHeader title={t("consents.title")} sub={t("consents.sub")} />
      <div className="filters"><Seg label={t("consents.title")} value={u.get("show")} onChange={(v) => u.set({ show: v })} options={[{ id: "active", label: t("consents.active") }, { id: "all", label: t("common.all") }]} /><span className="urlline right">{u.hint() || "?show=active"}</span></div>
      {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : (
        <Table caption={t("consents.title")} head={[t("consents.grantee"), t("consents.patient"), t("consents.scopes"), t("consents.source"), t("consents.expires"), t("common.status")]} footer={data ? <span>{t("consents.foot", { n: data.length })}</span> : undefined}>
          {!data ? <SkeletonRows cols={6} /> : data.length === 0 ? <tr><td colSpan={6}><Empty title={t("consents.empty")} icon="filecheck" /></td></tr> :
            data.map((c) => <tr key={c.id}><Td><b style={{ fontWeight: 500 }}>{c.grantee}</b></Td><Td className="mono">{c.patient_ref}</Td>
              <Td><span className="chips">{c.scopes.map((s) => <Chip key={s} sq>{s}</Chip>)}</span></Td>
              <Td>{c.source === "break_glass" ? <Chip tone="stop" icon="alert">{t("consents.break_glass")}</Chip> : c.source}</Td><Td className="mono muted">{when(c.expires_at)}</Td>
              <Td>{c.revoked_at ? <Status s="revoked" label={t("consents.revoked")} /> : c.active ? <Status s="live" label={t("consents.live")} /> : <Status s="ended" label={t("consents.ended")} />}</Td></tr>)}
        </Table>)}
    </>
  );
}
export default function ConsentsPage() { return <Suspense fallback={<Loading />}><Consents /></Suspense>; }
