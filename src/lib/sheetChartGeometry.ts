import { colWidthPx, rowHeightPx } from "@/lib/spreadsheet/workbookFactory";
import type { ChartRangeRect, SheetModel } from "@/lib/spreadsheet/types";

/** Matches grid: corner `w-10` + header row `h-7`. */
export const SHEET_GRID_CORNER_W_PX = 40;
export const SHEET_GRID_COL_HEADER_H_PX = 28;

export function cellBoxTopLeft(sh: SheetModel, r: number, c: number): { x: number; y: number } {
  let y = SHEET_GRID_COL_HEADER_H_PX;
  for (let i = 0; i < r; i++) y += rowHeightPx(sh, i);
  let x = SHEET_GRID_CORNER_W_PX;
  for (let j = 0; j < c; j++) x += colWidthPx(sh, j);
  return { x, y };
}

/** Pixel extent of the rendered grid (visible rows/cols only). */
export function gridContentSize(
  sh: SheetModel,
  visibleRows: number,
  visibleCols: number
): { w: number; h: number } {
  let w = SHEET_GRID_CORNER_W_PX;
  for (let c = 0; c < visibleCols; c++) w += colWidthPx(sh, c);
  let h = SHEET_GRID_COL_HEADER_H_PX;
  for (let r = 0; r < visibleRows; r++) {
    if (sh.hiddenRows?.[r]) continue;
    h += rowHeightPx(sh, r);
  }
  return { w, h };
}

export function defaultChartPlacement(
  sh: SheetModel,
  range: ChartRangeRect,
  width: number
): { x: number; y: number } {
  const r1 = Math.max(range.r0, range.r1);
  const c0 = Math.min(range.c0, range.c1);
  const below = cellBoxTopLeft(sh, r1 + 1, c0);
  const right = cellBoxTopLeft(sh, Math.min(range.r0, range.r1), Math.max(range.c0, range.c1) + 1);
  const placeRight = right.x + 8;
  const placeBelow = below.y + 8;
  const { w: gw } = gridContentSize(sh, Math.max(sh.rowCount, r1 + 5), Math.max(sh.colCount, c0 + 4));
  let x = placeRight;
  if (x + width > gw + 80) x = SHEET_GRID_CORNER_W_PX + 8;
  return { x, y: placeBelow };
}
