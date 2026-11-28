"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { useShell } from "@/components/ProtectedLayout";
import type { AuditRow } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { EmptyState, Notice, Panel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Chip, Status, Avatar } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { Select } from "@/components/app/form";
import { FilterBar, FilterField, Tabs } from "@/components/app/controls";
import { Block, Drawer, Facts } from "@/components/app/drawer";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { useToast } from "@/components/ui/Toast";
import { clock, when } from "@/components/app/format";
import { errText, t } from "@/i18n";

const VIEWS: { id: string; patch: Record<string, string> }[] = [
  { id: "all", patch: { outcome: "", actor: "", q: "" } },
  { id: "denied", patch: { outcome: "deny", actor: "", q: "" } },
  { id: "bg", patch: { outcome: "", actor: "", q: "breakglass" } },
  { id: "admin", patch: { outcome: "", actor: "admin", q: "" } },
];
const TYPES = ["admin.login", "approval", "breakglass", "settings", "procedure", "device", "patient"];
const outcomeS = (o: string) => (o === "allow" ? "allowed" : o === "deny" ? "denied" : "error");

function Audit() {
  const u = useUrlState();
  const outcome = u.get("outcome");
  const actor = u.get("actor");
  const q = u.get("q");
  const from = u.get("from");
  const to = u.get("to");
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const { chain, chainFailed, verify } = useShell();
  const { showToast } = useToast();
  const qs = new URLSearchParams({ limit: "50", ...(outcome ? { outcome } : {}), ...(actor ? { actor_role: actor } : {}), ...(q ? { q } : {}), ...(from ? { since: from } : {}), ...(to ? { until: to } : {}) });
  const first = useApi<AuditRow[]>(`/api/admin/audit?${qs}`);
  const [extra, setExtra] = useState<AuditRow[]>([]);
  const [more, setMore] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<AuditRow | null>(null);
  const [search, setSearch] = useState(q);
  const [checked, setChecked] = useState<{ n: number } | null>(null);
  // The date range is sent to the API, so it reaches rows that are not loaded yet.
  const rows = useMemo(() => [...(first.data ?? []), ...extra], [first.data, extra]);

  // A new filter is a new list: forget the extra pages of the old one.
  useEffect(() => {
    setExtra([]);
    setMore((first.meta.next_before_id as number | null) ?? null);
  }, [first.data, first.meta]);
  useEffect(() => {
    const h = setTimeout(() => {
      if (search !== q) u.set({ q: search });
    }, 350);
    return () => clearTimeout(h);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const runVerify = async () => {
    setBusy(true);
    const c = await verify();
    setBusy(false);
    if (c) {
      setChecked({ n: c.checked });
      first.reload();
    } else showToast(t("audit.verify_failed"), "error");
  };
  const exportCsv = async () => {
    try {
      const range = new URLSearchParams({ ...(from ? { since: from } : {}), ...(to ? { until: to } : {}), ...(outcome ? { outcome } : {}), ...(actor ? { actor_role: actor } : {}), ...(q ? { q } : {}) }).toString();
      const r = await api<string>(`/api/admin/audit/export${range ? `?${range}` : ""}`, { raw: true });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([r.data], { type: "text/csv" }));
      a.download = "audit.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      showToast(errText(e), "error");
    }
  };
  // `?verify=1` and `?export=1` come from the command palette.
  useEffect(() => {
    if (u.get("verify")) {
      void runVerify();
      u.set({ verify: null });
    }
    if (u.get("export")) {
      void exportCsv();
      u.set({ export: null });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const loadMore = async () => {
    if (!more) return;
    setLoadingMore(true);
    try {
      const r = await api<AuditRow[]>(`/api/admin/audit?${qs}&before_id=${more}`);
      setExtra((x) => [...x, ...r.data]);
      setMore((r.meta.next_before_id as number | null) ?? null);
    } catch (e) {
      showToast(errText(e), "error");
    } finally {
      setLoadingMore(false);
    }
  };
  const view = VIEWS.find((v) => Object.entries(v.patch).every(([k, val]) => u.get(k) === val))?.id ?? "";
  const unsealed = rows.filter((r) => !r.sealed).length;

  const columns = useMemo<DataTableColumn<AuditRow>[]>(
    () => [
      { id: "when", header: t("audit.when"), accessorFn: (r) => r.ts, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{clock(row.original.ts)}</span>, meta: { priority: 2, label: t("audit.when") } },
      {
        id: "actor", header: t("audit.actor"), accessorFn: (r) => r.actor_role ?? "", enableHiding: false,
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-8">
            <Avatar name={row.original.actor_role ?? "?"} size={24} initials />
            <b className="font-semibold">{row.original.actor_role ? t(`role.${row.original.actor_role}`) : t("audit.system")}</b>
          </span>
        ),
        meta: { priority: 1, label: t("audit.actor") },
      },
      { id: "action", header: t("audit.action"), accessorFn: (r) => r.action, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption">{row.original.action}</span>, meta: { grow: true, priority: 2, label: t("audit.action") } },
      {
        id: "target", header: t("audit.target"), enableSorting: false,
        cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{row.original.resource_type ?? "-"}{row.original.resource_id ? ` ${row.original.resource_id.slice(0, 8)}` : ""}</span>,
        meta: { hideBelow: "xl", label: t("audit.target") },
      },
      { id: "outcome", header: t("audit.outcome"), accessorFn: (r) => r.outcome, cell: ({ row }) => <Status s={outcomeS(row.original.outcome)} label={t(`outcome.${row.original.outcome}`)} />, meta: { priority: 1, label: t("audit.outcome") } },
      {
        id: "request", header: t("audit.request"), enableSorting: false,
        cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{row.original.request_id ? `req_${row.original.request_id.slice(0, 4)}` : "-"}</span>,
        meta: { hideBelow: "xl", label: t("audit.request") },
      },
      {
        id: "sealed", header: t("audit.sealed"), enableSorting: false,
        cell: ({ row }) => row.original.sealed ? <Chip tone="confirmed" icon="check">#{row.original.id.toLocaleString("en-IN")}</Chip> : <Chip tone="draft" icon="clock">{t("audit.pending")}</Chip>,
        meta: { hideBelow: "lg", align: "right", label: t("audit.sealed") },
      },
    ],
    []
  );

  return (
    <>
      <TitleBar
        title={t("audit.title")}
        actions={
          <>
            <Button variant="ghost" onClick={exportCsv}><Icon name="download" size={15} />{t("audit.export")}</Button>
            <Button busy={busy} onClick={runVerify}><Icon name="rules" size={15} />{t("audit.verify")}</Button>
          </>
        }
      />
      {chain === null ? (
        chainFailed ? (
          <Callout className="mb-22" icon="dash" title={t("audit.chain_unchecked")} action={<Button size="sm" variant="ghost" busy={busy} onClick={runVerify}>{t("chain.retry")}</Button>}>{t("chain.unchecked")}</Callout>
        ) : (
          <Callout className="mb-22" icon="dash" title={t("chain.checking")} />
        )
      ) : chain.ok ? (
        <Callout className="mb-22" icon="check" title={<span className="inline-flex items-center gap-10">{t("audit.intact", { time: clock(chain.at) })}<Chip tone="confirmed" icon="check">{t("status.confirmed")}</Chip></span>}>
          {t("audit.intact_body", { n: (checked?.n ?? chain.checked).toLocaleString("en-IN"), time: clock(chain.at), u: unsealed })}
        </Callout>
      ) : (
        <Callout className="mb-22" tone="risk" icon="alert" title={chain.first_bad_id ? t("audit.chain_bad", { id: chain.first_bad_id.toLocaleString("en-IN") }) : t("chain.broken_title_unknown")}>
          {chain.first_bad_id ? t("audit.chain_bad_body", { id: chain.first_bad_id.toLocaleString("en-IN"), time: clock(chain.at) }) : t("audit.chain_bad_body_unknown", { time: clock(chain.at) })}
        </Callout>
      )}
      <FilterBar
        slotRef={setSlot}
        tabs={<Tabs label={t("audit.saved_views")} value={view} onChange={(id) => { const v = VIEWS.find((x) => x.id === id); if (v) { u.set(v.patch); setSearch(v.patch.q ?? ""); } }} tabs={VIEWS.map((v) => ({ id: v.id, label: t(`audit.view.${v.id}`) }))} />}
        search={{ value: search, onChange: setSearch, placeholder: t("audit.search"), label: t("audit.search") }}
        activeFilters={(outcome ? 1 : 0) + (actor ? 1 : 0) + (TYPES.includes(q) ? 1 : 0) + (from ? 1 : 0) + (to ? 1 : 0)}
        onReset={() => { u.set({ outcome: null, actor: null, q: null, from: null, to: null }); setSearch(""); }}
        filters={
          <>
            <FilterField label={t("audit.actor")}>
              <Select aria-label={t("audit.actor")} className="py-8 text-body-s" value={actor} onChange={(e) => u.set({ actor: e.target.value })}>
                <option value="">{t("audit.any_actor")}</option>
                {["patient", "doctor", "admin", "frontdesk"].map((o) => <option key={o} value={o}>{t(`role.${o}`)}</option>)}
              </Select>
            </FilterField>
            <FilterField label={t("audit.type")}>
              <Select aria-label={t("audit.type")} className="py-8 text-body-s" value={TYPES.includes(q) ? q : ""} onChange={(e) => { u.set({ q: e.target.value }); setSearch(e.target.value); }}>
                <option value="">{t("audit.any_type")}</option>
                {TYPES.map((o) => <option key={o} value={o}>{o}</option>)}
              </Select>
            </FilterField>
            <FilterField label={t("audit.outcome")}>
              <Select aria-label={t("audit.outcome")} className="py-8 text-body-s" value={outcome} onChange={(e) => u.set({ outcome: e.target.value })}>
                <option value="">{t("audit.any_outcome")}</option>
                {["allow", "deny", "error"].map((o) => <option key={o} value={o}>{t(`outcome.${o}`)}</option>)}
              </Select>
            </FilterField>
            <FilterField label={t("audit.from")}>
              <Input type="date" className="py-8 text-body-s" value={from} max={to || undefined} onChange={(e) => u.set({ from: e.target.value })} />
            </FilterField>
            <FilterField label={t("audit.to")}>
              <Input type="date" className="py-8 text-body-s" value={to} min={from || undefined} onChange={(e) => u.set({ to: e.target.value })} />
            </FilterField>
          </>
        }
      />
      {first.error ? (
        <Notice title={errText(first.error)} body={t("common.nothing_lost")} onRetry={first.reload} />
      ) : (
        <Panel>
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(r) => String(r.id)}
            label={t("audit.title")}
            loading={first.loading}
            columnMenu
            columnMenuTarget={slot}
            densityStorageKey="audit"
            defaultSorting={[{ id: "when", desc: true }]}
            onRowClick={setSel}
            hasMore={Boolean(more)}
            onLoadMore={loadMore}
            loadingMore={loadingMore}
            shortcuts={{ group: t("audit.title"), primary: true, actions: [{ keys: "o", description: t("table.open_row"), run: (r) => setSel(r) }] }}
            emptyState={<EmptyState title={t("audit.empty")} />}
          />
        </Panel>
      )}
      <Drawer
        open={!!sel}
        onClose={() => setSel(null)}
        title={t("audit.row", { id: sel?.id ?? 0 })}
        chips={sel ? <><Status s={outcomeS(sel.outcome)} label={t(`outcome.${sel.outcome}`)} />{sel.sealed ? <Chip tone="confirmed" icon="check">{t("audit.sealed_n", { n: sel.id })}</Chip> : <Chip tone="draft" icon="clock">{t("audit.pending")}</Chip>}</> : null}
        footer={
          sel ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => { void navigator.clipboard?.writeText(sel.request_id ?? ""); showToast(t("audit.copied"), "success"); }}><Icon name="copy" size={14} />{t("audit.copy_req")}</Button>
              {sel.actor_role ? <Button variant="ghost" size="sm" onClick={() => { u.set({ actor: sel.actor_role }); setSel(null); }}>{t("audit.filter_actor")}</Button> : null}
            </>
          ) : null
        }
      >
        {sel ? (
          <>
            <Block>
              <Facts
                items={[
                  { label: t("audit.when"), value: <span className="whitespace-nowrap font-num text-caption">{when(sel.ts)}</span> },
                  { label: t("audit.actor"), value: sel.actor_role ? t(`role.${sel.actor_role}`) : t("audit.system") },
                  { label: t("audit.action"), value: <span className="whitespace-nowrap font-num text-caption">{sel.action}</span> },
                  { label: t("audit.target"), value: <span className="whitespace-nowrap font-num text-caption">{sel.resource_type ?? "-"} {sel.resource_id ?? ""}</span> },
                  { label: t("audit.request"), value: <span className="whitespace-nowrap font-num text-caption">{sel.request_id ?? "-"}</span> },
                ]}
              />
            </Block>
            {sel.outcome === "deny" ? (
              <Callout className="mb-14" tone="risk" icon="alert" title={t("audit.why_denied")}>{String((sel.details as Record<string, unknown> | null)?.reason ?? t("audit.no_reason"))}</Callout>
            ) : null}
            <Block title={t("audit.seal")}>
              {sel.sealed ? (
                <Facts items={[{ label: t("audit.this_hash"), value: <span className="break-all font-num text-caption">{sel.row_hash}</span> }, { label: t("audit.prev_hash"), value: <span className="break-all font-num text-caption">{sel.prev_hash}</span> }]} />
              ) : (
                <p className="m-0 text-caption text-dim-2">{t("audit.pending_hint")}</p>
              )}
            </Block>
            <Block title={t("audit.as_stored")}>
              <pre className="m-0 overflow-auto rounded-sm bg-ink-wash p-12 font-num text-caption">{JSON.stringify(sel.details ?? {}, null, 2)}</pre>
            </Block>
          </>
        ) : null}
      </Drawer>
    </>
  );
}

export default function AuditPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Audit />
    </Suspense>
  );
}
