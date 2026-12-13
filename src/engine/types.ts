import type { DecimalStyle } from "./numbers";

export type Row = Record<string, string>;
export interface Table {
  headers: string[];
  rows: Row[];
}

export interface AmountPair {
  old: string;
  new: string;
  label: string;
}
export interface TextPair {
  old: string;
  new: string;
  label: string;
  kind: "text" | "date";
}

export interface Options {
  ignoreCase: boolean;
  ignorePunctuation: boolean;
  stripLeadingZeros: boolean;
  /** Differences up to this many currency units are counted as rounding, not as errors. */
  tolerance: number;
  /** For date comparison of values like 03/04/2026: true = day first. */
  dayFirst: boolean;
  /** How numbers are written in the files. "auto" reads both 1,234.56 and 1.234,56 and refuses to guess "1,234". */
  decimal: DecimalStyle;
}

export interface Config {
  oldKey: string[];
  newKey: string[];
  amounts: AmountPair[];
  texts: TextPair[];
  opts: Options;
}

export const DEFAULT_OPTIONS: Options = {
  ignoreCase: true,
  ignorePunctuation: true,
  stripLeadingZeros: true,
  tolerance: 0.01,
  dayFirst: true,
  decimal: "auto",
};

/** Amounts are held in cents (integers) so that totals add up exactly. */
export interface KeyRef {
  key: string; // original key text, columns joined with " | "
  norm: string;
  rows: number[]; // spreadsheet row numbers (header is row 1)
}

export interface AmountDiff {
  key: string;
  label: string;
  oldCents: number;
  newCents: number;
  diffCents: number;
  kind: "differs" | "sign-flipped";
  oldRows: number[];
  newRows: number[];
}

export interface TextDiff {
  key: string;
  label: string;
  oldValue: string;
  newValue: string;
}

export interface CountDiff {
  key: string;
  oldCount: number;
  newCount: number;
  oldRows: number[];
  newRows: number[];
}

export interface MissingOrExtra {
  key: string;
  rows: number[];
  amounts: number[]; // cents per amount pair, same order as config.amounts
}

export interface RenameSuggestion {
  oldKey: string;
  newKey: string;
  oldRows: number[];
  newRows: number[];
}

export interface Unreadable {
  side: "old" | "new";
  row: number;
  column: string;
  value: string;
}

export interface TotalsLine {
  label: string;
  oldTotal: number;
  newTotal: number;
  diff: number;
  /** Parts of the difference. They add up to `diff` exactly. */
  missingInNew: number; // negative: amounts that only exist in old
  extraInNew: number; // positive: amounts that only exist in new
  changed: number; // flagged amount differences on matched keys
  withinTolerance: number; // rounding differences on matched keys
  noKey: number; // rows with an empty key, new minus old
  unreadable: number; // always 0 in the sum: unreadable cells count as 0, listed separately
  unexplained: number; // diff minus all the parts, should be 0
}

export interface Result {
  oldRows: number;
  newRows: number;
  oldKeys: number;
  newKeys: number;
  matched: number;
  missing: MissingOrExtra[];
  extra: MissingOrExtra[];
  countDiffs: CountDiff[];
  amountDiffs: AmountDiff[];
  textDiffs: TextDiff[];
  renames: RenameSuggestion[];
  noKeyOld: number[];
  noKeyNew: number[];
  unreadable: Unreadable[];
  totals: TotalsLine[];
  /** Matched keys with no difference at all. */
  cleanMatched: number;
}
