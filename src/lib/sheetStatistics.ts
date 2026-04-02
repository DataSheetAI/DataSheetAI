import { colIndexToLetters } from "@/lib/spreadsheet/address";
import type { SheetModel } from "@/lib/spreadsheet/types";
import { cellKey } from "@/lib/spreadsheet/types";
import { sheetUsedBounds } from "@/lib/spreadsheet/workbookFactory";

export type SelectionRect = { r0: number; c0: number; r1: number; c1: number };

const MAX_ROWS_SCAN = 900;

function parseNumericCell(raw: string): number | null {
  const t = raw.trim().replace(/[$,%\s]/g, "");
  if (t === "") return null;
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(t)) return null;
  const n = Number.parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

function medianSorted(sorted: number[]): number {
  if (sorted.length === 0) return NaN;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/** Deterministic stats from the sheet for analytics prompts (selection or used range). */
export function buildSheetStatisticsBlock(
  sheet: SheetModel,
  selection: SelectionRect | null
): string {
  const bSel = selection
    ? {
        r0: Math.min(selection.r0, selection.r1),
        r1: Math.max(selection.r0, selection.r1),
        c0: Math.min(selection.c0, selection.c1),
        c1: Math.max(selection.c0, selection.c1),
      }
    : null;

  const bUsed = sheetUsedBounds(sheet);
  const b = bSel ?? bUsed;

  if (!b) {
    return "### Pre-computed statistics\n_No non-empty cells in scope._";
  }

  const r0 = b.r0;
  const r1 = Math.min(b.r1, r0 + MAX_ROWS_SCAN - 1);
  const c0 = b.c0;
  const c1 = b.c1;
  const rowSpan = r1 - r0 + 1;
  const colSpan = c1 - c0 + 1;

  const lines: string[] = [];
  lines.push("### Pre-computed statistics (computed locally — use in your Statistics section)");
  lines.push("");
  lines.push(
    `| | |\n|---|--|\n| **Scope** | ${bSel ? "Current **selection**" : "**Used range** on active sheet"} |\n| **Rows scanned** | ${rowSpan} (rows ${r0 + 1}–${r1 + 1}${b.r1 > r1 ? `; *full block extends to row ${b.r1 + 1}*` : ""}) |\n| **Columns** | ${colSpan} (${colIndexToLetters(c0)}–${colIndexToLetters(c1)}) |\n`
  );
  lines.push("**Per-column summary**");
  lines.push("");

  for (let c = c0; c <= c1; c++) {
    const letter = colIndexToLetters(c);
    const nums: number[] = [];
    const strVals: string[] = [];
    let blank = 0;

    for (let r = r0; r <= r1; r++) {
      const raw = sheet.cells[cellKey(r, c)]?.raw ?? "";
      const t = raw.trim();
      if (!t) {
        blank++;
        continue;
      }
      const n = parseNumericCell(raw);
      if (n !== null) nums.push(n);
      else strVals.push(t);
    }

    const filled = nums.length + strVals.length;
    const ratioNum = filled > 0 ? nums.length / filled : 0;
    const isNumeric = nums.length > 0 && ratioNum >= 0.55;

    if (filled === 0) {
      lines.push(`- **Column ${letter}**: all empty in scanned rows (${blank} blank).`);
      continue;
    }

    if (isNumeric) {
      const sorted = [...nums].sort((a, b) => a - b);
      const min = sorted[0];
      const max = sorted[sorted.length - 1];
      const sum = nums.reduce((s, x) => s + x, 0);
      const mean = sum / nums.length;
      const med = medianSorted(sorted);
      const variance = nums.reduce((s, x) => s + (x - mean) ** 2, 0) / nums.length;
      const stdev = Math.sqrt(variance);
      const fmtMean = Number.isInteger(mean) ? String(mean) : mean.toFixed(4).replace(/\.?0+$/, "");
      const fmtMed = Number.isInteger(med) ? String(med) : med.toFixed(4).replace(/\.?0+$/, "");
      const fmtStdev =
        stdev === 0 ? "0" : stdev < 1e-6 ? stdev.toExponential(3) : stdev.toFixed(4).replace(/\.?0+$/, "");
      const mixed =
        strVals.length > 0
          ? `; _${strVals.length} non-numeric value(s) also present — review as labels or errors_`
          : "";
      lines.push(
        `- **Column ${letter}** (numeric-heavy): **n=${nums.length}**, blanks=${blank}, **min** \`${min}\`, **max** \`${max}\`, **sum** \`${sum}\`, **mean** \`${fmtMean}\`, **median** \`${fmtMed}\`, **stdev** \`${fmtStdev}\`${mixed}`
      );
    } else {
      const freq = new Map<string, number>();
      for (const s of strVals) {
        freq.set(s, (freq.get(s) ?? 0) + 1);
      }
      for (const n of nums) {
        const k = String(n);
        freq.set(k, (freq.get(k) ?? 0) + 1);
      }
      const distinct = freq.size;
      const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
      const topStr = top
        .map(([k, v]) => {
          const short = k.length > 36 ? `${k.slice(0, 35)}…` : k;
          return `\`${short}\` ×${v}`;
        })
        .join(", ");
      lines.push(
        `- **Column ${letter}** (text / categorical): **filled**=${filled}, blanks=${blank}, **distinct**=${distinct}; top: ${topStr}`
      );
    }
  }

  lines.push("");
  lines.push(
    "_If headers sit in row 1 of the range, treat row 1 as labels when interpreting columns. Mention any capping of rows in your report._"
  );

  return lines.join("\n");
}
