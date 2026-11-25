"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { PatientRow } from "@/lib/types";
import { Button, Chip, Dialog, Empty, ErrorNote, Field, Notice, PageHeader, Pager, SkeletonRows, Table, Td, when } from "@/components/ui";
import { errText, t } from "@/i18n";

const PAGE = 25;
export default function Patients() {
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [offset, setOffset] = useState(0);
  useEffect(() => { const h = setTimeout(() => { setDq(q); setOffset(0); }, 300); return () => clearTimeout(h); }, [q]);
  const { data, meta, error, reload } = useApi<PatientRow[]>(`/api/admin/patients?limit=${PAGE}&offset=${offset}${dq ? `&q=${encodeURIComponent(dq)}` : ""}`);
  const [sel, setSel] = useState<PatientRow | null>(null);
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState<{ name: string | null; identifier: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const total = Number(meta.total ?? 0);
  return (
    <>
      <PageHeader title={t("patients.title")} sub={t("patients.sub")} />
      <div style={{ marginBottom: 16 }}><Notice tone="neem" icon="lock" title={t("patients.note_title")}>{t("patients.note")}</Notice></div>
      <div className="filters"><input className="input" aria-label={t("common.search")} placeholder={t("patients.search")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : (
        <Table caption={t("patients.title")} head={[t("patients.patient"), t("patients.contact"), t("patients.joined"), t("patients.consents"), { label: "", cls: "act" }]}
          footer={data ? <Pager offset={offset} page={PAGE} total={total} onPage={setOffset} note={t("patients.foot")} /> : undefined}>
          {!data ? <SkeletonRows cols={5} /> : data.length === 0 ? <tr><td colSpan={5}><Empty title={t("patients.empty")} icon="idcard" /></td></tr> :
            data.map((p) => <tr key={p.id}><Td><b style={{ fontWeight: 500 }}>{p.initials}</b> <span className="mono muted">P-{p.id.slice(0, 6).toUpperCase()}</span></Td><Td className="mono">{p.contact}</Td><Td className="mono muted">{when(p.joined)}</Td>
              <Td>{p.active_consents > 0 ? <Chip tone="on" icon="check">{t("patients.active", { n: p.active_consents })}</Chip> : <Chip tone="off" icon="dash">{t("patients.none")}</Chip>}</Td>
              <Td className="act"><Button size="sm" icon="eye" onClick={() => { setSel(p); setReason(""); setShown(null); setErr(null); }}>{t("patients.reveal")}</Button></Td></tr>)}
        </Table>)}
      <Dialog open={!!sel} onClose={() => setSel(null)} title={t("patients.reveal_title")}
        footer={shown ? <Button variant="primary" onClick={() => setSel(null)}>{t("common.close")}</Button> : <><Button onClick={() => setSel(null)}>{t("common.cancel")}</Button>
          <Button variant="primary" disabled={reason.trim().length < 10} onClick={async () => { try { setShown((await api<{ name: string | null; identifier: string }>(`/api/admin/patients/${sel!.id}/reveal`, { body: { reason } })).data); } catch (x) { setErr(errText(x)); } }}>{t("patients.reveal")}</Button></>}>
        {shown ? <div className="stack"><Notice tone="check" icon="eye" title={t("patients.revealed")} /><p style={{ fontSize: 20, margin: 0, color: "var(--ink)", fontFamily: "var(--f-display)" }}>{shown.name ?? "-"}</p><p className="mono" style={{ margin: 0 }}>{shown.identifier}</p></div> :
          <div className="stack"><p>{t("patients.reveal_note")}</p>
            <Field label={t("patients.reason")} hint={t("patients.reason_hint")} error={err}>{(id) => <input id={id} className="input" value={reason} onChange={(e) => setReason(e.target.value)} minLength={10} required autoFocus />}</Field></div>}
      </Dialog>
    </>
  );
}
