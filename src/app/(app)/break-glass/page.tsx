"use client";
import { Suspense, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { useShell } from "@/components/Shell";
import type { BG } from "@/lib/types";
import { Button, Chip, Empty, ErrorNote, Field, Loading, Notice, PageHeader, Panel, Row, SkeletonRows, Status, Table, Tabs, Td, useToast, when, rel } from "@/components/ui";
import { errText, t } from "@/i18n";

function BreakGlass() {
  const u = useUrlState({ tab: "review" });
  const tab = u.get("tab"), selId = u.get("open");
  const { data, error, reload } = useApi<BG[]>("/api/admin/break-glass");
  const { reloadCounts } = useShell();
  const toast = useToast();
  const [outcome, setOutcome] = useState("justified");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => data ?? [], [data]);
  const lists = useMemo(() => ({ review: all.filter((b) => !b.reviewed_at), open: all.filter((b) => b.active && !b.reviewed_at), done: all.filter((b) => b.reviewed_at) }), [all]);
  const rows = lists[tab as "review" | "open" | "done"] ?? lists.review;
  const sel = all.find((b) => b.id === selId) ?? null;
  const pick = (b: BG) => { u.set({ open: b.id }); setOutcome("justified"); setNote(""); setErr(null); };
  const save = async () => {
    if (!sel) return;
    setBusy(true); setErr(null);
    try { await api(`/api/admin/break-glass/${sel.id}/review`, { body: { outcome, note: note || null } }); toast(t("bg.reviewed")); u.set({ open: null }); await reload(); reloadCounts(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <>
      <PageHeader title={t("bg.title")} sub={t("bg.sub")} />
      <Tabs label={t("bg.title")} value={tab} onChange={(v) => u.set({ tab: v, open: null })} tabs={[{ id: "review", label: t("bg.to_review"), count: lists.review.length }, { id: "open", label: t("bg.open_now"), count: lists.open.length }, { id: "done", label: t("bg.all_reviewed"), count: lists.done.length }]} />
      <div className="split">
        <div>
          {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : (
            <Table caption={t("bg.title")} head={[t("bg.id"), t("bg.doctor"), t("bg.patient"), t("bg.reason"), t("bg.when"), t("common.status")]} footer={data ? <span>{t("bg.foot")}</span> : undefined}>
              {!data ? <SkeletonRows cols={6} /> : rows.length === 0 ? <tr><td colSpan={6}><Empty mascot="done" title={t("bg.empty")} hint={t("bg.empty_hint")} /></td></tr> :
                rows.map((b) => (
                  <Row key={b.id} selected={b.id === selId} onOpen={() => !b.reviewed_at && pick(b)}>
                    <Td className="mono">BG-{b.id.replace(/-/g, "").slice(0, 4).toUpperCase()}</Td><Td>{b.doctor}</Td><Td className="mono muted">{t("bg.patient_ref", { ref: b.patient_ref })}</Td>
                    <Td className="ell" >{b.reason}</Td><Td className="mono muted">{when(b.created_at)}</Td>
                    <Td>{b.reviewed_at ? <Status s={b.review_outcome === "justified" ? "justified" : "unjustified"} label={t(`bg.${b.review_outcome}`)} /> : b.active ? <Chip tone="check" icon="clock">{t("bg.open_for", { v: rel(b.expires_at).replace(/^in /, "") })}</Chip> : <Chip tone="check" icon="alert">{t("bg.needs_review")}</Chip>}</Td>
                  </Row>))}
            </Table>)}
        </div>
        <aside className="sticky">
          <Panel title={t("bg.review")}>
            {!sel ? <p className="muted" style={{ margin: 0 }}>{t("bg.pick")}</p> : (
              <div className="stack">
                <dl className="dl" style={{ gridTemplateColumns: "90px 1fr" }}><dt>{t("bg.doctor")}</dt><dd>{sel.doctor}</dd><dt>{t("bg.patient")}</dt><dd className="mono">{t("bg.patient_ref", { ref: sel.patient_ref })}</dd><dt>{t("bg.when")}</dt><dd>{when(sel.created_at)}</dd><dt>{t("bg.reason")}</dt><dd>{sel.reason}</dd></dl>
                <Notice tone="info" icon="eye" title={t("bg.see_title")}>{t("bg.see_body")}</Notice>
                <div className="field"><span className="lbl">{t("bg.verdict")}</span>
                  <div className="seg" role="group" aria-label={t("bg.verdict")}>{["justified", "unjustified"].map((o) => <button key={o} aria-pressed={outcome === o} onClick={() => setOutcome(o)}>{t(`bg.${o}`)}</button>)}</div></div>
                <Field label={t("bg.note")}>{(id) => <textarea id={id} className="textarea" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />}</Field>
                {err && <p role="alert" className="field err" style={{ color: "var(--stop)" }}>{err}</p>}
                <Button variant="primary" disabled={busy} onClick={save}>{t("bg.submit")}</Button>
                <p className="nav-note">{t("bg.final")}</p>
              </div>)}
          </Panel>
        </aside>
      </div>
    </>
  );
}
export default function BreakGlassPage() { return <Suspense fallback={<Loading />}><BreakGlass /></Suspense>; }
