"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/components/Auth";
import type { Dept, Device, Leave, Staff, Window } from "@/lib/types";
import { Avatar, Button, Chip, Dialog, ErrorNote, Field, Icon, Loading, Notice, Panel, Status, Tabs, Table, Td, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const HOURS = Array.from({ length: 11 }, (_, i) => 8 + i);  // 08 to 19
const hm = (s: string) => Number(s.slice(0, 2)) + Number(s.slice(3, 5)) / 60;

/** Week grid, Monday to Sunday, 08 to 19. Working windows in neem, leave hatched in saffron. */
function WeekGrid({ windows, leaves, slotLabel }: { windows: Window[]; leaves: Leave[]; slotLabel: (w: Window) => string }) {
  const monday = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }, []);
  const dayIso = (i: number) => { const d = new Date(monday); d.setDate(d.getDate() + i); return d.toLocaleDateString("en-CA"); };
  const onLeave = (i: number) => leaves.some((l) => l.starts_on <= dayIso(i) && l.ends_on >= dayIso(i));
  return (
    <div className="week" role="img" aria-label={t("sched.grid_alt")}>
      <div className="h" />{DAYS.map((d) => <div key={d} className="h">{t(`day.${d}`)}</div>)}
      {HOURS.map((h) => (<div key={h} style={{ display: "contents" }}>
        <div className="t">{String(h).padStart(2, "0")}</div>
        {DAYS.map((d, i) => {
          const w = windows.find((x) => x.weekday === i && hm(x.start_time) <= h && hm(x.end_time) > h);
          const first = w && Math.floor(hm(w.start_time)) === h;
          const lv = onLeave(i);
          return <div key={d} className={`c ${w ? "w" : ""} ${first ? "first" : ""} ${lv ? "lv" : ""}`} data-l={w ? slotLabel(w) : ""} />;
        })}</div>))}
    </div>
  );
}

export default function StaffDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const s = useApi<Staff>(`/api/admin/staff/${id}`);
  const depts = useApi<Dept[]>("/api/admin/departments");
  const devices = useApi<Device[]>("/api/admin/devices");
  const sched = useApi<{ windows: Window[]; uses_clinic_hours: boolean; leaves: Leave[] }>(s.data?.role === "doctor" ? `/api/admin/staff/${id}/schedule` : null);
  const [tab, setTab] = useState("profile");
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
  if (s.error) return <ErrorNote message={errText(s.error)} onRetry={s.reload} />;
  if (!s.data) return <Loading rows={6} />;
  const u = s.data, self = u.id === user?.id, doctor = u.role === "doctor";
  const setW = (i: number, p: Partial<Window>) => setWindows((w) => w.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const saveProfile = () => act(t("common.saved"), async () => {
    await api(`/api/admin/staff/${id}`, { method: "PATCH", body: { name: edit.name, profile: { registration_no: edit.registration_no || null, specialty: edit.specialty || null, department_id: edit.department_id || null, languages: u.profile.languages, phone: edit.phone || null } } }); await s.reload();
  });
  const mine = (devices.data ?? []).filter((d) => d.doctor_name && d.doctor_name === (u.name ?? ""));
  const tabs = [{ id: "profile", label: t("staff.profile") }, ...(doctor ? [{ id: "schedule", label: t("sched.title") }, { id: "leave", label: t("leave.title"), count: sched.data?.leaves.length }, { id: "devices", label: t("nav.devices"), count: mine.length }] : [])];

  return (
    <>
      <Link href="/staff" className="back"><Icon name="chev" />{t("staff.back")}</Link>
      <div className="pagehead">
        <div className="row" style={{ gap: 16 }}><Avatar name={u.name ?? u.identifier} size="lg" />
          <div><h1>{u.name ?? u.identifier}</h1><div className="chips" style={{ marginTop: 8 }}><Chip>{t(`role.${u.role}`)}</Chip>{u.disabled ? <Status s="deactivated" label={t("staff.disabled")} /> : <Status s="active" label={t("staff.active")} />}
            {u.role === "admin" && <Chip tone={u.mfa_enrolled ? "on" : "check"} icon="key">{u.mfa_enrolled ? t("staff.mfa_on") : t("staff.no_mfa")}</Chip>}<span className="muted mono" style={{ alignSelf: "center" }}>{u.identifier}</span></div></div></div>
        <div className="acts"><Button variant="primary" icon="check" onClick={saveProfile}>{t("staff.save_changes")}</Button></div>
      </div>
      {error && <div style={{ marginBottom: 16 }}><ErrorNote message={error} /></div>}
      <div className="split">
        <div>
          <Tabs label={t("staff.sections")} value={tab} onChange={setTab} tabs={tabs} />
          {tab === "profile" && <Panel title={t("staff.profile")}>
            <form className="stack" onSubmit={(e) => { e.preventDefault(); void saveProfile(); }}>
              <Field label={t("staff.name")}>{(i) => <input id={i} className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} minLength={2} required />}</Field>
              {doctor && (<>
                <Field label={t("staff.registration")}>{(i) => <input id={i} className="input mono" value={edit.registration_no} onChange={(e) => setEdit({ ...edit, registration_no: e.target.value })} />}</Field>
                <Field label={t("staff.specialty")}>{(i) => <input id={i} className="input" value={edit.specialty} onChange={(e) => setEdit({ ...edit, specialty: e.target.value })} />}</Field>
                <Field label={t("staff.department")}>{(i) => <select id={i} className="select" value={edit.department_id} onChange={(e) => setEdit({ ...edit, department_id: e.target.value })}><option value="">-</option>{(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}</Field></>)}
              <Field label={t("staff.phone")}>{(i) => <input id={i} className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />}</Field>
            </form></Panel>}
          {tab === "schedule" && doctor && <Panel title={t("sched.title")} sub={sched.data?.uses_clinic_hours ? t("sched.default") : t("sched.custom")} footer={t("sched.note")}
            action={<Button size="sm" icon="plus" onClick={() => setWindows((w) => [...w, { weekday: 0, start_time: "09:00", end_time: "13:00", slot_minutes: 15 }])}>{t("sched.add")}</Button>}>
            {!sched.data ? <div className="skel" style={{ height: 200 }} /> : <div className="stack">
              <WeekGrid windows={windows} leaves={sched.data.leaves} slotLabel={(w) => `${w.slot_minutes} min`} />
              <div className="chips"><Chip tone="on">{t("sched.legend_work")}</Chip><Chip tone="saf">{t("sched.legend_leave")}</Chip></div>
              {windows.length === 0 && <p className="muted">{t("sched.none")}</p>}
              {windows.map((w, i) => (
                <div key={i} className="row wrap" style={{ alignItems: "flex-end" }}>
                  <label className="field" style={{ width: 120 }}><span className="lbl">{t("sched.day")}</span><select className="select sm" value={w.weekday} onChange={(e) => setW(i, { weekday: Number(e.target.value) })}>{DAYS.map((d, n) => <option key={d} value={n}>{t(`day.${d}`)}</option>)}</select></label>
                  <label className="field" style={{ width: 110 }}><span className="lbl">{t("sched.from")}</span><input type="time" className="input sm" value={w.start_time} onChange={(e) => setW(i, { start_time: e.target.value })} /></label>
                  <label className="field" style={{ width: 110 }}><span className="lbl">{t("sched.to")}</span><input type="time" className="input sm" value={w.end_time} onChange={(e) => setW(i, { end_time: e.target.value })} /></label>
                  <label className="field" style={{ width: 100 }}><span className="lbl">{t("sched.slot")}</span><select className="select sm" value={w.slot_minutes} onChange={(e) => setW(i, { slot_minutes: Number(e.target.value) })}>{[5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
                  <Button variant="ghost" size="sm" aria-label={t("sched.remove")} onClick={() => setWindows((x) => x.filter((_, j) => j !== i))}><Icon name="x" /></Button>
                </div>))}
              <div><Button variant="primary" onClick={() => act(t("common.saved"), async () => { await api(`/api/admin/staff/${id}/schedule`, { method: "PUT", body: { windows } }); await sched.reload(); })}>{t("sched.save")}</Button></div>
            </div>}</Panel>}
          {tab === "leave" && doctor && <Panel title={t("leave.title")} footer={t("leave.note")}>
            <div className="stack">
              {(sched.data?.leaves ?? []).length === 0 ? <p className="muted">{t("leave.none")}</p> :
                <Table caption={t("leave.title")} head={[t("leave.from"), t("leave.to"), t("leave.reason"), { label: "", cls: "act" }]}>{(sched.data?.leaves ?? []).map((l) => <tr key={l.id}><Td className="mono">{l.starts_on}</Td><Td className="mono">{l.ends_on}</Td><Td>{l.reason ?? "-"}</Td>
                  <Td className="act"><Button size="sm" onClick={() => act(t("leave.removed"), async () => { await api(`/api/admin/staff/${id}/leaves/${l.id}`, { method: "DELETE" }); await sched.reload(); })}>{t("common.remove")}</Button></Td></tr>)}</Table>}
              <form className="row wrap" style={{ alignItems: "flex-end" }} onSubmit={(e) => { e.preventDefault(); void act(t("leave.added"), async () => { await api(`/api/admin/staff/${id}/leaves`, { body: leave }); setLeave({ starts_on: "", ends_on: "", reason: "" }); await sched.reload(); }); }}>
                <label className="field"><span className="lbl">{t("leave.from")}</span><input type="date" required className="input" value={leave.starts_on} onChange={(e) => setLeave({ ...leave, starts_on: e.target.value })} /></label>
                <label className="field"><span className="lbl">{t("leave.to")}</span><input type="date" required className="input" value={leave.ends_on} onChange={(e) => setLeave({ ...leave, ends_on: e.target.value })} /></label>
                <label className="field" style={{ flex: 1 }}><span className="lbl">{t("leave.reason")}</span><input className="input" value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} /></label>
                <Button type="submit" icon="plus">{t("leave.add")}</Button>
              </form>
            </div></Panel>}
          {tab === "devices" && doctor && <Panel title={t("nav.devices")} tight>
            {mine.length === 0 ? <p className="muted" style={{ padding: 16 }}>{t("staff.no_devices")}</p> :
              <Table caption={t("nav.devices")} head={[t("devices.name"), t("common.status"), t("devices.last_seen")]}>{mine.map((d) => <tr key={d.id}><Td>{d.name}</Td><Td><Status s={d.status === "revoked" ? "revoked" : "active"} label={t(d.status === "revoked" ? "devices.revoked" : "staff.active")} /></Td><Td>{when(d.last_seen_at)}</Td></tr>)}</Table>}</Panel>}
        </div>
        <aside className="sticky stack">
          <Panel title={t("staff.access")} footer={u.upcoming_appointments != null ? t("staff.upcoming", { n: u.upcoming_appointments }) : undefined}>
            <div className="stack">
              <p className="muted" style={{ margin: 0 }}>{t("staff.access_note")}</p>
              {u.role === "admin" && <Notice tone={u.mfa_enrolled ? "neem" : "check"} icon="key" title={u.mfa_enrolled ? t("staff.mfa_on") : t("staff.no_mfa")} />}
              <Button style={{ width: "100%" }} icon="logout" onClick={() => setConfirm("signout")}>{t("staff.signout_all")}</Button>
              {u.role === "admin" && <Button style={{ width: "100%" }} icon="key" onClick={() => setConfirm("reset")}>{t("staff.reset_mfa")}</Button>}
              {u.disabled ? <Button variant="primary" style={{ width: "100%" }} onClick={() => act(t("staff.reactivated"), async () => { await api(`/api/admin/staff/${id}/reactivate`, { body: {} }); await s.reload(); })}>{t("staff.reactivate")}</Button>
                : <Button variant="danger" style={{ width: "100%" }} disabled={self} onClick={() => setConfirm("deactivate")}>{t("staff.deactivate")}</Button>}
              {self && <p className="nav-note">{t("staff.cannot_self")}</p>}
            </div>
          </Panel>
          <Panel title={t("staff.activity")}><p className="muted" style={{ margin: 0 }}>{t("staff.created_on", { when: when(u.created_at) })}</p><p style={{ margin: "8px 0 0" }}><Link href={`/audit?q=${encodeURIComponent(u.identifier)}`}>{t("staff.see_audit")}</Link></p></Panel>
        </aside>
      </div>
      <Dialog open={confirm !== null} onClose={() => setConfirm(null)} title={confirm ? t(`confirm.${confirm}.title`) : ""}
        footer={<><Button onClick={() => setConfirm(null)}>{t("common.cancel")}</Button>
          <Button variant={confirm === "deactivate" ? "danger" : "primary"} onClick={() => { const c = confirm; setConfirm(null);
            if (c === "deactivate") void act(t("staff.deactivated"), async () => { const r = await api<{ approval?: unknown }>(`/api/admin/staff/${id}/deactivate`, { body: {} }); if (r.data.approval) router.push("/approvals"); await s.reload(); });
            if (c === "reset") void act(t("staff.requested"), async () => { await api(`/api/admin/staff/${id}/reset-mfa`, { body: {} }); router.push("/approvals"); });
            if (c === "signout") void act(t("staff.signed_out"), async () => { await api(`/api/admin/staff/${id}/sign-out-everywhere`, { body: {} }); }); }}>{t("common.confirm")}</Button></>}>
        <p>{confirm && t(`confirm.${confirm}.body`, { name: u.name ?? u.identifier })}</p>
      </Dialog>
    </>
  );
}
