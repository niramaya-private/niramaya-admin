"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Button, Card, ErrorNote, Field, inputCls, Loading, PageHeader, useToast } from "@/components/ui";
import { errText, t } from "@/i18n";

type Setting = { key: string; value: Record<string, string | number>; allowed_fields: string[] };

function Group({ k }: { k: "clinic" | "security" }) {
  const s = useApi<Setting>(`/api/admin/settings/${k}`);
  const toast = useToast();
  const [v, setV] = useState<Record<string, string | number>>({});
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (s.data) setV(s.data.value); }, [s.data]);
  if (s.error) return <ErrorNote message={errText(s.error)} onRetry={s.reload} retryLabel={t("common.retry")} />;
  if (!s.data) return <Loading rows={3} />;
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setErr(null);
      const clean = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== "" && x !== undefined).map(([f, x]) => [f, k === "security" ? Number(x) : x]));
      try { await api(`/api/admin/settings/${k}`, { method: "PUT", body: { value: clean } }); toast(t("common.saved")); await s.reload(); } catch (x) { setErr(errText(x)); }
    }}>
      {s.data.allowed_fields.map((f) => <Field key={f} label={t(`settings.${k}.${f}`)} hint={t(`settings.${k}.${f}_hint`)}>{(id) => <input id={id} className={inputCls} type={k === "security" ? "number" : "text"} value={v[f] ?? ""} onChange={(e) => setV({ ...v, [f]: e.target.value })} />}</Field>)}
      {err && <ErrorNote message={err} />}
      <Button type="submit">{t("common.save")}</Button>
    </form>
  );
}

export default function Settings() {
  return (
    <>
      <PageHeader title={t("settings.title")} sub={t("settings.sub")} />
      <div className="grid gap-4 lg:grid-cols-2"><Card title={t("settings.clinic.title")}><Group k="clinic" /></Card><Card title={t("settings.security.title")}><Group k="security" /></Card></div>
    </>
  );
}
