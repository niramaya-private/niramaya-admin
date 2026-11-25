"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, tokenStore } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Device } from "@/lib/types";
import { Badge, Button, Dialog, Empty, ErrorNote, Field, inputCls, Loading, PageHeader, Table, Td, useToast, when } from "@/components/ui";
import { errText, t } from "@/i18n";

type CamStatus = { live: boolean; age_s?: number; frames?: number; candidates?: number; decoded?: number; state?: string };

/** The latest frame the device's QR scanner saw, refreshed every 1.5 s. Only devices flashed with the view build send frames. */
function CameraView({ id, name, onClose }: { id: string | null; name: string; onClose: () => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [st, setSt] = useState<CamStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [rate, setRate] = useState(0);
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
          try { const m = JSON.parse(e.data); if (m.type === "device") setSt((x) => ({ ...(x ?? {}), live: !!m.online })); else setSt((x) => ({ ...(x ?? {}), live: true, frames: m.frames, candidates: m.candidates, decoded: m.decoded })); } catch { /* ignore */ }
          return;
        }
        const u = URL.createObjectURL(e.data as Blob);
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = u; setSrc(u); setErr(null);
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
  return (
    <Dialog open={!!id} onClose={onClose} title={t("devices.camera_title", { name })} wide>
      {src ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={src} alt={t("devices.camera_alt")} className="mx-auto w-full max-w-xl rounded-lg border border-line" /> : <p className="py-8 text-center text-muted">{err ?? t("devices.camera_waiting")}</p>}
      {st && <p className="mt-3 text-sm" role="status">{st.live ? <Badge tone="ok">{t("devices.camera_live")}</Badge> : <Badge tone="warn">{t("devices.camera_stale")}</Badge>} {rate > 0 && <span className="mr-2 font-medium">{t("devices.camera_fps", { n: rate })}</span>}{st.frames != null && t("devices.camera_stats", { frames: st.frames, cand: st.candidates ?? 0, dec: st.decoded ?? 0 })}</p>}
      {err && src && <div className="mt-2"><ErrorNote message={err} /></div>}
      <p className="mt-3 text-xs text-muted">{t("devices.camera_hint")}</p>
    </Dialog>
  );
}

function Devices() {
  const params = useSearchParams();
  const { data, error, reload } = useApi<Device[]>("/api/admin/devices");
  const toast = useToast();
  const [reg, setReg] = useState(false);
  const [cam, setCam] = useState<Device | null>(null);
  const [form, setForm] = useState({ name: "", doctor: "" });
  const [secret, setSecret] = useState<{ id: string; name: string; secret: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | { kind: "revoke" | "rotate" | "all"; d?: Device }>(null);
  useEffect(() => { if (params.get("new")) setReg(true); }, [params]);
  const run = async (fn: () => Promise<void>) => { setErr(null); try { await fn(); await reload(); } catch (e) { setErr(errText(e)); toast(errText(e), "danger"); } };
  const [now] = useState(() => Date.now());  // read once, the list is refreshed on every action
  const online = (d: Device) => !!d.last_seen_at && now - new Date(d.last_seen_at).getTime() < 5 * 60 * 1000;
  return (
    <>
      <PageHeader title={t("devices.title")} sub={t("devices.sub")} action={<div className="flex gap-2"><Button variant="outline" onClick={() => setConfirm({ kind: "all" })}>{t("devices.revoke_all")}</Button><Button onClick={() => setReg(true)}>{t("devices.register")}</Button></div>} />
      {err && <div className="mb-3"><ErrorNote message={err} /></div>}
      {error ? <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} /> : !data ? <Loading /> : data.length === 0 ? <Empty title={t("devices.empty")} hint={t("devices.empty_hint")} /> : (
        <Table caption={t("devices.title")} head={[t("devices.name"), t("devices.doctor"), t("common.status"), t("devices.last_seen"), ""]}>
          {data.slice(0, 100).map((d) => (
            <tr key={d.id}><Td className="font-medium">{d.name}<p className="font-mono text-xs text-muted">{d.id.slice(0, 8)}</p></Td><Td>{d.doctor_name ?? <span className="text-muted">{t("devices.unassigned")}</span>}</Td>
              <Td>{d.status === "revoked" ? <Badge tone="danger">{t("devices.revoked")}</Badge> : online(d) ? <Badge tone="ok">{t("devices.online")}</Badge> : <Badge>{t("devices.offline")}</Badge>}</Td>
              <Td>{when(d.last_seen_at)}</Td>
              <Td className="text-right">{d.status === "active" && <div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setCam(d)}>{t("devices.camera")}</Button><Button size="sm" variant="outline" onClick={() => setConfirm({ kind: "rotate", d })}>{t("devices.rotate")}</Button><Button size="sm" variant="outline" onClick={() => setConfirm({ kind: "revoke", d })}>{t("devices.revoke")}</Button></div>}</Td></tr>))}
        </Table>)}
      {data && data.length > 100 && <p className="mt-2 text-xs text-muted">{t("devices.showing", { n: 100, total: data.length })}</p>}
      <CameraView id={cam?.id ?? null} name={cam?.name ?? ""} onClose={() => setCam(null)} />
      <Dialog open={reg} onClose={() => setReg(false)} title={t("devices.register")}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await api<{ id: string; name: string; secret: string }>("/api/admin/devices", { body: { name: form.name, doctor: form.doctor || null } }); setSecret(r.data); setReg(false); setForm({ name: "", doctor: "" }); }); }}>
          <Field label={t("devices.name")}>{(id) => <input id={id} className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} />}</Field>
          <Field label={t("devices.doctor_ident")} hint={t("devices.doctor_hint")}>{(id) => <input id={id} className={inputCls} value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })} />}</Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setReg(false)}>{t("common.cancel")}</Button><Button type="submit">{t("devices.register")}</Button></div>
        </form>
      </Dialog>
      <Dialog open={!!secret} onClose={() => setSecret(null)} title={t("devices.secret_title")}>
        <p className="mb-2 text-sm">{t("devices.secret_note", { name: secret?.name ?? "" })}</p>
        <code className="block break-all rounded-lg border border-line bg-paper p-3 font-mono text-xs select-all">{secret?.secret}</code>
        <p className="mt-2 text-xs text-muted">{t("devices.device_id")}: <span className="font-mono">{secret?.id}</span></p>
        <div className="mt-4 flex justify-end"><Button onClick={() => setSecret(null)}>{t("devices.copied")}</Button></div>
      </Dialog>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm ? t(`devices.confirm.${confirm.kind}.title`) : ""}>
        <p className="mb-4 text-sm">{confirm && t(`devices.confirm.${confirm.kind}.body`, { name: confirm.d?.name ?? "" })}</p>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirm(null)}>{t("common.cancel")}</Button>
          <Button variant="danger" onClick={() => { const c = confirm!; setConfirm(null); run(async () => {
            if (c.kind === "all") { await api("/api/admin/devices/revoke-all", { body: {} }); toast(t("devices.needs_approval")); }
            else if (c.kind === "revoke") { await api(`/api/admin/devices/${c.d!.id}/revoke`, { body: {} }); toast(t("devices.revoked_ok")); }
            else { const r = await api<{ id: string; name: string; secret: string }>(`/api/admin/devices/${c.d!.id}/rotate-secret`, { body: {} }); setSecret(r.data); } }); }}>{t("common.confirm")}</Button></div>
      </Dialog>
    </>
  );
}
export default function DevicesPage() { return <Suspense fallback={<Loading />}><Devices /></Suspense>; }
