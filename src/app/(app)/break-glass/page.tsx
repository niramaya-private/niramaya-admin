"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { BG } from "@/lib/types";
import { Badge, Button, Dialog, Empty, ErrorNote, Field, inputCls, Loading, PageHeader, Table, Td, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

export default function BreakGlass() {
  const [unrev, setUnrev] = useState(true);
  const { data, error, reload } = useApi<BG[]>(`/api/admin/break-glass${unrev ? "?unreviewed=true" : ""}`);
  const toast = useToast();
  const [sel, setSel] = useState<BG | null>(null);
  const [outcome, setOutcome] = useState("justified");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <PageHeader title={t("bg.title")} sub={t("bg.sub")} />
      <div className="mb-3 flex gap-1"><Button size="sm" variant={unrev ? "primary" : "outline"} onClick={() => setUnrev(true)}>{t("bg.to_review")}</Button><Button size="sm" variant={!unrev ? "primary" : "outline"} onClick={() => setUnrev(false)}>{t("common.all")}</Button></div>
      {error ? <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} /> : !data ? <Loading /> : data.length === 0 ? <Empty title={t("bg.empty")} hint={t("bg.empty_hint")} /> : (
        <Table caption={t("bg.title")} head={[t("bg.doctor"), t("bg.reason"), t("bg.when"), t("common.status"), ""]}>
          {data.map((b) => <tr key={b.id}><Td className="font-medium">{b.doctor}<p className="font-mono text-xs text-muted">{t("bg.patient_ref", { ref: b.patient_ref })}</p></Td><Td className="max-w-sm">{b.reason}</Td><Td className="whitespace-nowrap text-xs">{when(b.created_at)}</Td>
            <Td>{b.reviewed_at ? <Badge tone={b.review_outcome === "justified" ? "ok" : "danger"}>{t(`bg.${b.review_outcome}`)}</Badge> : b.active ? <Badge tone="warn">{t("bg.open")}</Badge> : <Badge tone="warn">{t("bg.needs_review")}</Badge>}</Td>
            <Td className="text-right">{!b.reviewed_at && <Button size="sm" onClick={() => { setSel(b); setNote(""); setOutcome("justified"); setErr(null); }}>{t("bg.review")}</Button>}</Td></tr>)}
        </Table>)}
      <Dialog open={!!sel} onClose={() => setSel(null)} title={t("bg.review")}>
        {sel && <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { await api(`/api/admin/break-glass/${sel.id}/review`, { body: { outcome, note: note || null } }); toast(t("bg.reviewed")); setSel(null); await reload(); } catch (x) { setErr(errText(x)); } }}>
          <p className="text-sm"><strong>{sel.doctor}</strong>: {sel.reason}</p>
          <fieldset><legend className="mb-1 text-xs font-medium text-muted">{t("bg.verdict")}</legend>
            {["justified", "unjustified"].map((o) => <label key={o} className="mr-4 inline-flex items-center gap-2 text-sm"><input type="radio" name="o" checked={outcome === o} onChange={() => setOutcome(o)} />{t(`bg.${o}`)}</label>)}</fieldset>
          <Field label={t("bg.note")}>{(id) => <textarea id={id} className={`${inputCls} h-20 py-2`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />}</Field>
          {err && <ErrorNote message={err} />}
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setSel(null)}>{t("common.cancel")}</Button><Button type="submit">{t("bg.submit")}</Button></div>
        </form>}
      </Dialog>
    </>
  );
}
