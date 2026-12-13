import Papa from "papaparse";
import { readSheet } from "read-excel-file/browser";

export interface ParsedTable {
  headers: string[];
  /** Raw rows keyed by the original header text. */
  rows: Record<string, string>[];
}

function cellToString(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    // Excel dates arrive as Date objects. Use the UTC date to avoid timezone shifts.
    return v.toISOString().slice(0, 10);
  }
  return String(v);
}

export function parseCsvText(text: string): ParsedTable {
  const result = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const headers = (result.meta.fields ?? []).filter((h) => h !== "");
  return { headers, rows: result.data };
}

export function rowsFromGrid(grid: unknown[][]): ParsedTable {
  if (grid.length === 0) return { headers: [], rows: [] };
  const headers = grid[0].map((h, i) => cellToString(h).trim() || `Column ${i + 1}`);
  const rows = grid
    .slice(1)
    .filter((r) => r.some((c) => cellToString(c).trim() !== ""))
    .map((r) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = cellToString(r[i]);
      });
      return obj;
    });
  return { headers, rows };
}

/** Reads a .csv or .xlsx file in the browser. The file never leaves the computer. */
export async function parseFile(file: File): Promise<ParsedTable> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) {
    const grid = await readSheet(file);
    return rowsFromGrid(grid as unknown[][]);
  }
  if (name.endsWith(".csv") || name.endsWith(".txt")) {
    return parseCsvText(await file.text());
  }
  throw new Error("Please choose a .csv or .xlsx file. Older .xls files should be saved as .xlsx first.");
}
