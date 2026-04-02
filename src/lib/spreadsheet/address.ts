/** Zero-based column index to Excel-style letters (A, B, …, Z, AA, …). */
export function colIndexToLetters(index: number): string {
  let n = index;
  let s = "";
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

export function lettersToColIndex(letters: string): number {
  let n = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    const code = up.charCodeAt(i);
    if (code < 65 || code > 90) return -1;
    n = n * 26 + (code - 64);
  }
  return n - 1;
}

/** "A1" / "$B$2" → zero-based rc. Returns null if invalid. */
export function parseA1(
  a1: string
): { r: number; c: number; colAbs?: boolean; rowAbs?: boolean } | null {
  const t = a1.trim().replace(/\$/g, "");
  const m = t.match(/^([A-Za-z]+)(\d+)$/);
  if (!m) return null;
  const c = lettersToColIndex(m[1]);
  const r = Number.parseInt(m[2], 10) - 1;
  if (c < 0 || r < 0 || !Number.isFinite(r)) return null;
  return { r, c };
}

export function formatA1(r: number, c: number): string {
  return `${colIndexToLetters(c)}${r + 1}`;
}

export type RangeRef = {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
  sheet?: string;
};

export function parseRangeNotation(s: string): RangeRef | null {
  const t = s.trim();
  const bang = t.lastIndexOf("!");
  let sheet: string | undefined;
  let rest = t;
  if (bang >= 0) {
    sheet = t.slice(0, bang).replace(/^'|'$/g, "") || undefined;
    rest = t.slice(bang + 1);
  }
  const parts = rest.split(":");
  if (parts.length !== 2) return null;
  const a = parseA1(parts[0]);
  const b = parseA1(parts[1]);
  if (!a || !b) return null;
  return {
    sheet,
    r0: Math.min(a.r, b.r),
    c0: Math.min(a.c, b.c),
    r1: Math.max(a.r, b.r),
    c1: Math.max(a.c, b.c),
  };
}

/** Parse "A1:B3" or single "C5" into normalized range. */
export function parseRangeMaybe(s: string): RangeRef | null {
  const t = s.trim();
  if (t.includes(":")) return parseRangeNotation(t);
  const one = parseA1(t);
  if (!one) return null;
  return { r0: one.r, c0: one.c, r1: one.r, c1: one.c };
}
