"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useApi } from "@/lib/use-api";
import { useUrlState } from "@/lib/url-state";
import type { SafetyRules } from "@/lib/types";
import { sevChip, Button, Empty, ErrorNote, Icon, Loading, Notice, PageHeader, Row, SkeletonRows, Status, Table, Tabs, Td } from "@/components/ui";
import { errText, t } from "@/i18n";


function Rules() {
  const router = useRouter();
  const u = useUrlState({ tab: "rules" });
  const tab = u.get("tab"), kind = u.get("kind"), sev = u.get("sev"), q = u.get("q"), cat = u.get("cat");
  const { data, error, reload } = useApi<SafetyRules>("/api/admin/safety-rules");
  const [search, setSearch] = useState(q);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => { const h = setTimeout(() => { if (search !== q) u.set({ q: search }); }, 300); return () => clearTimeout(h); }, [search]);  // eslint-disable-line react-hooks/exhaustive-deps
  const rules = useMemo(() => (data?.rules ?? []).filter((r) => (!kind || r.kind === kind) && (!sev || r.severity.startsWith(sev)) && (!q || `${r.id} ${r.text}`.toLowerCase().includes(q.toLowerCase()))), [data, kind, sev, q]);
  const procs = useMemo(() => (data?.procedures ?? []).filter((p) => (!cat || p.category === cat) && (!q || `${p.id} ${p.name}`.toLowerCase().includes(q.toLowerCase()))), [data, cat, q]);
  const draft = data?.rules.filter((r) => r.review_status !== "reviewed").length ?? 0;
  const kinds = [...new Set((data?.rules ?? []).map((r) => r.kind))];
  const cats = [...new Set((data?.procedures ?? []).map((p) => p.category))];
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <>
      <PageHeader title={t("rules.title")} sub={t("rules.sub")} action={<Button variant="primary" icon="approve" disabled title={t("rules.no_review_api")}>{t("rules.request_review")}</Button>} />
      {data && <div style={{ marginBottom: 16 }}><Notice tone="check" icon="alert" title={t("rules.banner", { a: draft, b: data.rules.length })}>{data.ruleset.note} {t("rules.no_review_api")}</Notice></div>}
      <Tabs label={t("rules.title")} value={tab} onChange={(v) => u.set({ tab: v, q: null })} tabs={[{ id: "rules", label: t("rules.tab_rules"), count: data?.rules.length }, { id: "procedures", label: t("rules.tab_procs"), count: data?.procedures.length }]} />
      <div className="filters">
        <input className="input" aria-label={t("common.search")} placeholder={t("rules.search")} value={search} onChange={(e) => setSearch(e.target.value)} />
        {tab === "rules" ? <>
          <select className="select" aria-label={t("rules.kind")} value={kind} onChange={(e) => u.set({ kind: e.target.value })}><option value="">{t("rules.any_kind")}</option>{kinds.map((k) => <option key={k} value={k}>{k}</option>)}</select>
          <select className="select" aria-label={t("rules.severity")} value={sev} onChange={(e) => u.set({ sev: e.target.value })}><option value="">{t("rules.any_sev")}</option>{["stop", "check", "info", "not_checked"].map((k) => <option key={k} value={k}>{t(`sev.${k}`)}</option>)}</select></>
          : <select className="select" aria-label={t("rules.category")} value={cat} onChange={(e) => u.set({ cat: e.target.value })}><option value="">{t("rules.any_cat")}</option>{cats.map((k) => <option key={k} value={k}>{k}</option>)}</select>}
        <span className="urlline right">safety-rules{u.hint()}</span>
      </div>
      {picked.size > 0 && tab === "rules" && <div className="bulk" role="region" aria-label={t("rules.bulk")}><b>{t("staff.n_selected", { n: picked.size })}</b><Button size="sm" disabled title={t("rules.no_review_api")}>{t("rules.request_review_bar")}</Button><span style={{ opacity: 0.8 }}>{t("rules.no_review_api")}</span><Button size="sm" variant="ghost" className="right" onClick={() => setPicked(new Set())}>{t("common.cancel")}</Button></div>}
      {error ? <ErrorNote message={errText(error)} onRetry={reload} /> : tab === "rules" ? (
        <Table caption={t("rules.title")} head={[{ label: "", cls: "sel" }, t("rules.id"), t("rules.name"), t("rules.severity"), t("rules.owner"), t("rules.source"), t("rules.reviewed_by"), t("common.status")]}
          footer={data ? <><span>{t("common.range", { from: rules.length ? 1 : 0, to: rules.length, total: rules.length })}</span><span><Icon name="info" size={13} /> {t("rules.foot")}</span></> : undefined}>
          {!data ? <SkeletonRows cols={8} /> : rules.length === 0 ? <tr><td colSpan={8}><Empty title={t("rules.empty")} hint={t("rules.empty_hint")} icon="shield" /></td></tr> :
            rules.map((r) => (
              <Row key={r.id} selected={picked.has(r.id)} onSelect={() => toggle(r.id)} onOpen={() => { router.push(`/safety-rules/${r.id}`); }}>
                <Td className="sel"><input type="checkbox" aria-label={t("rules.select", { id: r.id })} checked={picked.has(r.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(r.id)} /></Td>
                <Td className="mono"><Link href={`/safety-rules/${r.id}`} onClick={(e) => e.stopPropagation()}>{r.id}</Link></Td>
                <Td><div className="who"><span><b>{t(`rules.kind.${r.kind}`)}</b><small className="mono">{r.kind}</small></span></div></Td>
                <Td>{sevChip(r.severity)}</Td><Td className="muted">{r.owner}</Td><Td className="ell muted">{r.source}</Td><Td className="muted">{r.reviewed_by ?? t("rules.nobody")}</Td>
                <Td><Status s={r.review_status === "reviewed" ? "reviewed" : "draft"} label={r.review_status === "reviewed" ? t("status.reviewed") : t("status.draft")} /></Td>
              </Row>))}
        </Table>
      ) : (
        <Table caption={t("rules.tab_procs")} head={[t("rules.id"), t("rules.name"), t("rules.category"), t("rules.bleeding"), t("rules.rules_n"), t("common.status")]}
          footer={data ? <span>{t("common.range", { from: procs.length ? 1 : 0, to: procs.length, total: procs.length })}</span> : undefined}>
          {!data ? <SkeletonRows cols={6} /> : procs.length === 0 ? <tr><td colSpan={6}><Empty title={t("rules.empty")} hint={t("rules.empty_hint")} icon="shield" /></td></tr> :
            procs.map((p) => (
              <Row key={p.id} onOpen={() => { router.push(`/safety-rules/${p.id}`); }}>
                <Td className="mono"><Link href={`/safety-rules/${p.id}`} onClick={(e) => e.stopPropagation()}>{p.id}</Link></Td><Td>{p.name}</Td><Td>{p.category}</Td><Td>{p.bleeding}</Td><Td className="mono">{p.rule_ids.length}</Td>
                <Td><Status s="draft" label={t("status.draft")} /></Td>
              </Row>))}
        </Table>)}
    </>
  );
}
export default function SafetyRulesPage() { return <Suspense fallback={<Loading />}><Rules /></Suspense>; }
