"use client";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { useShell } from "@/components/Shell";
import type { AuditRow } from "@/lib/types";
import { Avatar, Button, Chip, Drawer, Empty, ErrorNote, Icon, Loading, Notice, PageHeader, Row, SkeletonRows, Status, Table, Td, useToast, clock, when } from "@/components/ui";
import { errText, t } from "@/i18n";

const VIEWS: { id: string; patch: Record<string, string> }[] = [
  { id: "all", patch: { outcome: "", actor: "", q: "" } }, { id: "denied", patch: { outcome: "deny", actor: "", q: "" } },
  { id: "bg", patch: { outcome: "", actor: "", q: "breakglass" } }, { id: "admin", patch: { outcome: "", actor: "admin", q: "" } },
];
const TYPES = ["admin.login", "approval", "breakglass", "settings", "procedure", "device", "patient"];
const outcomeS = (o: string) => (o === "allow" ? "allowed" : o === "deny" ? "denied" : "error");

function Audit() {
  const u = useUrlState();
  const outcome = u.get("outcome"), actor = u.get("actor"), q = u.get("q");
  const { chain, verify } = useShell();
  const toast = useToast();
  const qs = new URLSearchParams({ limit: "50", ...(outcome ? { outcome } : {}), ...(actor ? { actor_role: actor } : {}), ...(q ? { q } : {}) });
  const first = useApi<AuditRow[]>(`/api/admin/audit?${qs}`);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [more, setMore] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<AuditRow | null>(null);
  const [search, setSearch] = useState(q);
  const [checked, setChecked] = useState<{ n: number; at: string; unsealed?: number } | null>(null);
  useEffect(() => { if (first.data) { setRows(first.data); setMore((first.meta.next_before_id as number | null) ?? null); } }, [first.data, first.meta]);
  useEffect(() => { const h = setTimeout(() => { if (search !== q) u.set({ q: search }); }, 350); return () => clearTimeout(h); }, [search]);  // eslint-disable-line react-hooks/exhaustive-deps
  const runVerify = async () => { setBusy(true); const c = await verify(); setBusy(false); if (c) { setChecked({ n: c.checked, at: c.at }); first.reload(); } else toast(t("audit.verify_failed"), "danger"); };
  const exported = u.get("export");
  useEffect(() => { if (u.get("verify")) { void runVerify(); u.set({ verify: null }); } }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  const exportCsv = async () => {
    try { const r = await api<string>("/api/admin/audit/export", { raw: true }); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([r.data], { type: "text/csv" })); a.download = "audit.csv"; a.click(); URL.revokeObjectURL(a.href); }
    catch (e) { toast(errText(e), "danger"); }
  };
  useEffect(() => { if (exported) { void exportCsv(); u.set({ export: null }); } }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  const loadMore = async () => { if (!more) return; try { const r = await api<AuditRow[]>(`/api/admin/audit?${qs}&before_id=${more}`); setRows((x) => [...x, ...r.data]); setMore((r.meta.next_before_id as number | null) ?? null); } catch (e) { toast(errText(e), "danger"); } };
  const view = VIEWS.find((v) => Object.entries(v.patch).every(([k, val]) => u.get(k) === val))?.id ?? "";
  const unsealed = rows.filter((r) => !r.sealed).length;
  return (
    <>
      <PageHeader title={t("audit.title")} sub={t("audit.sub")} action={<><Button icon="download" onClick={exportCsv}>{t("audit.export")}</Button><Button variant="primary" icon="shield" disabled={busy} onClick={runVerify}>{t("audit.verify")}</Button></>} />
      {chain === null ? <div style={{ marginBottom: 16 }}><Notice tone="wash" icon="dash" title={t("chain.checking")} /></div>
        : chain.ok ? <div style={{ marginBottom: 16 }}><Notice tone="neem" icon="shield" role="status" title={t("audit.intact", { time: clock(chain.at) })}>{t("audit.intact_body", { n: (checked?.n ?? chain.checked).toLocaleString("en-IN"), time: clock(chain.at), u: unsealed })}</Notice></div>
        : <div style={{ marginBottom: 16 }}><Notice tone="stop" icon="alert" title={t("audit.chain_bad")}>{t("audit.chain_bad_body", { id: chain.first_bad_id ?? 0 })}</Notice></div>}
      <div className="views"><span>{t("audit.saved_views")}</span>{VIEWS.map((v) => <button key={v.id} className="view" aria-current={view === v.id} onClick={() => { u.set(v.patch); setSearch(v.patch.q ?? ""); }}>{t(`audit.view.${v.id}`)}</button>)}</div>
      <div className="filters">
        <input className="input" aria-label={t("audit.search")} placeholder={t("audit.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" aria-label={t("audit.outcome")} value={outcome} onChange={(e) => u.set({ outcome: e.target.value })}><option value="">{t("audit.any_outcome")}</option>{["allow", "deny", "error"].map((o) => <option key={o} value={o}>{t(`outcome.${o}`)}</option>)}</select>
        <select className="select" aria-label={t("audit.actor")} value={actor} onChange={(e) => u.set({ actor: e.target.value })}><option value="">{t("audit.any_actor")}</option>{["patient", "doctor", "admin", "frontdesk"].map((o) => <option key={o} value={o}>{t(`role.${o}`)}</option>)}</select>
        <select className="select" aria-label={t("audit.type")} value={TYPES.includes(q) ? q : ""} onChange={(e) => { u.set({ q: e.target.value }); setSearch(e.target.value); }}><option value="">{t("audit.any_type")}</option>{TYPES.map((o) => <option key={o} value={o}>{o}</option>)}</select>
      </div>
      <div className="urlline"><Icon name="link" size={13} /><span>audit{u.hint()}</span></div>
      {first.error ? <ErrorNote message={errText(first.error)} onRetry={first.reload} /> : (
        <Table caption={t("audit.title")} head={[t("audit.when"), t("audit.actor"), t("audit.action"), t("audit.target"), t("audit.outcome"), t("audit.request"), t("audit.sealed"), ""]}
          footer={first.data ? <><span>{t("audit.foot", { n: rows.length })}</span><span className="right">{more && <Button size="sm" onClick={loadMore}>{t("common.load_more")}</Button>}</span></> : undefined}>
          {!first.data ? <SkeletonRows cols={8} rows={8} /> : rows.length === 0 ? <tr><td colSpan={8}><Empty title={t("audit.empty")} hint={t("audit.empty_hint")} icon="list" /></td></tr> :
            rows.map((r) => (
              <Row key={r.id} onOpen={() => setSel(r)} selected={sel?.id === r.id}>
                <Td className="mono muted">{clock(r.ts)}</Td>
                <Td className="w"><div className="who"><Avatar name={r.actor_role ?? "?"} size="sm" /><span><b>{r.actor_role ? t(`role.${r.actor_role}`) : t("audit.system")}</b></span></div></Td>
                <Td className="mono ell">{r.action}</Td>
                <Td className="mono ell">{r.resource_type ?? "-"}{r.resource_id ? ` ${r.resource_id.slice(0, 8)}` : ""}</Td>
                <Td><Status s={outcomeS(r.outcome)} label={t(`outcome.${r.outcome}`)} /></Td>
                <Td className="mono muted">{r.request_id ? `req_${r.request_id.slice(0, 4)}` : "-"}</Td>
                <Td>{r.sealed ? <Chip tone="confirmed" icon="shield" className="mono">#{r.id.toLocaleString("en-IN")}</Chip> : <Chip tone="draft" icon="clock">{t("audit.pending")}</Chip>}</Td>
                <Td className="act"><Icon name="chev" /></Td>
              </Row>))}
        </Table>)}
      <Drawer open={!!sel} onClose={() => setSel(null)} title={t("audit.row", { id: sel?.id ?? 0 })} chips={sel && <Status s={outcomeS(sel.outcome)} label={t(`outcome.${sel.outcome}`)} />}
        footer={sel && <><Button icon="copy" onClick={() => { void navigator.clipboard?.writeText(sel.request_id ?? ""); toast(t("audit.copied")); }}>{t("audit.copy_req")}</Button>
          {sel.actor_role && <Button onClick={() => { u.set({ actor: sel.actor_role }); setSel(null); }}>{t("audit.filter_actor")}</Button>}</>}>
        {sel && <div className="stack">
          <div className="chips">{sel.sealed ? <Chip tone="confirmed" icon="shield">{t("audit.sealed_n", { n: sel.id })}</Chip> : <Chip tone="draft" icon="clock">{t("audit.pending")}</Chip>}</div>
          <dl className="dl" style={{ gridTemplateColumns: "110px 1fr" }}>
            <dt>{t("audit.when")}</dt><dd className="mono">{when(sel.ts)}</dd><dt>{t("audit.actor")}</dt><dd>{sel.actor_role ? t(`role.${sel.actor_role}`) : t("audit.system")}</dd>
            <dt>{t("audit.action")}</dt><dd className="mono">{sel.action}</dd><dt>{t("audit.target")}</dt><dd className="mono">{sel.resource_type ?? "-"} {sel.resource_id ?? ""}</dd>
            <dt>{t("audit.request")}</dt><dd className="mono">{sel.request_id ?? "-"}</dd></dl>
          {sel.outcome === "deny" && <Notice tone="stop" icon="alert" title={t("audit.why_denied")}>{String((sel.details as Record<string, unknown> | null)?.reason ?? t("audit.no_reason"))}</Notice>}
          <div><p className="sect">{t("audit.seal")}</p>
            {sel.sealed ? <dl className="dl" style={{ gridTemplateColumns: "110px 1fr" }}><dt>{t("audit.this_hash")}</dt><dd className="mono" style={{ wordBreak: "break-all" }}>{sel.row_hash}</dd><dt>{t("audit.prev_hash")}</dt><dd className="mono" style={{ wordBreak: "break-all" }}>{sel.prev_hash}</dd></dl>
              : <p className="muted">{t("audit.pending_hint")}</p>}</div>
          <div><p className="sect">{t("audit.as_stored")}</p><pre className="mono" style={{ margin: 0, padding: 12, background: "var(--wash)", border: "1px solid var(--line)", borderRadius: 8, overflow: "auto", fontSize: 12 }}>{JSON.stringify(sel.details ?? {}, null, 2)}</pre></div>
        </div>}
      </Drawer>
    </>
  );
}
export default function AuditPage() { return <Suspense fallback={<Loading />}><Audit /></Suspense>; }
