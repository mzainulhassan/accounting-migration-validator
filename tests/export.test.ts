import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { compare } from "../src/engine/compare";
import { DEFAULT_OPTIONS, type Config, type Table } from "../src/engine/types";
import { bridge, problemCount, sections } from "../src/engine/view";
import { csvCell, toCsv } from "../src/export/csv";
import { differencesCsv, reportHtml } from "../src/export/exports";

const mk = (headers: string[], rows: string[][]): Table => ({ headers, rows: rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""]))) });
const cfg: Config = { oldKey: ["id"], newKey: ["id"], amounts: [{ old: "amt", new: "amt", label: "Amount" }], texts: [{ old: "n", new: "n", label: "Name", kind: "text" }], opts: { ...DEFAULT_OPTIONS, decimal: "dot" } };

describe("csv", () => {
  it("guards formulas but keeps negative numbers readable", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("@x")).toBe("'@x");
    expect(csvCell("-1,234.50")).toBe('"-1,234.50"');
    expect(csvCell("-5")).toBe("-5");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(toCsv(["h"], [['q"q']])).toBe('h\r\n"q""q"\r\n');
  });
});

describe("report", () => {
  const o = mk(["id", "amt", "n"], [["1", "10", "<b>x</b>"], ["2", "5", "ok"]]);
  const n = mk(["id", "amt", "n"], [["1", "12", "<img src=x onerror=alert(1)>"], ["3", "7", "new"]]);
  const r = compare(o, n, cfg);
  it("escapes everything it prints", () => {
    const html = reportHtml(r, cfg, { old: "<old>.csv", new: "n.csv" }, new Date("2026-12-13"));
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<old>");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain("2026-12-13");
    expect(html).toMatch(/does not prove the migration is right|nothing about your chart of accounts/);
  });
  it("shows the totals bridge and says when it fully reconciles", () => {
    const html = reportHtml(r, cfg, { old: "a", new: "b" });
    expect(html).toContain("Every cent of the difference is accounted for");
    expect(html).toContain("Total in old file");
  });
  it("limits very long tables but says so", () => {
    const big = mk(["id", "amt", "n"], Array.from({ length: 700 }, (_, i) => [String(i + 1), "1", "x"]));
    const html = reportHtml(compare(big, mk(["id", "amt", "n"], []), cfg), cfg, { old: "a", new: "b" });
    expect(html).toContain("Showing the first 500 of 700");
  });
});

describe("views", () => {
  const o = mk(["id", "amt", "n"], [["1", "10", "a"], ["2", "5", "b"]]);
  const n = mk(["id", "amt", "n"], [["1", "12", "a"], ["3", "7", "c"]]);
  const r = compare(o, n, cfg);
  it("builds sections, a bridge that adds up and a findings csv", () => {
    const s = sections(r, cfg);
    expect(s.map((x) => x.id)).toEqual(["missing", "extra", "renames", "amounts", "counts", "texts", "problems"]);
    expect(s.find((x) => x.id === "amounts")!.rows[0].slice(0, 5)).toEqual(["1", "Amount", "10.00", "12.00", "2.00"]);
    const b = bridge(r.totals[0]);
    const parts = b.slice(1, -1).reduce((sum, l) => sum + l.cents, 0);
    expect(b[0].cents + parts).toBe(b[b.length - 1].cents);
    expect(problemCount(r)).toBe(3);
    const csv = differencesCsv(r, cfg);
    expect(csv.split("\r\n")[0].startsWith("Finding,Detail 1")).toBe(true);
    expect(csv).toContain("Missing in the new file,2");
  });
});

describe("demo files stay consistent", () => {
  it("every sample parses", () => {
    for (const f of ["invoices-old.csv", "invoices-new.csv", "trial-balance-old.csv", "trial-balance-new.csv"]) {
      const p = Papa.parse(readFileSync(`public/samples/${f}`, "utf8"), { header: true, skipEmptyLines: "greedy" });
      expect(p.errors).toEqual([]);
      expect(p.data.length).toBeGreaterThan(10);
    }
  });
});
