"use client";
import { Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import { api, tokenStore } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { Device } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Bar, EmptyState, Modal, Notice, Panel, SectionLabel, Skeleton, TitleBar, useConfirm } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Chip, Status } from "@/components/app/chip";
import { Icon } from "@/components/app/icons";
import { Field, Select } from "@/components/app/form";
import { FilterBar, Tabs } from "@/components/app/controls";
import { Facts } from "@/components/app/drawer";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { useToast } from "@/components/ui/Toast";
import { rel } from "@/components/app/format";
import { errText, t } from "@/i18n";

type CamStatus = { mean?: number; live: boolean; age_s?: number; frames?: number; candidates?: number; decoded?: number; state?: string };

/** The latest frame the device's QR scanner saw, pushed over one websocket. Only devices flashed with the view build send frames. */
function CameraPanel({ id, name }: { id: string | null; name: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [st, setSt] = useState<CamStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [rate, setRate] = useState(0);
  const lastFrame = useRef(0);
  const [stale, setStale] = useState(false);
  const url = useRef<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    let ws: WebSocket | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let fps = 0;
    let windowStart = Date.now();
    // Same origin as the page, like /api: the proxy in front forwards the websocket. NEXT_PUBLIC_WS_URL only overrides it for a local split setup.
    const base = process.env.NEXT_PUBLIC_WS_URL ?? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`;
    // One websocket: the device pushes frames, the server relays each one as it arrives. Reconnects by itself if it drops.
    const connect = () => {
      const tok = tokenStore.get();
      if (!tok) {
        setErr(t("error.MFA_REQUIRED"));
        return;
      }
      // The token goes in the first message, not the URL, so it never lands in a proxy access log.
      ws = new WebSocket(`${base}/api/admin/camera/${id}/ws`);
      ws.binaryType = "blob";
      ws.onopen = () => ws?.send(JSON.stringify({ token: tok.access }));
      ws.onmessage = (e) => {
        if (typeof e.data === "string") {
          try {
            const m = JSON.parse(e.data);
            if (m.type === "device") setSt((x) => ({ ...(x ?? {}), live: !!m.online }));
            else setSt((x) => ({ ...(x ?? {}), live: true, frames: m.frames, candidates: m.candidates, decoded: m.decoded, mean: m.mean }));
          } catch {
            // A status line that is not JSON is ignored.
          }
          return;
        }
        const u = URL.createObjectURL(e.data as Blob);
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = u;
        setSrc(u);
        setErr(null);
        lastFrame.current = Date.now();
        setStale(false);
        fps++;
        const now = Date.now();
        if (now - windowStart >= 2000) {
          setRate(Math.round((fps * 1000) / (now - windowStart)));
          fps = 0;
          windowStart = now;
        }
      };
      ws.onclose = (e) => {
        if (!alive) return;
        if (e.code === 4401 || e.code === 4403 || e.code === 1006) setErr(t("devices.camera_ws_closed"));
        retry = setTimeout(connect, 2000);
      };
    };
    connect();
    return () => {
      alive = false;
      clearTimeout(retry);
      ws?.close();
      if (url.current) URL.revokeObjectURL(url.current);
      url.current = null;
      setSrc(null);
      setSt(null);
      setRate(0);
    };
  }, [id]);
  useEffect(() => {
    const h = setInterval(() => setStale(lastFrame.current > 0 && Date.now() - lastFrame.current > 8000), 2000);
    return () => clearInterval(h);
  }, []);
  const dark = st?.mean != null && st.mean < 40;
  const washed = st?.mean != null && st.mean > 230;
  const state = err ? "lost" : !src ? "waiting" : stale ? "stale" : dark ? "dark" : washed ? "washed" : "live";
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-12">
        <SectionLabel>{t("devices.camera_title", { name })}</SectionLabel>
        {state === "live" ? <Chip tone="on" icon="wifi">{t("devices.camera_live")}</Chip> : <Chip tone="draft" icon="dash">{t(`devices.cam.${state}`)}</Chip>}
      </div>
      <div className="mt-14 flex flex-col gap-14">
        <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] overflow-hidden rounded-sm bg-ink">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt={t("devices.camera_alt")} className="h-full w-full object-contain" />
          ) : (
            <div className="absolute inset-0 grid place-items-center p-18 text-center text-body-s text-rail-ink">{err ?? t("devices.camera_waiting")}</div>
          )}
          {rate > 0 ? <span className="absolute left-10 top-10 rounded-pill bg-surface px-8 py-2 font-sans text-caption text-ink">{t("devices.camera_fps", { n: rate })}</span> : null}
        </div>
        {st?.mean != null ? (
          <div role="group" aria-label={t("devices.brightness")} className="flex items-center gap-12 text-caption">
            <span>{t("devices.brightness")}</span>
            <div className="flex-1"><Bar percent={(st.mean / 255) * 100} fill="bg-ink" label={t("devices.brightness")} /></div>
            <span className="font-num">{st.mean} / 255</span>
          </div>
        ) : null}
        {st?.frames != null ? <p className="m-0 font-num text-caption text-dim-2">{t("devices.camera_stats", { frames: st.frames, cand: st.candidates ?? 0, dec: st.decoded ?? 0 })}</p> : null}
        <Callout icon="camera" title={t("devices.camera_note")}>{t("devices.camera_hint")}</Callout>
        <div className="flex flex-wrap items-center gap-8">
          <span className="text-caption text-dim-2">{t("devices.other_states")}</span>
          <Chip tone="draft" icon="clock">{t("devices.cam.waiting")}</Chip>
          <Chip tone="check" icon="alert">{t("devices.cam.stale")}</Chip>
          <Chip tone="check" icon="alert">{t("devices.cam.dark")}</Chip>
          <Chip tone="check" icon="alert">{t("devices.cam.washed")}</Chip>
          <Chip tone="stop" icon="alert">{t("devices.cam.lost")}</Chip>
        </div>
      </div>
    </Panel>
  );
}

type Issued = { id: string; name: string; secret: string };

function Devices() {
  const u = useUrlState();
  const status = u.get("status");
  const q = u.get("q");
  const selected = u.get("selected");
  const fid = useId();
  const { data, error, loading, reload } = useApi<Device[]>("/api/admin/devices");
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [reg, setReg] = useState(false);
  const [assign, setAssign] = useState<{ d: Device; doctor: string } | null>(null);
  const [form, setForm] = useState({ name: "", doctor: "" });
  const [secret, setSecret] = useState<Issued | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (u.get("new")) {
      setReg(true);
      u.set({ new: null });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn: () => Promise<void>) => {
    setErr(null);
    try {
      await fn();
      reload();
    } catch (e) {
      setErr(errText(e));
      showToast(errText(e), "error");
    }
  };
  const [now, setNow] = useState(() => Date.now());
  // Online means seen in the last five minutes, so the clock and the list move on while the page stays open.
  useEffect(() => {
    const h = setInterval(() => { setNow(Date.now()); reload(); }, 30_000);
    return () => clearInterval(h);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const online = (d: Device) => !!d.last_seen_at && now - new Date(d.last_seen_at).getTime() < 5 * 60 * 1000;
  const stat = (d: Device) => (d.status === "revoked" ? "revoked" : online(d) ? "online" : "offline");
  const rows = useMemo(
    () => (data ?? []).filter((d) => (!status || stat(d) === status) && (!q || `${d.name} ${d.doctor_name ?? ""}`.toLowerCase().includes(q.toLowerCase()))),
    [data, status, q] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const cam = (data ?? []).find((d) => d.id === selected && d.status === "active") ?? null;
  const closeSecret = () => {
    setSecret(null);
    setCopied(false);
  };
  const register = async () => {
    setBusy(true);
    await run(async () => {
      const r = await api<Issued>("/api/admin/devices", { body: { name: form.name, doctor: form.doctor || null } });
      setSecret(r.data);
      setCopied(false);
      setReg(false);
      setForm({ name: "", doctor: "" });
    });
    setBusy(false);
  };
  const doAssign = async () => {
    if (!assign) return;
    setBusy(true);
    await run(async () => {
      await api(`/api/admin/devices/${assign.d.id}/assign`, { body: { doctor: assign.doctor.trim() || null } });
      showToast(t("devices.assigned_ok"), "success");
      setAssign(null);
    });
    setBusy(false);
  };
  const ask = async (kind: "revoke" | "rotate" | "all", d?: Device) => {
    const ok = await confirm({ title: t(`devices.confirm.${kind}.title`), body: t(`devices.confirm.${kind}.body`, { name: d?.name ?? "" }), confirmLabel: t("common.confirm") });
    if (!ok) return;
    await run(async () => {
      if (kind === "all") {
        await api("/api/admin/devices/revoke-all", { body: {} });
        showToast(t("devices.needs_approval"), "success");
      } else if (kind === "revoke" && d) {
        await api(`/api/admin/devices/${d.id}/revoke`, { body: {} });
        showToast(t("devices.revoked_ok"), "success");
      } else if (d) {
        const r = await api<Issued>(`/api/admin/devices/${d.id}/rotate-secret`, { body: {} });
        setSecret(r.data);
        setCopied(false);
      }
    });
  };

  const columns = useMemo<DataTableColumn<Device>[]>(
    () => [
      {
        id: "name", header: t("devices.name"), accessorFn: (d) => d.name, enableHiding: false,
        cell: ({ row }) => <span className="block"><b className="block font-semibold">{row.original.name}</b><span className="block font-sans text-caption text-dim-2">{row.original.id.slice(0, 8)}</span></span>,
        meta: { grow: true, priority: 1, label: t("devices.name") },
      },
      { id: "doctor", header: t("devices.doctor"), accessorFn: (d) => d.doctor_name ?? "", cell: ({ row }) => row.original.doctor_name ?? <span className="text-dim-2">{t("devices.unassigned")}</span>, meta: { hideBelow: "xl", label: t("devices.doctor") } },
      { id: "status", header: t("common.status"), accessorFn: (d) => stat(d), cell: ({ row }) => <Status s={stat(row.original)} label={t(`devices.${stat(row.original)}`)} />, meta: { priority: 1, label: t("common.status") } },
      { id: "seen", header: t("devices.last_seen"), accessorFn: (d) => d.last_seen_at ?? "", cell: ({ row }) => (row.original.status === "revoked" ? t("devices.revoked_on") : rel(row.original.last_seen_at)), meta: { hideBelow: "md", priority: 2, label: t("devices.last_seen") } },
      {
        id: "act", header: "", enableSorting: false, enableHiding: false,
        cell: ({ row }) => {
          const d = row.original;
          if (d.status !== "active") return null;
          return (
            <span className="inline-flex items-center gap-6">
              <Button size="sm" variant="ghost" aria-label={t("devices.camera_of", { name: d.name })} onClick={() => u.set({ selected: d.id })}><Icon name="camera" size={14} /></Button>
              <Button size="sm" variant="ghost" onClick={() => { setErr(null); setAssign({ d, doctor: "" }); }}>{t("devices.assign")}</Button>
              <Button size="sm" variant="ghost" onClick={() => ask("rotate", d)}>{t("devices.rotate")}</Button>
              <Button size="sm" variant="ghost" onClick={() => ask("revoke", d)}>{t("devices.revoke")}</Button>
            </span>
          );
        },
        meta: { align: "right", priority: 1 },
      },
    ],
    [now] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <>
      <TitleBar
        title={t("devices.title")}
        meta={t("devices.sub")}
        actions={
          <>
            <Button variant="ghost" onClick={() => ask("all")}>{t("devices.revoke_all")}</Button>
            <Button onClick={() => { setErr(null); setReg(true); }}><Icon name="plus" size={15} />{t("devices.register")}</Button>
          </>
        }
      />
      <FilterBar
        slotRef={setSlot}
        tabs={
          <Tabs
            label={t("common.status")}
            value={status}
            onChange={(s) => u.set({ status: s })}
            tabs={[{ id: "", label: t("common.all"), count: data?.length }, ...["online", "offline", "revoked"].map((s) => ({ id: s, label: t(`devices.${s}`), count: (data ?? []).filter((d) => stat(d) === s).length }))]}
          />
        }
        search={{ value: q, onChange: (v) => u.set({ q: v }), placeholder: t("devices.search"), label: t("devices.search") }}
      />
      {err ? <Notice className="mb-18" title={err} /> : null}
      <div className="grid items-start gap-22 2xl:grid-cols-[minmax(0,1fr)_460px]">
        <div className="flex min-w-0 flex-col gap-22">
          {error ? (
            <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />
          ) : (
            <Panel>
              <DataTable
                data={rows.slice(0, 100)}
                columns={columns}
                getRowId={(d) => d.id}
                label={t("devices.title")}
                loading={loading}
                columnMenu
                columnMenuTarget={slot}
                densityStorageKey="devices"
                renderCard={(d) => (
                  <div>
                    <div className="flex items-start justify-between gap-12">
                      <span className="min-w-0"><b className="block truncate font-semibold">{d.name}</b><span className="block font-sans text-caption text-dim-2">{d.id.slice(0, 8)}</span></span>
                      <Status s={stat(d)} label={t(`devices.${stat(d)}`)} />
                    </div>
                    <p className="m-0 mt-6 text-caption text-dim-2">{d.doctor_name ?? t("devices.unassigned")} · {d.status === "revoked" ? t("devices.revoked_on") : rel(d.last_seen_at)}</p>
                    {d.status === "active" ? (
                      <div className="mt-10 flex flex-wrap gap-8">
                        <Button size="sm" variant="ghost" aria-label={t("devices.camera_of", { name: d.name })} onClick={() => u.set({ selected: d.id })}><Icon name="camera" size={14} /></Button>
                        <Button size="sm" variant="ghost" onClick={() => { setErr(null); setAssign({ d, doctor: "" }); }}>{t("devices.assign")}</Button>
                        <Button size="sm" variant="ghost" onClick={() => ask("rotate", d)}>{t("devices.rotate")}</Button>
                        <Button size="sm" variant="ghost" onClick={() => ask("revoke", d)}>{t("devices.revoke")}</Button>
                      </div>
                    ) : null}
                  </div>
                )}
                onRowClick={(d) => d.status === "active" && u.set({ selected: d.id })}
                rowClassName={(d) => (d.id === selected ? "bg-ink-wash" : undefined)}
                shortcuts={{ group: t("devices.title"), primary: true, actions: [{ keys: "o", description: t("devices.camera_pick"), run: (d) => (d.status === "active" ? u.set({ selected: d.id }) : false) }] }}
                emptyState={<EmptyState title={t("devices.empty")} body={t("devices.empty_hint")} action={<Button variant="ghost" onClick={() => setReg(true)}><Icon name="plus" size={15} />{t("devices.register")}</Button>} />}
              />
              {data ? <p className="m-0 mt-14 border-t border-rule pt-12 font-sans text-caption text-dim-2">{t("devices.showing", { n: Math.min(rows.length, 100), total: data.length })} {t("devices.online_means")}</p> : null}
            </Panel>
          )}
          <Callout icon="info" title={t("devices.final")}>{t("devices.final_body")}</Callout>
        </div>
        <div className="2xl:sticky 2xl:top-0">
          {cam ? (
            <CameraPanel id={cam.id} name={cam.name} />
          ) : (
            <Panel>
              <SectionLabel>{t("devices.camera_pick")}</SectionLabel>
              <EmptyState title={t("devices.camera_pick_title")} body={t("devices.camera_pick_hint")} />
            </Panel>
          )}
        </div>
      </div>

      <Modal open={reg} onClose={() => setReg(false)} title={t("devices.register")}>
        <div className="flex flex-col gap-18">
          {err ? <Notice title={err} /> : null}
          <Field id={`${fid}-name`} label={t("devices.name")}><Input id={`${fid}-name`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} /></Field>
          <Field id={`${fid}-doc`} label={t("devices.doctor_ident")} helper={t("devices.doctor_hint")}><Input id={`${fid}-doc`} value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })} /></Field>
          <div className="flex justify-end gap-12 border-t border-rule pt-18">
            <Button variant="ghost" onClick={() => setReg(false)}>{t("common.cancel")}</Button>
            <Button busy={busy} disabled={form.name.trim().length < 2} onClick={register}>{t("devices.register")}</Button>
          </div>
        </div>
      </Modal>
      <Modal open={!!assign} onClose={() => setAssign(null)} title={t("devices.assign_title", { name: assign?.d.name ?? "" })}>
        <div className="flex flex-col gap-18">
          {err ? <Notice title={err} /> : null}
          <Field id={`${fid}-asg`} label={t("devices.doctor_ident")} helper={t("devices.assign_hint", { name: assign?.d.doctor_name ?? t("devices.unassigned") })}><Input id={`${fid}-asg`} value={assign?.doctor ?? ""} onChange={(e) => setAssign(assign ? { ...assign, doctor: e.target.value } : null)} /></Field>
          <div className="flex justify-end gap-12 border-t border-rule pt-18">
            <Button variant="ghost" onClick={() => setAssign(null)}>{t("common.cancel")}</Button>
            <Button busy={busy} onClick={doAssign}>{assign?.doctor.trim() ? t("devices.assign") : t("devices.unassign")}</Button>
          </div>
        </div>
      </Modal>
      <Modal open={!!secret} onClose={() => { if (copied) closeSecret(); }} title={t("devices.secret_title")} className="max-w-[640px]">
        <div className="flex flex-col gap-14">
          <Callout tone="risk" icon="alert" title={t("devices.once")}>{t("devices.secret_note", { name: secret?.name ?? "" })}</Callout>
          <Facts items={[{ label: t("devices.device_id"), value: <span className="break-all font-num text-caption">{secret?.id}</span> }]} />
          <div>
            <p className="m-0 mb-4 font-sans text-caption text-dim-2">{t("devices.secret")}</p>
            <p className="m-0 break-all rounded-sm bg-ink-wash p-12 font-num text-body-s">{secret?.secret}</p>
          </div>
          <div>
            <p className="m-0 mb-4 font-sans text-caption text-dim-2">{t("devices.snippet")}</p>
            <pre className="m-0 whitespace-pre-wrap break-all rounded-sm bg-ink-wash p-12 font-mono text-caption">{`#define DEVICE_ID "${secret?.id ?? ""}"\n#define DEVICE_SECRET "${secret?.secret ?? ""}"`}</pre>
            <p className="m-0 mt-8 text-caption text-dim-2">{t("devices.snippet_note")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-14">
            <Button variant="ghost" onClick={() => { void navigator.clipboard?.writeText(secret?.secret ?? ""); }}><Icon name="copy" size={15} />{t("devices.copy")}</Button>
            <label className="flex items-center gap-8 text-body-s"><input type="checkbox" checked={copied} onChange={(e) => setCopied(e.target.checked)} className="h-[18px] w-[18px] accent-ink" />{t("devices.copied")}</label>
          </div>
          <div className="flex justify-end border-t border-rule pt-18"><Button disabled={!copied} onClick={closeSecret}>{t("devices.done")}</Button></div>
        </div>
      </Modal>
      {dialog}
    </>
  );
}

export default function DevicesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Devices />
    </Suspense>
  );
}
