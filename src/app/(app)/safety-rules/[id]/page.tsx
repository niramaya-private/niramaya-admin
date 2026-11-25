"use client";
import Link from "next/link";
import { useId } from "react";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/use-api";
import type { SafetyRules } from "@/lib/types";
import { Button } from "@/components/shadcn/button";
import { Notice, Panel, SectionLabel, Skeleton, TitleBar } from "@/components/app/primitives";
import { Callout, LedgerRow } from "@/components/app/blocks";
import { Chip, SeverityChip, Status, Tag } from "@/components/app/chip";
import { Field, Select } from "@/components/app/form";
import { TextArea } from "@/components/app/blocks";
import { Facts } from "@/components/app/drawer";
import { Icon } from "@/components/app/icons";
import { errText, t } from "@/i18n";

const Tags = ({ items }: { items: string[] }) => (items.length === 0 ? <>-</> : <span className="flex flex-wrap gap-4">{items.map((a) => <Tag key={a}>{a}</Tag>)}</span>);

export default function RuleDetail() {
  const { id } = useParams<{ id: string }>();
  const fieldId = useId();
  const { data, error, reload } = useApi<SafetyRules>("/api/admin/safety-rules");
  if (error) return <Notice title={errText(error)} body={t("common.nothing_lost")} onRetry={reload} />;
  if (!data) return <Skeleton className="h-[240px] w-full rounded-panel opacity-30" />;
  const rule = data.rules.find((r) => r.id === id);
  const proc = data.procedures.find((p) => p.id === id);
  const back = (
    <Link href="/safety-rules" className="mb-14 inline-flex items-center gap-6 text-caption text-dim-2 no-underline hover:text-ink">
      <Icon name="chevronLeft" size={14} />{t("rules.back")}
    </Link>
  );
  if (!rule && !proc) {
    return <>{back}<TitleBar title={t("rules.not_found")} /><Callout icon="dash" title={t("status.not_found")}>{t("rules.not_found_body", { id })}</Callout></>;
  }
  const lbl = data.labels;
  const names = (xs: string[], m: Record<string, string>) => xs.map((x) => m[x] ?? x);
  const usedBy = rule ? data.procedures.filter((p) => p.rule_ids.includes(rule.id)) : [];
  return (
    <>
      {back}
      <div className="mb-10 flex flex-wrap items-center gap-8">
        <span className="whitespace-nowrap font-num text-caption text-dim-2">{id}</span>
        <Status s="draft" label={t("status.draft")} />
        {rule ? <SeverityChip severity={rule.severity} /> : null}
        <Chip tone="off">{data.ruleset.engine}</Chip>
      </div>
      <TitleBar
        title={rule ? t(`rules.kind.${rule.kind}`) : proc!.name}
        meta={rule ? rule.text : t("rules.proc_sub", { cat: proc!.category })}
        actions={<Button disabled title={t("rules.no_review_api")}><Icon name="approvals" size={15} />{t("rules.mark_reviewed")}</Button>}
      />
      <div className="grid items-start gap-22 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-22">
          <Panel>
            <SectionLabel>{t("rules.says")}</SectionLabel>
            <div className="mt-14">
              {rule ? (
                <Facts items={[{ label: t("rules.text"), value: rule.text }, { label: t("rules.kind"), value: <span className="whitespace-nowrap font-num text-caption">{rule.kind}</span> }, { label: t("rules.applies"), value: <Tags items={rule.applies_to.map((a) => lbl.agents[a] ?? lbl.hold[a] ?? lbl.conditions[a] ?? lbl.labs[a] ?? a)} /> }]} />
              ) : (
                <Facts items={[
                  { label: t("rules.category"), value: proc!.category },
                  { label: t("rules.bleeding"), value: proc!.bleeding },
                  { label: t("rules.side"), value: proc!.laterality ? t("rules.side_needed") : t("rules.side_no") },
                  { label: t("rules.agents"), value: <Tags items={names(proc!.uses, lbl.agents)} /> },
                  { label: t("rules.hold"), value: <Tags items={names(proc!.hold, lbl.hold)} /> },
                  { label: t("rules.conditions"), value: <Tags items={names(proc!.conditions, lbl.conditions)} /> },
                  { label: t("rules.labs"), value: <Tags items={names(proc!.labs, lbl.labs)} /> },
                ]} />
              )}
            </div>
          </Panel>
          {proc ? (
            <Panel>
              <SectionLabel>{t("rules.rule_ids")}</SectionLabel>
              <ul className="m-0 mt-6 list-none p-0">
                {proc.rule_ids.map((r) => (
                  <LedgerRow key={r} label={<Link href={`/safety-rules/${r}`} className="whitespace-nowrap font-num text-caption text-ink underline underline-offset-[3px]">{r}</Link>}><Status s="draft" label={t("status.draft")} /></LedgerRow>
                ))}
              </ul>
            </Panel>
          ) : null}
          {rule ? (
            <Panel>
              <SectionLabel>{t("rules.used_by")} · {t("rules.used_n", { n: usedBy.length })}</SectionLabel>
              <ul className="m-0 mt-6 list-none p-0">
                {usedBy.slice(0, 12).map((p) => (
                  <LedgerRow key={p.id} label={<Link href={`/safety-rules/${p.id}`} className="text-ink underline underline-offset-[3px]">{p.name}</Link>}><span className="text-caption text-dim-2">{p.id}</span></LedgerRow>
                ))}
                {usedBy.length === 0 ? <li className="py-12 text-dim-2">-</li> : null}
              </ul>
            </Panel>
          ) : null}
          <Panel>
            <SectionLabel>{t("rules.source_owner")}</SectionLabel>
            <Facts className="mt-14 sm:grid-cols-2" items={[
              { label: t("rules.source"), value: rule?.source ?? "prototype" },
              { label: t("rules.owner"), value: rule?.owner ?? data.ruleset.owner },
              { label: t("rules.reviewed_by"), value: t("rules.nobody") },
              { label: t("rules.reviewed_on"), value: "-" },
              { label: t("common.status"), value: <Status s="draft" label={t("status.draft")} /> },
            ]} />
          </Panel>
          <Panel>
            <SectionLabel>{t("rules.history")}</SectionLabel>
            <div className="mt-14 flex gap-12">
              <span aria-hidden className="mt-4 h-10 w-10 flex-none rounded-pill border-hair border-dashed border-dim-2" />
              <div><p className="m-0 text-body-s text-dim-2">{t("rules.hist_none")}</p><p className="m-0 text-caption text-dim-2">{t("rules.hist_note")}</p></div>
            </div>
          </Panel>
        </div>
        <Panel className="xl:sticky xl:top-0">
          <SectionLabel>{t("rules.mark_reviewed")}</SectionLabel>
          <div className="mt-14 flex flex-col gap-14">
            <Callout icon="info" title={t("rules.not_available")}>{t("rules.no_review_api")}</Callout>
            <Field id={`${fieldId}-c`} label={t("rules.clinician")}>
              <Select id={`${fieldId}-c`} disabled><option>{t("rules.pick_clinician")}</option></Select>
            </Field>
            <Field id={`${fieldId}-n`} label={t("rules.review_note")}>
              <TextArea id={`${fieldId}-n`} rows={3} disabled />
            </Field>
            <Button disabled>{t("rules.send_approval")}</Button>
            <Button variant="ghost" disabled>{t("rules.propose")}</Button>
            <p className="m-0 text-caption text-dim-2">{t("rules.read_only")}</p>
          </div>
        </Panel>
      </div>
    </>
  );
}
