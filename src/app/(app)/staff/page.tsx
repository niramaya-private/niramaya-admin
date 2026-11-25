"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { Dept, Staff } from "@/lib/types";
import { Avatar, Button, Chip, Drawer, Empty, ErrorNote, Field, Icon, Loading, Notice, PageHeader, Pager, Row, Seg, SkeletonRows, Status, Table, Td, useToast } from "@/components/ui";
import { errText, t } from "@/i18n";

const LANGS = ["en", "hi", "ml", "ta", "te", "kn", "bn", "mr"];
const PAGE = 25;
const VIEWS = [{ id: "all", patch: { role: "", status: "" } }, { id: "doctors", patch: { role: "doctor", status: "" } }, { id: "admins", patch: { role: "admin", status: "" } }, { id: "disabled", patch: { role: "", status: "disabled" } }];

function StaffList() {
  const router = useRouter();
  const u = useUrlState();
  const role = u.get("role"), status = u.get("status"), q = u.get("q"), dept = u.get("dept"), offset = Number(u.get("offset") || 0);
  const [search, setSearch] = useState(q);
  const toast = useToast();
  const qs = new URLSearchParams({ limit: String(PAGE), offset: String(offset), ...(q ? { q } : {}), ...(role ? { role } : {}), ...(status ? { status } : {}) });
  const list = useApi<Staff[]>(`/api/admin/staff?${qs}`);
  const depts = useApi<Dept[]>("/api/admin/departments");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  useEffect(() => { if (u.get("new")) { setOpen(true); u.set({ new: null }); } }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const h = setTimeout(() => { if (search !== q) u.set({ q: search, offset: null }); }, 350); return () => clearTimeout(h); }, [search]);  // eslint-disable-line react-hooks/exhaustive-deps
  const total = Number(list.meta.total ?? 0);
  const rows = (list.data ?? []).filter((s) => !dept || s.profile.department_id === dept);
  const view = VIEWS.find((v) => Object.entries(v.patch).every(([k, val]) => u.get(k) === val))?.id ?? "";
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const bulk = async (kind: "signout" | "deactivate") => {
    setBulkBusy(true); let ok = 0, asked = 0, failed = 0;
    for (const id of picked) {
      try { const r = await api<{ approval?: unknown }>(`/api/admin/staff/${id}/${kind === "signout" ? "sign-out-everywhere" : "deactivate"}`, { body: {} }); if (r.data?.approval) asked++; else ok++; } catch { failed++; }
    }
    setBulkBusy(false); setPicked(new Set()); toast(t("staff.bulk_done", { ok, asked, failed }), failed ? "danger" : "ok"); list.reload();
  };
  return (
    <>
      <PageHeader title={t("staff.title")} sub={t("staff.sub")} action={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>{t("staff.add")}</Button>} />
      <div className="views"><span>{t("audit.saved_views")}</span>{VIEWS.map((v) => <button key={v.id} className="view" aria-current={view === v.id} onClick={() => u.set({ ...v.patch, offset: null })}>{t(`staff.view.${v.id}`)}</button>)}</div>
      <div className="filters">
        <input className="input" aria-label={t("common.search")} placeholder={t("staff.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" aria-label={t("staff.role")} value={role} onChange={(e) => u.set({ role: e.target.value, offset: null })}><option value="">{t("staff.all_roles")}</option>{["doctor", "frontdesk", "admin"].map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select>
        <select className="select" aria-label={t("common.status")} value={status} onChange={(e) => u.set({ status: e.target.value, offset: null })}><option value="">{t("staff.any_status")}</option><option value="active">{t("staff.active")}</option><option value="disabled">{t("staff.disabled")}</option></select>
        <select className="select" aria-label={t("staff.department")} value={dept} onChange={(e) => u.set({ dept: e.target.value })}><option value="">{t("staff.any_dept")}</option>{(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      </div>
      <div className="urlline"><Icon name="link" size={13} /><span>staff{u.hint()}</span></div>
      {picked.size > 0 && <div className="bulk" role="region" aria-label={t("staff.bulk")}><b>{t("staff.n_selected", { n: picked.size })}</b>
        <Button size="sm" disabled={bulkBusy} onClick={() => bulk("signout")}>{t("staff.signout_all")}</Button><Button size="sm" disabled={bulkBusy} onClick={() => bulk("deactivate")}>{t("staff.deactivate")}</Button>
        <span style={{ opacity: 0.8 }}>{t("staff.bulk_note")}</span><Button size="sm" variant="ghost" className="right" onClick={() => setPicked(new Set())}>{t("common.cancel")}</Button></div>}
      {list.error ? <ErrorNote message={errText(list.error)} onRetry={list.reload} /> : (
        <Table caption={t("staff.title")} head={[{ label: "", cls: "sel" }, t("staff.name"), t("staff.role"), t("staff.department"), t("staff.registration"), t("staff.authenticator"), t("common.status")]}
          footer={list.data ? <Pager offset={offset} page={PAGE} total={total} onPage={(o) => u.set({ offset: String(o) })} note={t("staff.foot")} /> : undefined}>
          {!list.data ? <SkeletonRows cols={7} /> : rows.length === 0 ? <tr><td colSpan={7}><Empty title={t("staff.empty")} hint={t("staff.empty_hint")} action={<Button icon="plus" onClick={() => setOpen(true)}>{t("staff.add")}</Button>} /></td></tr> :
            rows.map((s) => (
              <Row key={s.id} selected={picked.has(s.id)} onSelect={() => toggle(s.id)} onOpen={() => { router.push(`/staff/${s.id}`); }}>
                <Td className="sel"><input type="checkbox" aria-label={t("staff.select", { name: s.name ?? s.identifier })} checked={picked.has(s.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(s.id)} /></Td>
                <Td><div className="who"><Avatar name={s.name ?? s.identifier} /><span><Link href={`/staff/${s.id}`} onClick={(e) => e.stopPropagation()}><b>{s.name ?? s.identifier}</b></Link><small>{s.identifier}</small></span></div></Td>
                <Td>{t(`role.${s.role}`)}</Td><Td>{s.profile.department ?? "-"}</Td><Td className="mono">{s.profile.registration_no ?? "-"}</Td>
                <Td>{s.role === "admin" ? (s.mfa_enrolled ? <Chip tone="on" icon="key">{t("staff.mfa_on")}</Chip> : <Chip tone="check" icon="key">{t("staff.no_mfa")}</Chip>) : <span className="muted">-</span>}</Td>
                <Td>{s.disabled ? <Status s="deactivated" label={t("staff.disabled")} /> : <Status s="active" label={t("staff.active")} />}</Td>
              </Row>))}
        </Table>)}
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
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const r = await api<{ approval?: { summary: string } }>("/api/admin/staff", { body: { identifier: f.identifier, name: f.name, role: f.role, preferred_language: f.language, profile: { registration_no: f.registration_no || null, specialty: f.specialty || null, department_id: f.department_id || null, languages: [f.language] } } });
      toast(r.data.approval ? t("staff.needs_approval") : t("staff.created")); setF({ ...f, identifier: "", name: "", registration_no: "" }); done();
    } catch (x) { setError(errText(x)); } finally { setBusy(false); }
  };
  const regMissing = f.role === "doctor" && !f.registration_no.trim();
  return (
    <Drawer open={open} onClose={onClose} title={t("staff.add")}
      footer={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" className="right" disabled={busy || f.name.trim().length < 2 || !f.identifier.trim() || regMissing} onClick={submit}>{f.role === "admin" ? t("staff.request") : t("staff.create")}</Button></>}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); }}>
        <div className="field"><span className="lbl">{t("staff.role")}</span><Seg label={t("staff.role")} value={f.role} onChange={(v) => set("role", v)} options={["doctor", "frontdesk", "admin"].map((r) => ({ id: r, label: t(`role.${r}`) }))} /></div>
        <Field label={t("staff.name")}>{(id) => <input id={id} className="input" value={f.name} onChange={(e) => set("name", e.target.value)} required minLength={2} />}</Field>
        <Field label={t("login.identifier")} hint={t("staff.identifier_hint")}>{(id) => <input id={id} className="input" value={f.identifier} onChange={(e) => set("identifier", e.target.value)} required />}</Field>
        <Field label={t("staff.language")}>{(id) => <select id={id} className="select" value={f.language} onChange={(e) => set("language", e.target.value)}>{LANGS.map((l) => <option key={l} value={l}>{l}</option>)}</select>}</Field>
        {f.role === "doctor" && (<>
          <Field label={t("staff.registration")} hint={t("staff.registration_hint")} error={regMissing && f.name ? t("staff.registration_need") : null}>{(id) => <input id={id} className="input mono" value={f.registration_no} onChange={(e) => set("registration_no", e.target.value)} required />}</Field>
          <Field label={t("staff.specialty")}>{(id) => <input id={id} className="input" value={f.specialty} onChange={(e) => set("specialty", e.target.value)} />}</Field>
          <Field label={t("staff.department")}>{(id) => <select id={id} className="select" value={f.department_id} onChange={(e) => set("department_id", e.target.value)}><option value="">-</option>{depts.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}</Field></>)}
        {f.role === "admin" && <Notice tone="check" icon="shield">{t("staff.admin_note")}</Notice>}
        {error && <ErrorNote message={error} />}
      </form>
    </Drawer>
  );
}

export default function StaffPage() { return <Suspense fallback={<Loading />}><StaffList /></Suspense>; }
