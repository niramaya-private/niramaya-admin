"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/Auth";
import type { Dept, Device, Leave, Staff, Window } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Notice, Panel, SectionLabel, Skeleton, useConfirm } from "@/components/app/primitives";
import { Callout, LedgerRow } from "@/components/app/blocks";
import { Avatar, Chip, Status } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { DateInput, Field, FieldGrid, Select } from "@/components/app/form";
import { Tabs } from "@/components/app/controls";
import { useToast } from "@/components/ui/Toast";
import { when } from "@/components/app/format";
import { errText, t } from "@/i18n";

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const HOURS = Array.from({ length: 11 }, (_, i) => 8 + i); // 08 to 19
const hm = (s: string) => Number(s.slice(0, 2)) + Number(s.slice(3, 5)) / 60;
const HATCH = "repeating-linear-gradient(135deg, var(--line) 0 4px, transparent 4px 8px)";

/** Week grid, Monday to Sunday, 08 to 19. Working windows are green, leave is hatched. */
function WeekGrid({ windows, leaves, slotLabel }: { windows: Window[]; leaves: Leave[]; slotLabel: (w: Window) => string }) {
  const monday = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  }, []);
  const dayIso = (i: number) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return d.toLocaleDateString("en-CA");
  };
  const onLeave = (i: number) => leaves.some((l) => l.starts_on <= dayIso(i) && l.ends_on >= dayIso(i));
  return (
    <div role="img" aria-label={t("sched.grid_alt")} className="grid grid-cols-[34px_repeat(7,minmax(0,1fr))] overflow-hidden rounded-sm border-hair border-rule">
      <div className="border-b border-rule bg-bg" />
      {DAYS.map((d) => <div key={d} className="border-b border-l border-rule bg-bg px-4 py-6 text-center font-num text-micro uppercase tracking-micro text-dim-2">{t(`day.${d}`).slice(0, 3)}</div>)}
      {HOURS.map((h) => (
        <div key={h} className="contents">
          <div className="border-b border-rule bg-bg px-4 py-2 text-right font-num text-micro text-dim-2 last:border-b-0">{String(h).padStart(2, "0")}</div>
          {DAYS.map((d, i) => {
            const w = windows.find((x) => x.weekday === i && hm(x.start_time) <= h && hm(x.end_time) > h);
            const first = w && Math.floor(hm(w.start_time)) === h;
            return (
              <div key={d} className={cn("relative h-[26px] border-b border-l border-rule", w && "bg-bucket-invest")} style={onLeave(i) ? { backgroundImage: HATCH } : undefined}>
                {first ? <span className="absolute left-4 top-2 font-num text-micro text-ink">{slotLabel(w)}</span> : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default function StaffDetail() {
  const { id } = useParams<{ id: string }>();
  const fid = useId();
  const { user } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const s = useApi<Staff>(`/api/admin/staff/${id}`);
  const depts = useApi<Dept[]>("/api/admin/departments");
  const devices = useApi<Device[]>("/api/admin/devices");
  const sched = useApi<{ windows: Window[]; uses_clinic_hours: boolean; leaves: Leave[] }>(s.data?.role === "doctor" ? `/api/admin/staff/${id}/schedule` : null);
  const [tab, setTab] = useState("profile");
  const [edit, setEdit] = useState({ name: "", specialty: "", registration_no: "", department_id: "", phone: "" });
  const [windows, setWindows] = useState<Window[]>([]);
  const [leave, setLeave] = useState({ starts_on: "", ends_on: "", reason: "" });
  const [error, setError] = useState<string | null>(null);
  // A removed leave leaves the list at once and the real DELETE goes out after the Undo window.
  const [hiddenLeaves, setHiddenLeaves] = useState<Set<string>>(new Set());
  const pendingLeaves = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = pendingLeaves.current;
    // Leaving the page commits what is still waiting rather than dropping it.
    return () => {
      pending.forEach((timer, leaveId) => {
        clearTimeout(timer);
        void api(`/api/admin/staff/${id}/leaves/${leaveId}`, { method: "DELETE", retry: false }).catch(() => undefined);
      });
    };
  }, [id]);
  useEffect(() => {
    if (s.data) setEdit({ name: s.data.name ?? "", specialty: s.data.profile.specialty ?? "", registration_no: s.data.profile.registration_no ?? "", department_id: s.data.profile.department_id ?? "", phone: s.data.profile.phone ?? "" });
  }, [s.data]);
  useEffect(() => {
    if (sched.data) setWindows(sched.data.windows);
  }, [sched.data]);

  const act = async (label: string, fn: () => Promise<unknown>, after?: () => void) => {
    setError(null);
    try {
      await fn();
      showToast(label, "success");
      after?.();
    } catch (e) {
      setError(errText(e));
      showToast(errText(e), "error");
    }
  };
  if (s.error) return <Notice title={errText(s.error)} body={t("common.nothing_lost")} onRetry={s.reload} />;
  if (!s.data) return <Skeleton className="h-[240px] w-full rounded-panel opacity-30" />;
  const u = s.data;
  const self = u.id === user?.id;
  const doctor = u.role === "doctor";
  const setW = (i: number, p: Partial<Window>) => setWindows((w) => w.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const saveProfile = () =>
    act(t("common.saved"), async () => {
      await api(`/api/admin/staff/${id}`, { method: "PATCH", body: { name: edit.name, profile: { registration_no: edit.registration_no || null, specialty: edit.specialty || null, department_id: edit.department_id || null, languages: u.profile.languages, phone: edit.phone || null } } });
      s.reload();
    });
  const unhide = (leaveId: string) =>
    setHiddenLeaves((prev) => {
      const next = new Set(prev);
      next.delete(leaveId);
      return next;
    });
  const removeLeave = (l: Leave) => {
    setHiddenLeaves((prev) => new Set(prev).add(l.id));
    pendingLeaves.current.set(
      l.id,
      setTimeout(async () => {
        pendingLeaves.current.delete(l.id);
        try {
          await api(`/api/admin/staff/${id}/leaves/${l.id}`, { method: "DELETE" });
          sched.reload();
        } catch (e) {
          unhide(l.id);
          showToast(errText(e), "error");
        }
      }, 5000)
    );
    showToast(t("leave.removed"), "success", {
      action: {
        label: t("common.undo"),
        onClick: () => {
          clearTimeout(pendingLeaves.current.get(l.id));
          pendingLeaves.current.delete(l.id);
          unhide(l.id);
        },
      },
    });
  };
  const leaves = (sched.data?.leaves ?? []).filter((l) => !hiddenLeaves.has(l.id));
  const mine = (devices.data ?? []).filter((d) => d.doctor_name && d.doctor_name === (u.name ?? ""));
  const tabs = [{ id: "profile", label: t("staff.profile") }, ...(doctor ? [{ id: "schedule", label: t("sched.title") }, { id: "leave", label: t("leave.title"), count: leaves.length }, { id: "devices", label: t("nav.devices"), count: mine.length }] : [])];
  const name = u.name ?? u.identifier;
  const ask = async (kind: "deactivate" | "reset" | "signout") => {
    const ok = await confirm({ title: t(`confirm.${kind}.title`), body: t(`confirm.${kind}.body`, { name }), confirmLabel: t("common.confirm") });
    if (!ok) return;
    if (kind === "deactivate") await act(t("staff.deactivated"), async () => { const r = await api<{ approval?: unknown }>(`/api/admin/staff/${id}/deactivate`, { body: {} }); if (r.data.approval) router.push("/approvals"); s.reload(); });
    if (kind === "reset") await act(t("staff.requested"), async () => { await api(`/api/admin/staff/${id}/reset-mfa`, { body: {} }); router.push("/approvals"); });
    if (kind === "signout") await act(t("staff.signed_out"), async () => { await api(`/api/admin/staff/${id}/sign-out-everywhere`, { body: {} }); });
  };

  return (
    <>
      <Link href="/staff" className="mb-14 inline-flex items-center gap-6 text-caption text-dim-2 no-underline hover:text-ink">
        <Icon name="chevronLeft" size={14} />{t("staff.back")}
      </Link>
      <div className="mb-22 flex flex-wrap items-end justify-between gap-22">
        <div className="flex items-center gap-18">
          <Avatar name={name} size={64} className="text-h3" />
          <div className="min-w-0">
            <h1 className="m-0 font-disp text-h2 leading-[1.05] tracking-disp sm:text-h1">{name}</h1>
            <div className="mt-8 flex flex-wrap items-center gap-8">
              <Chip tone="off">{t(`role.${u.role}`)}</Chip>
              {u.disabled ? <Status s="deactivated" label={t("staff.disabled")} /> : <Status s="active" label={t("staff.active")} />}
              {u.role === "admin" ? <Chip tone={u.mfa_enrolled ? "on" : "check"} icon="key">{u.mfa_enrolled ? t("staff.mfa_on") : t("staff.no_mfa")}</Chip> : null}
              <span className="whitespace-nowrap font-num text-caption text-dim-2">{u.identifier}</span>
            </div>
          </div>
        </div>
        <Button onClick={saveProfile}><Icon name="check" size={15} />{t("staff.save_changes")}</Button>
      </div>
      {error ? <Notice className="mb-22" title={error} /> : null}
      <div className="grid items-start gap-22 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <div className="mb-18"><Tabs label={t("staff.sections")} value={tab} onChange={setTab} tabs={tabs} /></div>
          {tab === "profile" ? (
            <Panel>
              <SectionLabel>{t("staff.profile")}</SectionLabel>
              <form className="mt-14 flex flex-col gap-18" onSubmit={(e) => { e.preventDefault(); void saveProfile(); }}>
                <Field id={`${fid}-name`} label={t("staff.name")}><Input id={`${fid}-name`} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} minLength={2} required /></Field>
                {doctor ? (
                  <>
                    <Field id={`${fid}-reg`} label={t("staff.registration")}><Input id={`${fid}-reg`} className="font-num" value={edit.registration_no} onChange={(e) => setEdit({ ...edit, registration_no: e.target.value })} /></Field>
                    <Field id={`${fid}-spec`} label={t("staff.specialty")}><Input id={`${fid}-spec`} value={edit.specialty} onChange={(e) => setEdit({ ...edit, specialty: e.target.value })} /></Field>
                    <Field id={`${fid}-dept`} label={t("staff.department")}>
                      <Select id={`${fid}-dept`} value={edit.department_id} onChange={(e) => setEdit({ ...edit, department_id: e.target.value })}>
                        <option value="">-</option>
                        {(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </Select>
                    </Field>
                  </>
                ) : null}
                <Field id={`${fid}-phone`} label={t("staff.phone")}><Input id={`${fid}-phone`} value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
              </form>
            </Panel>
          ) : null}
          {tab === "schedule" && doctor ? (
            <Panel>
              <div className="flex flex-wrap items-baseline justify-between gap-12">
                <SectionLabel>{t("sched.title")} · {sched.data?.uses_clinic_hours ? t("sched.default") : t("sched.custom")}</SectionLabel>
                <Button size="sm" variant="ghost" onClick={() => setWindows((w) => [...w, { weekday: 0, start_time: "09:00", end_time: "13:00", slot_minutes: 15 }])}><Icon name="plus" size={14} />{t("sched.add")}</Button>
              </div>
              {!sched.data ? <Skeleton className="mt-14 h-[200px] w-full rounded-sm" /> : (
                <div className="mt-14 flex flex-col gap-14">
                  <WeekGrid windows={windows} leaves={leaves} slotLabel={(w) => `${w.slot_minutes}m`} />
                  <div className="flex flex-wrap gap-8">
                    <Chip tone="on">{t("sched.legend_work")}</Chip>
                    <Chip tone="off">{t("sched.legend_leave")}</Chip>
                  </div>
                  {windows.length === 0 ? <p className="m-0 text-body-s text-dim-2">{t("sched.none")}</p> : null}
                  {windows.map((w, i) => (
                    <div key={i} className="flex flex-wrap items-end gap-12">
                      <label className="flex w-[130px] flex-col gap-4"><span className="text-caption text-dim-2">{t("sched.day")}</span>
                        <Select className="py-8 text-body-s" value={w.weekday} onChange={(e) => setW(i, { weekday: Number(e.target.value) })}>{DAYS.map((d, n) => <option key={d} value={n}>{t(`day.${d}`)}</option>)}</Select></label>
                      <label className="flex w-[120px] flex-col gap-4"><span className="text-caption text-dim-2">{t("sched.from")}</span><Input type="time" className="py-8 text-body-s" value={w.start_time} onChange={(e) => setW(i, { start_time: e.target.value })} /></label>
                      <label className="flex w-[120px] flex-col gap-4"><span className="text-caption text-dim-2">{t("sched.to")}</span><Input type="time" className="py-8 text-body-s" value={w.end_time} onChange={(e) => setW(i, { end_time: e.target.value })} /></label>
                      <label className="flex w-[110px] flex-col gap-4"><span className="text-caption text-dim-2">{t("sched.slot")}</span>
                        <Select className="py-8 text-body-s" value={w.slot_minutes} onChange={(e) => setW(i, { slot_minutes: Number(e.target.value) })}>{[5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} min</option>)}</Select></label>
                      <Button variant="bare" size="sm" aria-label={t("sched.remove")} onClick={() => setWindows((x) => x.filter((_, j) => j !== i))}><Icon name="close" size={15} /></Button>
                    </div>
                  ))}
                  <div><Button onClick={() => act(t("common.saved"), async () => { await api(`/api/admin/staff/${id}/schedule`, { method: "PUT", body: { windows } }); sched.reload(); })}>{t("sched.save")}</Button></div>
                </div>
              )}
              <p className="m-0 mt-14 border-t border-rule pt-12 text-caption text-dim-2">{t("sched.note")}</p>
            </Panel>
          ) : null}
          {tab === "leave" && doctor ? (
            <Panel>
              <SectionLabel>{t("leave.title")}</SectionLabel>
              <div className="mt-6 flex flex-col gap-18">
                {leaves.length === 0 ? (
                  <p className="m-0 mt-8 text-body-s text-dim-2">{t("leave.none")}</p>
                ) : (
                  <ul className="m-0 list-none p-0">
                    {leaves.map((l) => (
                      <LedgerRow key={l.id} label={<span><span className="whitespace-nowrap font-num text-caption">{l.starts_on} → {l.ends_on}</span> <span className="text-dim-2">{l.reason ?? "-"}</span></span>}>
                        <Button size="sm" variant="ghost" onClick={() => removeLeave(l)}>{t("common.remove")}</Button>
                      </LedgerRow>
                    ))}
                  </ul>
                )}
                <form onSubmit={(e) => { e.preventDefault(); void act(t("leave.added"), async () => { await api(`/api/admin/staff/${id}/leaves`, { body: leave }); setLeave({ starts_on: "", ends_on: "", reason: "" }); sched.reload(); }); }}>
                  <FieldGrid cols={3}>
                    <Field id={`${fid}-from`} label={t("leave.from")}><DateInput id={`${fid}-from`} required value={leave.starts_on} onChange={(e) => setLeave({ ...leave, starts_on: e.target.value })} /></Field>
                    <Field id={`${fid}-to`} label={t("leave.to")}><DateInput id={`${fid}-to`} required value={leave.ends_on} onChange={(e) => setLeave({ ...leave, ends_on: e.target.value })} /></Field>
                    <Field id={`${fid}-why`} label={t("leave.reason")}><Input id={`${fid}-why`} value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} /></Field>
                  </FieldGrid>
                  <div className="mt-14"><Button type="submit"><Icon name="plus" size={15} />{t("leave.add")}</Button></div>
                </form>
              </div>
              <p className="m-0 mt-14 border-t border-rule pt-12 text-caption text-dim-2">{t("leave.note")}</p>
            </Panel>
          ) : null}
          {tab === "devices" && doctor ? (
            <Panel>
              <SectionLabel>{t("nav.devices")}</SectionLabel>
              {mine.length === 0 ? <p className="m-0 mt-14 text-body-s text-dim-2">{t("staff.no_devices")}</p> : (
                <ul className="m-0 mt-6 list-none p-0">
                  {mine.map((d) => (
                    <LedgerRow key={d.id} label={<span><b className="font-semibold">{d.name}</b> <span className="text-caption text-dim-2">{t("devices.last_seen")} {when(d.last_seen_at)}</span></span>}>
                      <Status s={d.status === "revoked" ? "revoked" : "active"} label={t(d.status === "revoked" ? "devices.revoked" : "staff.active")} />
                    </LedgerRow>
                  ))}
                </ul>
              )}
            </Panel>
          ) : null}
        </div>
        <div className="flex flex-col gap-22">
          <Panel>
            <SectionLabel>{t("staff.access")}</SectionLabel>
            <div className="mt-14 flex flex-col gap-12">
              <p className="m-0 text-caption text-dim-2">{t("staff.access_note")}</p>
              {u.role === "admin" ? <Callout icon="key" title={u.mfa_enrolled ? t("staff.mfa_on") : t("staff.no_mfa")} /> : null}
              <Button variant="ghost" onClick={() => ask("signout")}><Icon name="logout" size={15} />{t("staff.signout_all")}</Button>
              {u.role === "admin" ? <Button variant="ghost" onClick={() => ask("reset")}><Icon name="key" size={15} />{t("staff.reset_mfa")}</Button> : null}
              {u.disabled ? (
                <Button onClick={() => act(t("staff.reactivated"), async () => { await api(`/api/admin/staff/${id}/reactivate`, { body: {} }); s.reload(); })}>{t("staff.reactivate")}</Button>
              ) : (
                <Button variant="ghost" disabled={self} onClick={() => ask("deactivate")}>{t("staff.deactivate")}</Button>
              )}
              {self ? <p className="m-0 text-caption text-dim-2">{t("staff.cannot_self")}</p> : null}
            </div>
            {u.upcoming_appointments != null ? <p className="m-0 mt-14 border-t border-rule pt-12 text-caption text-dim-2">{t("staff.upcoming", { n: u.upcoming_appointments })}</p> : null}
          </Panel>
          <Panel>
            <SectionLabel>{t("staff.activity")}</SectionLabel>
            <p className="m-0 mt-14 text-body-s text-dim-2">{t("staff.created_on", { when: when(u.created_at) })}</p>
            <p className="m-0 mt-8"><Link href={`/audit?q=${encodeURIComponent(u.identifier)}`} className="text-ink underline underline-offset-[3px]">{t("staff.see_audit")}</Link></p>
          </Panel>
        </div>
      </div>
      {dialog}
    </>
  );
}
