"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useId, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { Dept, Staff } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { EmptyState, Notice, Panel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Avatar, Chip, Status } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { Field, Segmented, Select } from "@/components/app/form";
import { FilterBar, FilterField, Pager, Tabs } from "@/components/app/controls";
import { Drawer } from "@/components/app/drawer";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { useToast } from "@/components/ui/Toast";
import { errText, t } from "@/i18n";

const LANGS = ["en", "hi", "ml", "ta", "te", "kn", "bn", "mr"];
const PAGE = 25;
const VIEWS = [
  { id: "all", patch: { role: "", status: "" } },
  { id: "doctors", patch: { role: "doctor", status: "" } },
  { id: "admins", patch: { role: "admin", status: "" } },
  { id: "disabled", patch: { role: "", status: "disabled" } },
];

function StaffList() {
  const router = useRouter();
  const u = useUrlState();
  const role = u.get("role");
  const status = u.get("status");
  const q = u.get("q");
  const dept = u.get("dept");
  const offset = Number(u.get("offset") || 0);
  const [search, setSearch] = useState(q);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const { showToast } = useToast();
  const qs = new URLSearchParams({ limit: String(PAGE), offset: String(offset), ...(q ? { q } : {}), ...(role ? { role } : {}), ...(status ? { status } : {}) });
  const list = useApi<Staff[]>(`/api/admin/staff?${qs}`);
  const depts = useApi<Dept[]>("/api/admin/departments");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  useEffect(() => {
    if (u.get("new")) {
      setOpen(true);
      u.set({ new: null });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = setTimeout(() => {
      if (search !== q) u.set({ q: search, offset: null });
    }, 350);
    return () => clearTimeout(h);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = Number(list.meta.total ?? 0);
  const rows = useMemo(() => (list.data ?? []).filter((s) => !dept || s.profile.department_id === dept), [list.data, dept]);
  const view = VIEWS.find((v) => Object.entries(v.patch).every(([k, val]) => u.get(k) === val))?.id ?? "";
  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const bulk = async (kind: "signout" | "deactivate") => {
    setBulkBusy(true);
    let ok = 0;
    let asked = 0;
    let failed = 0;
    for (const id of Array.from(picked)) {
      try {
        const r = await api<{ approval?: unknown }>(`/api/admin/staff/${id}/${kind === "signout" ? "sign-out-everywhere" : "deactivate"}`, { body: {} });
        if (r.data?.approval) asked++;
        else ok++;
      } catch {
        failed++;
      }
    }
    setBulkBusy(false);
    setPicked(new Set());
    showToast(t("staff.bulk_done", { ok, asked, failed }), failed ? "error" : "success");
    list.reload();
  };

  const columns = useMemo<DataTableColumn<Staff>[]>(
    () => [
      {
        id: "sel", header: "", enableSorting: false, enableHiding: false,
        cell: ({ row }) => (
          <label className="tap inline-flex">
            <input type="checkbox" aria-label={t("staff.select", { name: row.original.name ?? row.original.identifier })} checked={picked.has(row.original.id)} onChange={() => toggle(row.original.id)} className="h-[18px] w-[18px] accent-ink" />
          </label>
        ),
        meta: { label: t("staff.select_col") },
      },
      {
        id: "name", header: t("staff.name"), accessorFn: (s) => s.name ?? s.identifier, enableHiding: false,
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-10">
            <Avatar name={row.original.name ?? row.original.identifier} />
            <span className="min-w-0">
              <Link href={`/staff/${row.original.id}`} className="block font-semibold text-ink no-underline hover:underline">{row.original.name ?? row.original.identifier}</Link>
              <span className="block text-caption text-dim-2">{row.original.identifier}</span>
            </span>
          </span>
        ),
        meta: { grow: true, priority: 1, label: t("staff.name") },
      },
      { id: "role", header: t("staff.role"), accessorFn: (s) => s.role, cell: ({ row }) => t(`role.${row.original.role}`), meta: { priority: 2, label: t("staff.role") } },
      { id: "dept", header: t("staff.department"), accessorFn: (s) => s.profile.department ?? "", cell: ({ row }) => row.original.profile.department ?? "-", meta: { hideBelow: "xl", label: t("staff.department") } },
      { id: "reg", header: t("staff.registration"), enableSorting: false, cell: ({ row }) => <span className="whitespace-nowrap font-num text-caption">{row.original.profile.registration_no ?? "-"}</span>, meta: { hideBelow: "xl", label: t("staff.registration") } },
      {
        id: "mfa", header: t("staff.authenticator"), enableSorting: false,
        cell: ({ row }) => (row.original.role === "admin" ? (row.original.mfa_enrolled ? <Chip tone="on" icon="key">{t("staff.mfa_on")}</Chip> : <Chip tone="check" icon="key">{t("staff.no_mfa")}</Chip>) : <span className="text-dim-2">-</span>),
        meta: { hideBelow: "xl", label: t("staff.authenticator") },
      },
      { id: "status", header: t("common.status"), accessorFn: (s) => s.disabled, cell: ({ row }) => (row.original.disabled ? <Status s="deactivated" label={t("staff.disabled")} /> : <Status s="active" label={t("staff.active")} />), meta: { align: "right", priority: 1, label: t("common.status") } },
    ],
    [picked] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <>
      <TitleBar title={t("staff.title")} meta={t("staff.sub")} actions={<Button onClick={() => setOpen(true)}><Icon name="plus" size={15} />{t("staff.add")}</Button>} />
      <FilterBar
        slotRef={setSlot}
        tabs={<Tabs label={t("audit.saved_views")} value={view} onChange={(id) => { const v = VIEWS.find((x) => x.id === id); if (v) u.set({ ...v.patch, offset: null }); }} tabs={VIEWS.map((v) => ({ id: v.id, label: t(`staff.view.${v.id}`) }))} />}
        search={{ value: search, onChange: setSearch, placeholder: t("staff.search"), label: t("common.search") }}
        activeFilters={(role ? 1 : 0) + (status ? 1 : 0) + (dept ? 1 : 0)}
        onReset={() => u.set({ role: null, status: null, dept: null, offset: null })}
        filters={
          <>
            <FilterField label={t("staff.role")}>
              <Select aria-label={t("staff.role")} className="py-8 text-body-s" value={role} onChange={(e) => u.set({ role: e.target.value, offset: null })}>
                <option value="">{t("staff.all_roles")}</option>
                {["doctor", "frontdesk", "admin"].map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
              </Select>
            </FilterField>
            <FilterField label={t("common.status")}>
              <Select aria-label={t("common.status")} className="py-8 text-body-s" value={status} onChange={(e) => u.set({ status: e.target.value, offset: null })}>
                <option value="">{t("staff.any_status")}</option>
                <option value="active">{t("staff.active")}</option>
                <option value="disabled">{t("staff.disabled")}</option>
              </Select>
            </FilterField>
            <FilterField label={t("staff.department")}>
              <Select aria-label={t("staff.department")} className="py-8 text-body-s" value={dept} onChange={(e) => u.set({ dept: e.target.value })}>
                <option value="">{t("staff.any_dept")}</option>
                {(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </FilterField>
          </>
        }
      />
      {picked.size > 0 ? (
        <div role="region" aria-label={t("staff.bulk")} className="mb-18 flex flex-wrap items-center gap-x-14 gap-y-8 rounded-panel border-hair border-ink bg-ink px-24 py-14 text-bg">
          <b className="font-semibold">{t("staff.n_selected", { n: picked.size })}</b>
          <Button size="sm" variant="ghost" busy={bulkBusy} onClick={() => bulk("signout")}>{t("staff.signout_all")}</Button>
          <Button size="sm" variant="ghost" busy={bulkBusy} onClick={() => bulk("deactivate")}>{t("staff.deactivate")}</Button>
          <span className="min-w-0 flex-1 text-caption text-rail-dim">{t("staff.bulk_note")}</span>
          <Button size="sm" variant="bare" className="text-bg hover:text-bg" onClick={() => setPicked(new Set())}>{t("common.cancel")}</Button>
        </div>
      ) : null}
      {list.error ? (
        <Notice title={errText(list.error)} body={t("common.nothing_lost")} onRetry={list.reload} />
      ) : (
        <Panel>
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(s) => s.id}
            label={t("staff.title")}
            loading={list.loading}
            columnMenu
            columnMenuTarget={slot}
            densityStorageKey="staff"
            onRowClick={(s) => router.push(`/staff/${s.id}`)}
            rowClassName={(s) => (picked.has(s.id) ? "bg-ink-wash" : undefined)}
            shortcuts={{
              group: t("staff.title"),
              primary: true,
              actions: [
                { keys: "o", description: t("table.open_row"), run: (s) => router.push(`/staff/${s.id}`) },
                { keys: "x", description: t("staff.select_row"), run: (s) => toggle(s.id) },
              ],
            }}
            emptyState={<EmptyState title={t("staff.empty")} body={t("staff.empty_hint")} action={<Button variant="ghost" onClick={() => setOpen(true)}><Icon name="plus" size={15} />{t("staff.add")}</Button>} />}
          />
          {list.data ? <Pager offset={offset} page={PAGE} total={total} onPage={(o) => u.set({ offset: String(o) })} note={t("staff.foot")} /> : null}
        </Panel>
      )}
      <AddStaff open={open} onClose={() => setOpen(false)} depts={depts.data ?? []} done={() => { setOpen(false); list.reload(); }} />
    </>
  );
}

function AddStaff({ open, onClose, depts, done }: { open: boolean; onClose: () => void; depts: Dept[]; done: () => void }) {
  const { showToast } = useToast();
  const id = useId();
  const [f, setF] = useState({ identifier: "", name: "", role: "doctor", language: "en", registration_no: "", specialty: "", department_id: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ approval?: { summary: string } }>("/api/admin/staff", {
        body: { identifier: f.identifier, name: f.name, role: f.role, preferred_language: f.language, profile: { registration_no: f.registration_no || null, specialty: f.specialty || null, department_id: f.department_id || null, languages: [f.language] } },
      });
      showToast(r.data.approval ? t("staff.needs_approval") : t("staff.created"), "success");
      setF({ ...f, identifier: "", name: "", registration_no: "" });
      done();
    } catch (x) {
      setError(errText(x));
    } finally {
      setBusy(false);
    }
  };
  const regMissing = f.role === "doctor" && !f.registration_no.trim();
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={t("staff.add")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t("common.cancel")}</Button>
          <Button busy={busy} disabled={f.name.trim().length < 2 || !f.identifier.trim() || regMissing} onClick={submit}>{f.role === "admin" ? t("staff.request") : t("staff.create")}</Button>
        </>
      }
    >
      <form className="flex flex-col gap-18" onSubmit={(e) => e.preventDefault()}>
        <div className="flex flex-col gap-8">
          <span className="text-body-s font-medium">{t("staff.role")}</span>
          <Segmented name={`${id}-role`} ariaLabel={t("staff.role")} value={f.role} onChange={(v) => set("role", v)} options={["doctor", "frontdesk", "admin"].map((r) => ({ value: r, label: t(`role.${r}`) }))} />
        </div>
        <Field id={`${id}-name`} label={t("staff.name")}><Input id={`${id}-name`} value={f.name} onChange={(e) => set("name", e.target.value)} required minLength={2} /></Field>
        <Field id={`${id}-ident`} label={t("login.identifier")} helper={t("staff.identifier_hint")}><Input id={`${id}-ident`} value={f.identifier} onChange={(e) => set("identifier", e.target.value)} required /></Field>
        <Field id={`${id}-lang`} label={t("staff.language")}>
          <Select id={`${id}-lang`} value={f.language} onChange={(e) => set("language", e.target.value)}>{LANGS.map((l) => <option key={l} value={l}>{l}</option>)}</Select>
        </Field>
        {f.role === "doctor" ? (
          <>
            <Field id={`${id}-reg`} label={t("staff.registration")} helper={regMissing && f.name ? t("staff.registration_need") : t("staff.registration_hint")}>
              <Input id={`${id}-reg`} className="font-num" value={f.registration_no} onChange={(e) => set("registration_no", e.target.value)} required />
            </Field>
            <Field id={`${id}-spec`} label={t("staff.specialty")}><Input id={`${id}-spec`} value={f.specialty} onChange={(e) => set("specialty", e.target.value)} /></Field>
            <Field id={`${id}-dept`} label={t("staff.department")}>
              <Select id={`${id}-dept`} value={f.department_id} onChange={(e) => set("department_id", e.target.value)}>
                <option value="">-</option>
                {depts.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
          </>
        ) : null}
        {f.role === "admin" ? <Callout icon="rules">{t("staff.admin_note")}</Callout> : null}
        {error ? <Notice title={error} /> : null}
      </form>
    </Drawer>
  );
}

export default function StaffPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <StaffList />
    </Suspense>
  );
}
