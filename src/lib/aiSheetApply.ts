import type {
  CellModel,
  CellStyle,
  ChartKind,
  ChartRangeRect,
  EmbeddedChartModel,
  SheetModel,
  WorkbookModel,
} from "@/lib/spreadsheet/types";
import { cellKey } from "@/lib/spreadsheet/types";
import { defaultChartPlacement } from "@/lib/sheetChartGeometry";
import { getSheet } from "@/lib/spreadsheet/workbookFactory";

export type AiCellUpdate = {
  r: number;
  c: number;
  raw?: string;
  style?: CellStyle;
  sheetId?: string;
  sheetName?: string;
};

export type AiChartSpec = {
  id?: string;
  sheetId?: string;
  sheetName?: string;
  kind: string;
  title?: string;
  range: { r0: number; c0: number; r1: number; c1: number };
  x?: number;
  y?: number;
  width?: number;
  height?: number;
};

export type AiSheetPatch = {
  cells?: AiCellUpdate[];
  charts?: AiChartSpec[];
  renameSheets?: Record<string, string>;
};

const VALID_KINDS = new Set<ChartKind>([
  "bar",
  "line",
  "area",
  "pie",
  "scatter",
  "radar",
  "composed",
]);

function stripCodeFences(s: string): string {
  let t = s.trim();
  const fence = /^```(?:json)?\s*([\s\S]*?)```$/im.exec(t);
  if (fence) t = fence[1].trim();
  const i = t.indexOf("{");
  const j = t.lastIndexOf("}");
  if (i >= 0 && j > i) t = t.slice(i, j + 1);
  return t;
}

function resolveTargetSheet(
  wb: WorkbookModel,
  u: { sheetId?: string; sheetName?: string },
  fallback: SheetModel
): SheetModel | undefined {
  if (u.sheetId) return getSheet(wb, u.sheetId);
  if (u.sheetName) {
    return wb.sheets.find((s) => s.name.toLowerCase() === u.sheetName!.toLowerCase());
  }
  return fallback;
}

function normKind(k: unknown): ChartKind | null {
  if (typeof k !== "string") return null;
  const x = k.toLowerCase();
  if (!VALID_KINDS.has(x as ChartKind)) return null;
  return x as ChartKind;
}

function normalizeRange(r: unknown): ChartRangeRect | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const r0 = Number(o.r0);
  const c0 = Number(o.c0);
  const r1 = Number(o.r1);
  const c1 = Number(o.c1);
  if (![r0, c0, r1, c1].every((n) => Number.isFinite(n) && n >= 0)) return null;
  return {
    r0: Math.min(r0, r1),
    c0: Math.min(c0, c1),
    r1: Math.max(r0, r1),
    c1: Math.max(c0, c1),
  };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function newChartId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `chart-${crypto.randomUUID().slice(0, 10)}`;
  }
  return `chart-${Date.now().toString(36)}`;
}

/** Merge AI JSON patch into a workbook copy. Returns null if JSON invalid. */
export function applyAiSheetPatch(raw: string, wb: WorkbookModel): WorkbookModel | null {
  let patch: AiSheetPatch;
  try {
    patch = JSON.parse(stripCodeFences(raw)) as AiSheetPatch;
  } catch {
    return null;
  }
  if (!patch || typeof patch !== "object") return null;

  const hasCells = Array.isArray(patch.cells);
  const hasCharts = Array.isArray(patch.charts);
  if (!hasCells && !hasCharts) return null;

  const cells = hasCells ? patch.cells! : [];

  const next: WorkbookModel = {
    ...wb,
    sheets: wb.sheets.map((s) => ({
      ...s,
      cells: { ...s.cells },
      colWidths: { ...s.colWidths },
      rowHeights: { ...s.rowHeights },
      hiddenRows: s.hiddenRows ? { ...s.hiddenRows } : undefined,
      charts: s.charts ? s.charts.map((c) => ({ ...c })) : undefined,
    })),
  };

  const active = getSheet(next, wb.activeSheetId) ?? next.sheets[0];

  if (patch.renameSheets && typeof patch.renameSheets === "object") {
    for (const s of next.sheets) {
      const nn = patch.renameSheets[s.name];
      if (typeof nn === "string" && nn.trim()) s.name = nn.trim().slice(0, 31);
    }
  }

  for (const u of cells) {
    if (!u || typeof u.r !== "number" || typeof u.c !== "number") continue;
    if (!Number.isFinite(u.r) || !Number.isFinite(u.c) || u.r < 0 || u.c < 0) continue;
    const sh = resolveTargetSheet(next, u, active);
    if (!sh) continue;
    const k = cellKey(u.r, u.c);
    const prev: CellModel = sh.cells[k] ?? { raw: "" };
    const rawVal = u.raw !== undefined ? String(u.raw) : prev.raw;
    const style =
      u.style !== undefined ? { ...prev.style, ...u.style } : prev.style;
    sh.cells[k] = {
      raw: rawVal,
      ...(style ? { style } : {}),
      merge: prev.merge,
      mergeAnchor: prev.mergeAnchor,
    };
    if (u.r + 1 > sh.rowCount) sh.rowCount = u.r + 1;
    if (u.c + 1 > sh.colCount) sh.colCount = u.c + 1;
  }

  if (hasCharts && patch.charts) {
    for (const spec of patch.charts) {
      if (!spec || typeof spec !== "object") continue;
      const kind = normKind(spec.kind);
      const range = normalizeRange(spec.range);
      if (!kind || !range) continue;
      const sh = resolveTargetSheet(next, spec, active);
      if (!sh) continue;
      const width = clamp(Number(spec.width) || 340, 160, 560);
      const height = clamp(Number(spec.height) || 260, 120, 480);
      const id =
        typeof spec.id === "string" && spec.id.trim() ? spec.id.trim().slice(0, 64) : newChartId();
      const hasXY =
        typeof spec.x === "number" &&
        typeof spec.y === "number" &&
        Number.isFinite(spec.x) &&
        Number.isFinite(spec.y);
      const pos = hasXY
        ? { x: Math.max(0, spec.x!), y: Math.max(0, spec.y!) }
        : defaultChartPlacement(sh, range, width);
      const chart: EmbeddedChartModel = {
        id,
        kind,
        title:
          typeof spec.title === "string" && spec.title.trim()
            ? spec.title.trim().slice(0, 120)
            : undefined,
        range,
        x: pos.x,
        y: pos.y,
        width,
        height,
      };
      const list = [...(sh.charts ?? [])];
      const ix = list.findIndex((c) => c.id === id);
      if (ix >= 0) list[ix] = chart;
      else list.push(chart);
      sh.charts = list.length ? list : undefined;
    }
  }

  return next;
}
