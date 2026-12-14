import { useMemo, useState } from "react";
import { centsToText } from "../engine/numbers";
import type { Config, Result } from "../engine/types";
import { bridge, problemCount, sections } from "../engine/view";
import { differencesCsv, reportHtml, sectionCsv } from "../export/exports";
import { download } from "./download";

interface Props {
  result: Result;
  config: Config;
  oldName: string;
  newName: string;
  onSetup: () => void;
  onStart: () => void;
}

const PAGE = 100;

export function ResultsStep({ result, config, oldName, newName, onSetup, onStart }: Props) {
  const secs = useMemo(() => sections(result, config), [result, config]);
  const firstWithRows = secs.find((s) => s.rows.length > 0)?.id ?? "missing";
  const [tab, setTab] = useState<string>(firstWithRows);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const total = problemCount(result);
  const sec = secs.find((s) => s.id === tab) ?? secs[0];
  const q = query.trim().toLowerCase();
  const rows = q ? sec.rows.filter((r) => r.some((c) => c.toLowerCase().includes(q))) : sec.rows;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const p = Math.min(page, pages - 1);
  const allReconcile = result.totals.every((t) => t.unexplained === 0);
  const sameTotals = result.totals.every((t) => t.diff === 0);

  return (
    <>
    <div className="page-head with-actions">
      <div>
        <h2>{total === 0 && sameTotals ? "No differences found" : `${total} finding${total === 1 ? "" : "s"}`}</h2>
        <p><strong>{oldName}</strong> compared with <strong>{newName}</strong></p>
      </div>
      <div className="head-actions">
        <button className="secondary" onClick={onSetup}>Change setup</button>
        <button className="secondary" onClick={onStart}>Start over</button>
      </div>
    </div>
    <section className="card">

      <div className="stats">
        <div className="stat"><b>{result.oldRows}</b><span>rows in old file</span></div>
        <div className="stat"><b>{result.newRows}</b><span>rows in new file</span></div>
        <div className="stat good"><b>{result.cleanMatched}</b><span>records match exactly</span></div>
        <div className={`stat ${total ? "bad" : "good"}`}><b>{total}</b><span>findings</span></div>
      </div>

      <div className={total === 0 && sameTotals ? "verdict ok" : "verdict warn"} role="status">
        {total === 0 && sameTotals
          ? "No differences found. Every record and every total matches."
          : sameTotals
            ? "The totals are equal, but individual records differ. Check the findings below, differences can cancel each other out."
            : `The totals differ. ${allReconcile ? "The difference is fully explained by the findings below." : "Part of the difference is not explained by the findings, see the totals table."}`}
      </div>

      <h3>Totals: from the old file to the new file</h3>
      <div className="bridges">
        {result.totals.map((t) => (
          <table key={t.label} className="bridge">
            <caption>{t.label}</caption>
            <tbody>
              {bridge(t).map((l) => (
                <tr key={l.label} className={l.strong ? "strong" : ""}>
                  <td>{l.label}</td>
                  <td className="num">{centsToText(l.cents)}</td>
                </tr>
              ))}
              {t.unexplained !== 0 && (
                <tr className="bad-row"><td>Not explained</td><td className="num">{centsToText(t.unexplained)}</td></tr>
              )}
            </tbody>
          </table>
        ))}
      </div>

      <div className="row">
        <button onClick={() => download("migration-differences.csv", differencesCsv(result, config), "text/csv;charset=utf-8")}>Download all findings (.csv)</button>
        <button className="secondary" onClick={() => download("accounting-migration-validator-report.html", reportHtml(result, config, { old: oldName, new: newName }), "text/html;charset=utf-8")}>Download report (.html)</button>
      </div>

      <div className="tabs" role="tablist">
        {secs.map((s) => (
          <button key={s.id} role="tab" aria-selected={tab === s.id} className={`tab ${tab === s.id ? "active" : ""}`} onClick={() => { setTab(s.id); setPage(0); setQuery(""); }}>
            {s.title.split(" in the")[0].split(" and ")[0]} ({s.rows.length})
          </button>
        ))}
      </div>
      <div className="tab-body">
        <h3>{sec.title}</h3>
        <p className="muted">{sec.blurb}</p>
        {sec.rows.length === 0 ? (
          <p className="good-text">None found.</p>
        ) : (
          <>
            <div className="row filters">
              <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }} placeholder="Search these results" aria-label="Search these results" />
              <button className="secondary" onClick={() => download(`${sec.id}.csv`, sectionCsv(sec.headers, rows), "text/csv;charset=utf-8")}>Download this list (.csv)</button>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr>{sec.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {rows.slice(p * PAGE, p * PAGE + PAGE).map((r, i) => (
                    <tr key={i}>{r.map((c, j) => <td key={j} className={/^-?[\d,]+\.\d\d$/.test(c) ? "num" : ""}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="row pager">
                <button className="secondary" disabled={p === 0} onClick={() => setPage(p - 1)}>Previous</button>
                <span className="muted">Page {p + 1} of {pages} ({rows.length} rows)</span>
                <button className="secondary" disabled={p >= pages - 1} onClick={() => setPage(p + 1)}>Next</button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
    </>
  );
}
