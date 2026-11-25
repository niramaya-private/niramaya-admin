"use client";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { useShell } from "@/components/Shell";
import { Button, Empty, ErrorNote, Field, Loading, Notice, PageHeader, Panel, Row, SkeletonRows, Status, Table, Tabs, Td, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

type Req = { id: string; kind: string; patient_ref: string; reason: string | null; status: "open" | "done" | "declined"; created_at: string; resolved_at: string | null; resolution_note: string | null };

function Privacy() {
  const u = useUrlState({ tab: "open" });
  const tab = u.get("tab"), selId = u.get("open");
  const { data, error, reload } = useApi<Req[]>("/api/admin/privacy-requests");
  const { reloadCounts } = useShell();
  const toast = useToast();
  const [outcome, setOutcome] = useState("done");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const all = data ?? [];
  const rows = tab === "open" ? all.filter((r) => r.status === "open") : tab === "resolved" ? all.filter((r) => r.status !== "open") : all;
  const sel = all.find((r) => r.id === selId && r.status === "open") ?? null;
  const save = async () => {
    if (!sel) return;
    try { await api(`/api/admin/privacy-requests/${sel.id}/resolve`, { body: { outcome, note } }); toast(t("common.saved")); u.set({ open: null }); setNote(""); await reload(); reloadCounts(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <>
      <PageHeader title={t("privacy.title")} sub={t("privacy.sub")} />
      <Tabs label={t("privacy.title")} value={tab} onChange={(v) => u.set({ tab: v, open: null })} tabs={[{ id: "open", label: t("privacy.erasure"), count: all.filter((r) => r.status === "open").length }, { id: "resolved", label: t("privacy.resolved") }, { id: "all", label: t("common.all") }]} />
      <div className="split">
        {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : (
          <Table caption={t("privacy.title")} head={[t("privacy.patient"), t("privacy.kind"), t("privacy.reason"), t("privacy.asked"), t("common.status")]} footer={data ? <span>{t("privacy.foot")}</span> : undefined}>
            {!data ? <SkeletonRows cols={5} /> : rows.length === 0 ? <tr><td colSpan={5}><Empty mascot="done" title={t("privacy.empty")} hint={t("privacy.empty_hint")} /></td></tr> :
              rows.map((r) => <Row key={r.id} selected={r.id === selId} onOpen={() => { if (r.status === "open") { u.set({ open: r.id }); setNote(""); setOutcome("done"); setErr(null); } }}>
                <Td className="mono">{r.patient_ref}</Td><Td>{r.kind}</Td><Td className="ell">{r.reason ?? <span className="muted">{t("privacy.no_reason")}</span>}</Td><Td className="mono muted">{when(r.created_at)}</Td>
                <Td><Status s={r.status} label={t(`privacy.s.${r.status}`)} />{r.resolution_note && <span className="muted" style={{ marginLeft: 6 }}>{r.resolution_note}</span>}</Td></Row>)}
          </Table>)}
        <aside className="sticky"><Panel title={t("privacy.resolve")}>
          {!sel ? <p className="muted" style={{ margin: 0 }}>{t("privacy.pick")}</p> : (
            <div className="stack">
              <Notice tone="check" icon="lock" title={t("privacy.retention")}>{t("privacy.law_note")}</Notice>
              <div className="field"><span className="lbl">{t("privacy.outcome")}</span><div className="seg" role="group" aria-label={t("privacy.outcome")}>{["done", "declined"].map((o) => <button key={o} aria-pressed={outcome === o} onClick={() => setOutcome(o)}>{t(`privacy.o.${o}`)}</button>)}</div></div>
              <Field label={t("privacy.note")} hint={t("privacy.note_hint")}>{(id) => <textarea id={id} className="textarea" minLength={5} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
              {err && <p role="alert" className="field err" style={{ color: "var(--stop)" }}>{err}</p>}
              <Button variant="primary" disabled={note.trim().length < 5} onClick={save}>{t("privacy.resolve_go")}</Button>
            </div>)}
        </Panel></aside>
      </div>
    </>
  );
}
export default function PrivacyPage() { return <Suspense fallback={<Loading />}><Privacy /></Suspense>; }
