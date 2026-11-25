"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/use-api";
import type { SafetyRules } from "@/lib/types";
import { sevChip, Button, Chip, ErrorNote, Field, Icon, Loading, Notice, Panel, Status, PageHeader } from "@/components/ui";
import { errText, t } from "@/i18n";

export default function RuleDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, error, reload } = useApi<SafetyRules>("/api/admin/safety-rules");
  if (error) return <ErrorNote message={errText(error)} onRetry={reload} />;
  if (!data) return <Loading rows={6} />;
  const rule = data.rules.find((r) => r.id === id), proc = data.procedures.find((p) => p.id === id);
  const back = <Link href="/safety-rules" className="back"><Icon name="chev" />{t("rules.back")}</Link>;
  if (!rule && !proc) return <>{back}<PageHeader title={t("rules.not_found")} /><Notice tone="wash" icon="dash" title={t("status.not_found")}>{t("rules.not_found_body", { id })}</Notice></>;
  const lbl = data.labels;
  const names = (xs: string[], m: Record<string, string>) => xs.map((x) => m[x] ?? x);
  const usedBy = rule ? data.procedures.filter((p) => p.rule_ids.includes(rule.id)) : [];
  return (
    <>
      {back}
      <div className="row wrap" style={{ gap: 8, marginBottom: 8 }}><span className="mono muted">{id}</span><Status s="draft" label={t("status.draft")} />{rule && sevChip(rule.severity)}<Chip tone="off">{data.ruleset.engine}</Chip></div>
      <PageHeader title={rule ? t(`rules.kind.${rule.kind}`) : proc!.name} sub={rule ? rule.text : t("rules.proc_sub", { cat: proc!.category })}
        action={<Button variant="primary" icon="approve" disabled title={t("rules.no_review_api")}>{t("rules.mark_reviewed")}</Button>} />
      <div className="split">
        <div className="stack">
          <Panel title={t("rules.says")}>
            {rule ? <dl className="dl"><dt>{t("rules.text")}</dt><dd>{rule.text}</dd><dt>{t("rules.kind")}</dt><dd className="mono">{rule.kind}</dd><dt>{t("rules.applies")}</dt><dd className="chips">{rule.applies_to.map((a) => <Chip key={a} sq>{lbl.agents[a] ?? lbl.hold[a] ?? lbl.conditions[a] ?? lbl.labs[a] ?? a}</Chip>)}</dd></dl>
              : <dl className="dl"><dt>{t("rules.category")}</dt><dd>{proc!.category}</dd><dt>{t("rules.bleeding")}</dt><dd>{proc!.bleeding}</dd><dt>{t("rules.side")}</dt><dd>{proc!.laterality ? t("rules.side_needed") : t("rules.side_no")}</dd>
                <dt>{t("rules.agents")}</dt><dd className="chips">{names(proc!.uses, lbl.agents).map((a) => <Chip key={a} sq>{a}</Chip>)}{proc!.uses.length === 0 && "-"}</dd>
                <dt>{t("rules.hold")}</dt><dd className="chips">{names(proc!.hold, lbl.hold).map((a) => <Chip key={a} sq>{a}</Chip>)}{proc!.hold.length === 0 && "-"}</dd>
                <dt>{t("rules.conditions")}</dt><dd className="chips">{names(proc!.conditions, lbl.conditions).map((a) => <Chip key={a} sq>{a}</Chip>)}{proc!.conditions.length === 0 && "-"}</dd>
                <dt>{t("rules.labs")}</dt><dd className="chips">{names(proc!.labs, lbl.labs).map((a) => <Chip key={a} sq>{a}</Chip>)}{proc!.labs.length === 0 && "-"}</dd></dl>}
          </Panel>
          {proc && <Panel title={t("rules.rule_ids")} tight><ul className="ledger" style={{ padding: "0 16px" }}>{proc.rule_ids.map((r) => <li key={r}><Link href={`/safety-rules/${r}`} className="mono">{r}</Link><span className="v"><Status s="draft" label={t("status.draft")} /></span></li>)}</ul></Panel>}
          {rule && <Panel title={t("rules.used_by")} sub={t("rules.used_n", { n: usedBy.length })} tight><ul className="ledger" style={{ padding: "0 16px" }}>{usedBy.slice(0, 12).map((p) => <li key={p.id}><Link href={`/safety-rules/${p.id}`}>{p.name}</Link><span className="v mono muted">{p.id}</span></li>)}{usedBy.length === 0 && <li className="muted">-</li>}</ul></Panel>}
          <Panel title={t("rules.source_owner")}>
            <dl className="dl"><dt>{t("rules.source")}</dt><dd>{rule?.source ?? "prototype"}</dd><dt>{t("rules.owner")}</dt><dd>{rule?.owner ?? data.ruleset.owner}</dd><dt>{t("rules.reviewed_by")}</dt><dd>{t("rules.nobody")}</dd><dt>{t("rules.reviewed_on")}</dt><dd>-</dd><dt>{t("common.status")}</dt><dd><Status s="draft" label={t("status.draft")} /></dd></dl>
          </Panel>
          <Panel title={t("rules.history")}><ol className="timeline"><li className="todo"><b>{t("rules.hist_none")}</b><small>{t("rules.hist_note")}</small></li></ol></Panel>
        </div>
        <aside className="sticky stack">
          <Panel title={t("rules.mark_reviewed")}>
            <div className="stack">
              <Notice tone="check" icon="info" title={t("rules.not_available")}>{t("rules.no_review_api")}</Notice>
              <Field label={t("rules.clinician")}>{(i) => <select id={i} className="select" disabled><option>{t("rules.pick_clinician")}</option></select>}</Field>
              <Field label={t("rules.review_note")}>{(i) => <textarea id={i} className="textarea" disabled />}</Field>
              <Button variant="primary" disabled>{t("rules.send_approval")}</Button>
              <Button disabled>{t("rules.propose")}</Button>
              <p className="nav-note">{t("rules.read_only")}</p>
            </div>
          </Panel>
        </aside>
      </div>
    </>
  );
}
