"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Dept, Staff } from "@/lib/types";
import { Badge, Button, Dialog, Empty, ErrorNote, Field, inputBase, inputCls, Loading, PageHeader, Table, Td, useToast } from "@/components/ui";
import { errText, t } from "@/i18n";

const LANGS = ["en", "hi", "ml", "ta", "te", "kn", "bn", "mr"];

function StaffList() {
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const qs = new URLSearchParams({ limit: "25", offset: String(offset), ...(q ? { q } : {}), ...(role ? { role } : {}), ...(status ? { status } : {}) });
  const list = useApi<Staff[]>(`/api/admin/staff?${qs}`);
  const depts = useApi<Dept[]>("/api/admin/departments");
  const [open, setOpen] = useState(false);
  useEffect(() => { if (params.get("new")) setOpen(true); }, [params]);
  const total = Number(list.meta.total ?? 0);
  return (
    <>
      <PageHeader title={t("staff.title")} sub={t("staff.sub")} action={<Button onClick={() => setOpen(true)}>{t("staff.add")}</Button>} />
      <div className="mb-3 flex flex-wrap gap-2">
        <input aria-label={t("common.search")} placeholder={t("staff.search")} className={`${inputBase} w-full max-w-xs`} value={q} onChange={(e) => { setQ(e.target.value); setOffset(0); }} />
        <select aria-label={t("staff.role")} className={`${inputBase} w-40`} value={role} onChange={(e) => { setRole(e.target.value); setOffset(0); }}><option value="">{t("staff.all_roles")}</option>{["doctor", "frontdesk", "admin"].map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select>
        <select aria-label={t("common.status")} className={`${inputBase} w-40`} value={status} onChange={(e) => { setStatus(e.target.value); setOffset(0); }}><option value="">{t("staff.any_status")}</option><option value="active">{t("staff.active")}</option><option value="disabled">{t("staff.disabled")}</option></select>
      </div>
      {list.error ? <ErrorNote message={errText(list.error)} onRetry={list.reload} retryLabel={t("common.retry")} /> : !list.data ? <Loading /> : list.data.length === 0 ? <Empty title={t("staff.empty")} hint={t("staff.empty_hint")} /> : (
        <Table caption={t("staff.title")} head={[t("staff.name"), t("staff.role"), t("staff.department"), t("staff.registration"), t("common.status")]}>
          {list.data.map((s) => (
            <tr key={s.id} className="hover:bg-brand-50">
              <Td><Link href={`/staff/${s.id}`} className="font-medium underline-offset-2 hover:underline">{s.name ?? s.identifier}</Link><p className="text-xs text-muted">{s.identifier}</p></Td>
              <Td>{t(`role.${s.role}`)}</Td><Td>{s.profile.department ?? "-"}{s.profile.specialty ? <p className="text-xs text-muted">{s.profile.specialty}</p> : null}</Td>
              <Td className="font-mono text-xs">{s.profile.registration_no ?? "-"}</Td>
              <Td>{s.disabled ? <Badge tone="danger">{t("staff.disabled")}</Badge> : <Badge tone="ok">{t("staff.active")}</Badge>}{s.role === "admin" && !s.mfa_enrolled && <Badge tone="warn">{t("staff.no_mfa")}</Badge>}</Td>
            </tr>))}
        </Table>)}
      {total > 25 && <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{t("common.range", { from: offset + 1, to: Math.min(offset + 25, total), total })}</span>
        <div className="flex gap-2"><Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 25))}>{t("common.prev")}</Button><Button size="sm" variant="outline" disabled={offset + 25 >= total} onClick={() => setOffset(offset + 25)}>{t("common.next")}</Button></div></div>}
      <AddStaff open={open} onClose={() => setOpen(false)} depts={depts.data ?? []} done={() => { setOpen(false); list.reload(); }} />
    </>
  );
}

function AddStaff({ open, onClose, depts, done }: { open: boolean; onClose: () => void; depts: Dept[]; done: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ identifier: "", name: "", role: "doctor", language: "en", registration_no: "", specialty: "", department_id: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <Dialog open={open} onClose={onClose} title={t("staff.add")}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        try {
          const r = await api<{ approval?: { summary: string } }>("/api/admin/staff", { body: { identifier: f.identifier, name: f.name, role: f.role, preferred_language: f.language, profile: { registration_no: f.registration_no || null, specialty: f.specialty || null, department_id: f.department_id || null, languages: [f.language] } } });
          toast(r.data.approval ? t("staff.needs_approval") : t("staff.created")); setF({ ...f, identifier: "", name: "", registration_no: "" }); done();
        } catch (x) { setError(errText(x)); } finally { setBusy(false); }
      }}>
        <Field label={t("staff.name")}>{(id) => <input id={id} className={inputCls} value={f.name} onChange={(e) => set("name", e.target.value)} required minLength={2} />}</Field>
        <Field label={t("login.identifier")} hint={t("staff.identifier_hint")}>{(id) => <input id={id} className={inputCls} value={f.identifier} onChange={(e) => set("identifier", e.target.value)} required />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("staff.role")}>{(id) => <select id={id} className={inputCls} value={f.role} onChange={(e) => set("role", e.target.value)}>{["doctor", "frontdesk", "admin"].map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select>}</Field>
          <Field label={t("staff.language")}>{(id) => <select id={id} className={inputCls} value={f.language} onChange={(e) => set("language", e.target.value)}>{LANGS.map((l) => <option key={l} value={l}>{l}</option>)}</select>}</Field>
        </div>
        {f.role === "doctor" && (<>
          <Field label={t("staff.registration")} hint={t("staff.registration_hint")}>{(id) => <input id={id} className={inputCls} value={f.registration_no} onChange={(e) => set("registration_no", e.target.value)} required />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("staff.specialty")}>{(id) => <input id={id} className={inputCls} value={f.specialty} onChange={(e) => set("specialty", e.target.value)} />}</Field>
            <Field label={t("staff.department")}>{(id) => <select id={id} className={inputCls} value={f.department_id} onChange={(e) => set("department_id", e.target.value)}><option value="">-</option>{depts.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}</Field>
          </div></>)}
        {f.role === "admin" && <p className="rounded-lg bg-warn-bg px-3 py-2 text-xs text-warn">{t("staff.admin_note")}</p>}
        {error && <ErrorNote message={error} />}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" disabled={busy}>{f.role === "admin" ? t("staff.request") : t("staff.create")}</Button></div>
      </form>
    </Dialog>
  );
}

export default function StaffPage() { return <Suspense fallback={<Loading />}><StaffList /></Suspense>; }
