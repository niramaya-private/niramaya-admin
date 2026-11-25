"use client";
import { Fragment, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { AuditRow } from "@/lib/types";
import { Badge, Button, Card, Empty, ErrorNote, inputBase, Loading, PageHeader, Table, Td, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

function Audit() {
  const params = useSearchParams();
  const [outcome, setOutcome] = useState("");
  const [role, setRole] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [more, setMore] = useState<number | null>(null);
  const qs = new URLSearchParams({ limit: "50", ...(outcome ? { outcome } : {}), ...(role ? { actor_role: role } : {}), ...(q ? { q } : {}) });
  const first = useApi<AuditRow[]>(`/api/admin/audit?${qs}`);
  const toast = useToast();
  const [chain, setChain] = useState<{ ok: boolean; checked: number; unsealed?: number; first_bad_id?: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { if (first.data) { setRows(first.data); setMore((first.meta.next_before_id as number | null) ?? null); } }, [first.data, first.meta]);
  const verify = async () => { setBusy(true); try { setChain((await api<{ ok: boolean; checked: number }>("/api/admin/audit/verify")).data); } catch (e) { toast(errText(e), "danger"); } finally { setBusy(false); } };
  useEffect(() => { if (params.get("verify")) void verify(); }, [params]);  // eslint-disable-line react-hooks/exhaustive-deps
  const exportCsv = async () => {
    try { const r = await api<string>("/api/admin/audit/export", { raw: true }); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([r.data], { type: "text/csv" })); a.download = "audit.csv"; a.click(); URL.revokeObjectURL(a.href); }
    catch (e) { toast(errText(e), "danger"); }
  };
  const loadMore = async () => { if (!more) return; try { const r = await api<AuditRow[]>(`/api/admin/audit?${qs}&before_id=${more}`); setRows((x) => [...x, ...r.data]); setMore((r.meta.next_before_id as number | null) ?? null); } catch (e) { toast(errText(e), "danger"); } };
  return (
    <>
      <PageHeader title={t("audit.title")} sub={t("audit.sub")} action={<div className="flex gap-2"><Button variant="outline" onClick={exportCsv}>{t("audit.export")}</Button><Button onClick={verify} disabled={busy}>{t("audit.verify")}</Button></div>} />
      {chain && <div role="status" className="mb-4"><Card className={chain.ok ? "border-ok" : "border-danger"}>
        {chain.ok ? <p><Badge tone="ok">{t("audit.chain_ok")}</Badge> {t("audit.chain_ok_body", { n: chain.checked })}</p>
          : <p><Badge tone="danger">{t("audit.chain_bad")}</Badge> {t("audit.chain_bad_body", { id: chain.first_bad_id ?? 0 })}</p>}
      </Card></div>}
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label={t("common.search")} placeholder={t("audit.search")} className={`${inputBase} w-full max-w-xs`} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label={t("audit.outcome")} className={`${inputBase} w-36`} value={outcome} onChange={(e) => setOutcome(e.target.value)}><option value="">{t("audit.any_outcome")}</option>{["allow", "deny", "error"].map((o) => <option key={o} value={o}>{o}</option>)}</select>
        <select aria-label={t("audit.actor")} className={`${inputBase} w-40`} value={role} onChange={(e) => setRole(e.target.value)}><option value="">{t("audit.any_actor")}</option>{["patient", "doctor", "admin", "frontdesk"].map((o) => <option key={o} value={o}>{t(`role.${o}`)}</option>)}</select>
      </div>
      {first.error ? <ErrorNote message={errText(first.error)} onRetry={first.reload} retryLabel={t("common.retry")} /> : !first.data ? <Loading /> : rows.length === 0 ? <Empty title={t("audit.empty")} /> : (<>
        <Table caption={t("audit.title")} head={[t("audit.when"), t("audit.action"), t("audit.outcome"), t("audit.actor"), t("audit.sealed"), ""]}>
          {rows.map((r) => (<Fragment key={r.id}>
            <tr><Td className="whitespace-nowrap text-xs">{when(r.ts)}</Td><Td className="font-mono text-xs">{r.action}</Td>
              <Td><Badge tone={r.outcome === "allow" ? "ok" : r.outcome === "deny" ? "warn" : "danger"}>{r.outcome}</Badge></Td><Td>{r.actor_role ?? "-"}</Td>
              <Td>{r.sealed ? <span title={t("audit.sealed_hint")}>🔒</span> : <span className="text-muted" title={t("audit.pending_hint")}>…</span>}</Td>
              <Td className="text-right"><Button size="sm" variant="ghost" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{t("common.details")}</Button></Td></tr>
            {open === r.id && <tr><Td className="bg-paper" ><span /></Td><td colSpan={5} className="bg-paper px-3 py-2 text-xs"><p>{t("audit.request")}: <span className="font-mono">{r.request_id ?? "-"}</span> · {r.resource_type ?? "-"} {r.resource_id ?? ""}</p>
              <pre className="mt-1 overflow-auto rounded bg-card p-2 font-mono">{JSON.stringify(r.details ?? {}, null, 2)}</pre></td></tr>}
          </Fragment>))}
        </Table>
        {more && <div className="mt-3 text-center"><Button variant="outline" onClick={loadMore}>{t("common.load_more")}</Button></div>}</>)}
    </>
  );
}
export default function AuditPage() { return <Suspense fallback={<Loading />}><Audit /></Suspense>; }
