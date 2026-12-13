import { bridge, problemCount, sections } from "../engine/view";
import { centsToText } from "../engine/numbers";
import type { Config, Result } from "../engine/types";
import { toCsv } from "./csv";

/** Every difference in one CSV: one row per finding, the section name first. */
export function differencesCsv(r: Result, cfg: Config): string {
  const rows: string[][] = [];
  const width = Math.max(...sections(r, cfg).map((s) => s.headers.length));
  for (const s of sections(r, cfg)) for (const row of s.rows) rows.push([s.title, ...row, ...Array(width - row.length).fill("")]);
  return toCsv(["Finding", ...Array.from({ length: width }, (_, i) => `Detail ${i + 1}`)], rows);
}

export function sectionCsv(headers: string[], rows: string[][]): string {
  return toCsv(headers, rows);
}

export const DISCLAIMER =
  "This report compares two files you provided. It knows nothing about your chart of accounts, tax rules or how the new system works, so a clean result does not prove the migration is right and a difference is not always an error. Check findings against the source systems.";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const MAX_ROWS = 500;

export function reportHtml(r: Result, cfg: Config, files: { old: string; new: string }, now = new Date()): string {
  const secs = sections(r, cfg).filter((s) => s.rows.length > 0);
  const bridges = r.totals
    .map((t) => {
      const lines = bridge(t)
        .map((l) => `<tr${l.strong ? ' class="strong"' : ""}><td>${esc(l.label)}</td><td class="num">${centsToText(l.cents)}</td></tr>`)
        .join("");
      const unexplained = t.unexplained === 0 ? "Every cent of the difference is accounted for by the lines above." : `Not explained by the lines above: ${centsToText(t.unexplained)}.`;
      return `<h3>${esc(t.label)}</h3><table class="bridge">${lines}</table><p class="muted">Difference: ${centsToText(t.diff)}. ${unexplained}</p>`;
    })
    .join("");
  const sectionHtml = secs
    .map((s) => {
      const shown = s.rows.slice(0, MAX_ROWS);
      const head = s.headers.map((h) => `<th>${esc(h)}</th>`).join("");
      const body = shown.map((row) => `<tr>${row.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
      const more = s.rows.length > shown.length ? `<p class="muted">Showing the first ${MAX_ROWS} of ${s.rows.length}. The CSV download has all of them.</p>` : "";
      return `<h2>${esc(s.title)} (${s.rows.length})</h2><p class="muted">${esc(s.blurb)}</p><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>${more}`;
    })
    .join("");
  const opts = cfg.opts;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Accounting Migration Validator report</title>
<style>body{font-family:system-ui,sans-serif;margin:0;color:#1b2430;background:#f6f7f9}main{max-width:1000px;margin:0 auto;padding:24px 16px}table{border-collapse:collapse;width:100%;background:#fff;margin:8px 0 16px;font-size:.9rem}th,td{border:1px solid #dde2e8;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f0f3f7}.num{text-align:right;font-variant-numeric:tabular-nums}.bridge{max-width:520px}.strong td{font-weight:700;background:#f6f9fd}.muted{color:#5d6b7c}.note{background:#fff6e0;border:1px solid #f0d9a0;border-radius:8px;padding:10px 12px;margin:12px 0}</style></head>
<body><main><h1>Accounting Migration Validator report</h1>
<p class="muted">Generated ${esc(now.toISOString().slice(0, 10))}. Old file: <b>${esc(files.old)}</b> (${r.oldRows} rows). New file: <b>${esc(files.new)}</b> (${r.newRows} rows).</p>
<div class="note">${esc(DISCLAIMER)}</div>
<h2>Summary</h2>
<table class="bridge"><tr><td>Key columns</td><td>${esc(cfg.oldKey.join(" + "))} (old), ${esc(cfg.newKey.join(" + "))} (new)</td></tr>
<tr><td>Records matched</td><td>${r.matched} (${r.cleanMatched} with no difference)</td></tr>
<tr><td>Missing in new file</td><td>${r.missing.length}</td></tr><tr><td>Extra in new file</td><td>${r.extra.length}</td></tr>
<tr><td>Amount differences</td><td>${r.amountDiffs.length}</td></tr><tr><td>Duplicate or count differences</td><td>${r.countDiffs.length}</td></tr>
<tr><td>Text or date differences</td><td>${r.textDiffs.length}</td></tr><tr><td>Total findings</td><td>${problemCount(r)}</td></tr></table>
<p class="muted">Settings: ${opts.ignoreCase ? "ignore case, " : ""}${opts.ignorePunctuation ? "ignore punctuation in keys, " : ""}${opts.stripLeadingZeros ? "ignore leading zeros, " : ""}rounding tolerance ${opts.tolerance.toFixed(2)}, number format ${esc(opts.decimal)}.</p>
<h2>Totals: from the old file to the new file</h2>${bridges}${sectionHtml}</main></body></html>`;
}
