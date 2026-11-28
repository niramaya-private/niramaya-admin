"use client";
import Link from "next/link";
import { Suspense, useEffect, useId, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import { cn } from "@/lib/utils";
import { Button } from "@/components/shadcn/button";
import { Input } from "@/components/shadcn/input";
import { Notice, Panel, SectionLabel, Skeleton, TitleBar, onInkOutline, onInkSolid } from "@/components/app/primitives";
import { Callout } from "@/components/app/blocks";
import { Chip } from "@/components/app/chip";
import { Field } from "@/components/app/form";
import { Switch } from "@/components/app/controls";
import { useToast } from "@/components/ui/Toast";
import { errText, t } from "@/i18n";

type Setting = { key: string; value: Record<string, string | number | boolean>; allowed_fields: string[] };
type Vals = Record<string, Record<string, string | number | boolean>>;

/** Only the fields with a numeric range keep their hint: the range is not obvious from the label. */
/** The API lists fields alphabetically. The form reads better in the order a person fills a clinic in. */
const ORDER = ["name", "address", "phone", "hours_note", "default_language", "idle_minutes", "max_break_glass_per_day"];
const ordered = (fields: string[]) => [...fields].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
const RANGED = new Set(["security.idle_minutes", "security.max_break_glass_per_day"]);

/** `isSet` is false when the API holds no value for the field: the input stays empty and says so, so a blank never passes for a saved value. */
function SettingField({ id, group, name, value, isSet, error, onChange }: { id: string; group: "clinic" | "security"; name: string; value: string; isSet: boolean; error?: string; onChange: (v: string) => void }) {
  return (
    <Field
      id={id}
      label={t(`settings.${group}.${name}`)}
      helper={RANGED.has(`${group}.${name}`) ? t(`settings.${group}.${name}_hint`) : undefined}
    >
      <Input id={id} type={group === "security" ? "number" : "text"} value={value} placeholder={isSet ? undefined : t("settings.not_set")} invalid={Boolean(error)} onChange={(e) => onChange(e.target.value)} />
      {error ? <span role="alert" className="text-caption text-alert">{error}</span> : null}
    </Field>
  );
}

function Settings() {
  const u = useUrlState({ section: "clinic" });
  const section = u.get("section");
  const { showToast } = useToast();
  const baseId = useId();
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
      setSaved(s);
      setV(JSON.parse(JSON.stringify(s)));
    }
  }, [clinic.data, security.data, second.data]);
  const changed = useMemo(() => {
    const out: [string, string][] = [];
    for (const g of Object.keys(v)) for (const f of Object.keys(v[g])) if (String(v[g][f] ?? "") !== String(saved[g]?.[f] ?? "")) out.push([g, f]);
    return out;
  }, [v, saved]);
  const err = clinic.error ?? security.error ?? second.error;
  if (err) return <><TitleBar title={t("settings.title")} /><Notice title={errText(err)} body={t("common.nothing_lost")} onRetry={() => { clinic.reload(); security.reload(); second.reload(); }} /></>;
  if (!clinic.data || !security.data || !second.data || !v.clinic) return <><TitleBar title={t("settings.title")} /><Skeleton className="h-[240px] w-full rounded-panel opacity-30" /></>;
  const set = (g: string, f: string, x: string | number | boolean) => setV((p) => ({ ...p, [g]: { ...p[g], [f]: x } }));
  const save = async () => {
    setBusy(true);
    setErrs({});
    const groups = Array.from(new Set(changed.map(([g]) => g)));
    const e: Record<string, string> = {};
    for (const g of groups) {
      const clean = Object.fromEntries(Object.entries(v[g]).filter(([, x]) => x !== "" && x !== undefined).map(([f, x]) => [f, g === "security" ? Number(x) : x]));
      try {
        await api(`/api/admin/settings/${g}`, { method: "PUT", body: { value: clean } });
      } catch (x) {
        for (const [, f] of changed.filter(([gg]) => gg === g)) e[`${g}.${f}`] = errText(x);
      }
    }
    setErrs(e);
    setBusy(false);
    if (Object.keys(e).length === 0) showToast(t("common.saved"), "success");
    clinic.reload();
    security.reload();
    second.reload();
  };
  const discard = () => {
    setV(JSON.parse(JSON.stringify(saved)));
    setErrs({});
  };
  const sections = [{ id: "clinic", label: t("settings.clinic.title") }, { id: "security", label: t("settings.security.title") }, { id: "safety", label: t("settings.safety.title") }];
  const on = Boolean(v.procedure_second_review.on);
  return (
    <>
      <TitleBar title={t("settings.title")} />
      <div className="grid items-start gap-22 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label={t("settings.sections")} className="flex flex-row flex-nowrap gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
          {sections.map((s) => (
            <button key={s.id} type="button" aria-current={section === s.id} onClick={() => u.set({ section: s.id })} className={cn("flex-none whitespace-nowrap rounded-pill px-18 py-8 text-left text-body-s transition-colors duration-hover ease-out", section === s.id ? "bg-ink font-semibold text-bg" : "text-dim-2 hover:bg-ink-wash hover:text-ink")}>
              {s.label}
            </button>
          ))}
          <Link href="/safety-rules" className="rounded-pill px-18 py-8 text-body-s text-dim-2 no-underline hover:bg-ink-wash hover:text-ink">{t("nav.safety_rules")}</Link>
        </nav>
        <div className="flex flex-col gap-22">
          {section === "clinic" ? (
            <Panel>
              <SectionLabel>{t("settings.clinic.title")}</SectionLabel>
              {clinic.data.allowed_fields.some((f) => saved.clinic?.[f] === undefined || saved.clinic[f] === "") ? <Callout className="mt-14" icon="dash" title={t("settings.not_set_note")} /> : null}
              <div className="mt-14 flex flex-col gap-18">
                {ordered(clinic.data.allowed_fields).map((f) => <SettingField key={f} id={`${baseId}-clinic-${f}`} group="clinic" name={f} value={String(v.clinic[f] ?? "")} isSet={saved.clinic?.[f] !== undefined && saved.clinic[f] !== ""} error={errs[`clinic.${f}`]} onChange={(x) => set("clinic", f, x)} />)}
              </div>
            </Panel>
          ) : null}
          {section === "security" ? (
            <Panel>
              <SectionLabel>{t("settings.security.title")}</SectionLabel>
              {security.data.allowed_fields.some((f) => saved.security?.[f] === undefined || saved.security[f] === "") ? <Callout className="mt-14" icon="dash" title={t("settings.not_set_note")} /> : null}
              <div className="mt-14 flex flex-col gap-18">
                {ordered(security.data.allowed_fields).map((f) => <SettingField key={f} id={`${baseId}-security-${f}`} group="security" name={f} value={String(v.security[f] ?? "")} isSet={saved.security?.[f] !== undefined} error={errs[`security.${f}`]} onChange={(x) => set("security", f, x)} />)}
              </div>
            </Panel>
          ) : null}
          {section === "safety" ? (
            <Panel>
              <SectionLabel>{t("settings.safety.title")}</SectionLabel>
              <div className="mt-14 flex items-start gap-14">
                <Switch on={on} onChange={(x) => set("procedure_second_review", "on", x)} label={t("settings.safety.second_review")} />
                <div className="min-w-0 flex-1">
                  <p className="m-0 font-semibold">{t("settings.safety.second_review")}</p>
                  <p className="m-0 mt-2 text-caption text-dim-2">{t("settings.safety.second_review_hint")}</p>
                </div>
                <Chip tone={on ? "on" : "check"} icon={on ? "check" : "alert"}>{on ? t("common.on") : t("common.off")}</Chip>
              </div>
              {errs["procedure_second_review.on"] ? <p role="alert" className="m-0 mt-10 text-caption text-alert">{errs["procedure_second_review.on"]}</p> : null}
              <Callout className="mt-18" icon="rules" title={t("settings.safety.reviewed_title")}>
                {t("settings.safety.reviewed_body")} <Link href="/safety-rules" className="text-ink underline underline-offset-[3px]">{t("nav.safety_rules")}</Link>
              </Callout>
            </Panel>
          ) : null}
          {changed.length > 0 ? (
            <div role="region" aria-label={t("settings.unsaved")} className="sticky bottom-0 z-10 flex flex-wrap items-center gap-x-14 gap-y-8 rounded-panel border-hair border-ink bg-ink px-24 py-14 text-bg">
              <b className="font-semibold">{t("settings.unsaved_n", { n: changed.length })}</b>
              <span className="min-w-0 flex-1" />
              <Button variant="ghost" size="sm" className={onInkOutline} onClick={discard} disabled={busy}>{t("settings.discard")}</Button>
              <Button size="sm" className={onInkSolid} busy={busy} onClick={save}>{t("settings.save_changes")}</Button>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[240px] w-full rounded-panel opacity-30" />}>
      <Settings />
    </Suspense>
  );
}
