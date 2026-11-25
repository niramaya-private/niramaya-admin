"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { PatientRow } from "@/lib/types";
import { Badge, Button, Dialog, Empty, ErrorNote, Field, inputBase, inputCls, Loading, PageHeader, Table, Td, when } from "@/components/ui";
import { errText, t } from "@/i18n";

export default function Patients() {
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const { data, meta, error, reload } = useApi<PatientRow[]>(`/api/admin/patients?limit=25&offset=${offset}${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  const [sel, setSel] = useState<PatientRow | null>(null);
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState<{ name: string | null; identifier: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const total = Number(meta.total ?? 0);
  return (
    <>
      <PageHeader title={t("patients.title")} sub={t("patients.sub")} />
      <p className="mb-3 rounded-lg bg-info-bg px-3 py-2 text-sm text-info">{t("patients.note")}</p>
      <input aria-label={t("common.search")} placeholder={t("patients.search")} className={`${inputBase} w-full mb-3 max-w-xs`} value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} />
      {error ? <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} /> : !data ? <Loading /> : data.length === 0 ? <Empty title={t("patients.empty")} /> : (<>
        <Table caption={t("patients.title")} head={[t("patients.patient"), t("patients.contact"), t("patients.joined"), t("patients.consents"), ""]}>
          {data.map((p) => <tr key={p.id}><Td className="font-medium">{p.initials}<p className="font-mono text-xs text-muted">{p.id.slice(0, 8)}</p></Td><Td>{p.contact}</Td><Td>{when(p.joined)}</Td><Td>{p.active_consents > 0 ? <Badge tone="ok">{t("patients.active", { n: p.active_consents })}</Badge> : <Badge>{t("patients.none")}</Badge>}</Td>
            <Td className="text-right"><Button size="sm" variant="outline" onClick={() => { setSel(p); setReason(""); setShown(null); setErr(null); }}>{t("patients.reveal")}</Button></Td></tr>)}
        </Table>
        {total > 25 && <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{t("common.range", { from: offset + 1, to: Math.min(offset + 25, total), total })}</span>
          <div className="flex gap-2"><Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 25))}>{t("common.prev")}</Button><Button size="sm" variant="outline" disabled={offset + 25 >= total} onClick={() => setOffset(offset + 25)}>{t("common.next")}</Button></div></div>}</>)}
      <Dialog open={!!sel} onClose={() => setSel(null)} title={t("patients.reveal_title")}>
        {shown ? <div className="space-y-2"><p className="text-sm">{t("patients.revealed")}</p><p className="text-lg font-semibold">{shown.name ?? "-"}</p><p className="font-mono text-sm">{shown.identifier}</p><div className="flex justify-end"><Button onClick={() => setSel(null)}>{t("common.close")}</Button></div></div> :
          <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { setShown((await api<{ name: string | null; identifier: string }>(`/api/admin/patients/${sel!.id}/reveal`, { body: { reason } })).data); } catch (x) { setErr(errText(x)); } }}>
            <p className="text-sm text-muted">{t("patients.reveal_note")}</p>
            <Field label={t("patients.reason")}>{(id) => <input id={id} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} minLength={10} required />}</Field>
            {err && <ErrorNote message={err} />}
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setSel(null)}>{t("common.cancel")}</Button><Button type="submit">{t("patients.reveal")}</Button></div>
          </form>}
      </Dialog>
    </>
  );
}
