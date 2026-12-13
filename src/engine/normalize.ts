import type { Options } from "./types";

const SEP = "␟";

/** Makes record keys comparable: INV-0012, inv 12 and INV12 can all become the same key, depending on the options. */
export function normalizeKeyPart(raw: string, o: Pick<Options, "ignoreCase" | "ignorePunctuation" | "stripLeadingZeros">): string {
  let s = raw.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (o.ignoreCase) s = s.toLowerCase();
  if (o.stripLeadingZeros) s = s.replace(/(^|[^0-9])0+(?=[0-9])/g, "$1");
  if (o.ignorePunctuation) s = s.replace(/[^\p{L}\p{N}]+/gu, "");
  return s;
}

export function normalizeKey(parts: string[], o: Options): string {
  if (parts.every((p) => p.trim() === "")) return "";
  return parts.map((p) => normalizeKeyPart(p, o)).join(SEP);
}

export function displayKey(parts: string[]): string {
  return parts.map((p) => p.trim()).join(" | ");
}

/** Text compare: trims, collapses spaces, ignores case if asked. */
export function normalizeText(raw: string, ignoreCase: boolean): string {
  let s = raw.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (ignoreCase) s = s.toLowerCase();
  return s;
}

/** Turns a date written as 2026-03-04, 04/03/2026, 4.3.26 into YYYY-MM-DD, or null if it is not recognisable. */
export function normalizeDate(raw: string, dayFirst: boolean): string | null {
  const s = raw.trim().replace(/T.*$/, "").replace(/\s.*$/, "");
  let y: number, m: number, d: number;
  let mt = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (mt) {
    y = +mt[1];
    m = +mt[2];
    d = +mt[3];
  } else {
    mt = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(s);
    if (!mt) return null;
    const a = +mt[1];
    const b = +mt[2];
    y = +mt[3];
    if (y < 100) y += 2000;
    if (dayFirst) {
      d = a;
      m = b;
    } else {
      m = a;
      d = b;
    }
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
