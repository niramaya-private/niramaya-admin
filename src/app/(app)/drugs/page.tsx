"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Badge, Button, Card, ErrorNote, inputBase, Kpi, Loading, PageHeader, when } from "@/components/ui";
import { errText, t } from "@/i18n";

type Cov = { curated: { drugs: number; interaction_rules: number; status: string }; brands: number; ingredients: number; interaction_pairs: number; pairs_by_severity: Record<string, number>;
  imports: { id: number; kind: string; source: string; licence: string; attribution: string; rows: number; status: string; imported_at: string; file_sha256: string }[]; note: string };
type Look = { curated: string | null; resolution: { via: string; ingredients: string[]; agreement: number } | null; brands: { brand: string; manufacturer: string | null; price_inr: number | null; discontinued: boolean; ingredients: string[] }[] };
const n = (x: number) => x.toLocaleString("en-IN");

export default function Drugs() {
  const cov = useApi<Cov>("/api/admin/drugs/coverage");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Look | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const look = async () => { setErr(null); try { setRes((await api<Look>(`/api/admin/drugs/lookup?q=${encodeURIComponent(q)}`)).data); } catch (e) { setErr(errText(e)); setRes(null); } };
  if (cov.error) return <ErrorNote message={errText(cov.error)} onRetry={cov.reload} retryLabel={t("common.retry")} />;
  if (!cov.data) return <Loading />;
  const c = cov.data;
  return (
    <>
      <PageHeader title={t("drugs.title")} sub={t("drugs.sub")} />
      <p className="mb-4 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn">{c.note}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label={t("drugs.curated")} value={c.curated.drugs} hint={t("drugs.curated_hint", { rules: c.curated.interaction_rules })} />
        <Kpi label={t("drugs.brands")} value={n(c.brands)} hint={t("drugs.brands_hint")} />
        <Kpi label={t("drugs.ingredients")} value={n(c.ingredients)} />
        <Kpi label={t("drugs.pairs")} value={n(c.interaction_pairs)} hint={Object.entries(c.pairs_by_severity).map(([k, v]) => `${n(v)} ${k}`).join(", ")} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title={t("drugs.lookup")}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void look(); }}>
            <input aria-label={t("drugs.lookup")} placeholder={t("drugs.lookup_placeholder")} className={`${inputBase} w-full`} value={q} onChange={(e) => setQ(e.target.value)} minLength={2} required />
            <Button type="submit" className="shrink-0 whitespace-nowrap">{t("drugs.search")}</Button>
          </form>
          {err && <div className="mt-3"><ErrorNote message={err} /></div>}
          {res && (
            <div className="mt-4 space-y-3 text-sm">
              {res.curated && <p><Badge tone="ok">{t("drugs.in_curated")}</Badge> {res.curated}</p>}
              {res.resolution ? <p><Badge tone="warn">{t("drugs.partial")}</Badge> {res.resolution.ingredients.join(" + ")} <span className="text-muted">({t(`drugs.via.${res.resolution.via}`)}, {t("drugs.agreement", { pct: Math.round(res.resolution.agreement * 100) })})</span></p>
                : !res.curated && <p><Badge tone="danger">{t("drugs.unknown")}</Badge> {t("drugs.unknown_note")}</p>}
              {res.brands.length > 0 && <ul className="divide-y divide-line rounded-lg border border-line">{res.brands.map((b) => <li key={b.brand} className="px-3 py-2"><p className="font-medium">{b.brand}{b.discontinued && <span className="ml-2 text-xs text-muted">{t("drugs.discontinued")}</span>}</p><p className="text-xs text-muted">{b.ingredients.join(" + ")} · {b.manufacturer ?? "-"}{b.price_inr ? ` · ₹${b.price_inr}` : ""}</p></li>)}</ul>}
            </div>)}
        </Card>
        <Card title={t("drugs.imports")}>
          <ul className="divide-y divide-line text-sm">
            {c.imports.map((i) => (
              <li key={i.id} className="py-3">
                <p className="font-medium">{i.source} <Badge tone="warn">{t("drugs.unreviewed")}</Badge></p>
                <p className="text-xs text-muted">{t("drugs.rows", { n: n(i.rows) })} · {when(i.imported_at)} · {i.file_sha256}</p>
                <p className="mt-1 text-xs"><strong>{t("drugs.licence")}:</strong> {i.licence}</p>
                <p className="text-xs text-muted">{i.attribution}</p>
              </li>))}
            {c.imports.length === 0 && <li className="py-3 text-muted">{t("drugs.no_imports")}</li>}
          </ul>
        </Card>
      </div>
    </>
  );
}
