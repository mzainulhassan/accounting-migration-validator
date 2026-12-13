export type DecimalStyle = "auto" | "dot" | "comma";

/**
 * Reads an amount from text and returns whole cents, or null if it is not a clear number.
 * Understands 1,234.56 and 1.234,56, (123.45) and 123.45- as negatives, currency signs and spaces.
 * An empty value is null; callers decide whether that counts as 0.
 * With style "auto", a single separator followed by exactly three digits ("1,234" or "1.234") could be a thousands
 * separator or a decimal point, so it returns null instead of guessing. Choose "dot" or "comma" to settle it.
 */
export function parseCents(raw: string | undefined, style: DecimalStyle = "auto"): number | null {
  if (raw === undefined) return null;
  let s = raw.trim();
  if (s === "") return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (/-$/.test(s)) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  if (/^[-\u2212\u2013]/.test(s)) {
    negative = !negative;
    s = s.slice(1);
  }
  s = s.replace(/[\s\u00a0'\u2019]/g, "").replace(/^[^\d.,]+/, "").replace(/[^\d.,]+$/, "");
  if (s === "" || !/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  let intPart: string;
  let frac = "";
  const split = (sep: string, drop: string) => {
    const parts = s.split(sep);
    if (parts.length > 2) return false;
    intPart = parts[0].split(drop).join("");
    frac = parts[1] ?? "";
    return !frac.includes(drop);
  };
  intPart = "";
  if (style === "dot") {
    if (!split(".", ",")) return null;
  } else if (style === "comma") {
    if (!split(",", ".")) return null;
  } else {
    const lastDot = s.lastIndexOf(".");
    const lastComma = s.lastIndexOf(",");
    if (lastDot !== -1 && lastComma !== -1) {
      if (!(lastDot > lastComma ? split(".", ",") : split(",", "."))) return null;
    } else if (lastDot === -1 && lastComma === -1) {
      intPart = s;
    } else {
      const sep = lastDot !== -1 ? "." : ",";
      const count = s.split(sep).length - 1;
      const after = s.length - s.lastIndexOf(sep) - 1;
      if (count > 1) {
        if (!/^\d{1,3}(?:[.,]\d{3})+$/.test(s)) return null;
        intPart = s.split(sep).join("");
      } else if (after === 3) {
        return null; // ambiguous
      } else {
        const i = s.lastIndexOf(sep);
        intPart = s.slice(0, i);
        frac = s.slice(i + 1);
      }
    }
  }
  if (intPart === "") intPart = "0";
  if (!/^\d+$/.test(intPart) || (frac !== "" && !/^\d+$/.test(frac))) return null;
  const n = Number(`${intPart}.${frac || "0"}`);
  if (!Number.isFinite(n)) return null;
  const cents = Math.round(n * 100);
  return negative && cents !== 0 ? -cents : cents;
}

export function centsToText(c: number): string {
  const sign = c < 0 ? "-" : "";
  const abs = Math.abs(c);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${whole}.${String(abs % 100).padStart(2, "0")}`;
}
