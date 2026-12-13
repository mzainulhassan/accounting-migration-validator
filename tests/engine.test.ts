import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { compare, suggestRenames } from "../src/engine/compare";
import { detect, pairColumns } from "../src/engine/detect";
import { normalizeDate, normalizeKey, normalizeKeyPart } from "../src/engine/normalize";
import { centsToText, parseCents } from "../src/engine/numbers";
import { DEFAULT_OPTIONS, type Config, type Table } from "../src/engine/types";

const table = (name: string): Table => {
  const p = Papa.parse<Record<string, string>>(readFileSync(`public/samples/${name}`, "utf8"), { header: true, skipEmptyLines: "greedy" });
  return { headers: p.meta.fields ?? [], rows: p.data };
};
const mk = (headers: string[], rows: string[][]): Table => ({ headers, rows: rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""]))) });
const cfg = (over: Partial<Config> = {}): Config => ({ oldKey: ["id"], newKey: ["id"], amounts: [{ old: "amt", new: "amt", label: "amt" }], texts: [], opts: DEFAULT_OPTIONS, ...over });

describe("parseCents", () => {
  it("reads common formats", () => {
    expect(parseCents("1234.56")).toBe(123456);
    expect(parseCents("1,234.56")).toBe(123456);
    expect(parseCents("1.234,56")).toBe(123456);
    expect(parseCents("1 234,56")).toBe(123456);
    expect(parseCents("(1,234.50)")).toBe(-123450);
    expect(parseCents("123.45-")).toBe(-12345);
    expect(parseCents("-0.10")).toBe(-10);
    expect(parseCents("AED 1,000.00")).toBe(100000);
    expect(parseCents("$12")).toBe(1200);
    expect(parseCents("1,000,000")).toBe(100000000);
    expect(parseCents("1.000.000")).toBe(100000000);
    expect(parseCents("0.30")).toBe(30);
    expect(parseCents(".5")).toBe(50);
  });
  it("is exact on values that fail in floating point", () => {
    expect(parseCents("1.005")).toBeNull(); // ambiguous in auto mode
    expect(parseCents("0.1") === 10 && parseCents("0.2") === 20).toBe(true);
    expect(parseCents("19.99")).toBe(1999);
    expect(parseCents("1.15")).toBe(115);
  });
  it("does not guess an ambiguous single separator", () => {
    expect(parseCents("1,234")).toBeNull();
    expect(parseCents("1.234")).toBeNull();
    expect(parseCents("1,234", "dot")).toBe(123400);
    expect(parseCents("1,234", "comma")).toBe(123);
    expect(parseCents("1.234", "comma")).toBe(123400);
    expect(parseCents("1.234", "dot")).toBe(123);
  });
  it("returns null for text and empty", () => {
    expect(parseCents("")).toBeNull();
    expect(parseCents("abc")).toBeNull();
    expect(parseCents("N/A")).toBeNull();
    expect(parseCents("1,2,3")).toBeNull();
  });
  it("formats cents", () => {
    expect(centsToText(123456)).toBe("1,234.56");
    expect(centsToText(-5)).toBe("-0.05");
  });
});

describe("normalisation", () => {
  const o = DEFAULT_OPTIONS;
  it("makes differently written keys equal", () => {
    expect(normalizeKeyPart("INV-0012", o)).toBe(normalizeKeyPart("inv 12", o));
    expect(normalizeKeyPart("INV-0012", o)).toBe(normalizeKeyPart("INV12", o));
    expect(normalizeKeyPart("0001", o)).toBe("1");
    expect(normalizeKeyPart("1000", o)).toBe("1000");
    expect(normalizeKeyPart("A-100", o)).not.toBe(normalizeKeyPart("A-1000", o));
  });
  it("respects the options", () => {
    const strict = { ...o, ignoreCase: false, ignorePunctuation: false, stripLeadingZeros: false };
    expect(normalizeKeyPart("INV-0012", strict)).not.toBe(normalizeKeyPart("inv-0012", strict));
    expect(normalizeKeyPart("INV-0012", strict)).toBe("INV-0012");
  });
  it("treats an all-empty composite key as no key", () => {
    expect(normalizeKey(["", " "], o)).toBe("");
    expect(normalizeKey(["A", ""], o)).not.toBe("");
  });
  it("normalises dates", () => {
    expect(normalizeDate("04/03/2026", true)).toBe("2026-03-04");
    expect(normalizeDate("04/03/2026", false)).toBe("2026-04-03");
    expect(normalizeDate("2026-03-04", true)).toBe("2026-03-04");
    expect(normalizeDate("4.3.26", true)).toBe("2026-03-04");
    expect(normalizeDate("31/02/2026", true)).toBeNull();
    expect(normalizeDate("hello", true)).toBeNull();
  });
});

describe("compare", () => {
  it("finds missing, extra, changed and duplicated records and the totals add up", () => {
    const a = mk(["id", "amt"], [["1", "100.00"], ["2", "200.00"], ["3", "300.00"], ["4", "400.00"], ["5", "50.00"]]);
    const b = mk(["id", "amt"], [["1", "100.00"], ["3", "310.00"], ["4", "400.00"], ["4", "400.00"], ["6", "75.50"], ["5", "50.004"]]);
    const r = compare(a, b, cfg({ opts: { ...DEFAULT_OPTIONS, decimal: "dot" } }));
    expect(r.missing.map((m) => m.key)).toEqual(["2"]);
    expect(r.extra.map((m) => m.key)).toEqual(["6"]);
    expect(r.amountDiffs.map((d) => [d.key, d.diffCents])).toEqual([["3", 1000], ["4", 40000]]);
    expect(r.countDiffs.map((c) => [c.key, c.oldCount, c.newCount])).toEqual([["4", 1, 2]]);
    const t = r.totals[0];
    expect(t.oldTotal).toBe(105000);
    expect(t.newTotal).toBe(105000 - 20000 + 75.5 * 100 + 1000 + 40000 + 0);
    expect(t.unexplained).toBe(0);
    expect(t.missingInNew).toBe(-20000);
    expect(t.extraInNew).toBe(7550);
  });
  it("counts rounding within the tolerance separately but still reconciles", () => {
    const a = mk(["id", "amt"], [["1", "10.00"]]);
    const b = mk(["id", "amt"], [["1", "10.01"]]);
    const r = compare(a, b, cfg());
    expect(r.amountDiffs).toHaveLength(0);
    expect(r.totals[0].withinTolerance).toBe(1);
    expect(r.totals[0].unexplained).toBe(0);
    expect(r.cleanMatched).toBe(1);
    const strict = compare(a, b, cfg({ opts: { ...DEFAULT_OPTIONS, tolerance: 0 } }));
    expect(strict.amountDiffs).toHaveLength(1);
  });
  it("detects sign flips", () => {
    const r = compare(mk(["id", "amt"], [["1", "50.00"], ["2", "0.00"]]), mk(["id", "amt"], [["1", "-50.00"], ["2", "-0.00"]]), cfg());
    expect(r.amountDiffs.map((d) => d.kind)).toEqual(["sign-flipped"]);
  });
  it("keeps rows without a key in the totals", () => {
    const a = mk(["id", "amt"], [["1", "10.00"], ["", "5.00"]]);
    const b = mk(["id", "amt"], [["1", "10.00"], ["", "7.00"], [" ", "1.00"]]);
    const r = compare(a, b, cfg());
    expect(r.noKeyOld).toEqual([3]);
    expect(r.noKeyNew).toEqual([3, 4]);
    expect(r.totals[0].noKey).toBe(300);
    expect(r.totals[0].unexplained).toBe(0);
  });
  it("lists unreadable amounts instead of hiding them", () => {
    const r = compare(mk(["id", "amt"], [["1", "abc"], ["2", "1,234"]]), mk(["id", "amt"], [["1", "0"], ["2", "1234.00"]]), cfg());
    expect(r.unreadable.map((u) => [u.side, u.row, u.value])).toEqual([["old", 2, "abc"], ["old", 3, "1,234"]]);
  });
  it("supports composite keys", () => {
    const a = mk(["co", "no", "amt"], [["A", "1", "10"], ["B", "1", "20"]]);
    const b = mk(["co", "no", "amt"], [["A", "1", "10"], ["B", "2", "20"]]);
    const r = compare(a, b, cfg({ oldKey: ["co", "no"], newKey: ["co", "no"], opts: { ...DEFAULT_OPTIONS, decimal: "dot" } }));
    expect(r.matched).toBe(1);
    expect(r.missing[0].key).toBe("B | 1");
    expect(r.extra[0].key).toBe("B | 2");
    expect(r.renames).toHaveLength(1);
  });
  it("compares text and date columns", () => {
    const a = mk(["id", "amt", "name", "d"], [["1", "1", "Acme Ltd", "04/03/2026"], ["2", "1", "X", "01/02/2026"]]);
    const b = mk(["id", "amt", "name", "d"], [["1", "1", "acme ltd ", "2026-03-04"], ["2", "1", "Y", "2026-02-02"]]);
    const r = compare(a, b, cfg({ texts: [{ old: "name", new: "name", label: "name", kind: "text" }, { old: "d", new: "d", label: "d", kind: "date" }] }));
    expect(r.textDiffs.map((t) => [t.key, t.label])).toEqual([["2", "name"], ["2", "d"]]);
  });
  it("handles multiple amount columns", () => {
    const a = mk(["id", "dr", "cr"], [["1", "10", "0"]]);
    const b = mk(["id", "dr", "cr"], [["1", "10", "5"]]);
    const r = compare(a, b, cfg({ amounts: [{ old: "dr", new: "dr", label: "Debit" }, { old: "cr", new: "cr", label: "Credit" }] }));
    expect(r.totals.map((t) => t.diff)).toEqual([0, 500]);
    expect(r.amountDiffs.map((d) => d.label)).toEqual(["Credit"]);
  });
  it("requires matching key columns", () => {
    expect(() => compare(mk(["id"], []), mk(["id"], []), cfg({ oldKey: [] , newKey: [] }))).toThrow();
    expect(() => compare(mk(["a", "b"], []), mk(["a"], []), cfg({ oldKey: ["a", "b"], newKey: ["a"] }))).toThrow();
  });
});

describe("rename suggestions", () => {
  const m = (key: string, c: number[]) => ({ key, rows: [2], amounts: c });
  it("suggests only when exactly one record matches on each side", () => {
    expect(suggestRenames([m("A", [100])], [m("B", [100])], 1)).toHaveLength(1);
    expect(suggestRenames([m("A", [100])], [m("B", [100]), m("C", [100])], 1)).toHaveLength(0);
    expect(suggestRenames([m("A", [100]), m("D", [100])], [m("B", [100])], 1)).toHaveLength(0);
    expect(suggestRenames([m("A", [0])], [m("B", [0])], 1)).toHaveLength(0);
    expect(suggestRenames([m("A", [100])], [m("B", [105])], 1)).toHaveLength(0);
  });
});

describe("sample invoices", () => {
  const oldT = table("invoices-old.csv");
  const newT = table("invoices-new.csv");
  const d = detect(oldT, newT, "invoices");
  const r = compare(oldT, newT, { oldKey: d.oldKey, newKey: d.newKey, amounts: d.amounts, texts: d.texts, opts: DEFAULT_OPTIONS });
  it("detects the columns", () => {
    expect(d.oldKey).toEqual(["Invoice No"]);
    expect(d.newKey).toEqual(["Document Number"]);
    expect(d.amounts.map((a) => a.old)).toEqual(["Total Amount", "Open Balance"]);
    expect(d.texts.map((t) => [t.old, t.kind])).toEqual([["Customer", "text"], ["Invoice Date", "date"], ["Currency", "text"]]);
    expect(pairColumns(oldT, newT).length).toBeGreaterThan(3);
  });
  it("finds exactly the injected problems", () => {
    expect(r.missing.map((m) => m.key).sort()).toEqual(["INV-0007", "INV-0023", "INV-0030", "INV-0041", "INV-0052"]);
    expect(r.extra.map((m) => m.key).sort()).toEqual(["NI-3030", "NI-3052", "OB-0001", "OB-0002"]);
    expect(r.renames.map((x) => [x.oldKey, x.newKey]).sort()).toEqual([["INV-0030", "NI-3030"], ["INV-0052", "NI-3052"]]);
    expect(r.countDiffs.map((c) => c.key).sort()).toEqual(["INV-0021", "INV-0058"]);
    const amountKeys = [...new Set(r.amountDiffs.map((a) => a.key))].sort();
    expect(amountKeys).toEqual(["INV-0003", "INV-0019", "INV-0021", "INV-0036", "INV-0058"]);
    expect(r.amountDiffs.filter((a) => a.kind === "sign-flipped").map((a) => a.key)).toEqual(["INV-0019"]);
    expect(r.textDiffs.map((t) => [t.key, t.label]).sort()).toEqual([["INV-0015", "Invoice Date"], ["INV-0044", "Customer"], ["INV-0050", "Currency"]]);
    expect(r.unreadable).toEqual([]);
    expect(r.noKeyOld).toEqual([]);
  });
  it("totals reconcile exactly", () => {
    for (const t of r.totals) expect(t.unexplained).toBe(0);
    expect(r.matched).toBe(r.oldKeys - r.missing.length);
  });
  it("accepts INV045 and inv-0012 as the same records", () => {
    expect(r.missing.some((m) => m.key === "INV-0045" || m.key === "INV-0012")).toBe(false);
  });
});

describe("sample trial balance", () => {
  const oldT = table("trial-balance-old.csv");
  const newT = table("trial-balance-new.csv");
  const d = detect(oldT, newT, "trial");
  const r = compare(oldT, newT, { oldKey: d.oldKey, newKey: d.newKey, amounts: d.amounts, texts: d.texts, opts: DEFAULT_OPTIONS });
  it("detects account code as key and debit and credit as amounts", () => {
    expect(d.oldKey).toEqual(["Account Code"]);
    expect(d.amounts.map((a) => a.label)).toEqual(["Debit", "Credit"]);
  });
  it("finds the problems and reconciles", () => {
    expect(r.missing.map((m) => m.key)).toEqual(["6200"]);
    expect(r.extra.map((m) => m.key)).toEqual(["1105"]);
    expect(r.amountDiffs.map((a) => a.key)).toEqual(["1100"]);
    expect(r.textDiffs.map((t) => t.key)).toEqual(["2100"]);
    for (const t of r.totals) expect(t.unexplained).toBe(0);
  });
});
