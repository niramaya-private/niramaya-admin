"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Badge, Button, Dialog, Empty, ErrorNote, Field, inputBase, Loading, PageHeader, Table, Td, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

type Req = { id: string; kind: string; patient_ref: string; reason: string | null; status: "open" | "done" | "declined"; created_at: string; resolved_at: string | null; resolution_note: string | null };
const TONE = { open: "warn", done: "ok", declined: "neutral" } as const;

export default function Privacy() {
  const [status, setStatus] = useState("open");
  const { data, error, reload } = useApi<Req[]>(`/api/admin/privacy-requests${status ? `?status=${status}` : ""}`);
  const toast = useToast();
  const [sel, setSel] = useState<Req | null>(null);
  const [outcome, setOutcome] = useState("done");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <PageHeader title={t("privacy.title")} sub={t("privacy.sub")} />
      <div className="mb-3 flex gap-1">{["open", "done", "declined", ""].map((s) => <Button key={s || "all"} size="sm" variant={status === s ? "primary" : "outline"} onClick={() => setStatus(s)}>{s ? t(`privacy.s.${s}`) : t("common.all")}</Button>)}</div>
      {error ? <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} /> : !data ? <Loading /> : data.length === 0 ? <Empty title={t("privacy.empty")} hint={t("privacy.empty_hint")} /> : (
        <Table caption={t("privacy.title")} head={[t("privacy.patient"), t("privacy.reason"), t("privacy.asked"), t("common.status"), ""]}>
          {data.map((r) => <tr key={r.id}><Td className="font-mono text-xs">{r.patient_ref}</Td><Td className="max-w-sm">{r.reason ?? <span className="text-muted">{t("privacy.no_reason")}</span>}</Td><Td className="whitespace-nowrap text-xs">{when(r.created_at)}</Td>
            <Td><Badge tone={TONE[r.status]}>{t(`privacy.s.${r.status}`)}</Badge>{r.resolution_note && <p className="mt-1 text-xs text-muted">{r.resolution_note}</p>}</Td>
            <Td className="text-right">{r.status === "open" && <Button size="sm" onClick={() => { setSel(r); setNote(""); setOutcome("done"); setErr(null); }}>{t("privacy.resolve")}</Button>}</Td></tr>)}
        </Table>)}
      <Dialog open={!!sel} onClose={() => setSel(null)} title={t("privacy.resolve")}>
        {sel && <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { await api(`/api/admin/privacy-requests/${sel.id}/resolve`, { body: { outcome, note } }); toast(t("common.saved")); setSel(null); await reload(); } catch (x) { setErr(errText(x)); } }}>
          <p className="rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">{t("privacy.law_note")}</p>
          <fieldset><legend className="mb-1 text-xs font-medium text-muted">{t("privacy.outcome")}</legend>
            {["done", "declined"].map((o) => <label key={o} className="mr-4 inline-flex items-center gap-2 text-sm"><input type="radio" name="o" checked={outcome === o} onChange={() => setOutcome(o)} />{t(`privacy.o.${o}`)}</label>)}</fieldset>
          <Field label={t("privacy.note")} hint={t("privacy.note_hint")}>{(id) => <textarea id={id} required minLength={5} maxLength={300} className={`${inputBase} h-24 w-full py-2`} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
          {err && <ErrorNote message={err} />}
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setSel(null)}>{t("common.cancel")}</Button><Button type="submit">{t("common.confirm")}</Button></div>
        </form>}
      </Dialog>
    </>
  );
}
