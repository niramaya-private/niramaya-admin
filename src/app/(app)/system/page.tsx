"use client";
import { useApi } from "@/lib/use-api";
import { Badge, Card, ErrorNote, Loading, PageHeader } from "@/components/ui";
import { errText, t } from "@/i18n";

type Sys = { version: string; env: string; postgres: string; neo4j: string; storage: string; providers: Record<string, boolean | string> };
const up = (s: string) => <Badge tone={s === "up" ? "ok" : "danger"}>{s}</Badge>;

export default function System() {
  const { data, error, reload } = useApi<Sys>("/api/admin/system");
  if (error) return <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} />;
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader title={t("system.title")} sub={t("system.sub")} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("system.services")}><ul className="space-y-2">{[["Postgres", data.postgres], ["Neo4j", data.neo4j], [t("system.storage"), data.storage]].map(([n, s]) => <li key={n} className="flex items-center justify-between"><span>{n}</span>{up(s)}</li>)}</ul></Card>
        <Card title={t("system.providers")}><ul className="space-y-2">{Object.entries(data.providers).map(([n, s]) => <li key={n} className="flex items-center justify-between"><span className="capitalize">{n}</span>{typeof s === "boolean" ? <Badge tone={s ? "ok" : "warn"}>{s ? t("system.on") : t("system.offline_fake")}</Badge> : <Badge>{s}</Badge>}</li>)}</ul><p className="mt-3 text-xs text-muted">{t("system.keys_note")}</p></Card>
        <Card title={t("system.build")}><p>{t("system.version", { v: data.version })} · {data.env}</p></Card>
      </div>
    </>
  );
}
