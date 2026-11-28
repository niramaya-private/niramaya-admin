"use client";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Bar, Notice, Panel, SectionLabel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Chip } from "@/components/app/chip";
import { Facts } from "@/components/app/drawer";
import { Icon } from "@/components/app/icons";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { when } from "@/components/app/format";
import { errText, t } from "@/i18n";

type Cov = {
  curated: { drugs: number; interaction_rules: number; status: string }; brands: number; ingredients: number; interaction_pairs: number; pairs_by_severity: Record<string, number>;
  imports: { id: number; kind: string; source: string; licence: string; attribution: string; rows: number; status: string; imported_at: string; file_sha256: string }[]; note: string;
};
type Look = { curated: string | null; resolution: { via: string; ingredients: string[]; agreement: number } | null; brands: { brand: string; manufacturer: string | null; price_inr: number | null; discontinued: boolean; ingredients: string[] }[] };
type Imp = Cov["imports"][number];
const n = (x: number) => x.toLocaleString("en-IN");

export default function Drugs() {
  const cov = useApi<Cov>("/api/admin/drugs/coverage");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Look | null>(null);
  const [asked, setAsked] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const look = async () => {
    setErr(null);
    setBusy(true);
    try {
      setRes((await api<Look>(`/api/admin/drugs/lookup?q=${encodeURIComponent(q)}`)).data);
      setAsked(q);
    } catch (e) {
      setErr(errText(e));
      setRes(null);
    } finally {
      setBusy(false);
    }
  };
  const importColumns = useMemo<DataTableColumn<Imp>[]>(
    () => [
      { id: "source", header: t("drugs.source"), accessorFn: (i) => i.source, enableHiding: false, cell: ({ row }) => <span>{row.original.source} <span className="whitespace-nowrap font-num text-caption text-dim-2">{when(row.original.imported_at)}</span></span>, meta: { priority: 1, label: t("drugs.source") } },
      { id: "hash", header: t("drugs.file_hash"), enableSorting: false, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{row.original.file_sha256.slice(0, 12)}</span>, meta: { hideBelow: "md", label: t("drugs.file_hash") } },
      { id: "rows", header: t("drugs.rows_k"), accessorFn: (i) => i.rows, cell: ({ row }) => <span className="font-num">{n(row.original.rows)}</span>, meta: { align: "right", priority: 2, label: t("drugs.rows_k") } },
      { id: "licence", header: t("drugs.licence"), enableSorting: false, cell: ({ row }) => <span className="block truncate">{row.original.licence} <span className="text-dim-2">{row.original.attribution}</span></span>, meta: { grow: true, hideBelow: "xl", label: t("drugs.licence") } },
      { id: "status", header: t("common.status"), enableSorting: false, cell: () => <Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip>, meta: { align: "right", priority: 1, label: t("common.status") } },
    ],
    []
  );
  if (cov.error) return <><TitleBar title={t("drugs.title")} /><Notice title={errText(cov.error)} body={t("common.nothing_lost")} onRetry={cov.reload} /></>;
  if (!cov.data) return <><TitleBar title={t("drugs.title")} /><Skeleton className="h-[240px] w-full rounded-panel opacity-30" /></>;
  const c = cov.data;
  const total = Math.max(1, c.brands, c.interaction_pairs);
  const first = res?.brands[0];
  // Brand names and interaction pairs come from an import. With none, the lookup can only answer from the curated list, and this says so.
  const missing = c.brands === 0 || c.interaction_pairs === 0;
  const coverage = [
    { label: t("drugs.curated"), v: c.curated.drugs, max: c.curated.drugs, chip: <Chip tone="draft" icon="pencil">{t("drugs.curated_state", { rules: c.curated.interaction_rules })}</Chip> },
    { label: t("drugs.brands"), v: c.brands, max: total, chip: c.brands === 0 ? <Chip tone="unknown" icon="dash">{t("drugs.not_imported")}</Chip> : <Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip> },
    { label: t("drugs.pairs"), v: c.interaction_pairs, max: total, chip: c.interaction_pairs === 0 ? <Chip tone="unknown" icon="dash">{t("drugs.not_imported")}</Chip> : <Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip> },
  ];
  return (
    <>
      <TitleBar title={t("drugs.title")} />
      <Panel>
        <SectionLabel>{t("drugs.lookup")}</SectionLabel>
        <form className="mt-14 flex flex-wrap items-center gap-12" onSubmit={(e) => { e.preventDefault(); void look(); }}>
          <Input data-primary-search className="min-w-0 flex-1" aria-label={t("drugs.lookup")} placeholder={t("drugs.lookup_placeholder")} value={q} onChange={(e) => setQ(e.target.value)} minLength={2} required />
          <Button type="submit" busy={busy} disabled={q.trim().length < 2}><Icon name="search" size={15} />{t("drugs.search")}</Button>
        </form>
        {err ? <Notice className="mt-14" title={err} /> : null}
        {res ? (
          <div className="mt-22 flex flex-col gap-14">
            {res.curated || res.resolution ? (
              <>
                <div className="flex flex-wrap items-center gap-12">
                  <h2 className="m-0 font-serif text-h2">{res.curated ?? first?.brand ?? asked}</h2>
                  {res.curated ? <Chip tone="confirmed" icon="check">{t("drugs.in_curated")}</Chip> : <Chip tone="draft" icon="pencil">{t("drugs.partial")}</Chip>}
                  <Chip tone="draft" icon="pencil">{t("status.not_reviewed")}</Chip>
                </div>
                {res.resolution ? (
                  <Facts items={[{ label: t("drugs.ingredients"), value: <span className="whitespace-nowrap font-num text-caption">{res.resolution.ingredients.join(" + ")}</span> }, { label: t("drugs.resolved_by"), value: t(`drugs.via.${res.resolution.via}`) }, { label: t("drugs.agreement_k"), value: t("drugs.agreement", { pct: Math.round(res.resolution.agreement * 100) }) }, ...(first ? [{ label: t("drugs.maker"), value: first.manufacturer ?? "-" }] : [])]} className="sm:grid-cols-2" />
                ) : null}
                <Callout tone="risk" icon="alert" title={t("drugs.not_checked_title")}>{t("drugs.not_checked_body")}</Callout>
              </>
            ) : (
              <Callout icon="dash" title={t("drugs.unknown")}>{t("drugs.unknown_note")}</Callout>
            )}
            {res.brands.length > 0 ? (
              <ul className="m-0 list-none p-0">
                {res.brands.map((b) => (
                  <li key={b.brand} className="grid grid-cols-[1fr_auto] gap-x-14 border-b border-rule py-12 last:border-b-0 md:grid-cols-[1.2fr_1.2fr_1fr_auto]">
                    <span><b className="font-semibold">{b.brand}</b>{b.discontinued ? <span className="text-dim-2"> {t("drugs.discontinued")}</span> : null}</span>
                    <span className="whitespace-nowrap font-num text-caption text-dim-2">{b.ingredients.join(" + ")}</span>
                    <span className="hidden text-dim-2 md:block">{b.manufacturer ?? "-"}</span>
                    <span className="whitespace-nowrap font-num text-caption">{b.price_inr ? `Rs ${b.price_inr}` : "-"}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </Panel>

      <Callout className="mt-22" tone="risk" icon="alert" title={t("drugs.coverage_note")}>{c.note}</Callout>
      {missing ? <Callout className="mt-14" icon="dash" title={t(c.brands === 0 && c.interaction_pairs === 0 ? "drugs.missing_both" : c.brands === 0 ? "drugs.missing_brands" : "drugs.missing_pairs")} /> : null}
      <div className="mb-22" />
      <Panel>
        <SectionLabel>{t("drugs.coverage")}</SectionLabel>
        <div className="mt-14 flex flex-col gap-18">
          {coverage.map((x) => (
            <div key={x.label}>
              <div className="mb-6 flex items-center justify-between gap-12"><b className="font-semibold">{x.label}</b><span className="flex items-center gap-10"><span className="font-num text-body-s">{n(x.v)}</span>{x.chip}</span></div>
              <Bar percent={x.v === 0 ? 0 : Math.max(2, (x.v / x.max) * 100)} fill="bg-ink" label={`${x.label}: ${n(x.v)}`} />
            </div>
          ))}
          <p className="m-0 text-caption text-dim-2">{[Object.entries(c.pairs_by_severity).map(([k, v]) => `${n(v)} ${k}`).join(", "), `${t("drugs.ingredients")}: ${n(c.ingredients)}`].filter(Boolean).join(". ")}.</p>
        </div>
      </Panel>
      <Panel className="mt-22">
        <SectionLabel>{t("drugs.imports")}</SectionLabel>
        {c.imports.length === 0 ? (
          <p className="m-0 mt-14 text-body-s text-dim-2">{t("drugs.no_imports")}</p>
        ) : (
          <div className="mt-14"><DataTable data={c.imports} columns={importColumns} getRowId={(i) => String(i.id)} label={t("drugs.imports")} densityStorageKey="drug-imports" /></div>
        )}
        <p className="m-0 mt-14 border-t border-rule pt-12 text-caption text-dim-2">{t("drugs.attribution")}</p>
      </Panel>
    </>
  );
}
