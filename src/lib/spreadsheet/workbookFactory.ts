import {
  cellKey,
  type CellModel,
  type SheetModel,
  type WorkbookModel,
  DEFAULT_COLS,
  DEFAULT_COL_WIDTH,
  DEFAULT_ROW_HEIGHT,
  DEFAULT_ROWS,
} from "./types";
function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

export function createEmptySheet(name: string, index: number): SheetModel {
  return {
    id: newId(`sheet${index}`),
    name,
    rowCount: DEFAULT_ROWS,
    colCount: DEFAULT_COLS,
    colWidths: {},
    rowHeights: {},
    frozenRows: 0,
    frozenCols: 0,
    cells: {},
  };
}

export function createWorkbook(): WorkbookModel {
  const s1 = createEmptySheet("Sheet1", 1);
  return { version: 1, activeSheetId: s1.id, sheets: [s1] };
}

export function getSheet(wb: WorkbookModel, id: string): SheetModel | undefined {
  return wb.sheets.find((s) => s.id === id);
}

export function getActiveSheet(wb: WorkbookModel): SheetModel {
  const s = wb.sheets.find((x) => x.id === wb.activeSheetId);
  return s ?? wb.sheets[0];
}

export function ensureCell(sh: SheetModel, r: number, c: number): CellModel {
  const k = cellKey(r, c);
  const cur = sh.cells[k];
  if (cur) return cur;
  return { raw: "" };
}

export function colWidthPx(sh: SheetModel, c: number): number {
  return sh.colWidths[c] ?? DEFAULT_COL_WIDTH;
}

export function rowHeightPx(sh: SheetModel, r: number): number {
  return sh.rowHeights[r] ?? DEFAULT_ROW_HEIGHT;
}

/** Non-empty cell bounding box for AI context (0-based inclusive). */
export function sheetUsedBounds(sh: SheetModel): {
  r0: number;
  c0: number;
  r1: number;
  c1: number;
} | null {
  let r0 = Infinity;
  let c0 = Infinity;
  let r1 = -1;
  let c1 = -1;
  for (const k of Object.keys(sh.cells)) {
    const m = sh.cells[k];
    if (!m?.raw?.trim() && !m.merge && !m.mergeAnchor) continue;
    const [rs, cs] = k.split(",").map((x) => Number.parseInt(x, 10));
    if (!Number.isFinite(rs) || !Number.isFinite(cs)) continue;
    r0 = Math.min(r0, rs);
    c0 = Math.min(c0, cs);
    r1 = Math.max(r1, rs);
    c1 = Math.max(c1, cs);
  }
  if (r1 < 0) return null;
  return { r0, c0, r1, c1 };
}

export function sheetToTsv(
  sh: SheetModel,
  opts?: { maxRows?: number; maxCols?: number }
): string {
  const b = sheetUsedBounds(sh);
  const maxR = Math.min(
    sh.rowCount - 1,
    opts?.maxRows ?? 200,
    b ? b.r1 + 2 : 20
  );
  const maxC = Math.min(
    sh.colCount - 1,
    opts?.maxCols ?? 40,
    b ? b.c1 + 2 : 16
  );
  const lines: string[] = [];
  for (let r = 0; r <= maxR; r++) {
    const row: string[] = [];
    for (let c = 0; c <= maxC; c++) {
      const raw = sh.cells[cellKey(r, c)]?.raw ?? "";
      row.push(raw.replace(/\r?\n/g, " ").replace(/\t/g, " "));
    }
    lines.push(row.join("\t"));
  }
  return lines.join("\n");
}
