"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Button, Chip, ErrorNote, Loading, Notice, PageHeader, Panel, Status, Table, Td, clock } from "@/components/ui";
import { errText, t } from "@/i18n";

type Sys = { version: string; env: string; postgres: string; neo4j: string; storage: string; providers: Record<string, boolean | string> };

export default function System() {
  const { data, error, reload, loading } = useApi<Sys>("/api/admin/system");
  const [at, setAt] = useState(() => new Date().toISOString());
  if (error) return <><PageHeader title={t("system.title")} /><ErrorNote message={errText(error)} onRetry={reload} /></>;
  if (!data) return <><PageHeader title={t("system.title")} /><Loading rows={5} /></>;
  const svc = [["Postgres", data.postgres], ["Neo4j", data.neo4j], [t("system.storage"), data.storage]] as const;
  const up = svc.filter(([, s]) => s === "up").length;
  const label = (s: string) => (s === "up" ? "ok" : s.startsWith("down") ? "down" : "unchecked");
  return (
    <>
      <PageHeader title={t("system.title")} sub={t("system.sub")} action={<Button variant="primary" icon="refresh" disabled={loading} onClick={() => { void reload(); setAt(new Date().toISOString()); }}>{t("system.check")}</Button>} />
      <div style={{ marginBottom: 16 }}><Notice tone={up === svc.length ? "neem" : "check"} icon={up === svc.length ? "check" : "alert"} title={t("system.answer", { a: up, b: svc.length })}>{t("system.notice_sub")}</Notice></div>
      <div className="cols2" style={{ gridTemplateColumns: "1.4fr 1fr" }}>
        <Panel title={t("system.services")} tight>
          <Table caption={t("system.services")} head={[t("system.service"), t("common.status"), t("system.detail"), t("system.last_check")]}>
            {svc.map(([n, s]) => <tr key={n}><Td>{n}</Td><Td>{label(s) === "ok" ? <Status s="active" label={t("system.up")} /> : label(s) === "down" ? <Chip tone="stop" icon="alert">{t("system.down")}</Chip> : <Status s="not_checked" label={t("status.not_checked")} />}</Td><Td className="mono muted">{s === "up" ? "-" : s}</Td><Td className="mono muted">{clock(at)}</Td></tr>)}
          </Table>
        </Panel>
        <div className="stack">
          <Panel title={t("system.providers")} footer={t("system.keys_note")} tight>
            <Table caption={t("system.providers")} head={[t("system.provider"), t("common.status")]}>
              {Object.entries(data.providers).map(([n, s]) => <tr key={n}><Td>{n === "tts" ? "TTS" : n.charAt(0).toUpperCase() + n.slice(1)}</Td>
                <Td>{typeof s === "boolean" ? (s ? <Status s="active" label={t("system.on")} /> : <Chip tone="draft" icon="pencil">{t("system.offline_fake")}</Chip>) : <Chip tone="off">{s}</Chip>}</Td></tr>)}
            </Table>
          </Panel>
          <Panel title={t("system.build")}><dl className="dl" style={{ gridTemplateColumns: "100px 1fr" }}><dt>{t("system.version_k")}</dt><dd className="mono">{data.version}</dd><dt>{t("system.env")}</dt><dd className="mono">{data.env}</dd><dt>{t("system.console")}</dt><dd className="mono">{process.env.NEXT_PUBLIC_APP_VERSION}</dd></dl></Panel>
        </div>
      </div>
    </>
  );
}
