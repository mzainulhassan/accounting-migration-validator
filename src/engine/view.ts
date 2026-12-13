import { centsToText } from "./numbers";
import type { Config, Result } from "./types";

export interface Section {
  id: "missing" | "extra" | "renames" | "amounts" | "counts" | "texts" | "problems";
  title: string;
  blurb: string;
  headers: string[];
  rows: string[][];
}

export function rowList(rows: number[], max = 6): string {
  if (rows.length <= max) return rows.join(", ");
  return `${rows.slice(0, max).join(", ")} +${rows.length - max} more`;
}

/** The result as plain tables, used by the screen, the CSV and the HTML report. */
export function sections(r: Result, cfg: Config): Section[] {
  const labels = cfg.amounts.map((a) => a.label);
  return [
    {
      id: "missing",
      title: "Missing in the new file",
      blurb: "Records that are in the old file but not in the new one.",
      headers: ["Key", "Row in old file", ...labels.map((l) => `${l} (old)`)],
      rows: r.missing.map((m) => [m.key, rowList(m.rows), ...m.amounts.map(centsToText)]),
    },
    {
      id: "extra",
      title: "Extra in the new file",
      blurb: "Records that are in the new file but were not in the old one.",
      headers: ["Key", "Row in new file", ...labels.map((l) => `${l} (new)`)],
      rows: r.extra.map((m) => [m.key, rowList(m.rows), ...m.amounts.map(centsToText)]),
    },
    {
      id: "renames",
      title: "Possibly renumbered",
      blurb: "One missing record and one extra record with the same amounts. They are probably the same record under a new number. Check before you rely on it.",
      headers: ["Old key", "New key", "Row in old file", "Row in new file"],
      rows: r.renames.map((x) => [x.oldKey, x.newKey, rowList(x.oldRows), rowList(x.newRows)]),
    },
    {
      id: "amounts",
      title: "Amount differences",
      blurb: `Same key, different amount. Differences up to ${cfg.opts.tolerance.toFixed(2)} are treated as rounding and not listed.`,
      headers: ["Key", "Column", "Old", "New", "Difference", "Type", "Row in old file", "Row in new file"],
      rows: r.amountDiffs.map((d) => [d.key, d.label, centsToText(d.oldCents), centsToText(d.newCents), centsToText(d.diffCents), d.kind === "sign-flipped" ? "Sign flipped" : "Different", rowList(d.oldRows), rowList(d.newRows)]),
    },
    {
      id: "counts",
      title: "Duplicates and row counts",
      blurb: "The same key appears a different number of times in the two files. Amounts are added up per key before they are compared.",
      headers: ["Key", "Times in old file", "Times in new file", "Rows in old file", "Rows in new file"],
      rows: r.countDiffs.map((c) => [c.key, String(c.oldCount), String(c.newCount), rowList(c.oldRows), rowList(c.newRows)]),
    },
    {
      id: "texts",
      title: "Text and date differences",
      blurb: "Same key, different text, name, currency or date. For keys that appear more than once, the first row of each file is compared.",
      headers: ["Key", "Column", "Old value", "New value"],
      rows: r.textDiffs.map((t) => [t.key, t.label, t.oldValue, t.newValue]),
    },
    {
      id: "problems",
      title: "Unreadable amounts and rows without a key",
      blurb: "Amounts that could not be read count as 0 in the totals. Rows without a key cannot be matched, but their amounts are included in the totals.",
      headers: ["Problem", "File", "Row", "Column", "Value"],
      rows: [
        ...r.unreadable.map((u) => ["Amount not readable", u.side, String(u.row), u.column, u.value]),
        ...r.noKeyOld.map((n) => ["Empty key", "old", String(n), cfg.oldKey.join(" + "), ""]),
        ...r.noKeyNew.map((n) => ["Empty key", "new", String(n), cfg.newKey.join(" + "), ""]),
      ],
    },
  ];
}

export function problemCount(r: Result): number {
  return r.missing.length + r.extra.length + r.amountDiffs.length + r.countDiffs.length + r.textDiffs.length + r.unreadable.length + r.noKeyOld.length + r.noKeyNew.length;
}

/** The lines that take you from the old total to the new total. */
export function bridge(t: Result["totals"][number]): { label: string; cents: number; strong?: boolean }[] {
  return [
    { label: "Total in old file", cents: t.oldTotal, strong: true },
    { label: "Records missing in new file", cents: t.missingInNew },
    { label: "Extra records in new file", cents: t.extraInNew },
    { label: "Amount differences listed", cents: t.changed },
    { label: "Rounding within tolerance", cents: t.withinTolerance },
    { label: "Rows without a key (net)", cents: t.noKey },
    { label: "Total in new file", cents: t.newTotal, strong: true },
  ];
}
