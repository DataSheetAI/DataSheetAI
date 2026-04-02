import { formatA1 } from "@/lib/spreadsheet/address";
import type { WorkbookModel } from "@/lib/spreadsheet/types";
import { getActiveSheet, sheetToTsv, sheetUsedBounds } from "@/lib/spreadsheet/workbookFactory";

export type SelectionRect = { r0: number; c0: number; r1: number; c1: number };

export function selectionToA1(sel: SelectionRect): string {
  const a = formatA1(sel.r0, sel.c0);
  const b = formatA1(sel.r1, sel.c1);
  return sel.r0 === sel.r1 && sel.c0 === sel.c1 ? a : `${a}:${b}`;
}

export function buildSheetAiContext(opts: {
  workbook: WorkbookModel;
  selection: SelectionRect | null;
  includeAllSheets: boolean;
}): string {
  const { workbook, selection, includeAllSheets } = opts;
  const active = getActiveSheet(workbook);
  const parts: string[] = [];

  parts.push(`### Workbook`);
  parts.push(
    `Active sheet: "${active.name}" (${active.id}). All sheets: ${workbook.sheets
      .map((s) => `"${s.name}"`)
      .join(", ")}.`
  );

  if (selection) {
    parts.push(
      `### Selection (A1 notation)\n${selectionToA1(selection)} — rows/cols are 0-based in JSON; A1 is row 0 col 0.`
    );
    const r0 = Math.min(selection.r0, selection.r1);
    const r1 = Math.max(selection.r0, selection.r1);
    const c0 = Math.min(selection.c0, selection.c1);
    const c1 = Math.max(selection.c0, selection.c1);
    const rows: string[] = [];
    for (let r = r0; r <= r1; r++) {
      const line: string[] = [];
      for (let c = c0; c <= c1; c++) {
        line.push(active.cells[`${r},${c}`]?.raw ?? "");
      }
      rows.push(line.join("\t"));
    }
    parts.push(`### Selection (TSV)\n${rows.join("\n")}`);
  }

  const writeSheet = (label: string, sh: typeof active) => {
    const b = sheetUsedBounds(sh);
    parts.push(`### ${label}: "${sh.name}"`);
    if (b) {
      parts.push(
        `Used range ~ ${formatA1(b.r0, b.c0)}:${formatA1(b.r1, b.c1)} (0-based r1=${b.r1}, c1=${b.c1}).`
      );
    }
    parts.push("```tsv\n" + sheetToTsv(sh) + "\n```");
  };

  writeSheet("Active sheet grid (TSV preview)", active);

  if (includeAllSheets) {
    for (const sh of workbook.sheets) {
      if (sh.id === active.id) continue;
      writeSheet(`Sheet`, sh);
    }
  }

  parts.push(
    `### Response format\n` +
      `To change cells, output **only** a JSON object: {"cells":[{"r":0,"c":0,"raw":"text or =formula"}], "sheetName":"optional" }\n` +
      `Use "sheetId" or "sheetName" per cell if not the active sheet. For questions without edits, start with:\nNO_APPLY:\n`
  );

  return parts.join("\n\n");
}
