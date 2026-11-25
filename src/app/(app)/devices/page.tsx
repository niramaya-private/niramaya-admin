"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, tokenStore } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { Device } from "@/lib/types";
import { Button, Chip, Dialog, Empty, ErrorNote, Field, Icon, Loading, Notice, PageHeader, Panel, Row, SkeletonRows, Status, Table, Td, useToast, rel } from "@/components/ui";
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
    let fps = 0, windowStart = Date.now();
    const base = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000";
    // One websocket: the device pushes frames, the server relays each one as it arrives. Reconnects by itself if it drops.
    const connect = () => {
      const tok = tokenStore.get();
      if (!tok) { setErr(t("error.MFA_REQUIRED")); return; }
      ws = new WebSocket(`${base}/api/admin/camera/${id}/ws?token=${encodeURIComponent(tok.access)}`);
      ws.binaryType = "blob";
      ws.onmessage = (e) => {
        if (typeof e.data === "string") {
          try { const m = JSON.parse(e.data); if (m.type === "device") setSt((x) => ({ ...(x ?? {}), live: !!m.online })); else setSt((x) => ({ ...(x ?? {}), live: true, frames: m.frames, candidates: m.candidates, decoded: m.decoded, mean: m.mean })); } catch { /* ignore */ }
          return;
        }
        const u = URL.createObjectURL(e.data as Blob);
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = u; setSrc(u); setErr(null); lastFrame.current = Date.now(); setStale(false);
        fps++; const now = Date.now();
        if (now - windowStart >= 2000) { setRate(Math.round((fps * 1000) / (now - windowStart))); fps = 0; windowStart = now; }
      };
      ws.onclose = (e) => {
        if (!alive) return;
        if (e.code === 4401 || e.code === 4403 || e.code === 1006) setErr(t("devices.camera_ws_closed"));
        retry = setTimeout(connect, 2000);
      };
    };
    connect();
    return () => { alive = false; clearTimeout(retry); ws?.close(); if (url.current) URL.revokeObjectURL(url.current); url.current = null; setSrc(null); setSt(null); setRate(0); };
  }, [id]);
  useEffect(() => { const h = setInterval(() => setStale(lastFrame.current > 0 && Date.now() - lastFrame.current > 8000), 2000); return () => clearInterval(h); }, []);
  const dark = st?.mean != null && st.mean < 40, washed = st?.mean != null && st.mean > 230;
  const state = err ? "lost" : !src ? "waiting" : stale ? "stale" : dark ? "dark" : washed ? "washed" : "live";
  return (
    <Panel title={t("devices.camera_title", { name })} action={state === "live" ? <Chip tone="on" icon="wifi">{t("devices.camera_live")}</Chip> : <Chip tone="draft" icon="dash">{t(`devices.cam.${state}`)}</Chip>}>
      <div className="stack">
        <div className="camview">
          {src ? <img src={src} alt={t("devices.camera_alt")} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            : <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "var(--surface)", textAlign: "center", padding: 16 }}>{err ?? t("devices.camera_waiting")}</div>}
          {rate > 0 && <div className="tl"><span className="chip">{t("devices.camera_fps", { n: rate })}</span></div>}
        </div>
        {st?.mean != null && <div className="row" role="group" aria-label={t("devices.brightness")}><span>{t("devices.brightness")}</span><div className="meter grow" style={{ flex: 1 }}><i style={{ width: `${(st.mean / 255) * 100}%` }} /></div><span className="mono">{st.mean} / 255</span></div>}
        {st?.frames != null && <p className="mono muted" style={{ margin: 0 }}>{t("devices.camera_stats", { frames: st.frames, cand: st.candidates ?? 0, dec: st.decoded ?? 0 })}</p>}
        <Notice tone="wash" icon="camera" title={t("devices.camera_note")}>{t("devices.camera_hint")}</Notice>
        <div className="chips"><span className="muted" style={{ fontSize: 12 }}>{t("devices.other_states")}</span><Chip tone="draft" icon="clock">{t("devices.cam.waiting")}</Chip><Chip tone="check" icon="alert">{t("devices.cam.stale")}</Chip><Chip tone="check" icon="alert">{t("devices.cam.dark")}</Chip><Chip tone="check" icon="alert">{t("devices.cam.washed")}</Chip><Chip tone="stop" icon="alert">{t("devices.cam.lost")}</Chip></div>
      </div>
    </Panel>
  );
}

function Devices() {
  const u = useUrlState();
  const status = u.get("status"), q = u.get("q"), selected = u.get("selected");
  const { data, error, reload } = useApi<Device[]>("/api/admin/devices");
  const toast = useToast();
  const [reg, setReg] = useState(false);
  const [form, setForm] = useState({ name: "", doctor: "" });
  const [secret, setSecret] = useState<{ id: string; name: string; secret: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | { kind: "revoke" | "rotate" | "all"; d?: Device }>(null);
  useEffect(() => { if (u.get("new")) { setReg(true); u.set({ new: null }); } }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn: () => Promise<void>) => { setErr(null); try { await fn(); await reload(); } catch (e) { setErr(errText(e)); toast(errText(e), "danger"); } };
  const [now] = useState(() => Date.now());  // read once, the list is refreshed on every action
  const online = (d: Device) => !!d.last_seen_at && now - new Date(d.last_seen_at).getTime() < 5 * 60 * 1000;
  const stat = (d: Device) => (d.status === "revoked" ? "revoked" : online(d) ? "online" : "offline");
  const rows = (data ?? []).filter((d) => (!status || stat(d) === status) && (!q || `${d.name} ${d.doctor_name ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const cam = (data ?? []).find((d) => d.id === selected && d.status === "active") ?? null;
  const closeSecret = () => { setSecret(null); setCopied(false); };
  return (
    <>
      <PageHeader title={t("devices.title")} sub={t("devices.sub")} action={<><Button variant="danger" onClick={() => setConfirm({ kind: "all" })}>{t("devices.revoke_all")}</Button><Button variant="primary" icon="plus" onClick={() => setReg(true)}>{t("devices.register")}</Button></>} />
      <div className="filters">
        <input className="input" aria-label={t("devices.search")} placeholder={t("devices.search")} value={q} onChange={(e) => u.set({ q: e.target.value })} />
        <select className="select" aria-label={t("common.status")} value={status} onChange={(e) => u.set({ status: e.target.value })}><option value="">{t("devices.any_status")}</option>{["online", "offline", "revoked"].map((s) => <option key={s} value={s}>{t(`devices.${s}`)}</option>)}</select>
        <span className="urlline">{u.hint() || "?status="}</span>
      </div>
      {err && <div style={{ marginBottom: 12 }}><ErrorNote message={err} /></div>}
      <div className="split wide">
        <div className="stack">
          {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : (
            <Table caption={t("devices.title")} head={[t("devices.name"), t("devices.id"), t("devices.doctor"), t("common.status"), t("devices.last_seen"), { label: "", cls: "act" }]}
              footer={data ? <span>{t("devices.showing", { n: Math.min(rows.length, 100), total: data.length })} {t("devices.online_means")}</span> : undefined}>
              {!data ? <SkeletonRows cols={6} /> : rows.length === 0 ? <tr><td colSpan={6}><Empty title={t("devices.empty")} hint={t("devices.empty_hint")} icon="cpu" action={<Button icon="plus" onClick={() => setReg(true)}>{t("devices.register")}</Button>} /></td></tr> :
                rows.slice(0, 100).map((d) => (
                  <Row key={d.id} selected={d.id === selected} onOpen={() => d.status === "active" && u.set({ selected: d.id })}>
                    <Td><b style={{ fontWeight: 500 }}>{d.name}</b></Td><Td className="mono muted">{d.id.slice(0, 8)}</Td>
                    <Td>{d.doctor_name ?? <span className="muted">{t("devices.unassigned")}</span>}</Td>
                    <Td><Status s={stat(d)} label={t(`devices.${stat(d)}`)} /></Td>
                    <Td>{d.status === "revoked" ? t("devices.revoked_on") : rel(d.last_seen_at)}</Td>
                    <Td className="act">{d.status === "active" && <>
                      <Button size="sm" aria-label={t("devices.camera_of", { name: d.name })} onClick={(e) => { e.stopPropagation(); u.set({ selected: d.id }); }}><Icon name="camera" /></Button>
                      <Button size="sm" onClick={(e) => { e.stopPropagation(); setConfirm({ kind: "rotate", d }); }}>{t("devices.rotate")}</Button>
                      <Button size="sm" variant="danger" onClick={(e) => { e.stopPropagation(); setConfirm({ kind: "revoke", d }); }}>{t("devices.revoke")}</Button></>}</Td>
                  </Row>))}
            </Table>)}
          <Notice tone="wash" icon="info" title={t("devices.final")}>{t("devices.final_body")}</Notice>
        </div>
        <div className="sticky" style={{ maxWidth: 480 }}>
          {cam ? <CameraPanel id={cam.id} name={cam.name} /> : <Panel title={t("devices.camera_pick")}><Empty icon="camera" title={t("devices.camera_pick_title")} hint={t("devices.camera_pick_hint")} /></Panel>}
        </div>
      </div>

      <Dialog open={reg} onClose={() => setReg(false)} title={t("devices.register")}
        footer={<><Button onClick={() => setReg(false)}>{t("common.cancel")}</Button><Button variant="primary" disabled={form.name.trim().length < 2} onClick={() => run(async () => { const r = await api<{ id: string; name: string; secret: string }>("/api/admin/devices", { body: { name: form.name, doctor: form.doctor || null } }); setSecret(r.data); setCopied(false); setReg(false); setForm({ name: "", doctor: "" }); })}>{t("devices.register")}</Button></>}>
        <div className="stack">
          <Field label={t("devices.name")}>{(id) => <input id={id} className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} />}</Field>
          <Field label={t("devices.doctor_ident")} hint={t("devices.doctor_hint")}>{(id) => <input id={id} className="input" value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })} />}</Field>
        </div>
      </Dialog>
      <Dialog open={!!secret} onClose={() => { if (copied) closeSecret(); }} title={t("devices.secret_title")} wide
        footer={<Button variant="primary" disabled={!copied} onClick={closeSecret}>{t("devices.done")}</Button>}>
        <div className="stack">
          <Notice tone="check" icon="alert" title={t("devices.once")}>{t("devices.secret_note", { name: secret?.name ?? "" })}</Notice>
          <dl className="dl" style={{ gridTemplateColumns: "100px 1fr" }}><dt>{t("devices.device_id")}</dt><dd className="mono">{secret?.id}</dd></dl>
          <div><div className="lbl" style={{ marginBottom: 4 }}>{t("devices.secret")}</div><div className="secretbox">{secret?.secret}</div></div>
          <div><div className="lbl" style={{ marginBottom: 4 }}>{t("devices.snippet")}</div><pre className="mono" style={{ margin: 0, padding: 12, background: "var(--wash)", border: "1px solid var(--line)", borderRadius: 8, overflow: "auto", fontSize: 12 }}>{`#define DEVICE_ID "${secret?.id ?? ""}"\n#define DEVICE_SECRET "${secret?.secret ?? ""}"`}</pre><p className="nav-note">{t("devices.snippet_note")}</p></div>
          <div className="row"><Button icon="copy" onClick={() => { void navigator.clipboard?.writeText(secret?.secret ?? ""); }}>{t("devices.copy")}</Button>
            <label className="check"><input type="checkbox" checked={copied} onChange={(e) => setCopied(e.target.checked)} />{t("devices.copied")}</label></div>
        </div>
      </Dialog>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm ? t(`devices.confirm.${confirm.kind}.title`) : ""}
        footer={<><Button onClick={() => setConfirm(null)}>{t("common.cancel")}</Button>
          <Button variant="danger" onClick={() => { const c = confirm!; setConfirm(null); void run(async () => {
            if (c.kind === "all") { await api("/api/admin/devices/revoke-all", { body: {} }); toast(t("devices.needs_approval")); }
            else if (c.kind === "revoke") { await api(`/api/admin/devices/${c.d!.id}/revoke`, { body: {} }); toast(t("devices.revoked_ok")); }
            else { const r = await api<{ id: string; name: string; secret: string }>(`/api/admin/devices/${c.d!.id}/rotate-secret`, { body: {} }); setSecret(r.data); setCopied(false); } }); }}>{t("common.confirm")}</Button></>}>
        <p>{confirm && t(`devices.confirm.${confirm.kind}.body`, { name: confirm.d?.name ?? "" })}</p>
      </Dialog>
    </>
  );
}
export default function DevicesPage() { return <Suspense fallback={<Loading />}><Devices /></Suspense>; }
