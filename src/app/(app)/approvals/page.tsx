"use client";
import { Suspense, useEffect, useId, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi, useRefreshCounts } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { useAuth } from "@/components/Auth";
import type { ApprovalRow } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { EmptyState, Notice, Panel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Chip, Status, Avatar } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { Field, Select } from "@/components/app/form";
import { TextArea } from "@/components/app/blocks";
import { Tabs, FilterBar, FilterField } from "@/components/app/controls";
import { Block, Drawer, Facts } from "@/components/app/drawer";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { Mascot } from "@/components/app/mascot";
import { useToast } from "@/components/ui/Toast";
import { when, rel } from "@/components/app/format";
import { errText, t } from "@/i18n";

const apId = (id: string) => `AP-${id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
const TABS = ["pending", "approved", "rejected", "expired"] as const;
const SOON = 3 * 3600 * 1000;

function Detail({ r, me, onDone }: { r: ApprovalRow; me: string | undefined; onDone: () => void }) {
  const { showToast } = useToast();
  const noteId = useId();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const self = r.requested_by_id === me;
  const decide = async (verb: "approve" | "reject") => {
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/admin/approvals/${r.id}/${verb}`, { body: verb === "reject" ? { note } : {} });
      setDone(verb);
      showToast(t(verb === "approve" ? "approvals.approved" : "approvals.rejected"), "success");
      onDone();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const o = r.detail;
  return (
    <div>
      <p className="m-0 text-body-s text-dim-2">{t(r.status === "pending" ? "approvals.asked_by" : "approvals.asked_plain", { who: r.requested_by ?? "", ago: rel(r.created_at) })}</p>

      <Block title={t("approvals.what_changes")} className="mt-14">
        {o ? (
          <>
            <Facts
              items={[
                { label: t("approvals.finding"), value: <span className="whitespace-nowrap font-num text-caption">{o.finding_key ? o.finding_key.split(".").slice(0, 2).join(".") : "-"}</span> },
                { label: t("approvals.rule"), value: <span className="whitespace-nowrap font-num text-caption">{o.rule_id ?? "-"}</span> },
              ]}
            />
            <p className="m-0 mt-12 text-caption text-dim-2">{t("approvals.override_note")}</p>
          </>
        ) : (
          <Facts
            items={[
              { label: t("approvals.request"), value: <><b>{r.summary}</b><span className="block text-caption text-dim-2">{t(`approvals.action.${r.action}`)}</span></> },
              { label: t("approvals.after"), value: t(`approvals.after.${r.action}`) },
            ]}
          />
        )}
      </Block>

      {o?.reason ? (
        <Block title={t("approvals.reason")}>
          <p className="m-0 text-body-s">&ldquo;{o.reason}&rdquo;</p>
          <p className="m-0 mt-8 text-caption text-dim-2">{t("approvals.written_by", { who: r.requested_by ?? "", at: when(r.created_at) })}</p>
        </Block>
      ) : null}

      <Block title={t("approvals.why4")}>
        <ol className="m-0 list-none p-0">
          {[
            { key: "req", title: t("approvals.t.requested"), sub: `${r.requested_by}, ${when(r.created_at)}`, now: false, todo: false },
            { key: "wait", title: t("approvals.t.waiting"), sub: r.status === "pending" ? t("approvals.t.waiting_sub") : r.decided_by ? t("approvals.t.decided", { who: r.decided_by, at: when(r.decided_at) }) : t(`approvals.s.${r.status}`), now: r.status === "pending", todo: false },
            { key: "done", title: t("approvals.t.done"), sub: t("approvals.t.done_sub"), now: false, todo: r.status === "pending" },
          ].map((s) => (
            <li key={s.key} className="flex gap-12 pb-12 last:pb-0">
              <span aria-hidden className={`mt-4 h-10 w-10 flex-none rounded-pill border-hair ${s.todo ? "border-dashed border-dim-2" : s.now ? "border-ink bg-bucket-guiltfree" : "border-ink bg-ink"}`} />
              <div className="min-w-0">
                <p className={`m-0 text-body-s ${s.todo ? "text-dim-2" : "font-semibold"}`}>{s.title}</p>
                <p className="m-0 text-caption text-dim-2">{s.sub}</p>
              </div>
            </li>
          ))}
        </ol>
      </Block>

      {r.status === "pending" ? (
        <Block title={t("approvals.your_decision")}>
          {done ? (
            <Callout icon="check" title={t(`approvals.done_${done}`)}>{t("approvals.done_sub")}</Callout>
          ) : self ? (
            <Callout icon="clock" title={t("approvals.self_title")}>
              {t("approvals.self_body")} <span className="font-num">APPROVAL_SELF</span>
            </Callout>
          ) : (
            <div className="flex flex-col gap-12">
              <Callout icon="rules" title={t("approvals.other_ok")}>{t("approvals.other_ok_sub")}</Callout>
              {rejecting ? (
                <Field id={noteId} label={t("approvals.reject_reason")} hint={t("approvals.reject_hint")}>
                  <TextArea id={noteId} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} autoFocus />
                </Field>
              ) : null}
              {err ? <p role="alert" className="m-0 text-caption text-alert">{err}</p> : null}
              {!rejecting ? (
                <>
                  <Button size="block" disabled={busy} onClick={() => decide("approve")}>
                    <Icon name="check" size={16} />
                    {t("approvals.approve_go")}
                  </Button>
                  <Button size="block" variant="ghost" disabled={busy} onClick={() => setRejecting(true)}>{t("approvals.reject_open")}</Button>
                </>
              ) : (
                <div className="flex gap-12">
                  <Button variant="ghost" onClick={() => setRejecting(false)}>{t("common.cancel")}</Button>
                  <Button className="flex-1" disabled={busy || note.trim().length < 10} onClick={() => decide("reject")}>{t("approvals.reject")}</Button>
                </div>
              )}
              <p className="m-0 text-caption text-dim-2">{t("approvals.irreversible")}</p>
            </div>
          )}
        </Block>
      ) : null}
      {r.status !== "pending" && r.note ? (
        <Block title={t("approvals.note_given")}>
          <p className="m-0 text-body-s">{r.note}</p>
        </Block>
      ) : null}
    </div>
  );
}

function Approvals() {
  const { user } = useAuth();
  const refreshCounts = useRefreshCounts();
  const u = useUrlState({ status: "pending", type: "", by: "" });
  const status = u.get("status");
  const type = u.get("type");
  const by = u.get("by");
  const open = u.get("open");
  const { data, error, loading, reload } = useApi<ApprovalRow[]>(`/api/admin/approvals?status=${status}`);
  const counts = useApi<ApprovalRow[]>("/api/admin/approvals?status=pending");
  const [now] = useState(() => Date.now());
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const rows = useMemo(
    () =>
      (data ?? [])
        .filter((r) => (!type || r.action === type) && (!by || (by === "me" ? r.requested_by_id === user?.id : r.requested_by_id !== user?.id)))
        // The queue reads in two groups: what this admin can decide now (oldest first), then what waits for another admin.
        .sort((p, q) => Number(p.requested_by_id === user?.id) - Number(q.requested_by_id === user?.id) || +new Date(p.created_at) - +new Date(q.created_at)),
    [data, type, by, user]
  );
  const sel = (data ?? []).find((r) => r.id === open) ?? null;
  const oldest = useMemo(
    () => (counts.data ?? []).filter((r) => r.requested_by_id !== user?.id).sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))[0],
    [counts.data, user]
  );
  // `?open=oldest` (from the overview and the palette) resolves to the oldest request someone else asked for.
  useEffect(() => {
    if (open === "oldest" && counts.data) u.set({ open: oldest?.id ?? null });
  }, [open, oldest, counts.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const types = Array.from(new Set((data ?? []).map((r) => r.action)));
  const done = () => {
    reload();
    counts.reload();
    refreshCounts();
  };

  const columns = useMemo<DataTableColumn<ApprovalRow>[]>(
    () => [
      { id: "id", header: t("approvals.id"), accessorFn: (r) => apId(r.id), cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption">{apId(row.original.id)}</span>, meta: { hideBelow: "md", priority: 2, label: t("approvals.id") } },
      {
        id: "what", header: t("approvals.what"), accessorFn: (r) => r.action, enableHiding: false,
        cell: ({ row }) => (
          <span className="block min-w-0">
            <b className="block truncate font-semibold">{t(`approvals.action.${row.original.action}`)}</b>
            <span className="block truncate text-caption text-dim-2">{row.original.summary}</span>
          </span>
        ),
        meta: { grow: true, priority: 1, label: t("approvals.what") },
      },
      {
        id: "by", header: t("approvals.requested"), accessorFn: (r) => r.requested_by ?? "",
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-8">
            <Avatar name={row.original.requested_by ?? "?"} size={24} />
            <span className="font-semibold">{row.original.requested_by}{row.original.requested_by_id === user?.id ? ` ${t("approvals.you")}` : ""}</span>
          </span>
        ),
        meta: { hideBelow: "xl", label: t("approvals.requested") },
      },
      { id: "asked", header: t("approvals.asked"), accessorFn: (r) => r.created_at, cell: ({ row }) => rel(row.original.created_at), meta: { priority: 2, label: t("approvals.asked") } },
      {
        id: "expires", header: t("approvals.col_expires"), enableSorting: false,
        cell: ({ row }) => {
          const r = row.original;
          if (r.status !== "pending") return <span className="text-dim-2">{r.decided_by ? t("approvals.t.decided", { who: r.decided_by, at: when(r.decided_at) }) : "-"}</span>;
          return +new Date(r.expires_at) - now < SOON ? <Chip tone="check" icon="clock">{rel(r.expires_at)}</Chip> : rel(r.expires_at);
        },
        meta: { hideBelow: "lg", priority: 2, label: t("approvals.col_expires") },
      },
      {
        id: "act", header: t("approvals.decision"), enableSorting: false, enableHiding: false,
        cell: ({ row }) => {
          const r = row.original;
          if (r.status !== "pending") return <Status s={r.status} label={t(`approvals.s.${r.status}`)} />;
          return r.requested_by_id === user?.id ? (
            <span className="inline-flex items-center gap-6 text-caption text-dim-2"><Icon name="clock" size={14} />{t("approvals.other_admin")}</span>
          ) : (
            <Button size="sm" onClick={() => u.set({ open: r.id })}>{t("approvals.review")}</Button>
          );
        },
        meta: { align: "right", priority: 1 },
      },
    ],
    [user, now] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <>
      <TitleBar
        title={t("approvals.title")}
        meta={t("approvals.sub")}
        actions={
          <Button disabled={!oldest} onClick={() => u.set({ status: "pending", open: oldest?.id ?? null })}>{t("approvals.review_oldest")}</Button>
        }
      />
      <FilterBar
        slotRef={setSlot}
        tabs={<Tabs label={t("approvals.filter")} value={status} onChange={(s) => u.set({ status: s, open: null })} tabs={TABS.map((s) => ({ id: s, label: t(`approvals.s.${s}`), count: s === "pending" ? counts.data?.length : undefined }))} />}
        activeFilters={(type ? 1 : 0) + (by ? 1 : 0)}
        onReset={() => u.set({ type: null, by: null })}
        filters={
          <>
            <FilterField label={t("approvals.all_types")}>
              <Select aria-label={t("approvals.all_types")} className="py-8 text-body-s" value={type} onChange={(e) => u.set({ type: e.target.value })}>
                <option value="">{t("approvals.all_types")}</option>
                {types.map((a) => <option key={a} value={a}>{t(`approvals.action.${a}`)}</option>)}
              </Select>
            </FilterField>
            <FilterField label={t("approvals.requested")}>
              <Select aria-label={t("approvals.anyone")} className="py-8 text-body-s" value={by} onChange={(e) => u.set({ by: e.target.value })}>
                <option value="">{t("approvals.anyone")}</option>
                <option value="me">{t("approvals.by_me")}</option>
                <option value="other">{t("approvals.by_others")}</option>
              </Select>
            </FilterField>
          </>
        }
      />
      {error ? (
        <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
      ) : (
        <Panel>
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(r) => r.id}
            label={t("approvals.title")}
            loading={loading && !data}
            columnMenu
            columnMenuTarget={slot}
            densityStorageKey="approvals"
            onRowClick={(r) => u.set({ open: r.id })}
            shortcuts={{ group: t("approvals.title"), primary: true, actions: [{ keys: "o", description: t("table.open_row"), run: (r) => u.set({ open: r.id }) }] }}
            emptyState={
              <div className="flex items-center gap-18">
                {status === "pending" && !type && !by ? <Mascot state="done" size={80} /> : null}
                <EmptyState title={t(status === "pending" ? "approvals.empty" : "approvals.empty_other")} body={t("approvals.empty_hint")} />
              </div>
            }
          />
          {data ? <p className="m-0 mt-14 flex items-center gap-8 border-t border-rule pt-12 font-sans text-caption text-dim-2"><Icon name="info" size={13} />{t("approvals.foot")}</p> : null}
        </Panel>
      )}
      <Callout className="mt-22" icon="rules" title={t("approvals.what_needs")}>{t("approvals.what_needs_body")}</Callout>
      <Drawer
        open={!!sel}
        onClose={() => u.set({ open: null })}
        title={sel ? t(`approvals.action.${sel.action}`) : ""}
        chips={sel ? <><span className="whitespace-nowrap font-num text-caption text-dim-2">{apId(sel.id)}</span><Status s={sel.status} label={t(`approvals.s.${sel.status}`)} />{sel.status === "pending" ? <Chip tone="check" icon="clock">{t("approvals.expires_in", { v: rel(sel.expires_at) })}</Chip> : null}</> : null}
      >
        {sel ? <Detail key={sel.id} r={sel} me={user?.id} onDone={done} /> : null}
      </Drawer>
    </>
  );
}

export default function ApprovalsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Approvals />
    </Suspense>
  );
}
