"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/components/Auth";
import type { Dept, Leave, Staff, Window } from "@/lib/types";
import { Badge, Button, Card, Dialog, ErrorNote, Field, inputBase, inputCls, Loading, PageHeader, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export default function StaffDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const s = useApi<Staff>(`/api/admin/staff/${id}`);
  const depts = useApi<Dept[]>("/api/admin/departments");
  const sched = useApi<{ windows: Window[]; uses_clinic_hours: boolean; leaves: Leave[] }>(s.data?.role === "doctor" ? `/api/admin/staff/${id}/schedule` : null);
  const [edit, setEdit] = useState({ name: "", specialty: "", registration_no: "", department_id: "", phone: "" });
  const [windows, setWindows] = useState<Window[]>([]);
  const [leave, setLeave] = useState({ starts_on: "", ends_on: "", reason: "" });
  const [confirm, setConfirm] = useState<null | "deactivate" | "reset" | "signout">(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (s.data) setEdit({ name: s.data.name ?? "", specialty: s.data.profile.specialty ?? "", registration_no: s.data.profile.registration_no ?? "", department_id: s.data.profile.department_id ?? "", phone: s.data.profile.phone ?? "" }); }, [s.data]);
  useEffect(() => { if (sched.data) setWindows(sched.data.windows); }, [sched.data]);

  const act = async (label: string, fn: () => Promise<unknown>, after?: () => void) => {
    setError(null);
    try { await fn(); toast(label); after?.(); } catch (e) { setError(errText(e)); toast(errText(e), "danger"); }
  };
  if (s.error) return <ErrorNote message={errText(s.error)} onRetry={s.reload} retryLabel={t("common.retry")} />;
  if (!s.data) return <Loading />;
  const u = s.data, self = u.id === user?.id;
  const setW = (i: number, p: Partial<Window>) => setWindows((w) => w.map((x, j) => (j === i ? { ...x, ...p } : x)));

  return (
    <>
      <Link href="/staff" className="text-sm text-muted underline">{t("staff.back")}</Link>
      <PageHeader title={u.name ?? u.identifier} sub={`${t(`role.${u.role}`)} · ${u.identifier}`} action={<div className="flex gap-2">{u.disabled ? <Badge tone="danger">{t("staff.disabled")}</Badge> : <Badge tone="ok">{t("staff.active")}</Badge>}{u.role === "admin" && <Badge tone={u.mfa_enrolled ? "ok" : "warn"}>{u.mfa_enrolled ? t("staff.mfa_on") : t("staff.no_mfa")}</Badge>}</div>} />
      {error && <div className="mb-4"><ErrorNote message={error} /></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("staff.profile")}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act(t("common.saved"), async () => {
            await api(`/api/admin/staff/${id}`, { method: "PATCH", body: { name: edit.name, profile: { registration_no: edit.registration_no || null, specialty: edit.specialty || null, department_id: edit.department_id || null, languages: u.profile.languages, phone: edit.phone || null } } }); await s.reload(); }); }}>
            <Field label={t("staff.name")}>{(i) => <input id={i} className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} minLength={2} required />}</Field>
            {u.role === "doctor" && (<>
              <Field label={t("staff.registration")}>{(i) => <input id={i} className={inputCls} value={edit.registration_no} onChange={(e) => setEdit({ ...edit, registration_no: e.target.value })} />}</Field>
              <Field label={t("staff.specialty")}>{(i) => <input id={i} className={inputCls} value={edit.specialty} onChange={(e) => setEdit({ ...edit, specialty: e.target.value })} />}</Field>
              <Field label={t("staff.department")}>{(i) => <select id={i} className={inputCls} value={edit.department_id} onChange={(e) => setEdit({ ...edit, department_id: e.target.value })}><option value="">-</option>{(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}</Field></>)}
            <Field label={t("staff.phone")}>{(i) => <input id={i} className={inputCls} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />}</Field>
            <Button type="submit">{t("common.save")}</Button>
          </form>
        </Card>
        <Card title={t("staff.access")}>
          <p className="mb-3 text-sm text-muted">{t("staff.access_note")}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setConfirm("signout")}>{t("staff.signout_all")}</Button>
            {u.role === "admin" && <Button variant="outline" onClick={() => setConfirm("reset")}>{t("staff.reset_mfa")}</Button>}
            {u.disabled ? <Button onClick={() => act(t("staff.reactivated"), async () => { await api(`/api/admin/staff/${id}/reactivate`, { body: {} }); await s.reload(); })}>{t("staff.reactivate")}</Button>
              : <Button variant="danger" disabled={self} title={self ? t("staff.cannot_self") : undefined} onClick={() => setConfirm("deactivate")}>{t("staff.deactivate")}</Button>}
          </div>
          {u.upcoming_appointments != null && <p className="mt-3 text-sm text-muted">{t("staff.upcoming", { n: u.upcoming_appointments })}</p>}
        </Card>
        {u.role === "doctor" && (<>
          <Card title={t("sched.title")} className="lg:col-span-2" action={<Badge>{sched.data?.uses_clinic_hours ? t("sched.default") : t("sched.custom")}</Badge>}>
            <p className="mb-3 text-sm text-muted">{t("sched.note")}</p>
            <div className="space-y-2">
              {windows.map((w, i) => (
                <div key={i} className="flex flex-wrap items-end gap-2">
                  <label className="text-xs text-muted">{t("sched.day")}<select className={`${inputBase} w-28`} value={w.weekday} onChange={(e) => setW(i, { weekday: Number(e.target.value) })}>{DAYS.map((d, n) => <option key={d} value={n}>{t(`day.${d}`)}</option>)}</select></label>
                  <label className="text-xs text-muted">{t("sched.from")}<input type="time" className={`${inputBase} w-32`} value={w.start_time} onChange={(e) => setW(i, { start_time: e.target.value })} /></label>
                  <label className="text-xs text-muted">{t("sched.to")}<input type="time" className={`${inputBase} w-32`} value={w.end_time} onChange={(e) => setW(i, { end_time: e.target.value })} /></label>
                  <label className="text-xs text-muted">{t("sched.slot")}<select className={`${inputBase} w-24`} value={w.slot_minutes} onChange={(e) => setW(i, { slot_minutes: Number(e.target.value) })}>{[5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
                  <Button variant="ghost" size="sm" aria-label={t("sched.remove")} onClick={() => setWindows((x) => x.filter((_, j) => j !== i))}>✕</Button>
                </div>))}
              {windows.length === 0 && <p className="text-sm text-muted">{t("sched.none")}</p>}
            </div>
            <div className="mt-3 flex gap-2">
              <Button variant="outline" onClick={() => setWindows((w) => [...w, { weekday: 0, start_time: "09:00", end_time: "13:00", slot_minutes: 15 }])}>{t("sched.add")}</Button>
              <Button onClick={() => act(t("common.saved"), async () => { await api(`/api/admin/staff/${id}/schedule`, { method: "PUT", body: { windows } }); await sched.reload(); })}>{t("sched.save")}</Button>
            </div>
          </Card>
          <Card title={t("leave.title")} className="lg:col-span-2">
            <ul className="mb-3 divide-y divide-line">
              {(sched.data?.leaves ?? []).map((l) => <li key={l.id} className="flex items-center justify-between py-2 text-sm"><span>{l.starts_on} → {l.ends_on}{l.reason ? ` · ${l.reason}` : ""}</span><Button size="sm" variant="ghost" onClick={() => act(t("leave.removed"), async () => { await api(`/api/admin/staff/${id}/leaves/${l.id}`, { method: "DELETE" }); await sched.reload(); })}>{t("common.remove")}</Button></li>)}
              {(sched.data?.leaves ?? []).length === 0 && <li className="py-2 text-sm text-muted">{t("leave.none")}</li>}
            </ul>
            <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); act(t("leave.added"), async () => { await api(`/api/admin/staff/${id}/leaves`, { body: leave }); setLeave({ starts_on: "", ends_on: "", reason: "" }); await sched.reload(); }); }}>
              <label className="text-xs text-muted">{t("leave.from")}<input type="date" required className={inputCls} value={leave.starts_on} onChange={(e) => setLeave({ ...leave, starts_on: e.target.value })} /></label>
              <label className="text-xs text-muted">{t("leave.to")}<input type="date" required className={inputCls} value={leave.ends_on} onChange={(e) => setLeave({ ...leave, ends_on: e.target.value })} /></label>
              <label className="text-xs text-muted">{t("leave.reason")}<input className={inputCls} value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} /></label>
              <Button type="submit">{t("leave.add")}</Button>
            </form>
            <p className="mt-2 text-xs text-muted">{t("leave.note")}</p>
          </Card></>)}
      </div>
      <Dialog open={confirm !== null} onClose={() => setConfirm(null)} title={confirm ? t(`confirm.${confirm}.title`) : ""}>
        <p className="mb-4 text-sm">{confirm && t(`confirm.${confirm}.body`, { name: u.name ?? u.identifier })}</p>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirm(null)}>{t("common.cancel")}</Button>
          <Button variant={confirm === "deactivate" ? "danger" : "primary"} onClick={() => { const c = confirm; setConfirm(null); if (c === "deactivate") act(t("staff.deactivated"), async () => { const r = await api<{ approval?: unknown }>(`/api/admin/staff/${id}/deactivate`, { body: {} }); if (r.data.approval) router.push("/approvals"); await s.reload(); });
            if (c === "reset") act(t("staff.requested"), async () => { await api(`/api/admin/staff/${id}/reset-mfa`, { body: {} }); router.push("/approvals"); });
            if (c === "signout") act(t("staff.signed_out"), async () => { await api(`/api/admin/staff/${id}/sign-out-everywhere`, { body: {} }); }); }}>{t("common.confirm")}</Button></div>
      </Dialog>
      <p className="mt-6 text-xs text-muted">{t("staff.created_on", { when: when(u.created_at) })}</p>
    </>
  );
}
