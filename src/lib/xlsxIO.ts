import type { CellModel, SheetModel, WorkbookModel } from "@/lib/spreadsheet/types";
import { cellKey, DEFAULT_COLS, DEFAULT_ROWS } from "@/lib/spreadsheet/types";
import { createEmptySheet, createWorkbook } from "@/lib/spreadsheet/workbookFactory";

function sanitizeFilename(name: string): string {
  const s = name.replace(/[/\\?%*:|"<>]/g, "-").trim().slice(0, 80);
  return s || "sheet";
}

export async function exportWorkbookToXlsx(wb: WorkbookModel, filename = "datasheetai-export.xlsx") {
  const XLSX = await import("xlsx");
  const wbOut = XLSX.utils.book_new();
  for (const sh of wb.sheets) {
    const data: (string | number)[][] = [];
    const maxR = Math.min(sh.rowCount, 500);
    const maxC = Math.min(sh.colCount, 64);
    for (let r = 0; r < maxR; r++) {
      const row: (string | number)[] = [];
      for (let c = 0; c < maxC; c++) {
        const raw = sh.cells[cellKey(r, c)]?.raw ?? "";
        const n = Number.parseFloat(raw);
        if (raw !== "" && !raw.startsWith("=") && Number.isFinite(n) && /^[-+]?\d/.test(raw.trim())) {
          row.push(n);
        } else {
          row.push(raw);
        }
      }
      data.push(row);
    }
    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wbOut, ws, sh.name.slice(0, 31) || "Sheet");
  }
  XLSX.writeFile(wbOut, filename);
}

export async function importXlsxToWorkbook(file: File): Promise<WorkbookModel> {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const parsed = XLSX.read(buf, { type: "array" });
  const firstSheets: SheetModel[] = [];
  let i = 0;
  for (const name of parsed.SheetNames) {
    i += 1;
    const ws = parsed.Sheets[name];
    const sh = createEmptySheet(name.slice(0, 31) || `Sheet${i}`, i);
    const grid = XLSX.utils.sheet_to_json(ws, {
      header: 1,
      defval: "",
      raw: false,
    }) as (string | number | null | undefined)[][];
    let maxR = 0;
    let maxC = 0;
    grid.forEach((row, r) => {
      if (!row) return;
      row.forEach((cell, c) => {
        const raw = cell === null || cell === undefined ? "" : String(cell);
        if (!raw.trim()) return;
        const model: CellModel = { raw };
        sh.cells[cellKey(r, c)] = model;
        maxR = Math.max(maxR, r);
        maxC = Math.max(maxC, c);
      });
    });
    sh.rowCount = Math.max(sh.rowCount, maxR + 20);
    sh.colCount = Math.max(sh.colCount, maxC + 8);
    firstSheets.push(sh);
  }
  if (firstSheets.length === 0) {
    return createWorkbook();
  }
  return {
    version: 1,
    activeSheetId: firstSheets[0].id,
    sheets: firstSheets,
  };
}

/** Merges CSV rows into the active sheet only; other sheets and the active tab stay as-is. */
export async function importCsvIntoActiveWorkbook(
  file: File,
  workbook: WorkbookModel
): Promise<WorkbookModel | null> {
  const XLSX = await import("xlsx");
  const text = await file.text();
  const parsed = XLSX.read(text, { type: "string", raw: false });
  if (!parsed.SheetNames.length) return null;
  const ws = parsed.Sheets[parsed.SheetNames[0]];
  const grid = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    defval: "",
    raw: false,
  }) as (string | number | null | undefined)[][];

  const activeId = workbook.activeSheetId;
  const sheets = workbook.sheets.map((s) => {
    if (s.id !== activeId) {
      return { ...s, cells: { ...s.cells } };
    }
    const cells: Record<string, CellModel> = {};
    let maxR = 0;
    let maxC = 0;
    grid.forEach((row, r) => {
      if (!row) return;
      row.forEach((cell, c) => {
        const raw = cell === null || cell === undefined ? "" : String(cell);
        if (!raw.trim()) return;
        cells[cellKey(r, c)] = { raw };
        maxR = Math.max(maxR, r);
        maxC = Math.max(maxC, c);
      });
    });
    return {
      ...s,
      cells,
      rowCount: Math.max(s.rowCount, maxR + 20, DEFAULT_ROWS),
      colCount: Math.max(s.colCount, maxC + 8, DEFAULT_COLS),
      filterCol: undefined,
      filterText: undefined,
      hiddenRows: undefined,
    };
  });

  return { ...workbook, version: 1, sheets, activeSheetId: workbook.activeSheetId };
}

export async function exportWorkbookToCsvZip(wb: WorkbookModel, filename = "datasheetai-all-sheets.zip") {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const used = new Set<string>();
  for (const sh of wb.sheets) {
    const base = sanitizeFilename(sh.name || "sheet");
    let fname = `${base}.csv`;
    let i = 1;
    while (used.has(fname)) {
      fname = `${base}-${i}.csv`;
      i += 1;
    }
    used.add(fname);
    zip.file(fname, exportSheetToCsv(sh));
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSheetToCsv(sh: SheetModel): string {
  const lines: string[] = [];
  const maxR = Math.min(sh.rowCount, 800);
  const maxC = Math.min(sh.colCount, 64);
  for (let r = 0; r < maxR; r++) {
    const row: string[] = [];
    for (let c = 0; c < maxC; c++) {
      let v = sh.cells[cellKey(r, c)]?.raw ?? "";
      if (v.includes('"') || v.includes(",") || v.includes("\n")) {
        v = `"${v.replace(/"/g, '""')}"`;
      }
      row.push(v);
    }
    lines.push(row.join(","));
  }
  return lines.join("\n");
}
