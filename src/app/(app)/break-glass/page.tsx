"use client";
import { Suspense, useId, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi, useRefreshCounts } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { BG } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { EmptyState, Notice, Panel, SectionLabel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Chip, Status } from "@/components/app/chip";
import { Field, Segmented } from "@/components/app/form";
import { TextArea } from "@/components/app/blocks";
import { Tabs } from "@/components/app/controls";
import { Facts } from "@/components/app/drawer";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { Mascot } from "@/components/app/mascot";
import { useToast } from "@/components/ui/Toast";
import { when, rel } from "@/components/app/format";
import { errText, t } from "@/i18n";

function BreakGlass() {
  const u = useUrlState({ tab: "review" });
  const tab = u.get("tab");
  const selId = u.get("open");
  const { data, error, loading, reload } = useApi<BG[]>("/api/admin/break-glass");
  const refreshCounts = useRefreshCounts();
  const { showToast } = useToast();
  const noteId = useId();
  const [outcome, setOutcome] = useState<"justified" | "unjustified">("justified");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => data ?? [], [data]);
  const lists = useMemo(
    () => ({ review: all.filter((b) => !b.reviewed_at), open: all.filter((b) => b.active && !b.reviewed_at), done: all.filter((b) => b.reviewed_at) }),
    [all]
  );
  const rows = lists[tab as "review" | "open" | "done"] ?? lists.review;
  const sel = all.find((b) => b.id === selId) ?? null;
  const pick = (b: BG) => {
    if (b.reviewed_at) return;
    u.set({ open: b.id });
    setOutcome("justified");
    setNote("");
    setErr(null);
  };
  const save = async () => {
    if (!sel) return;
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/admin/break-glass/${sel.id}/review`, { body: { outcome, note: note || null } });
      showToast(t("bg.reviewed"), "success");
      u.set({ open: null });
      reload();
      refreshCounts();
    } catch (x) {
      setErr(errText(x));
    } finally {
      setBusy(false);
    }
  };

  const columns = useMemo<DataTableColumn<BG>[]>(
    () => [
      {
        id: "doctor", header: t("bg.doctor"), accessorFn: (b) => b.doctor ?? "", enableHiding: false,
        cell: ({ row }) => (
          <span className="block">
            <b className="block font-semibold">{row.original.doctor}</b>
            <span className="block font-num text-micro uppercase tracking-micro text-dim-2">BG-{row.original.id.replace(/-/g, "").slice(0, 4).toUpperCase()}, {t("bg.patient_ref", { ref: row.original.patient_ref })}</span>
          </span>
        ),
        meta: { priority: 1, label: t("bg.doctor") },
      },
      { id: "reason", header: t("bg.reason"), accessorFn: (b) => b.reason, cell: ({ row }) => <span className="block truncate">{row.original.reason}</span>, meta: { grow: true, hideBelow: "md", label: t("bg.reason") } },
      { id: "when", header: t("bg.when"), accessorFn: (b) => b.created_at, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption text-dim-2">{when(row.original.created_at)}</span>, meta: { priority: 2, label: t("bg.when") } },
      {
        id: "status", header: t("common.status"), enableSorting: false,
        cell: ({ row }) => {
          const b = row.original;
          if (b.reviewed_at) return <Status s={b.review_outcome === "justified" ? "justified" : "unjustified"} label={t(`bg.${b.review_outcome}`)} />;
          return b.active ? <Chip tone="check" icon="clock">{t("bg.open_for", { v: rel(b.expires_at).replace(/^in /, "") })}</Chip> : <Chip tone="check" icon="alert">{t("bg.needs_review")}</Chip>;
        },
        meta: { priority: 1, align: "right", label: t("common.status") },
      },
    ],
    []
  );

  return (
    <>
      <TitleBar title={t("bg.title")} meta={t("bg.sub")} />
      <div className="mb-18">
        <Tabs label={t("bg.title")} value={tab} onChange={(v) => u.set({ tab: v, open: null })} tabs={[{ id: "review", label: t("bg.to_review"), count: lists.review.length }, { id: "open", label: t("bg.open_now"), count: lists.open.length }, { id: "done", label: t("bg.all_reviewed"), count: lists.done.length }]} />
      </div>
      <div className="grid items-start gap-22 xl:grid-cols-[minmax(0,1fr)_380px]">
        {error ? (
          <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
        ) : (
          <Panel>
            <DataTable
              data={rows}
              columns={columns}
              getRowId={(b) => b.id}
              label={t("bg.title")}
              loading={loading}
              densityStorageKey="break-glass"
              onRowClick={pick}
              shortcuts={{ group: t("bg.title"), primary: true, actions: [{ keys: "o", description: t("table.open_row"), run: (b) => pick(b) }] }}
              rowClassName={(b) => (b.id === selId ? "bg-ink-wash" : undefined)}
              emptyState={
                <div className="flex items-center gap-18">
                  <Mascot state="done" size={80} />
                  <EmptyState title={t("bg.empty")} body={t("bg.empty_hint")} />
                </div>
              }
            />
            {data ? <p className="m-0 mt-14 border-t border-rule pt-12 font-num text-micro uppercase tracking-micro text-dim">{t("bg.foot")}</p> : null}
          </Panel>
        )}
        <Panel className="xl:sticky xl:top-0">
          <SectionLabel>{t("bg.review")}</SectionLabel>
          {!sel ? (
            <p className="m-0 mt-14 text-body-s text-dim-2">{t("bg.pick")}</p>
          ) : (
            <div className="mt-14 flex flex-col gap-14">
              <Facts items={[{ label: t("bg.doctor"), value: sel.doctor }, { label: t("bg.patient"), value: <span className="whitespace-nowrap font-num text-caption">{t("bg.patient_ref", { ref: sel.patient_ref })}</span> }, { label: t("bg.when"), value: when(sel.created_at) }, { label: t("bg.reason"), value: sel.reason }]} />
              <Callout icon="eye" title={t("bg.see_title")}>{t("bg.see_body")}</Callout>
              <div className="flex flex-col gap-8">
                <span className="text-body-s font-medium">{t("bg.verdict")}</span>
                <Segmented name="verdict" ariaLabel={t("bg.verdict")} value={outcome} onChange={setOutcome} options={(["justified", "unjustified"] as const).map((o) => ({ value: o, label: t(`bg.${o}`) }))} />
              </div>
              <Field id={noteId} label={t("bg.note")}>
                <TextArea id={noteId} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
              </Field>
              {err ? <p role="alert" className="m-0 text-caption text-alert">{err}</p> : null}
              <Button busy={busy} onClick={save}>{t("bg.submit")}</Button>
              <p className="m-0 text-caption text-dim-2">{t("bg.final")}</p>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

export default function BreakGlassPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <BreakGlass />
    </Suspense>
  );
}
