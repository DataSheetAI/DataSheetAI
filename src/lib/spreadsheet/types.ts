export type NumFormat =
  | "general"
  | "number"
  | "currency"
  | "percent"
  | "date"
  | "scientific";

export type CellStyle = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  align?: "left" | "center" | "right";
  verticalAlign?: "top" | "middle" | "bottom";
  wrap?: boolean;
  fg?: string;
  bg?: string;
  format?: NumFormat;
  decimals?: number;
  border?: Partial<{
    top: string;
    bottom: string;
    left: string;
    right: string;
  }>;
};

export type MergeSpan = { colSpan: number; rowSpan: number };

export type CellModel = {
  raw: string;
  style?: CellStyle;
  mergeAnchor?: { r: number; c: number };
  merge?: MergeSpan;
};

export type ChartKind =
  | "bar"
  | "line"
  | "area"
  | "pie"
  | "scatter"
  | "radar"
  | "composed";

/** Inclusive 0-based rectangle used for chart data binding. */
export type ChartRangeRect = { r0: number; c0: number; r1: number; c1: number };

/** Floating chart on the sheet canvas (scrolls with the grid). */
export type EmbeddedChartModel = {
  id: string;
  kind: ChartKind;
  title?: string;
  range: ChartRangeRect;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SheetModel = {
  id: string;
  name: string;
  rowCount: number;
  colCount: number;
  colWidths: Record<number, number>;
  rowHeights: Record<number, number>;
  frozenRows: number;
  frozenCols: number;
  cells: Record<string, CellModel>;
  hiddenRows?: Record<number, true>;
  filterCol?: number;
  filterText?: string;
  charts?: EmbeddedChartModel[];
};

export type WorkbookModel = {
  version: 1;
  activeSheetId: string;
  sheets: SheetModel[];
};

export type CellValue = number | string | boolean;

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export const DEFAULT_COL_WIDTH = 88;
export const DEFAULT_ROW_HEIGHT = 24;
export const DEFAULT_ROWS = 64;
export const DEFAULT_COLS = 26;
