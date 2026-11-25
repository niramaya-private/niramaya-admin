"use client";
import { useEffect, useId, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { PatientRow } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { EmptyState, Modal, Notice, Panel, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Chip } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { Field } from "@/components/app/form";
import { Pager } from "@/components/app/controls";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { when } from "@/components/app/format";
import { errText, t } from "@/i18n";

const PAGE = 25;

export default function Patients() {
  const reasonId = useId();
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const h = setTimeout(() => {
      setDq(q);
      setOffset(0);
    }, 300);
    return () => clearTimeout(h);
  }, [q]);
  const { data, meta, error, loading, reload } = useApi<PatientRow[]>(`/api/admin/patients?limit=${PAGE}&offset=${offset}${dq ? `&q=${encodeURIComponent(dq)}` : ""}`);
  const [sel, setSel] = useState<PatientRow | null>(null);
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState<{ name: string | null; identifier: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const total = Number(meta.total ?? 0);
  const openReveal = (p: PatientRow) => {
    setSel(p);
    setReason("");
    setShown(null);
    setErr(null);
  };
  const reveal = async () => {
    if (!sel) return;
    setBusy(true);
    setErr(null);
    try {
      setShown((await api<{ name: string | null; identifier: string }>(`/api/admin/patients/${sel.id}/reveal`, { body: { reason } })).data);
    } catch (x) {
      setErr(errText(x));
    } finally {
      setBusy(false);
    }
  };
  const columns = useMemo<DataTableColumn<PatientRow>[]>(
    () => [
      {
        id: "patient", header: t("patients.patient"), accessorFn: (p) => p.initials, enableHiding: false,
        cell: ({ row }) => <span><b className="font-semibold">{row.original.initials}</b> <span className="whitespace-nowrap font-num text-caption text-dim-2">P-{row.original.id.slice(0, 6).toUpperCase()}</span></span>,
        meta: { grow: true, priority: 1, label: t("patients.patient") },
      },
      { id: "contact", header: t("patients.contact"), enableSorting: false, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption">{row.original.contact}</span>, meta: { priority: 2, label: t("patients.contact") } },
      { id: "joined", header: t("patients.joined"), accessorFn: (p) => p.joined, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{when(row.original.joined)}</span>, meta: { hideBelow: "lg", label: t("patients.joined") } },
      {
        id: "consents", header: t("patients.consents"), accessorFn: (p) => p.active_consents,
        cell: ({ row }) => (row.original.active_consents > 0 ? <Chip tone="on" icon="check">{t("patients.active", { n: row.original.active_consents })}</Chip> : <Chip tone="off" icon="dash">{t("patients.none")}</Chip>),
        meta: { hideBelow: "md", label: t("patients.consents") },
      },
      {
        id: "act", header: "", enableSorting: false, enableHiding: false,
        cell: ({ row }) => <Button size="sm" variant="ghost" onClick={() => openReveal(row.original)}><Icon name="eye" size={14} />{t("patients.reveal")}</Button>,
        meta: { align: "right", priority: 1 },
      },
    ],
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <>
      <TitleBar title={t("patients.title")} meta={t("patients.sub")} />
      <Callout className="mb-22" icon="privacy" title={t("patients.note_title")}>{t("patients.note")}</Callout>
      <div className="mb-18 w-full sm:w-[320px]">
        <Input data-primary-search type="search" className="py-8 text-body-s" aria-label={t("common.search")} placeholder={t("patients.search")} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error ? (
        <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
      ) : (
        <Panel>
          <DataTable data={data ?? []} columns={columns} getRowId={(p) => p.id} label={t("patients.title")} loading={loading} densityStorageKey="patients" shortcuts={{ group: t("patients.title"), primary: true, actions: [{ keys: "r", description: t("patients.reveal"), run: (p) => openReveal(p) }] }} emptyState={<EmptyState title={t("patients.empty")} />} />
          {data ? <Pager offset={offset} page={PAGE} total={total} onPage={setOffset} note={t("patients.foot")} /> : null}
        </Panel>
      )}
      <Modal open={!!sel} onClose={() => setSel(null)} title={t("patients.reveal_title")}>
        {shown ? (
          <div className="flex flex-col gap-12">
            <Callout icon="eye" title={t("patients.revealed")} />
            <p className="m-0 font-disp text-h3 tracking-disp">{shown.name ?? "-"}</p>
            <p className="m-0 font-num text-body-s">{shown.identifier}</p>
            <div className="flex justify-end border-t border-rule pt-18"><Button onClick={() => setSel(null)}>{t("common.close")}</Button></div>
          </div>
        ) : (
          <div className="flex flex-col gap-14">
            <p className="m-0 text-body-s text-dim-2">{t("patients.reveal_note")}</p>
            <Field id={reasonId} label={t("patients.reason")} helper={t("patients.reason_hint")}>
              <Input id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} invalid={Boolean(err)} minLength={10} required autoFocus />
            </Field>
            {err ? <p role="alert" className="m-0 text-caption text-alert">{err}</p> : null}
            <div className="flex justify-end gap-12 border-t border-rule pt-18">
              <Button variant="ghost" onClick={() => setSel(null)}>{t("common.cancel")}</Button>
              <Button busy={busy} disabled={reason.trim().length < 10} onClick={reveal}>{t("patients.reveal")}</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
