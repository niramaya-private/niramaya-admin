"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Button } from "@/components/shadcn/button";
import { Notice, Panel, SectionLabel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout, LedgerRow } from "@/components/app/blocks";
import { Chip, Status } from "@/components/app/chip";
import { Facts } from "@/components/app/drawer";
import { Icon } from "@/components/app/icons";
import { clock } from "@/components/app/format";
import { errText, t } from "@/i18n";

type Model = { configured: boolean; breaker?: string; models?: Record<string, string> };
type Sys = { version: string; env: string; postgres: string; neo4j: string; storage: string; providers: Record<string, boolean | string | Model> };

type Health = Record<string, unknown>;
type Interaction = Record<string, unknown>;
const text = (v: unknown) => (v == null ? "" : typeof v === "object" ? "" : String(v));

/**
 * Agent health and the interaction log. The agent service owns these two endpoints; until they answer, this card says so
 * plainly and keeps working (an unreachable service is Not checked, never healthy).
 */
function AgentPanel() {
  const health = useApi<Health>("/api/admin/agent/health");
  const log = useApi<Interaction[]>("/api/admin/agent/interactions?limit=10");
  const down = !!health.error;
  const entries = health.data && typeof health.data === "object" ? Object.entries(health.data).filter(([, v]) => typeof v !== "object") : [];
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
              {typeof v === "boolean" ? (v ? <Status s="active" label={t("system.up")} /> : <Chip tone="stop" icon="alert">{t("system.down")}</Chip>) : <span className="font-num text-caption">{text(v)}</span>}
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
                      {s.breaker && s.breaker !== "closed" ? <Chip tone="stop" icon="alert">{s.breaker}</Chip> : null}
                      {s.configured ? <Status s="active" label={t("system.on")} /> : <Chip tone="draft" icon="pencil">{t("system.offline_fake")}</Chip>}
                    </span>
                  ) : typeof s === "boolean" ? (s ? <Status s="active" label={t("system.on")} /> : <Chip tone="draft" icon="pencil">{t("system.offline_fake")}</Chip>) : <Chip tone="off">{s}</Chip>}
                </LedgerRow>
              ))}
            </ul>
          </Panel>
          <AgentPanel />
          <Panel>
            <SectionLabel>{t("system.build")}</SectionLabel>
            <Facts className="mt-14" items={[{ label: t("system.version_k"), value: <span className="whitespace-nowrap font-num text-caption">{data.version}</span> }, { label: t("system.env"), value: <span className="whitespace-nowrap font-num text-caption">{data.env}</span> }, { label: t("system.console"), value: <span className="whitespace-nowrap font-num text-caption">{process.env.NEXT_PUBLIC_APP_VERSION}</span> }]} />
          </Panel>
        </div>
      </div>
    </>
  );
}
