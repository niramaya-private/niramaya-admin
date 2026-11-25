"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { useAuth } from "@/components/Auth";
import { useShell } from "@/components/Shell";
import type { ApprovalRow } from "@/lib/types";
import { Avatar, Button, Chip, Drawer, Empty, ErrorNote, Field, Icon, Loading, Notice, PageHeader, Row, SkeletonRows, Status, Table, Tabs, Td, useToast, when, rel } from "@/components/ui";
import { errText, t } from "@/i18n";

const apId = (id: string) => `AP-${id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
const TABS = ["pending", "approved", "rejected", "expired"] as const;
const SOON = 3 * 3600 * 1000;

function Detail({ r, me, onClose, onDone }: { r: ApprovalRow; me: string | undefined; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const self = r.requested_by_id === me;
  const decide = async (verb: "approve" | "reject") => {
    setBusy(true); setErr(null);
    try { await api(`/api/admin/approvals/${r.id}/${verb}`, { body: verb === "reject" ? { note } : {} }); setDone(verb); toast(t(verb === "approve" ? "approvals.approved" : "approvals.rejected")); onDone(); }
    catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  };
  const o = r.detail;
  return (
    <div className="stack">
      <div className="row wrap" style={{ gap: 8 }}><span className="mono muted">{apId(r.id)}</span><Status s={r.status} label={t(`approvals.s.${r.status}`)} />
        {r.status === "pending" && <Chip tone="check" icon="clock">{t("approvals.expires_in", { v: rel(r.expires_at) })}</Chip>}</div>
      <p className="muted" style={{ margin: 0 }}>{t(r.status === "pending" ? "approvals.asked_by" : "approvals.asked_plain", { who: r.requested_by ?? "", ago: rel(r.created_at) })}</p>

      <section className="panel"><header><h2>{t("approvals.what_changes")}</h2></header><div className="body">
        {o ? (<>
          <dl className="dl"><dt>{t("approvals.finding")}</dt><dd className="mono">{o.finding_key ? o.finding_key.split(".").slice(0, 2).join(".") : "-"}</dd><dt>{t("approvals.rule")}</dt><dd className="mono">{o.rule_id ?? "-"}</dd></dl>
          <p className="nav-note" style={{ marginTop: 12 }}>{t("approvals.override_note")}</p></>)
          : <div className="diff"><div><h4>{t("approvals.request")}</h4><b>{r.summary}</b><p className="muted" style={{ margin: "4px 0 0" }}>{t(`approvals.action.${r.action}`)}</p></div>
            <div><h4>{t("approvals.after")}</h4><p style={{ margin: 0 }}>{t(`approvals.after.${r.action}`)}</p></div></div>}
      </div></section>

      {o?.reason && <section className="panel"><header><h2>{t("approvals.reason")}</h2></header><div className="body"><p style={{ margin: 0 }}>&ldquo;{o.reason}&rdquo;</p><p className="nav-note" style={{ marginTop: 8 }}>{t("approvals.written_by", { who: r.requested_by ?? "", at: when(r.created_at) })}</p></div></section>}

      <section className="panel"><header><h2>{t("approvals.why4")}</h2></header><div className="body">
        <ol className="timeline">
          <li><b>{t("approvals.t.requested")}</b><small>{r.requested_by}, {when(r.created_at)}</small></li>
          <li className={r.status === "pending" ? "now" : ""}><b>{t("approvals.t.waiting")}</b><small>{r.status === "pending" ? t("approvals.t.waiting_sub") : r.decided_by ? t("approvals.t.decided", { who: r.decided_by, at: when(r.decided_at) }) : t(`approvals.s.${r.status}`)}</small></li>
          <li className={r.status === "pending" ? "todo" : ""}><b>{t("approvals.t.done")}</b><small>{t("approvals.t.done_sub")}</small></li>
        </ol></div></section>

      {r.status === "pending" && (
        <section className="panel"><header><h2>{t("approvals.your_decision")}</h2></header><div className="body stack">
          {done ? <Notice tone="neem" icon="check" title={t(`approvals.done_${done}`)}>{t("approvals.done_sub")}</Notice>
            : self ? <Notice tone="wash" icon="clock" title={t("approvals.self_title")}>{t("approvals.self_body")} <span className="mono">APPROVAL_SELF</span></Notice>
            : (<>
              <Notice tone="neem" icon="shield" title={t("approvals.other_ok")}>{t("approvals.other_ok_sub")}</Notice>
              {rejecting && <Field label={t("approvals.reject_reason")} hint={t("approvals.reject_hint")}>{(id) => <textarea id={id} className="textarea" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} autoFocus />}</Field>}
              {err && <p role="alert" className="errline">{err}</p>}
              {!rejecting
                ? <><Button variant="primary" size="lg" icon="check" style={{ width: "100%" }} disabled={busy} onClick={() => decide("approve")}>{t("approvals.approve_go")}</Button>
                  <Button size="lg" style={{ width: "100%" }} disabled={busy} onClick={() => setRejecting(true)}>{t("approvals.reject_open")}</Button></>
                : <div className="row"><Button onClick={() => setRejecting(false)}>{t("common.cancel")}</Button><Button variant="danger" className="grow" style={{ flex: 1 }} disabled={busy || note.trim().length < 10} onClick={() => decide("reject")}>{t("approvals.reject")}</Button></div>}
              <p className="nav-note">{t("approvals.irreversible")}</p></>)}
        </div></section>)}
      {r.status !== "pending" && r.note && <Notice tone="wash" icon="info" title={t("approvals.note_given")}>{r.note}</Notice>}
      <Button variant="ghost" onClick={onClose}>{t("common.close")}</Button>
    </div>
  );
}

function Approvals() {
  const { user } = useAuth();
  const { reloadCounts } = useShell();
  const u = useUrlState({ status: "pending", type: "", by: "" });
  const status = u.get("status"), type = u.get("type"), by = u.get("by"), open = u.get("open");
  const { data, error, loading, reload } = useApi<ApprovalRow[]>(`/api/admin/approvals?status=${status}`);
  const counts = useApi<ApprovalRow[]>("/api/admin/approvals?status=pending");
  const [now] = useState(() => Date.now());
  const rows = useMemo(() => (data ?? []).filter((r) => (!type || r.action === type) && (!by || (by === "me" ? r.requested_by_id === user?.id : r.requested_by_id !== user?.id))), [data, type, by, user]);
  const sel = (data ?? []).find((r) => r.id === open) ?? null;
  const oldest = useMemo(() => (counts.data ?? []).filter((r) => r.requested_by_id !== user?.id).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))[0], [counts.data, user]);
  useEffect(() => { if (open === "oldest") u.set({ open: oldest?.id ?? null }); }, [open, oldest]);  // eslint-disable-line react-hooks/exhaustive-deps
  const types = [...new Set((data ?? []).map((r) => r.action))];
  const done = () => { void reload(); void counts.reload(); reloadCounts(); };
  return (
    <>
      <PageHeader title={t("approvals.title")} sub={t("approvals.sub")} action={<Button variant="primary" icon="approve" disabled={!oldest} onClick={() => u.set({ status: "pending", open: oldest?.id ?? null })}>{t("approvals.review_oldest")}</Button>} />
      <Tabs label={t("approvals.filter")} value={status} onChange={(s) => u.set({ status: s, open: null })} tabs={TABS.map((s) => ({ id: s, label: t(`approvals.s.${s}`), count: s === "pending" ? counts.data?.length : undefined }))} />
      <div className="filters">
        <select className="select" aria-label={t("approvals.all_types")} value={type} onChange={(e) => u.set({ type: e.target.value })}><option value="">{t("approvals.all_types")}</option>{types.map((a) => <option key={a} value={a}>{t(`approvals.action.${a}`)}</option>)}</select>
        <select className="select" aria-label={t("approvals.anyone")} value={by} onChange={(e) => u.set({ by: e.target.value })}><option value="">{t("approvals.anyone")}</option><option value="me">{t("approvals.by_me")}</option><option value="other">{t("approvals.by_others")}</option></select>
        <span className="urlline right">{u.hint() || "?status=pending"}</span>
      </div>
      {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : (
        <Table caption={t("approvals.title")} head={[t("approvals.id"), t("approvals.what"), t("approvals.requested"), t("approvals.asked"), t("approvals.col_expires"), { label: t("approvals.decision"), cls: "act" }]}
          footer={data ? <><span>{t("common.range", { from: rows.length ? 1 : 0, to: rows.length, total: rows.length })}</span><span><Icon name="info" size={13} /> {t("approvals.foot")}</span></> : undefined}>
          {!data || (loading && !data) ? <SkeletonRows cols={6} /> : rows.length === 0 ? <tr><td colSpan={6}><Empty mascot={status === "pending" && !type && !by ? "done" : undefined} title={t(status === "pending" ? "approvals.empty" : "approvals.empty_other")} hint={t("approvals.empty_hint")} /></td></tr> :
            rows.map((r) => {
              const self = r.requested_by_id === user?.id, soon = r.status === "pending" && +new Date(r.expires_at) - now < SOON;
              return (
                <Row key={r.id} onOpen={() => u.set({ open: r.id })} selected={open === r.id}>
                  <Td className="mono">{apId(r.id)}</Td>
                  <Td><div className="who"><span><b>{t(`approvals.action.${r.action}`)}</b><small>{r.summary}</small></span></div></Td>
                  <Td><div className="who"><Avatar name={r.requested_by ?? "?"} size="sm" /><b>{r.requested_by}{self ? ` ${t("approvals.you")}` : ""}</b></div></Td>
                  <Td>{rel(r.created_at)}</Td>
                  <Td>{r.status !== "pending" ? <span className="muted">{r.decided_by ? t("approvals.t.decided", { who: r.decided_by, at: when(r.decided_at) }) : "-"}</span> : soon ? <Chip tone="check" icon="clock">{rel(r.expires_at)}</Chip> : rel(r.expires_at)}</Td>
                  <Td className="act" >{r.status === "pending" && (self ? <span className="muted"><Icon name="clock" size={14} /> {t("approvals.other_admin")}</span> : <Button size="sm" variant="primary" onClick={(e) => { e.stopPropagation(); u.set({ open: r.id }); }}>{t("approvals.review")}</Button>)}</Td>
                </Row>);
            })}
        </Table>)}
      <div style={{ marginTop: 16 }}><Notice tone="wash" icon="shield" title={t("approvals.what_needs")}>{t("approvals.what_needs_body")}</Notice></div>
      <Drawer open={!!sel} onClose={() => u.set({ open: null })} title={sel ? t(`approvals.action.${sel.action}`) : ""}>
        {sel && <Detail key={sel.id} r={sel} me={user?.id} onClose={() => u.set({ open: null })} onDone={done} />}
      </Drawer>
    </>
  );
}
export default function ApprovalsPage() { return <Suspense fallback={<Loading />}><Approvals /></Suspense>; }
