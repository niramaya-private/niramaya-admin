"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { SafetyRules } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { EmptyState, Notice, Panel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { SeverityChip, Status } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { Select } from "@/components/app/form";
import { FilterBar, FilterField, Tabs } from "@/components/app/controls";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { errText, t } from "@/i18n";

type Rule = SafetyRules["rules"][number];
type Proc = SafetyRules["procedures"][number];

function Rules() {
  const router = useRouter();
  const u = useUrlState({ tab: "rules" });
  const tab = u.get("tab");
  const kind = u.get("kind");
  const sev = u.get("sev");
  const q = u.get("q");
  const cat = u.get("cat");
  const { data, error, loading, reload } = useApi<SafetyRules>("/api/admin/safety-rules");
  const [search, setSearch] = useState(q);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const h = setTimeout(() => {
      if (search !== q) u.set({ q: search });
    }, 300);
    return () => clearTimeout(h);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  const rules = useMemo(() => (data?.rules ?? []).filter((r) => (!kind || r.kind === kind) && (!sev || r.severity.startsWith(sev)) && (!q || `${r.id} ${r.text}`.toLowerCase().includes(q.toLowerCase()))), [data, kind, sev, q]);
  const procs = useMemo(() => (data?.procedures ?? []).filter((p) => (!cat || p.category === cat) && (!q || `${p.id} ${p.name}`.toLowerCase().includes(q.toLowerCase()))), [data, cat, q]);
  const draft = data?.rules.filter((r) => r.review_status !== "reviewed").length ?? 0;
  const kinds = Array.from(new Set((data?.rules ?? []).map((r) => r.kind)));
  const cats = Array.from(new Set((data?.procedures ?? []).map((p) => p.category)));
  const idLink = (id: string) => <Link href={`/safety-rules/${id}`} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap font-num text-caption text-ink underline underline-offset-[3px]">{id}</Link>;

  const ruleColumns = useMemo<DataTableColumn<Rule>[]>(
    () => [
      { id: "id", header: t("rules.id"), accessorFn: (r) => r.id, enableHiding: false, cell: ({ row }) => idLink(row.original.id), meta: { priority: 2, label: t("rules.id") } },
      {
        id: "name", header: t("rules.name"), accessorFn: (r) => r.kind,
        cell: ({ row }) => <span className="block"><b className="block font-semibold">{t(`rules.kind.${row.original.kind}`)}</b><span className="block font-sans text-caption text-dim-2">{row.original.kind}</span></span>,
        meta: { priority: 1, label: t("rules.name") },
      },
      { id: "severity", header: t("rules.severity"), accessorFn: (r) => r.severity, cell: ({ row }) => <SeverityChip severity={row.original.severity} />, meta: { priority: 1, label: t("rules.severity") } },
      { id: "owner", header: t("rules.owner"), accessorFn: (r) => r.owner, cell: ({ row }) => <span className="text-dim-2">{row.original.owner}</span>, meta: { hideBelow: "xl", label: t("rules.owner") } },
      { id: "source", header: t("rules.source"), accessorFn: (r) => r.source, cell: ({ row }) => <span className="block truncate text-dim-2">{row.original.source}</span>, meta: { grow: true, hideBelow: "xl", label: t("rules.source") } },
      { id: "by", header: t("rules.reviewed_by"), enableSorting: false, cell: ({ row }) => <span className="text-dim-2">{row.original.reviewed_by ?? t("rules.nobody")}</span>, meta: { hideBelow: "xl", label: t("rules.reviewed_by") } },
      { id: "status", header: t("common.status"), accessorFn: (r) => r.review_status, cell: ({ row }) => <Status s={row.original.review_status === "reviewed" ? "reviewed" : "draft"} label={row.original.review_status === "reviewed" ? t("status.reviewed") : t("status.draft")} />, meta: { align: "right", priority: 1, label: t("common.status") } },
    ],
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const procColumns = useMemo<DataTableColumn<Proc>[]>(
    () => [
      { id: "id", header: t("rules.id"), accessorFn: (p) => p.id, enableHiding: false, cell: ({ row }) => idLink(row.original.id), meta: { priority: 2, label: t("rules.id") } },
      { id: "name", header: t("rules.name"), accessorFn: (p) => p.name, cell: ({ row }) => <b className="font-semibold">{row.original.name}</b>, meta: { grow: true, priority: 1, label: t("rules.name") } },
      { id: "category", header: t("rules.category"), accessorFn: (p) => p.category, meta: { hideBelow: "md", label: t("rules.category") } },
      { id: "bleeding", header: t("rules.bleeding"), accessorFn: (p) => p.bleeding, meta: { hideBelow: "lg", label: t("rules.bleeding") } },
      { id: "n", header: t("rules.rules_n"), accessorFn: (p) => p.rule_ids.length, cell: ({ row }) => <span className="font-num">{row.original.rule_ids.length}</span>, meta: { hideBelow: "md", align: "right", label: t("rules.rules_n") } },
      { id: "status", header: t("common.status"), enableSorting: false, cell: () => <Status s="draft" label={t("status.draft")} />, meta: { align: "right", priority: 1, label: t("common.status") } },
    ],
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <>
      <TitleBar title={t("rules.title")} meta={t("rules.sub")} actions={<Button disabled title={t("rules.no_review_api")}><Icon name="approvals" size={15} />{t("rules.request_review")}</Button>} />
      {data ? <Callout className="mb-22" tone="risk" icon="alert" title={t("rules.banner", { a: draft, b: data.rules.length })}>{data.ruleset.note} {t("rules.no_review_api")}</Callout> : null}
      <FilterBar
        slotRef={setSlot}
        tabs={<Tabs label={t("rules.title")} value={tab} onChange={(v) => u.set({ tab: v, q: null })} tabs={[{ id: "rules", label: t("rules.tab_rules"), count: data?.rules.length }, { id: "procedures", label: t("rules.tab_procs"), count: data?.procedures.length }]} />}
        search={{ value: search, onChange: setSearch, placeholder: t("rules.search"), label: t("common.search") }}
        activeFilters={tab === "rules" ? (kind ? 1 : 0) + (sev ? 1 : 0) : cat ? 1 : 0}
        onReset={() => u.set({ kind: null, sev: null, cat: null })}
        filters={
          tab === "rules" ? (
            <>
              <FilterField label={t("rules.kind")}>
                <Select aria-label={t("rules.kind")} className="py-8 text-body-s" value={kind} onChange={(e) => u.set({ kind: e.target.value })}>
                  <option value="">{t("rules.any_kind")}</option>
                  {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
                </Select>
              </FilterField>
              <FilterField label={t("rules.severity")}>
                <Select aria-label={t("rules.severity")} className="py-8 text-body-s" value={sev} onChange={(e) => u.set({ sev: e.target.value })}>
                  <option value="">{t("rules.any_sev")}</option>
                  {["stop", "check", "info", "not_checked"].map((k) => <option key={k} value={k}>{t(`sev.${k}`)}</option>)}
                </Select>
              </FilterField>
            </>
          ) : (
            <FilterField label={t("rules.category")}>
              <Select aria-label={t("rules.category")} className="py-8 text-body-s" value={cat} onChange={(e) => u.set({ cat: e.target.value })}>
                <option value="">{t("rules.any_cat")}</option>
                {cats.map((k) => <option key={k} value={k}>{k}</option>)}
              </Select>
            </FilterField>
          )
        }
      />
      {error ? (
        <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
      ) : (
        <Panel>
          {tab === "rules" ? (
            <DataTable key="rules" data={rules} columns={ruleColumns} getRowId={(r) => r.id} label={t("rules.title")} loading={loading} columnMenu columnMenuTarget={slot} densityStorageKey="rules" onRowClick={(r) => router.push(`/safety-rules/${r.id}`)} shortcuts={{ group: t("rules.title"), primary: true, actions: [{ keys: "o", description: t("table.open_row"), run: (r) => router.push(`/safety-rules/${r.id}`) }] }} emptyState={<EmptyState title={t("rules.empty")} body={t("rules.empty_hint")} />} />
          ) : (
            <DataTable key="procs" data={procs} columns={procColumns} getRowId={(p) => p.id} label={t("rules.tab_procs")} loading={loading} columnMenu columnMenuTarget={slot} densityStorageKey="procedures" onRowClick={(p) => router.push(`/safety-rules/${p.id}`)} shortcuts={{ group: t("rules.tab_procs"), primary: true, actions: [{ keys: "o", description: t("table.open_row"), run: (p) => router.push(`/safety-rules/${p.id}`) }] }} emptyState={<EmptyState title={t("rules.empty")} body={t("rules.empty_hint")} />} />
          )}
          {data ? <p className="m-0 mt-14 flex items-center gap-8 border-t border-rule pt-12 font-sans text-caption text-dim-2"><Icon name="info" size={13} />{t("rules.foot")}</p> : null}
        </Panel>
      )}
    </>
  );
}

export default function SafetyRulesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Rules />
    </Suspense>
  );
}
