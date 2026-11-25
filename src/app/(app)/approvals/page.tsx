"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/components/Auth";
import type { ApprovalRow } from "@/lib/types";
import { Badge, Button, Card, Empty, ErrorNote, Loading, PageHeader, Table, Td, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

const TONE = { pending: "warn", approved: "ok", rejected: "danger", expired: "neutral" } as const;

export default function Approvals() {
  const { user } = useAuth();
  const [status, setStatus] = useState<string>("pending");
  const { data, error, loading, reload } = useApi<ApprovalRow[]>(`/api/admin/approvals${status ? `?status=${status}` : ""}`);
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const decide = async (id: string, verb: "approve" | "reject") => {
    setBusy(id);
    try { await api(`/api/admin/approvals/${id}/${verb}`, { body: {} }); toast(t(verb === "approve" ? "approvals.approved" : "approvals.rejected")); await reload(); }
    catch (e) { toast(errText(e), "danger"); } finally { setBusy(null); }
  };
  return (
    <>
      <PageHeader title={t("approvals.title")} sub={t("approvals.sub")} />
      <div className="mb-3 flex gap-1" role="tablist" aria-label={t("approvals.filter")}>
        {["pending", "approved", "rejected", "expired", ""].map((s) => <Button key={s || "all"} size="sm" variant={status === s ? "primary" : "outline"} onClick={() => setStatus(s)}>{s ? t(`approvals.s.${s}`) : t("common.all")}</Button>)}
      </div>
      {error ? <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} /> : !data || (loading && !data) ? <Loading /> : data.length === 0 ? <Card><Empty title={t("approvals.empty")} hint={t("approvals.empty_hint")} /></Card> : (
        <Table caption={t("approvals.title")} head={[t("approvals.what"), t("approvals.requested"), t("common.status"), t("approvals.decision"), ""]}>
          {data.map((r) => (
            <tr key={r.id}>
              <Td><p className="font-medium">{r.summary}</p><p className="text-xs text-muted">{t(`approvals.action.${r.action}`)}</p></Td>
              <Td>{r.requested_by}<p className="text-xs text-muted">{when(r.created_at)}</p></Td>
              <Td><Badge tone={TONE[r.status]}>{t(`approvals.s.${r.status}`)}</Badge></Td>
              <Td>{r.decided_by ? <>{r.decided_by}<p className="text-xs text-muted">{when(r.decided_at)}{r.note ? ` · ${r.note}` : ""}</p></> : <span className="text-muted">{t("approvals.expires", { when: when(r.expires_at) })}</span>}</Td>
              <Td className="text-right">{r.status === "pending" && (r.requested_by_id === user?.id
                ? <span className="text-xs text-muted">{t("approvals.other_admin")}</span>
                : <div className="flex justify-end gap-2"><Button size="sm" disabled={busy === r.id} onClick={() => decide(r.id, "approve")}>{t("approvals.approve")}</Button><Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => decide(r.id, "reject")}>{t("approvals.reject")}</Button></div>)}</Td>
            </tr>))}
        </Table>)}
    </>
  );
}
