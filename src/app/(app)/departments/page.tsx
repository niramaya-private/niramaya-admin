"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Dept } from "@/lib/types";
import { Badge, Button, Empty, ErrorNote, inputCls, Loading, PageHeader, Table, Td, useToast } from "@/components/ui";
import { errText, t } from "@/i18n";

export default function Departments() {
  const { data, error, reload } = useApi<Dept[]>("/api/admin/departments");
  const toast = useToast();
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>, ok: string) => { setErr(null); try { await fn(); toast(ok); await reload(); } catch (e) { setErr(errText(e)); } };
  return (
    <>
      <PageHeader title={t("dept.title")} sub={t("dept.sub")} />
      <form className="mb-4 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); run(async () => { await api("/api/admin/departments", { body: { name } }); setName(""); }, t("dept.added")); }}>
        <input aria-label={t("dept.name")} placeholder={t("dept.name")} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        <Button type="submit">{t("dept.add")}</Button>
      </form>
      {err && <div className="mb-3"><ErrorNote message={err} /></div>}
      {error ? <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} /> : !data ? <Loading /> : data.length === 0 ? <Empty title={t("dept.empty")} hint={t("dept.empty_hint")} /> : (
        <Table caption={t("dept.title")} head={[t("dept.name"), t("dept.staff"), t("common.status"), ""]}>
          {data.map((d) => <tr key={d.id}><Td className="font-medium">{d.name}</Td><Td>{d.staff}</Td><Td>{d.active ? <Badge tone="ok">{t("staff.active")}</Badge> : <Badge>{t("dept.inactive")}</Badge>}</Td>
            <Td className="text-right"><Button size="sm" variant="outline" onClick={() => run(() => api(`/api/admin/departments/${d.id}`, { method: "PATCH", body: { name: d.name, active: !d.active } }), t("common.saved"))}>{d.active ? t("dept.deactivate") : t("dept.activate")}</Button></Td></tr>)}
        </Table>)}
    </>
  );
}
