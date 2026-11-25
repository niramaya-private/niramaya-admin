"use client";
import { Suspense, useId, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi, useRefreshCounts } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { Button } from "@/components/shadcn/button";
import { EmptyState, Notice, Panel, SectionLabel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Status } from "@/components/app/chip";
import { Field, Segmented } from "@/components/app/form";
import { TextArea } from "@/components/app/blocks";
import { Tabs } from "@/components/app/controls";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { Mascot } from "@/components/app/mascot";
import { useToast } from "@/components/ui/Toast";
import { when } from "@/components/app/format";
import { errText, t } from "@/i18n";

type Req = { id: string; kind: string; patient_ref: string; reason: string | null; status: "open" | "done" | "declined"; created_at: string; resolved_at: string | null; resolution_note: string | null };

function Privacy() {
  const u = useUrlState({ tab: "open" });
  const tab = u.get("tab");
  const selId = u.get("open");
  const { data, error, loading, reload } = useApi<Req[]>("/api/admin/privacy-requests");
  const refreshCounts = useRefreshCounts();
  const { showToast } = useToast();
  const noteId = useId();
  const [outcome, setOutcome] = useState<"done" | "declined">("done");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => data ?? [], [data]);
  const rows = tab === "open" ? all.filter((r) => r.status === "open") : tab === "resolved" ? all.filter((r) => r.status !== "open") : all;
  const sel = all.find((r) => r.id === selId && r.status === "open") ?? null;
  const pick = (r: Req) => {
    if (r.status !== "open") return;
    u.set({ open: r.id });
    setNote("");
    setOutcome("done");
    setErr(null);
  };
  const save = async () => {
    if (!sel) return;
    setBusy(true);
    try {
      await api(`/api/admin/privacy-requests/${sel.id}/resolve`, { body: { outcome, note } });
      showToast(t("common.saved"), "success");
      u.set({ open: null });
      setNote("");
      reload();
      refreshCounts();
    } catch (x) {
      setErr(errText(x));
    } finally {
      setBusy(false);
    }
  };
  const columns = useMemo<DataTableColumn<Req>[]>(
    () => [
      { id: "patient", header: t("privacy.patient"), accessorFn: (r) => r.patient_ref, enableHiding: false, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption">{row.original.patient_ref}</span>, meta: { priority: 1, label: t("privacy.patient") } },
      { id: "kind", header: t("privacy.kind"), accessorFn: (r) => r.kind, meta: { priority: 2, label: t("privacy.kind") } },
      { id: "reason", header: t("privacy.reason"), enableSorting: false, cell: ({ row }) => <span className="block truncate">{row.original.reason ?? <span className="text-dim-2">{t("privacy.no_reason")}</span>}</span>, meta: { grow: true, hideBelow: "md", label: t("privacy.reason") } },
      { id: "asked", header: t("privacy.asked"), accessorFn: (r) => r.created_at, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{when(row.original.created_at)}</span>, meta: { hideBelow: "md", label: t("privacy.asked") } },
      {
        id: "status", header: t("common.status"), enableSorting: false,
        cell: ({ row }) => <span className="inline-flex items-center gap-8"><Status s={row.original.status} label={t(`privacy.s.${row.original.status}`)} />{row.original.resolution_note ? <span className="text-caption text-dim-2">{row.original.resolution_note}</span> : null}</span>,
        meta: { priority: 1, align: "right", label: t("common.status") },
      },
    ],
    []
  );
  return (
    <>
      <TitleBar title={t("privacy.title")} meta={t("privacy.sub")} />
      <div className="mb-18">
        <Tabs label={t("privacy.title")} value={tab} onChange={(v) => u.set({ tab: v, open: null })} tabs={[{ id: "open", label: t("privacy.erasure"), count: all.filter((r) => r.status === "open").length }, { id: "resolved", label: t("privacy.resolved") }, { id: "all", label: t("common.all") }]} />
      </div>
      <div className="grid items-start gap-22 xl:grid-cols-[minmax(0,1fr)_380px]">
        {error ? (
          <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
        ) : (
          <Panel>
            <DataTable
              data={rows}
              columns={columns}
              getRowId={(r) => r.id}
              label={t("privacy.title")}
              loading={loading}
              densityStorageKey="privacy"
              onRowClick={pick}
              rowClassName={(r) => (r.id === selId ? "bg-ink-wash" : undefined)}
              shortcuts={{ group: t("privacy.title"), primary: true, actions: [{ keys: "o", description: t("table.open_row"), run: (r) => pick(r) }] }}
              emptyState={<div className="flex items-center gap-18"><Mascot state="done" size={80} /><EmptyState title={t("privacy.empty")} body={t("privacy.empty_hint")} /></div>}
            />
            {data ? <p className="m-0 mt-14 border-t border-rule pt-12 font-num text-micro uppercase tracking-micro text-dim">{t("privacy.foot")}</p> : null}
          </Panel>
        )}
        <Panel className="xl:sticky xl:top-0">
          <SectionLabel>{t("privacy.resolve")}</SectionLabel>
          {!sel ? (
            <p className="m-0 mt-14 text-body-s text-dim-2">{t("privacy.pick")}</p>
          ) : (
            <div className="mt-14 flex flex-col gap-14">
              <Callout icon="privacy" title={t("privacy.retention")}>{t("privacy.law_note")}</Callout>
              <div className="flex flex-col gap-8">
                <span className="text-body-s font-medium">{t("privacy.outcome")}</span>
                <Segmented name="outcome" ariaLabel={t("privacy.outcome")} value={outcome} onChange={setOutcome} options={(["done", "declined"] as const).map((o) => ({ value: o, label: t(`privacy.o.${o}`) }))} />
              </div>
              <Field id={noteId} label={t("privacy.note")} hint={t("privacy.note_hint")}>
                <TextArea id={noteId} rows={3} minLength={5} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              {err ? <p role="alert" className="m-0 text-caption text-alert">{err}</p> : null}
              <Button busy={busy} disabled={note.trim().length < 5} onClick={save}>{t("privacy.resolve_go")}</Button>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

export default function PrivacyPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Privacy />
    </Suspense>
  );
}
