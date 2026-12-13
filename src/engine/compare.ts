import { displayKey, normalizeDate, normalizeKey, normalizeText } from "./normalize";
import { parseCents } from "./numbers";
import type {
  AmountDiff,
  Config,
  CountDiff,
  MissingOrExtra,
  RenameSuggestion,
  Result,
  Row,
  Table,
  TextDiff,
  TotalsLine,
  Unreadable,
} from "./types";

interface Group {
  display: string;
  rows: number[];
  /** Index of the first row in the table, used to read text columns. */
  first: number;
  cents: number[]; // sum per amount pair
}

interface Side {
  groups: Map<string, Group>;
  noKey: number[];
  noKeyCents: number[];
  totals: number[];
  unreadable: Unreadable[];
}

function readSide(table: Table, keyCols: string[], amountCols: string[], cfg: Config, side: "old" | "new"): Side {
  const groups = new Map<string, Group>();
  const noKey: number[] = [];
  const noKeyCents = amountCols.map(() => 0);
  const totals = amountCols.map(() => 0);
  const unreadable: Unreadable[] = [];

  table.rows.forEach((row: Row, i) => {
    const rowNo = i + 2;
    const parts = keyCols.map((c) => row[c] ?? "");
    const cents = amountCols.map((c) => {
      const raw = row[c] ?? "";
      const v = parseCents(raw, cfg.opts.decimal);
      if (v === null && raw.trim() !== "") unreadable.push({ side, row: rowNo, column: c, value: raw });
      return v ?? 0;
    });
    cents.forEach((c, k) => (totals[k] += c));
    const norm = normalizeKey(parts, cfg.opts);
    if (norm === "") {
      noKey.push(rowNo);
      cents.forEach((c, k) => (noKeyCents[k] += c));
      return;
    }
    let g = groups.get(norm);
    if (!g) {
      g = { display: displayKey(parts), rows: [], first: i, cents: amountCols.map(() => 0) };
      groups.set(norm, g);
    }
    g.rows.push(rowNo);
    cents.forEach((c, k) => (g!.cents[k] += c));
  });
  return { groups, noKey, noKeyCents, totals, unreadable };
}

/** Compares the old and the new export. All amounts are handled as whole cents. */
export function compare(oldT: Table, newT: Table, cfg: Config): Result {
  if (cfg.oldKey.length === 0 || cfg.oldKey.length !== cfg.newKey.length) {
    throw new Error("Choose the same number of key columns for the old and the new file.");
  }
  const O = readSide(oldT, cfg.oldKey, cfg.amounts.map((a) => a.old), cfg, "old");
  const N = readSide(newT, cfg.newKey, cfg.amounts.map((a) => a.new), cfg, "new");
  const tolCents = Math.round(cfg.opts.tolerance * 100);

  const missing: MissingOrExtra[] = [];
  const extra: MissingOrExtra[] = [];
  const countDiffs: CountDiff[] = [];
  const amountDiffs: AmountDiff[] = [];
  const textDiffs: TextDiff[] = [];
  let matched = 0;
  let cleanMatched = 0;
  const flagged = cfg.amounts.map(() => 0);
  const within = cfg.amounts.map(() => 0);

  for (const [norm, og] of O.groups) {
    const ng = N.groups.get(norm);
    if (!ng) {
      missing.push({ key: og.display, rows: og.rows, amounts: og.cents });
      continue;
    }
    matched++;
    let clean = true;
    if (og.rows.length !== ng.rows.length) {
      clean = false;
      countDiffs.push({ key: og.display, oldCount: og.rows.length, newCount: ng.rows.length, oldRows: og.rows, newRows: ng.rows });
    }
    cfg.amounts.forEach((a, k) => {
      const d = ng.cents[k] - og.cents[k];
      if (d === 0) return;
      if (Math.abs(d) <= tolCents) {
        within[k] += d;
        return;
      }
      clean = false;
      flagged[k] += d;
      amountDiffs.push({
        key: og.display,
        label: a.label,
        oldCents: og.cents[k],
        newCents: ng.cents[k],
        diffCents: d,
        kind: og.cents[k] !== 0 && ng.cents[k] === -og.cents[k] ? "sign-flipped" : "differs",
        oldRows: og.rows,
        newRows: ng.rows,
      });
    });
    for (const t of cfg.texts) {
      const ov = (oldT.rows[og.first][t.old] ?? "").toString();
      const nv = (newT.rows[ng.first][t.new] ?? "").toString();
      let same: boolean;
      if (t.kind === "date") {
        const od = normalizeDate(ov, cfg.opts.dayFirst);
        const nd = normalizeDate(nv, cfg.opts.dayFirst);
        same = od !== null && nd !== null ? od === nd : normalizeText(ov, true) === normalizeText(nv, true);
      } else {
        same = normalizeText(ov, cfg.opts.ignoreCase) === normalizeText(nv, cfg.opts.ignoreCase);
      }
      if (!same) {
        clean = false;
        textDiffs.push({ key: og.display, label: t.label, oldValue: ov.trim(), newValue: nv.trim() });
      }
    }
    if (clean) cleanMatched++;
  }
  for (const [norm, ng] of N.groups) {
    if (!O.groups.has(norm)) extra.push({ key: ng.display, rows: ng.rows, amounts: ng.cents });
  }

  const renames = suggestRenames(missing, extra, tolCents);

  const totals: TotalsLine[] = cfg.amounts.map((a, k) => {
    const missingSum = -missing.reduce((s, m) => s + m.amounts[k], 0);
    const extraSum = extra.reduce((s, m) => s + m.amounts[k], 0);
    const noKey = N.noKeyCents[k] - O.noKeyCents[k];
    const diff = N.totals[k] - O.totals[k];
    return {
      label: a.label,
      oldTotal: O.totals[k],
      newTotal: N.totals[k],
      diff,
      missingInNew: missingSum,
      extraInNew: extraSum,
      changed: flagged[k],
      withinTolerance: within[k],
      noKey,
      unreadable: 0,
      unexplained: diff - missingSum - extraSum - flagged[k] - within[k] - noKey,
    };
  });

  return {
    oldRows: oldT.rows.length,
    newRows: newT.rows.length,
    oldKeys: O.groups.size,
    newKeys: N.groups.size,
    matched,
    missing,
    extra,
    countDiffs,
    amountDiffs,
    textDiffs,
    renames,
    noKeyOld: O.noKey,
    noKeyNew: N.noKey,
    unreadable: [...O.unreadable, ...N.unreadable],
    totals,
    cleanMatched,
  };
}

/**
 * A record missing from the new file and a record that only exists in the new file with the same amounts
 * were probably renumbered. Only suggested when exactly one of each shares the same non-zero amounts, so
 * a suggestion is never a guess between several candidates.
 */
export function suggestRenames(missing: MissingOrExtra[], extra: MissingOrExtra[], tolCents: number): RenameSuggestion[] {
  const sig = (m: MissingOrExtra) => m.amounts.map((c) => (tolCents > 0 ? Math.round(c / (tolCents * 2 + 1)) : c)).join("|");
  const nonZero = (m: MissingOrExtra) => m.amounts.some((c) => c !== 0);
  const om = new Map<string, MissingOrExtra[]>();
  const nm = new Map<string, MissingOrExtra[]>();
  for (const m of missing) if (nonZero(m)) om.set(sig(m), [...(om.get(sig(m)) ?? []), m]);
  for (const e of extra) if (nonZero(e)) nm.set(sig(e), [...(nm.get(sig(e)) ?? []), e]);
  const out: RenameSuggestion[] = [];
  for (const [s, ms] of om) {
    const es = nm.get(s);
    if (ms.length === 1 && es && es.length === 1) {
      // With a tolerance the buckets can merge near values, so confirm the amounts really are within tolerance.
      const same = ms[0].amounts.every((c, k) => Math.abs(c - es[0].amounts[k]) <= tolCents);
      if (same) out.push({ oldKey: ms[0].key, newKey: es[0].key, oldRows: ms[0].rows, newRows: es[0].rows });
    }
  }
  return out;
}
