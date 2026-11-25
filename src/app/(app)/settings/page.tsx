"use client";
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { Button, Chip, ErrorNote, Field, Icon, Loading, Notice, PageHeader, Panel, Switch, useToast } from "@/components/ui";
import { errText, t } from "@/i18n";

type Setting = { key: string; value: Record<string, string | number | boolean>; allowed_fields: string[] };
type Vals = Record<string, Record<string, string | number | boolean>>;

function Settings() {
  const u = useUrlState({ section: "clinic" });
  const section = u.get("section");
  const toast = useToast();
  const clinic = useApi<Setting>("/api/admin/settings/clinic");
  const security = useApi<Setting>("/api/admin/settings/security");
  const second = useApi<Setting>("/api/admin/settings/procedure_second_review");
  const [saved, setSaved] = useState<Vals>({});
  const [v, setV] = useState<Vals>({});
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (clinic.data && security.data && second.data) {
      const s = { clinic: clinic.data.value, security: security.data.value, procedure_second_review: second.data.value };
      setSaved(s); setV(JSON.parse(JSON.stringify(s)));
    }
  }, [clinic.data, security.data, second.data]);
  const changed = useMemo(() => {
    const out: [string, string][] = [];
    for (const g of Object.keys(v)) for (const f of Object.keys(v[g])) if (String(v[g][f] ?? "") !== String(saved[g]?.[f] ?? "")) out.push([g, f]);
    return out;
  }, [v, saved]);
  const err = clinic.error ?? security.error ?? second.error;
  if (err) return <><PageHeader title={t("settings.title")} /><ErrorNote message={errText(err)} onRetry={() => { clinic.reload(); security.reload(); second.reload(); }} /></>;
  if (!clinic.data || !security.data || !second.data || !v.clinic) return <><PageHeader title={t("settings.title")} /><Loading rows={6} /></>;
  const set = (g: string, f: string, x: string | number | boolean) => setV((p) => ({ ...p, [g]: { ...p[g], [f]: x } }));
  const save = async () => {
    setBusy(true); setErrs({});
    const groups = [...new Set(changed.map(([g]) => g))]; const e: Record<string, string> = {};
    for (const g of groups) {
      const clean = Object.fromEntries(Object.entries(v[g]).filter(([, x]) => x !== "" && x !== undefined).map(([f, x]) => [f, g === "security" ? Number(x) : x]));
      try { await api(`/api/admin/settings/${g}`, { method: "PUT", body: { value: clean } }); }
      catch (x) { for (const [, f] of changed.filter(([gg]) => gg === g)) e[`${g}.${f}`] = errText(x); }
    }
    setErrs(e); setBusy(false);
    if (Object.keys(e).length === 0) toast(t("common.saved"));
    clinic.reload(); security.reload(); second.reload();
  };
  const discard = () => { setV(JSON.parse(JSON.stringify(saved))); setErrs({}); };
  const sections = [{ id: "clinic", label: t("settings.clinic.title") }, { id: "security", label: t("settings.security.title") }, { id: "safety", label: t("settings.safety.title") }];
  const field = (g: "clinic" | "security", f: string) => (
    <Field key={f} label={t(`settings.${g}.${f}`)} hint={t(`settings.${g}.${f}_hint`)} error={errs[`${g}.${f}`]}>
      {(id) => <input id={id} className={`input ${errs[`${g}.${f}`] ? "bad" : ""}`} type={g === "security" ? "number" : "text"} value={String(v[g][f] ?? "")} onChange={(e) => set(g, f, e.target.value)} aria-invalid={!!errs[`${g}.${f}`]} />}
    </Field>);
  return (
    <>
      <PageHeader title={t("settings.title")} sub={t("settings.sub")} />
      <div className="split" style={{ gridTemplateColumns: "200px minmax(0,1fr)" }}>
        <nav className="sticky stack" aria-label={t("settings.sections")} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {sections.map((s) => <button key={s.id} className="view" style={{ textAlign: "left", borderRadius: 8, padding: "6px 10px" }} aria-current={section === s.id} onClick={() => u.set({ section: s.id })}>{s.label}</button>)}
          <Link href="/safety-rules" className="btn ghost sm" style={{ justifyContent: "flex-start" }}><Icon name="shield" />{t("nav.safety_rules")}</Link>
        </nav>
        <div className="stack">
          {section === "clinic" && <Panel title={t("settings.clinic.title")}><div className="stack">{clinic.data.allowed_fields.map((f) => field("clinic", f))}</div></Panel>}
          {section === "security" && <Panel title={t("settings.security.title")} footer={t("settings.audited")}><div className="stack">{security.data.allowed_fields.map((f) => field("security", f))}</div></Panel>}
          {section === "safety" && <Panel title={t("settings.safety.title")} footer={t("settings.audited")}>
            <div className="stack">
              <div className="row" style={{ alignItems: "flex-start", gap: 14 }}>
                <Switch on={Boolean(v.procedure_second_review.on)} onChange={(x) => set("procedure_second_review", "on", x)} label={t("settings.safety.second_review")} />
                <div style={{ flex: 1 }}><b style={{ fontWeight: 600 }}>{t("settings.safety.second_review")}</b><p className="muted" style={{ margin: "2px 0 0" }}>{t("settings.safety.second_review_hint")}</p></div>
                <Chip tone={v.procedure_second_review.on ? "on" : "check"} icon={v.procedure_second_review.on ? "check" : "alert"}>{v.procedure_second_review.on ? t("common.on") : t("common.off")}</Chip>
              </div>
              {errs["procedure_second_review.on"] && <p role="alert" className="field err" style={{ color: "var(--stop)" }}>{errs["procedure_second_review.on"]}</p>}
              <Notice tone="check" icon="shield" title={t("settings.safety.reviewed_title")}>{t("settings.safety.reviewed_body")} <Link href="/safety-rules">{t("nav.safety_rules")}</Link></Notice>
            </div>
          </Panel>}
          {changed.length > 0 && <div className="sticky-save" role="region" aria-label={t("settings.unsaved")}>
            <b>{t("settings.unsaved_n", { n: changed.length })}</b><span className="muted">{t("settings.unsaved_note")}</span>
            <span className="right row"><Button onClick={discard} disabled={busy}>{t("settings.discard")}</Button><Button variant="primary" onClick={save} disabled={busy}>{t("settings.save_changes")}</Button></span></div>}
        </div>
      </div>
    </>
  );
}
export default function SettingsPage() { return <Suspense fallback={<Loading />}><Settings /></Suspense>; }
