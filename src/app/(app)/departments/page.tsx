"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { Dept } from "@/lib/types";
import { Button, Empty, ErrorNote, PageHeader, SkeletonRows, Status, Table, Td, useToast } from "@/components/ui";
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
      <form className="filters" style={{ maxWidth: 520 }} onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("/api/admin/departments", { body: { name } }); setName(""); }, t("dept.added")); }}>
        <input className="input" style={{ flex: 1 }} aria-label={t("dept.name")} placeholder={t("dept.add_placeholder")} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        <Button type="submit" variant="primary" icon="plus" disabled={name.trim().length < 2}>{t("dept.add")}</Button>
      </form>
      {err && <div style={{ marginBottom: 12 }}><ErrorNote message={err} /></div>}
      {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : (
        <Table caption={t("dept.title")} head={[t("dept.name"), t("dept.id"), t("dept.staff"), t("common.status"), { label: "", cls: "act" }]} footer={data ? <span>{t("dept.foot")}</span> : undefined}>
          {!data ? <SkeletonRows cols={5} /> : data.length === 0 ? <tr><td colSpan={5}><Empty title={t("dept.empty")} hint={t("dept.empty_hint")} icon="building" /></td></tr> :
            data.map((d) => <tr key={d.id}><Td><b style={{ fontWeight: 500 }}>{d.name}</b></Td><Td className="mono muted">{d.id.slice(0, 8)}</Td><Td className="num">{d.staff}</Td>
              <Td>{d.active ? <Status s="active" label={t("staff.active")} /> : <Status s="deactivated" label={t("dept.inactive")} />}</Td>
              <Td className="act"><Button size="sm" onClick={() => run(() => api(`/api/admin/departments/${d.id}`, { method: "PATCH", body: { name: d.name, active: !d.active } }), t("common.saved"))}>{d.active ? t("dept.deactivate") : t("dept.activate")}</Button></Td></tr>)}
        </Table>)}
    </>
  );
}
