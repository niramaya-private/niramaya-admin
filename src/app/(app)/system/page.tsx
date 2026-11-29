"use client";
import { useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/use-api";
import { Button } from "@/components/shadcn/button";
import { Notice, Panel, SectionLabel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout, LedgerRow } from "@/components/app/blocks";
import { Chip, Status } from "@/components/app/chip";
import { Facts } from "@/components/app/drawer";
import { Icon } from "@/components/app/icons";
import { clock } from "@/components/app/format";
import { errText, t } from "@/i18n";

type Model = { configured: boolean; breaker?: string; models?: Record<string, string>; last_error?: string | null; last_error_at?: string | number | null; retry_in_s?: number | null };
type Sys = { version: string; env: string; postgres: string; neo4j: string; storage: string; providers: Record<string, boolean | string | Model> };

type Health = Record<string, unknown>;
type Interaction = Record<string, unknown>;

/** "half-open" and "half_open" are the same state. Anything the API sends that is not one of the three is shown as it came. */
const breakerKey = (b: string | undefined) => (b ?? "").toLowerCase().replace(/-/g, "_");
const breakerLabel = (b: string | undefined) => (["closed", "half_open", "open"].includes(breakerKey(b)) ? t(`system.breaker.${breakerKey(b)}`) : String(b ?? ""));
const KNOWN_ERR = new Set(["LLM_QUOTA", "QUOTA", "KEY_REJECTED", "HTTP", "NETWORK", "BAD_RESPONSE", "OPEN"]);
/** The last error as a clause: the code in words when it is a known one, and the time when the API gives it. Nothing is guessed when it gives neither. */
function lastError(code: unknown, at: unknown): string {
  const c = typeof code === "string" && code ? code : null;
  const time = typeof at === "number" ? new Date(at * 1000).toISOString() : typeof at === "string" && at ? at : null;
  if (!c) return t("system.last_error_none");
  const words = KNOWN_ERR.has(c) ? t(`system.err.${c}`) : c;
  return time ? t("system.last_error_at", { words, time: clock(time) }) : t("system.last_error", { words });
}

/** Seconds left until the breaker retries. It ticks locally and re-anchors when the server value changes, so a data refresh changes the number and nothing else (plain text, no transition). */
function RetryIn({ s }: { s: number }) {
  const until = useRef(0);
  const [, tick] = useState(0);
  const last = useRef<number | null>(null);
  if (last.current !== s) { last.current = s; until.current = Date.now() + s * 1000; }
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((until.current - Date.now()) / 1000));
  return <>{left > 0 ? t("system.retry_in", { s: left }) : ""}</>;
}

/** Says in words what a model breaker that is not closed means, and what the model last reported. */
function BreakerNote({ name, state, err, at, retry }: { name: string; state: string | undefined; err?: unknown; at?: unknown; retry?: number | null }) {
  const k = breakerKey(state);
  if (k !== "half_open" && k !== "open") return null;
  return (
    <Callout className="mt-14" tone="risk" icon="alert" title={t(`system.breaker_title.${k}`, { name })}>
      <span className="block">{t(`system.breaker_note.${k}`)}</span>
      <span className="mt-4 block font-num text-caption">{lastError(err, at)}{k === "open" && retry ? <> <RetryIn s={retry} /></> : null}</span>
    </Callout>
  );
}
const text = (v: unknown) => (v == null ? "" : typeof v === "object" ? "" : String(v));

/**
 * Agent health and the interaction log. The agent service owns these two endpoints; until they answer, this card says so
 * plainly and keeps working (an unreachable service is Not checked, never healthy).
 */
function AgentPanel({ health }: { health: ReturnType<typeof useApi<Health>> }) {
  const log = useApi<Interaction[]>("/api/admin/agent/interactions?limit=10");
  const down = !!health.error;
  const entries = health.data && typeof health.data === "object" ? Object.entries(health.data).filter(([k, v]) => typeof v !== "object" && !["last_error", "last_error_at", "retry_in_s"].includes(k)) : [];
  const rows = Array.isArray(log.data) ? log.data : [];
  return (
    <Panel>
      <SectionLabel>{t("system.agent")}</SectionLabel>
      {health.loading ? <Skeleton className="mt-12 h-[64px] w-full rounded-panel opacity-30" /> : down ? (
        <div className="mt-12 flex items-center gap-10"><Status s="not_checked" label={t("status.not_checked")} /><span className="text-body-s text-dim-2">{t("system.agent_unavailable")}</span></div>
      ) : (
        <ul className="m-0 mt-6 list-none p-0">
          {entries.map(([k, v]) => (
            <LedgerRow key={k} label={k.replace(/_/g, " ")}>
              {typeof v === "boolean" ? (v ? <Status s="active" label={t("system.up")} /> : <Chip tone="stop" icon="alert">{t("system.down")}</Chip>) : k === "breaker" ? <Chip tone={breakerKey(String(v)) === "closed" ? "on" : "stop"} icon={breakerKey(String(v)) === "closed" ? "check" : "alert"}>{breakerLabel(String(v))}</Chip> : <span className="font-num text-caption">{text(v)}</span>}
            </LedgerRow>
          ))}
        </ul>
      )}
      <SectionLabel className="mt-18">{t("system.agent_log")}</SectionLabel>
      {log.error ? <p className="m-0 mt-8 text-body-s text-dim-2">{t("system.agent_log_unavailable")}</p> : rows.length === 0 ? <p className="m-0 mt-8 text-body-s text-dim-2">{t("system.agent_log_empty")}</p> : (
        <ul className="m-0 mt-6 list-none p-0">
          {rows.map((r, i) => (
            <LedgerRow key={String(r.id ?? i)} label={text(r.tool ?? r.kind ?? r.action ?? r.agent) || t("system.agent_event")}>
              <span className="whitespace-nowrap font-num text-caption text-dim-2">{text(r.status ?? r.outcome)} {r.ts || r.created_at ? clock(String(r.ts ?? r.created_at)) : ""}</span>
            </LedgerRow>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function System() {
  const { data, error, reload, fetching } = useApi<Sys>("/api/admin/system");
  const health = useApi<Health>("/api/admin/agent/health");
  const [at, setAt] = useState(() => new Date().toISOString());
  if (error) return <><TitleBar title={t("system.title")} /><Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} /></>;
  if (!data) return <><TitleBar title={t("system.title")} /><Skeleton className="h-[240px] w-full rounded-panel opacity-30" /></>;
  const svc = [["Postgres", data.postgres], ["Neo4j", data.neo4j], [t("system.storage"), data.storage]] as const;
  const up = svc.filter(([, s]) => s === "up").length;
  const label = (s: string) => (s === "up" ? "ok" : s.startsWith("down") ? "down" : "unchecked");
  const allUp = up === svc.length;
  return (
    <>
      <TitleBar
        title={t("system.title")}
        actions={<Button busy={fetching} onClick={() => { reload(); setAt(new Date().toISOString()); }}><Icon name="refresh" size={15} />{t("system.check")}</Button>}
      />
      <Callout className="mb-22" tone={allUp ? "quiet" : "risk"} icon={allUp ? "check" : "alert"} title={t("system.answer", { a: up, b: svc.length })} />
      <div className="grid items-start gap-22 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <SectionLabel>{t("system.services")}</SectionLabel>
          <ul className="m-0 mt-6 list-none p-0">
            {svc.map(([n, s]) => (
              <LedgerRow key={n} label={<span><b className="font-semibold">{n}</b>{s !== "up" ? <span className="ml-8 font-num text-caption text-dim-2">{s}</span> : null}</span>}>
                <span className="whitespace-nowrap font-num text-caption text-dim-2">{clock(at)}</span>
                {label(s) === "ok" ? <Status s="active" label={t("system.up")} /> : label(s) === "down" ? <Chip tone="stop" icon="alert">{t("system.down")}</Chip> : <Status s="not_checked" label={t("status.not_checked")} />}
              </LedgerRow>
            ))}
          </ul>
        </Panel>
        <div className="flex flex-col gap-22">
          <Panel>
            <SectionLabel>{t("system.providers")}</SectionLabel>
            <ul className="m-0 mt-6 list-none p-0">
              {Object.entries(data.providers).map(([n, s]) => (
                <LedgerRow key={n} label={n === "tts" ? "TTS" : n.charAt(0).toUpperCase() + n.slice(1)}>
                  {typeof s === "object" && s !== null ? (
                    <span className="flex items-center gap-8">
                      {s.models?.chat ? <span className="whitespace-nowrap font-num text-caption text-dim-2">{s.models.chat}</span> : null}
                      {s.breaker && breakerKey(s.breaker) !== "closed" ? <Chip tone="stop" icon="alert">{breakerLabel(s.breaker)}</Chip> : null}
                      {s.configured ? <Status s="active" label={t("system.on")} /> : <Chip tone="draft" icon="pencil">{t("system.offline_fake")}</Chip>}
                    </span>
                  ) : typeof s === "boolean" ? (s ? <Status s="active" label={t("system.on")} /> : <Chip tone="draft" icon="pencil">{t("system.offline_fake")}</Chip>) : <Chip tone="off">{s}</Chip>}
                </LedgerRow>
              ))}
            </ul>
            {Object.entries(data.providers).map(([n, s]) => {
              if (typeof s !== "object" || s === null) return null;
              const h = health.data as Health | null;
              // The provider object is the source; the agent health card only fills what it leaves out.
              const err = s.last_error ?? h?.last_error;
              const at = s.last_error_at ?? h?.last_error_at;
              return <BreakerNote key={n} name={n.charAt(0).toUpperCase() + n.slice(1)} state={s.breaker} err={err} at={at} retry={s.retry_in_s} />;
            })}
          </Panel>
          <AgentPanel health={health} />
          <Panel>
            <SectionLabel>{t("system.build")}</SectionLabel>
            <Facts className="mt-14" items={[{ label: t("system.version_k"), value: <span className="whitespace-nowrap font-num text-caption">{data.version}</span> }, { label: t("system.env"), value: <span className="whitespace-nowrap font-num text-caption">{data.env}</span> }, { label: t("system.console"), value: <span className="whitespace-nowrap font-num text-caption">{process.env.NEXT_PUBLIC_APP_VERSION}</span> }]} />
          </Panel>
        </div>
      </div>
    </>
  );
}
