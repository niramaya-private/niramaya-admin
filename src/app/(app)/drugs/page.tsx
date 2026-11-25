"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Chip, ErrorNote, Loading, Notice, PageHeader, Panel, Table, Td, Button, when } from "@/components/ui";
import { errText, t } from "@/i18n";

type Cov = { curated: { drugs: number; interaction_rules: number; status: string }; brands: number; ingredients: number; interaction_pairs: number; pairs_by_severity: Record<string, number>;
  imports: { id: number; kind: string; source: string; licence: string; attribution: string; rows: number; status: string; imported_at: string; file_sha256: string }[]; note: string };
type Look = { curated: string | null; resolution: { via: string; ingredients: string[]; agreement: number } | null; brands: { brand: string; manufacturer: string | null; price_inr: number | null; discontinued: boolean; ingredients: string[] }[] };
const n = (x: number) => x.toLocaleString("en-IN");

export default function Drugs() {
  const cov = useApi<Cov>("/api/admin/drugs/coverage");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Look | null>(null);
  const [asked, setAsked] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const look = async () => { setErr(null); setBusy(true); try { setRes((await api<Look>(`/api/admin/drugs/lookup?q=${encodeURIComponent(q)}`)).data); setAsked(q); } catch (e) { setErr(errText(e)); setRes(null); } finally { setBusy(false); } };
  if (cov.error) return <><PageHeader title={t("drugs.title")} /><ErrorNote message={errText(cov.error)} onRetry={cov.reload} /></>;
  if (!cov.data) return <><PageHeader title={t("drugs.title")} /><Loading rows={6} /></>;
  const c = cov.data;
  const total = Math.max(1, c.brands, c.interaction_pairs);
  const first = res?.brands[0];
  return (
    <>
      <PageHeader title={t("drugs.title")} sub={t("drugs.sub")} />
      <Panel title={t("drugs.lookup")}>
        <form className="row" onSubmit={(e) => { e.preventDefault(); void look(); }}>
          <input className="input" style={{ height: 44, fontSize: 16 }} aria-label={t("drugs.lookup")} placeholder={t("drugs.lookup_placeholder")} value={q} onChange={(e) => setQ(e.target.value)} minLength={2} required />
          <Button type="submit" variant="primary" size="lg" icon="search" disabled={busy || q.trim().length < 2}>{t("drugs.search")}</Button>
        </form>
        {err && <div style={{ marginTop: 12 }}><ErrorNote message={err} /></div>}
        {res && (
          <div className="stack" style={{ marginTop: 16 }}>
            {res.curated || res.resolution ? (<>
              <div className="row wrap"><h2 style={{ margin: 0, fontSize: 24 }}>{res.curated ?? first?.brand ?? asked}</h2>
                {res.curated ? <Chip tone="confirmed" icon="check">{t("drugs.in_curated")}</Chip> : <Chip tone="draft" icon="pencil">{t("drugs.partial")}</Chip>}<Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip></div>
              {res.resolution && <dl className="dl"><dt>{t("drugs.ingredients")}</dt><dd className="mono">{res.resolution.ingredients.join(" + ")}</dd><dt>{t("drugs.resolved_by")}</dt><dd>{t(`drugs.via.${res.resolution.via}`)}</dd><dt>{t("drugs.agreement_k")}</dt><dd>{t("drugs.agreement", { pct: Math.round(res.resolution.agreement * 100) })}</dd>{first && <><dt>{t("drugs.maker")}</dt><dd>{first.manufacturer ?? "-"}</dd></>}</dl>}
              <Notice tone="check" icon="alert" title={t("drugs.not_checked_title")}>{t("drugs.not_checked_body")}</Notice></>)
              : <Notice tone="wash" icon="dash" title={t("drugs.unknown")}>{t("drugs.unknown_note")}</Notice>}
            {res.brands.length > 0 && <div className="tablewrap"><table className="tbl"><caption className="sr">{t("drugs.brands")}</caption><tbody>{res.brands.map((b) => <tr key={b.brand}><td><b style={{ fontWeight: 500 }}>{b.brand}</b>{b.discontinued && <span className="muted"> {t("drugs.discontinued")}</span>}</td><td className="mono muted">{b.ingredients.join(" + ")}</td><td className="muted">{b.manufacturer ?? "-"}</td><td className="mono">{b.price_inr ? `Rs ${b.price_inr}` : "-"}</td></tr>)}</tbody></table></div>}
          </div>)}
      </Panel>

      <div style={{ margin: "24px 0" }}><Notice tone="check" icon="alert" title={t("drugs.coverage_note")}>{c.note}</Notice></div>
      <Panel title={t("drugs.coverage")}>
        <div className="stack">
          {([
            [t("drugs.curated"), c.curated.drugs, c.curated.drugs, "f-neem", <Chip key="a" tone="draft" icon="pencil">{t("drugs.curated_state", { rules: c.curated.interaction_rules })}</Chip>],
            [t("drugs.brands"), c.brands, total, "f-draft", <Chip key="b" tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip>],
            [t("drugs.pairs"), c.interaction_pairs, total, "f-draft", <Chip key="c" tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip>],
          ] as const).map(([label, v, max, cls, chip]) => (
            <div key={label}><div className="row" style={{ marginBottom: 4 }}><b style={{ fontWeight: 500 }}>{label}</b><span className="mono">{n(v)}</span><span className="right">{chip}</span></div>
              <div className="track" role="img" aria-label={`${label}: ${n(v)}`}><i className={cls} style={{ width: `${Math.max(2, (v / max) * 100)}%` }} /></div></div>))}
          <p className="nav-note">{Object.entries(c.pairs_by_severity).map(([k, v]) => `${n(v)} ${k}`).join(", ")}. {t("drugs.ingredients")}: {n(c.ingredients)}.</p>
        </div>
      </Panel>
      <div style={{ marginTop: 24 }}>
        <Panel title={t("drugs.imports")} tight footer={t("drugs.attribution")}>
          {c.imports.length === 0 ? <p className="muted" style={{ padding: 16, margin: 0 }}>{t("drugs.no_imports")}</p> :
            <Table caption={t("drugs.imports")} head={[t("drugs.source"), t("drugs.file_hash"), t("drugs.rows_k"), t("drugs.licence"), t("common.status")]}>
              {c.imports.map((i) => <tr key={i.id}><Td>{i.source}<span className="muted mono" style={{ marginLeft: 8 }}>{when(i.imported_at)}</span></Td><Td className="mono muted">{i.file_sha256.slice(0, 12)}</Td><Td className="mono">{n(i.rows)}</Td><Td className="ell">{i.licence}<span className="muted"> {i.attribution}</span></Td><Td><Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip></Td></tr>)}
            </Table>}
        </Panel>
      </div>
    </>
  );
}
