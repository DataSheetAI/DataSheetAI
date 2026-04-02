import { applyAiSheetPatch } from "@/lib/aiSheetApply";
import type {
  CellModel,
  CellStyle,
  EmbeddedChartModel,
  NumFormat,
  SheetModel,
  WorkbookModel,
} from "./types";
import { cellKey } from "./types";
import {
  createEmptySheet,
  createWorkbook,
  getActiveSheet,
  getSheet,
} from "./workbookFactory";

export type Selection = { r0: number; c0: number; r1: number; c1: number };

export type SpreadsheetState = {
  workbook: WorkbookModel;
  selection: Selection;
  clipboard: CellModel | null;
  formulaEditing: boolean;
};

function normSel(s: Selection): Selection {
  return {
    r0: Math.min(s.r0, s.r1),
    c0: Math.min(s.c0, s.c1),
    r1: Math.max(s.r0, s.r1),
    c1: Math.max(s.c0, s.c1),
  };
}

export function initialSpreadsheetState(): SpreadsheetState {
  const wb = ((): WorkbookModel => {
    try {
      if (typeof window === "undefined") throw 0;
      const raw = localStorage.getItem("datasheetai-workbook-json");
      if (!raw) throw 0;
      const p = JSON.parse(raw) as WorkbookModel;
      if (!p?.sheets?.length || p.version !== 1) throw 0;
      return p;
    } catch {
      return createWorkbook();
    }
  })();
  const sh = getActiveSheet(wb);
  return {
    workbook: wb,
    selection: { r0: 0, c0: 0, r1: 0, c1: 0 },
    clipboard: null,
    formulaEditing: false,
  };
}

function saveWb(wb: WorkbookModel): void {
  try {
    localStorage.setItem("datasheetai-workbook-json", JSON.stringify(wb));
  } catch {
    /* quota */
  }
}

export type SpreadsheetAction =
  | { type: "SET_WORKBOOK"; wb: WorkbookModel }
  | { type: "SELECT"; sel: Selection; extend?: boolean }
  | { type: "SET_ACTIVE_SHEET"; id: string }
  | { type: "ADD_SHEET" }
  | { type: "RENAME_SHEET"; id: string; name: string }
  | { type: "DELETE_SHEET"; id: string }
  | { type: "SET_CELL"; r: number; c: number; raw: string }
  | { type: "SET_STYLE"; patch: Partial<CellStyle> }
  | { type: "SET_NUM_FORMAT"; format: NumFormat }
  | { type: "INSERT_ROWS"; at: number; count: number }
  | { type: "DELETE_ROWS"; at: number; count: number }
  | { type: "INSERT_COLS"; at: number; count: number }
  | { type: "DELETE_COLS"; at: number; count: number }
  | { type: "COPY" }
  | { type: "CUT" }
  | { type: "PASTE" }
  | { type: "CLEAR" }
  | { type: "MERGE_SELECTION" }
  | { type: "UNMERGE_SELECTION" }
  | { type: "SET_FREEZE"; rows: number; cols: number }
  | { type: "SET_COL_WIDTH"; c: number; px: number }
  | { type: "SET_ROW_HEIGHT"; r: number; px: number }
  | { type: "TOGGLE_FILTER" }
  | { type: "SET_FILTER"; text: string }
  | { type: "SORT_SELECTION"; dir: "asc" | "desc" }
  | { type: "APPLY_AI_RAW"; raw: string }
  | { type: "FORMULA_EDITING"; on: boolean }
  | { type: "ADD_EMBEDDED_CHART"; chart: EmbeddedChartModel }
  | { type: "REMOVE_EMBEDDED_CHART"; id: string }
  | { type: "MOVE_EMBEDDED_CHART"; id: string; x: number; y: number };

function mutateActiveSheet(wb: WorkbookModel, fn: (s: SheetModel) => void): void {
  const s = wb.sheets.find((x) => x.id === wb.activeSheetId);
  if (!s) return;
  fn(s);
}

function mutateSheet(wb: WorkbookModel, sheetId: string, fn: (s: SheetModel) => void): void {
  const s = wb.sheets.find((x) => x.id === sheetId);
  if (!s) return;
  fn(s);
}

export function spreadsheetReducer(
  state: SpreadsheetState,
  action: SpreadsheetAction
): SpreadsheetState {
  const sel = normSel(state.selection);

  const next = (): SpreadsheetState => {
    const wb: WorkbookModel = {
      ...state.workbook,
      sheets: state.workbook.sheets.map((s) => ({
        ...s,
        cells: { ...s.cells },
        colWidths: { ...s.colWidths },
        rowHeights: { ...s.rowHeights },
        hiddenRows: s.hiddenRows ? { ...s.hiddenRows } : undefined,
        charts: s.charts ? s.charts.map((c) => ({ ...c })) : undefined,
      })),
    };
    switch (action.type) {
      case "SET_WORKBOOK":
        saveWb(action.wb);
        return { ...state, workbook: action.wb };
      case "SELECT": {
        const s = normSel(action.sel);
        return { ...state, selection: s };
      }
      case "SET_ACTIVE_SHEET":
        if (!getSheet(wb, action.id)) return state;
        saveWb({ ...wb, activeSheetId: action.id });
        return { ...state, workbook: { ...wb, activeSheetId: action.id } };
      case "ADD_SHEET": {
        const n = wb.sheets.length + 1;
        const sh = createEmptySheet(`Sheet${n}`, n);
        const sheets = [...wb.sheets, sh];
        const nwb = { ...wb, sheets, activeSheetId: sh.id };
        saveWb(nwb);
        return { ...state, workbook: nwb, selection: { r0: 0, c0: 0, r1: 0, c1: 0 } };
      }
      case "RENAME_SHEET": {
        const name = action.name.trim().slice(0, 31) || "Sheet";
        mutateSheet(wb, action.id, (s) => {
          s.name = name;
        });
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "DELETE_SHEET": {
        if (wb.sheets.length <= 1) return state;
        const sheets = wb.sheets.filter((s) => s.id !== action.id);
        let active = wb.activeSheetId;
        if (active === action.id) active = sheets[0]?.id ?? active;
        const nwb = { ...wb, sheets, activeSheetId: active };
        saveWb(nwb);
        return { ...state, workbook: nwb };
      }
      case "SET_CELL": {
        const sh = getActiveSheet(wb);
        const k = cellKey(action.r, action.c);
        const prev = sh.cells[k] ?? { raw: "" };
        sh.cells[k] = { ...prev, raw: action.raw };
        if (action.r + 1 > sh.rowCount) sh.rowCount = action.r + 1;
        if (action.c + 1 > sh.colCount) sh.colCount = action.c + 1;
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "SET_STYLE": {
        const sh = getActiveSheet(wb);
        for (let r = sel.r0; r <= sel.r1; r++) {
          for (let c = sel.c0; c <= sel.c1; c++) {
            const k = cellKey(r, c);
            const prev = sh.cells[k] ?? { raw: "" };
            sh.cells[k] = { ...prev, style: { ...prev.style, ...action.patch } };
          }
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "SET_NUM_FORMAT": {
        const sh = getActiveSheet(wb);
        for (let r = sel.r0; r <= sel.r1; r++) {
          for (let c = sel.c0; c <= sel.c1; c++) {
            const k = cellKey(r, c);
            const prev = sh.cells[k] ?? { raw: "" };
            sh.cells[k] = {
              ...prev,
              style: { ...prev.style, format: action.format },
            };
          }
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "CLEAR": {
        const sh = getActiveSheet(wb);
        for (let r = sel.r0; r <= sel.r1; r++) {
          for (let c = sel.c0; c <= sel.c1; c++) {
            const k = cellKey(r, c);
            delete sh.cells[k];
          }
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "COPY":
      case "CUT": {
        const sh = getActiveSheet(wb);
        const lines: string[] = [];
        for (let r = sel.r0; r <= sel.r1; r++) {
          const row: string[] = [];
          for (let c = sel.c0; c <= sel.c1; c++) {
            row.push(sh.cells[cellKey(r, c)]?.raw ?? "");
          }
          lines.push(row.join("\t"));
        }
        const anchorStyle = sh.cells[cellKey(sel.r0, sel.c0)]?.style;
        const copy: CellModel = { raw: lines.join("\n"), style: anchorStyle };
        if (action.type === "CUT") {
          for (let r = sel.r0; r <= sel.r1; r++) {
            for (let c = sel.c0; c <= sel.c1; c++) {
              delete sh.cells[cellKey(r, c)];
            }
          }
        }
        saveWb(wb);
        return { ...state, workbook: wb, clipboard: copy };
      }
      case "PASTE": {
        if (!state.clipboard) return state;
        const sh = getActiveSheet(wb);
        const text = state.clipboard.raw ?? "";
        const rows = text.split(/\r?\n/).map((line) => line.split("\t"));
        let rr = sel.r0;
        for (const row of rows) {
          let cc = sel.c0;
          for (const cell of row) {
            const k = cellKey(rr, cc);
            sh.cells[k] = { raw: cell, style: state.clipboard.style };
            cc++;
          }
          rr++;
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "MERGE_SELECTION": {
        const sh = getActiveSheet(wb);
        const w = sel.c1 - sel.c0 + 1;
        const h = sel.r1 - sel.r0 + 1;
        if (w <= 1 && h <= 1) return state;
        const tl = cellKey(sel.r0, sel.c0);
        const anchor = sh.cells[tl] ?? { raw: "" };
        sh.cells[tl] = {
          ...anchor,
          merge: { colSpan: w, rowSpan: h },
          mergeAnchor: undefined,
        };
        for (let r = sel.r0; r <= sel.r1; r++) {
          for (let c = sel.c0; c <= sel.c1; c++) {
            if (r === sel.r0 && c === sel.c0) continue;
            const k = cellKey(r, c);
            sh.cells[k] = {
              raw: "",
              mergeAnchor: { r: sel.r0, c: sel.c0 },
            };
          }
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "UNMERGE_SELECTION": {
        const sh = getActiveSheet(wb);
        for (let r = sel.r0; r <= sel.r1; r++) {
          for (let c = sel.c0; c <= sel.c1; c++) {
            const k = cellKey(r, c);
            const m = sh.cells[k];
            if (m?.mergeAnchor) {
              delete sh.cells[k];
            } else if (m?.merge) {
              const { colSpan = 1, rowSpan = 1 } = m.merge;
              for (let dr = 0; dr < rowSpan; dr++) {
                for (let dc = 0; dc < colSpan; dc++) {
                  const kk = cellKey(r + dr, c + dc);
                  const x = sh.cells[kk];
                  if (x?.mergeAnchor) delete sh.cells[kk];
                }
              }
              sh.cells[k] = { raw: m.raw, style: m.style };
            }
          }
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "SET_FREEZE": {
        mutateActiveSheet(wb, (s) => {
          s.frozenRows = Math.max(0, action.rows);
          s.frozenCols = Math.max(0, action.cols);
        });
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "SET_COL_WIDTH": {
        const sh = getActiveSheet(wb);
        sh.colWidths[action.c] = Math.max(40, Math.min(480, action.px));
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "SET_ROW_HEIGHT": {
        const sh = getActiveSheet(wb);
        sh.rowHeights[action.r] = Math.max(18, Math.min(240, action.px));
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "INSERT_ROWS": {
        const sh = getActiveSheet(wb);
        const at = action.at;
        const count = Math.max(1, action.count);
        const nextCells: SheetModel["cells"] = {};
        for (const [k, v] of Object.entries(sh.cells)) {
          const [rs, cs] = k.split(",").map((x) => Number.parseInt(x, 10));
          if (rs >= at) nextCells[cellKey(rs + count, cs)] = v;
          else nextCells[k] = v;
        }
        sh.cells = nextCells;
        sh.rowCount += count;
        saveWb(wb);
        return {
          ...state,
          workbook: wb,
          selection: {
            r0: sel.r0 + count,
            c0: sel.c0,
            r1: sel.r1 + count,
            c1: sel.c1,
          },
        };
      }
      case "DELETE_ROWS": {
        const sh = getActiveSheet(wb);
        const at = action.at;
        const count = Math.max(1, action.count);
        const nextCells: SheetModel["cells"] = {};
        for (const [k, v] of Object.entries(sh.cells)) {
          const [rs, cs] = k.split(",").map((x) => Number.parseInt(x, 10));
          if (rs < at) nextCells[k] = v;
          else if (rs >= at + count) nextCells[cellKey(rs - count, cs)] = v;
        }
        sh.cells = nextCells;
        sh.rowCount = Math.max(32, sh.rowCount - count);
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "INSERT_COLS": {
        const sh = getActiveSheet(wb);
        const at = action.at;
        const count = Math.max(1, action.count);
        const nextCells: SheetModel["cells"] = {};
        for (const [k, v] of Object.entries(sh.cells)) {
          const [rs, cs] = k.split(",").map((x) => Number.parseInt(x, 10));
          if (cs >= at) nextCells[cellKey(rs, cs + count)] = v;
          else nextCells[k] = v;
        }
        sh.cells = nextCells;
        sh.colCount += count;
        saveWb(wb);
        return {
          ...state,
          workbook: wb,
          selection: {
            r0: sel.r0,
            c0: sel.c0 + count,
            r1: sel.r1,
            c1: sel.c1 + count,
          },
        };
      }
      case "DELETE_COLS": {
        const sh = getActiveSheet(wb);
        const at = action.at;
        const count = Math.max(1, action.count);
        const nextCells: SheetModel["cells"] = {};
        for (const [k, v] of Object.entries(sh.cells)) {
          const [rs, cs] = k.split(",").map((x) => Number.parseInt(x, 10));
          if (cs < at) nextCells[k] = v;
          else if (cs >= at + count) nextCells[cellKey(rs, cs - count)] = v;
        }
        sh.cells = nextCells;
        sh.colCount = Math.max(8, sh.colCount - count);
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "TOGGLE_FILTER": {
        const sh = getActiveSheet(wb);
        if (sh.filterCol !== undefined) {
          sh.filterCol = undefined;
          sh.filterText = undefined;
          sh.hiddenRows = {};
        } else {
          sh.filterCol = sel.c0;
          sh.filterText = "";
          sh.hiddenRows = {};
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "SET_FILTER": {
        const sh = getActiveSheet(wb);
        if (sh.filterCol === undefined) return state;
        sh.filterText = action.text;
        sh.hiddenRows = {};
        const q = action.text.trim().toLowerCase();
        if (!q) {
          saveWb(wb);
          return { ...state, workbook: wb };
        }
        const fc = sh.filterCol;
        for (let r = 0; r < sh.rowCount; r++) {
          const raw = (sh.cells[cellKey(r, fc)]?.raw ?? "").toLowerCase();
          if (!raw.includes(q)) sh.hiddenRows![r] = true;
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "SORT_SELECTION": {
        const sh = getActiveSheet(wb);
        const keyCol = sel.c0;
        const rows: { r: number; val: string }[] = [];
        for (let r = sel.r0; r <= sel.r1; r++) {
          rows.push({ r, val: sh.cells[cellKey(r, keyCol)]?.raw ?? "" });
        }
        rows.sort((a, b) => {
          const an = Number.parseFloat(a.val);
          const bn = Number.parseFloat(b.val);
          const cmp =
            Number.isFinite(an) && Number.isFinite(bn)
              ? an - bn
              : a.val.localeCompare(b.val, undefined, { numeric: true });
          return action.dir === "asc" ? cmp : -cmp;
        });
        const oldRows = rows.map((x) => x.r);
        const mapVals: Record<number, Record<number, CellModel | undefined>> = {};
        for (const r of oldRows) {
          mapVals[r] = {};
          for (let c = sel.c0; c <= sel.c1; c++) {
            mapVals[r][c] = sh.cells[cellKey(r, c)];
          }
        }
        for (let i = 0; i < oldRows.length; i++) {
          const targetR = sel.r0 + i;
          const srcR = rows[i].r;
          for (let c = sel.c0; c <= sel.c1; c++) {
            const v = mapVals[srcR][c];
            if (!v) delete sh.cells[cellKey(targetR, c)];
            else sh.cells[cellKey(targetR, c)] = v;
          }
        }
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "APPLY_AI_RAW": {
        const applied = applyAiSheetPatch(action.raw, wb);
        if (!applied) return state;
        saveWb(applied);
        return { ...state, workbook: applied };
      }
      case "ADD_EMBEDDED_CHART": {
        const sh = getActiveSheet(wb);
        sh.charts = [...(sh.charts ?? []), { ...action.chart }];
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "REMOVE_EMBEDDED_CHART": {
        const sh = getActiveSheet(wb);
        if (!sh.charts?.length) return state;
        const next = sh.charts.filter((c) => c.id !== action.id);
        sh.charts = next.length ? next : undefined;
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "MOVE_EMBEDDED_CHART": {
        const sh = getActiveSheet(wb);
        if (!sh.charts?.length) return state;
        const idx = sh.charts.findIndex((c) => c.id === action.id);
        if (idx < 0) return state;
        sh.charts = sh.charts.map((c, i) =>
          i === idx ? { ...c, x: action.x, y: action.y } : c
        );
        saveWb(wb);
        return { ...state, workbook: wb };
      }
      case "FORMULA_EDITING":
        return { ...state, formulaEditing: action.on };
      default:
        return state;
    }
  };

  try {
    return next();
  } catch {
    return state;
  }
}
