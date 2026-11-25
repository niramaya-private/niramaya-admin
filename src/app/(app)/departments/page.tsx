"use client";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Dept } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { EmptyState, Notice, Panel, TitleBar } from "@/components/app/primitives";
import { Status } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { useToast } from "@/components/ui/Toast";
import { errText, t } from "@/i18n";

export default function Departments() {
  const { data, error, loading, reload } = useApi<Dept[]>("/api/admin/departments");
  const { showToast } = useToast();
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setErr(null);
    try {
      await fn();
      showToast(ok, "success");
      reload();
    } catch (e) {
      setErr(errText(e));
    }
  };
  const columns = useMemo<DataTableColumn<Dept>[]>(
    () => [
      { id: "name", header: t("dept.name"), accessorFn: (d) => d.name, enableHiding: false, cell: ({ row }) => <b className="font-semibold">{row.original.name}</b>, meta: { grow: true, priority: 1, label: t("dept.name") } },
      { id: "id", header: t("dept.id"), enableSorting: false, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{row.original.id.slice(0, 8)}</span>, meta: { hideBelow: "md", label: t("dept.id") } },
      { id: "staff", header: t("dept.staff"), accessorFn: (d) => d.staff, cell: ({ row }) => <span className="font-num">{row.original.staff}</span>, meta: { align: "right", priority: 2, label: t("dept.staff") } },
      { id: "status", header: t("common.status"), enableSorting: false, cell: ({ row }) => (row.original.active ? <Status s="active" label={t("staff.active")} /> : <Status s="deactivated" label={t("dept.inactive")} />), meta: { priority: 1, label: t("common.status") } },
      {
        id: "act", header: "", enableSorting: false, enableHiding: false,
        cell: ({ row }) => {
          const d = row.original;
          return <Button size="sm" variant="ghost" onClick={() => run(() => api(`/api/admin/departments/${d.id}`, { method: "PATCH", body: { name: d.name, active: !d.active } }), t("common.saved"))}>{d.active ? t("dept.deactivate") : t("dept.activate")}</Button>;
        },
        meta: { align: "right", priority: 1 },
      },
    ],
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <>
      <TitleBar title={t("dept.title")} meta={t("dept.sub")} />
      <form
        className="mb-18 flex max-w-[520px] items-center gap-12"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api("/api/admin/departments", { body: { name } });
            setName("");
          }, t("dept.added"));
        }}
      >
        <Input className="flex-1 py-10 text-body-s" aria-label={t("dept.name")} placeholder={t("dept.add_placeholder")} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        <Button type="submit" disabled={name.trim().length < 2}><Icon name="plus" size={15} />{t("dept.add")}</Button>
      </form>
      {err ? <Notice className="mb-18" title={err} /> : null}
      {error ? (
        <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
      ) : (
        <Panel>
          <DataTable data={data ?? []} columns={columns} getRowId={(d) => d.id} label={t("dept.title")} loading={loading} densityStorageKey="departments" shortcuts={{ group: t("dept.title"), primary: true }} emptyState={<EmptyState title={t("dept.empty")} body={t("dept.empty_hint")} />} />
          {data ? <p className="m-0 mt-14 border-t border-rule pt-12 font-num text-micro uppercase tracking-micro text-dim">{t("dept.foot")}</p> : null}
        </Panel>
      )}
    </>
  );
}
