import { normalizeDate } from "./normalize";
import { parseCents } from "./numbers";
import type { AmountPair, Table, TextPair } from "./types";

export interface Preset {
  id: string;
  name: string;
  description: string;
  keyHints: string[];
  amountHints: string[];
}

export const PRESETS: Preset[] = [
  { id: "generic", name: "Any export", description: "Guess the key and amount columns from the data.", keyHints: ["id", "no", "number", "code", "ref", "key"], amountHints: ["amount", "total", "balance", "value"] },
  { id: "invoices", name: "Open invoices / bills", description: "Key is the invoice or bill number. Amounts are totals and open balances.", keyHints: ["invoice", "inv", "bill", "document", "doc"], amountHints: ["amount", "total", "gross", "open", "outstanding", "balance", "due"] },
  { id: "trial", name: "Trial balance", description: "Key is the account code. Amounts are debit, credit or balance.", keyHints: ["account", "acct", "gl", "ledger", "code"], amountHints: ["debit", "credit", "balance", "closing"] },
  { id: "customers", name: "Customer or supplier balances", description: "Key is the customer or supplier code. Amounts are balances.", keyHints: ["customer", "supplier", "vendor", "client", "party", "code", "no"], amountHints: ["balance", "outstanding", "amount", "due"] },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const hit = (name: string, hints: string[]) => hints.some((h) => norm(name).includes(h));

export interface Detected {
  oldKey: string[];
  newKey: string[];
  amounts: AmountPair[];
  texts: TextPair[];
  /** Header pairs that were matched between the two files. */
  pairs: { old: string; new: string }[];
}

/**
 * Pairs columns between the two files. First by identical name (ignoring case and punctuation), then when one name
 * contains the other ("Customer" and "Customer Name"), then key-like columns that both match the preset's key hints
 * ("Invoice No" and "Document Number" for the invoices preset).
 */
export function pairColumns(oldT: Table, newT: Table, preset: Preset = PRESETS[0]): { old: string; new: string }[] {
  const usedNew = new Set<string>();
  const usedOld = new Set<string>();
  const out: { old: string; new: string }[] = [];
  const add = (o: string, n: string) => {
    usedOld.add(o);
    usedNew.add(n);
    out.push({ old: o, new: n });
  };
  for (const o of oldT.headers) {
    const n = newT.headers.find((h) => !usedNew.has(h) && norm(h) === norm(o));
    if (n) add(o, n);
  }
  for (const o of oldT.headers) {
    if (usedOld.has(o) || norm(o).length < 3) continue;
    const n = newT.headers.find((h) => !usedNew.has(h) && norm(h).length >= 3 && (norm(h).includes(norm(o)) || norm(o).includes(norm(h))));
    if (n) add(o, n);
  }
  const oldLeft = oldT.headers.filter((h) => !usedOld.has(h) && hit(h, preset.keyHints));
  const newLeft = newT.headers.filter((h) => !usedNew.has(h) && hit(h, preset.keyHints));
  if (oldLeft.length === 1 && newLeft.length === 1) add(oldLeft[0], newLeft[0]);
  // Keep the order of the old file's columns.
  return out.sort((a, b) => oldT.headers.indexOf(a.old) - oldT.headers.indexOf(b.old));
}

const sample = (t: Table, col: string, n = 500) => t.rows.slice(0, n).map((r) => (r[col] ?? "").trim()).filter((v) => v !== "");

function numericShare(values: string[]): number {
  if (values.length === 0) return 0;
  return values.filter((v) => parseCents(v, "auto") !== null || /^[-+]?\d[\d.,]*$/.test(v)).length / values.length;
}
function uniqueShare(values: string[]): number {
  return values.length === 0 ? 0 : new Set(values).size / values.length;
}

export function detect(oldT: Table, newT: Table, presetId = "generic"): Detected {
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const pairs = pairColumns(oldT, newT, preset);
  const stats = pairs.map((p) => {
    const vals = sample(oldT, p.old);
    return { p, vals, numeric: numericShare(vals), unique: uniqueShare(vals), isDate: vals.length > 0 && vals.filter((v) => normalizeDate(v, true) !== null).length / vals.length > 0.8 };
  });

  // Key: unique, name looks like a key.
  const keyCandidates = stats
    .filter((s) => s.unique >= 0.9 && s.vals.length > 0)
    .map((s) => ({
      s,
      score:
        (hit(s.p.old, preset.keyHints) ? 2 : 0) +
        (/(code|no|num|number|id|ref|key)$/.test(norm(s.p.old)) ? 2 : 0) +
        (/(name|desc|description|title|text)/.test(norm(s.p.old)) ? -2 : 0) +
        (s.numeric < 0.9 ? 1 : 0) +
        (hit(s.p.old, preset.amountHints) ? -3 : 0),
    }))
    .sort((a, b) => b.score - a.score);
  const key = keyCandidates[0]?.s ?? stats[0];

  const amountStats = stats.filter((s) => s !== key && s.numeric >= 0.8 && !s.isDate && s.vals.length > 0);
  const hinted = amountStats.filter((s) => hit(s.p.old, preset.amountHints));
  const chosenAmounts = hinted.length > 0 ? hinted : amountStats.filter((s) => s.unique < 0.98 || !hit(s.p.old, preset.keyHints));

  const textStats = stats.filter((s) => s !== key && !chosenAmounts.includes(s) && s.vals.length > 0 && (s.unique < 0.95 || /(name|desc|title)/.test(norm(s.p.old))));

  return {
    oldKey: key ? [key.p.old] : [],
    newKey: key ? [key.p.new] : [],
    amounts: chosenAmounts.map((s) => ({ old: s.p.old, new: s.p.new, label: s.p.old })),
    texts: textStats.map((s) => ({ old: s.p.old, new: s.p.new, label: s.p.old, kind: s.isDate ? ("date" as const) : ("text" as const) })),
    pairs,
  };
}
