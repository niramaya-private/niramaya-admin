"use client";
import { Suspense, useMemo, useState } from "react";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { Consent } from "@/lib/types";
import { EmptyState, Notice, Panel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Chip, Status, Tag } from "@/components/app/chip";
import { FilterBar, Tabs } from "@/components/app/controls";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { when } from "@/components/app/format";
import { errText, t } from "@/i18n";

function Consents() {
  const u = useUrlState({ show: "active" });
  const active = u.get("show") === "active";
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const { data, error, loading, reload } = useApi<Consent[]>(`/api/admin/consents?active_only=${active}&limit=100`);
  const columns = useMemo<DataTableColumn<Consent>[]>(
    () => [
      { id: "grantee", header: t("consents.grantee"), accessorFn: (c) => c.grantee ?? "", enableHiding: false, cell: ({ row }) => <b className="font-semibold">{row.original.grantee}</b>, meta: { priority: 1, label: t("consents.grantee") } },
      { id: "patient", header: t("consents.patient"), accessorFn: (c) => c.patient_ref, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption">{row.original.patient_ref}</span>, meta: { priority: 2, label: t("consents.patient") } },
      {
        id: "scopes", header: t("consents.scopes"), enableSorting: false,
        cell: ({ row }) => <span className="flex flex-wrap gap-4">{row.original.scopes.map((s) => <Tag key={s}>{s}</Tag>)}</span>,
        meta: { hideBelow: "xl", grow: true, label: t("consents.scopes") },
      },
      { id: "source", header: t("consents.source"), accessorFn: (c) => c.source, cell: ({ row }) => (row.original.source === "break_glass" ? <Chip tone="stop" icon="alert">{t("consents.break_glass")}</Chip> : row.original.source), meta: { hideBelow: "md", label: t("consents.source") } },
      { id: "expires", header: t("consents.expires"), accessorFn: (c) => c.expires_at, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{when(row.original.expires_at)}</span>, meta: { hideBelow: "md", label: t("consents.expires") } },
      {
        id: "status", header: t("common.status"), enableSorting: false,
        cell: ({ row }) => {
          const c = row.original;
          return c.revoked_at ? <Status s="revoked" label={t("consents.revoked")} /> : c.active ? <Status s="live" label={t("consents.live")} /> : <Status s="ended" label={t("consents.ended")} />;
        },
        meta: { align: "right", priority: 1, label: t("common.status") },
      },
    ],
    []
  );
  return (
    <>
      <TitleBar title={t("consents.title")} meta={t("consents.sub")} />
      <FilterBar slotRef={setSlot} tabs={<Tabs label={t("consents.title")} value={u.get("show")} onChange={(v) => u.set({ show: v })} tabs={[{ id: "active", label: t("consents.active") }, { id: "all", label: t("common.all") }]} />} />
      {error ? (
        <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
      ) : (
        <Panel>
          <DataTable data={data ?? []} columns={columns} getRowId={(c) => c.id} label={t("consents.title")} loading={loading} columnMenu columnMenuTarget={slot} densityStorageKey="consents" shortcuts={{ group: t("consents.title"), primary: true }} emptyState={<EmptyState title={t("consents.empty")} />} />
          {data ? <p className="m-0 mt-14 border-t border-rule pt-12 font-sans text-caption text-dim-2">{t("consents.foot", { n: data.length })}</p> : null}
        </Panel>
      )}
    </>
  );
}

export default function ConsentsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Consents />
    </Suspense>
  );
}
