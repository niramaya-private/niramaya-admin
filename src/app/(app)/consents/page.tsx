"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import type { Consent } from "@/lib/types";
import { Badge, Button, Empty, ErrorNote, Loading, PageHeader, Table, Td, when } from "@/components/ui";
import { errText, t } from "@/i18n";

export default function Consents() {
  const [active, setActive] = useState(true);
  const { data, error, reload } = useApi<Consent[]>(`/api/admin/consents?active_only=${active}&limit=100`);
  return (
    <>
      <PageHeader title={t("consents.title")} sub={t("consents.sub")} />
      <div className="mb-3 flex gap-1"><Button size="sm" variant={active ? "primary" : "outline"} onClick={() => setActive(true)}>{t("consents.active")}</Button><Button size="sm" variant={!active ? "primary" : "outline"} onClick={() => setActive(false)}>{t("common.all")}</Button></div>
      {error ? <ErrorNote message={errText(error)} onRetry={reload} retryLabel={t("common.retry")} /> : !data ? <Loading /> : data.length === 0 ? <Empty title={t("consents.empty")} /> : (
        <Table caption={t("consents.title")} head={[t("consents.grantee"), t("consents.patient"), t("consents.scopes"), t("consents.source"), t("consents.expires"), t("common.status")]}>
          {data.map((c) => <tr key={c.id}><Td className="font-medium">{c.grantee}</Td><Td className="font-mono text-xs">{c.patient_ref}</Td><Td>{c.scopes.join(", ")}</Td><Td>{c.source === "break_glass" ? <Badge tone="danger">{t("consents.break_glass")}</Badge> : c.source}</Td><Td className="whitespace-nowrap text-xs">{when(c.expires_at)}</Td>
            <Td>{c.revoked_at ? <Badge tone="danger">{t("consents.revoked")}</Badge> : c.active ? <Badge tone="ok">{t("consents.live")}</Badge> : <Badge>{t("consents.ended")}</Badge>}</Td></tr>)}
        </Table>)}
    </>
  );
}
