export type AiToolId =
  | "clean-sheet"
  | "formula-assist"
  | "pivot-lite"
  | "data-quality"
  | "sheet-analytics"
  | "sheet-charts";

export const AI_TOOLS: Record<
  AiToolId,
  { slashes: string[]; label: string; instruction: string }
> = {
  "clean-sheet": {
    slashes: ["/clean-sheet", "/clean", "/format-sheet"],
    label: "Clean & format",
    instruction: `## Tool: Clean and normalize a spreadsheet region
- Fix inconsistent headers, trim spaces, align number formats, and make obvious typos consistent.
- Prefer **non-destructive** edits: keep underlying meaning; do not invent data.
- Output **only** JSON per the response format with **cells** array of {r,c,raw, optional style}.
- If a **selection** exists, limit edits to those rows/cols unless the user asks for the full sheet.`,
  },
  "formula-assist": {
    slashes: ["/formulas", "/formula", "/fx"],
    label: "Formula assistant",
    instruction: `## Tool: Build or repair formulas
- Use Excel-style syntax: SUM, AVERAGE, MIN, MAX, COUNT, COUNTA, IF, AND, OR, NOT, ROUND, ABS, SQRT, LEN, LEFT, RIGHT, MID, TRIM, UPPER, LOWER, CONCATENATE, ROW, COLUMN, TODAY, NOW; cell refs like A1, Sheet1!B2; ranges like A1:A10.
- Replace brittle hard-coded totals with robust formulas where appropriate.
- Output **only** JSON **cells** updates; put formulas in **raw** starting with =.`,
  },
  "pivot-lite": {
    slashes: ["/pivot", "/summarize", "/aggregate"],
    label: "Summarize data",
    instruction: `## Tool: Lightweight pivot / summary
- Propose summary tables (counts, sums, averages) in **free grid space** below or beside the source block—do not overwrite without room.
- Use clear headers and formulas referencing the source range.
- Output **only** JSON **cells** with coordinates; choose empty rows/cols as needed.`,
  },
  "data-quality": {
    slashes: ["/dq", "/data-quality", "/validate"],
    label: "Data quality",
    instruction: `## Tool: Data quality pass
- Flag duplicates, blanks, inconsistent categories, suspicious outliers—implement fixes **only** if clearly safe (e.g., trim, standardize casing); otherwise add a **comments row** or helper column explaining issues using concise text (no long prose in cells).
- Output **only** JSON **cells** updates.`,
  },
  "sheet-analytics": {
    slashes: ["/analytics", "/analyze", "/insights", "/sheet-analytics"],
    label: "Full analytics",
    instruction: `## Tool: End-to-end analytics on the workbook (read-only for the user)
- **Do not** return JSON cell patches for this tool. You are producing an analytics report only.
- Start your reply with exactly: NO_APPLY:
- After that prefix, write the full report in **GitHub-flavored Markdown** (headings \`###\`, **bold**, bullet/numbered lists, \`inline code\`, fenced \`\`\` code blocks only if needed, tables when comparing columns).

### Dataset definitions
Short definitions of each column/field (what it likely represents, units if obvious).

### Statistics
**Mandatory.** Start from the **Pre-computed statistics** block in the user message (counts, min/max/mean/median/sum, distincts, top categories). Re-state the key figures in a small **Markdown table** where helpful, add **percentages** (e.g. % blank, % of total), and optional **rates or ratios** between columns when meaningful. If the sample was row-capped, say so. Add **standard deviation** or simple spread commentary for numeric columns when useful. Flag columns that look mis-typed (numbers stored as text).

### Extracted details
Factual bullets: row/column counts, date/number/text mixes, obvious keys or IDs, missingness patterns.

### Insights
Non-obvious patterns, trends, outliers, correlations worth checking, segment differences—state uncertainty when needed.

### Chart suggestions
2–4 concrete chart ideas (type, X, Y, filters) the user could build from the grid; mention which columns to use.

### Next steps
Optional checks, formulas, or data cleaning order.

- Keep code and formulas out unless a tiny example helps. Be concise but useful.

The app will **save** this report to **Analyses** in the top bar (per sheet) so the user can reopen it later.`,
  },
  "sheet-charts": {
    slashes: ["/charts", "/chart", "/viz", "/sheet-charts"],
    label: "Charts on sheet",
    instruction: `## Tool: Embed one or more charts on the active sheet
Output **only** valid JSON. Include a top-level **charts** array (you may also include **cells** if you need to fix data first).

Each chart object:
- **kind** (required): one of bar | line | area | pie | scatter | radar | composed
- **range** (required): { "r0", "c0", "r1", "c1" } — 0-based inclusive rectangle on the sheet. Same rules as the Chart dialog: **first row = headers**, **first column = category labels**, **remaining columns = numeric series**. Scatter: use two numeric series (or one series → Y vs row index).
- optional **title** (string)
- optional **sheetName** or **sheetId** (defaults to active sheet)
- optional **x**, **y**, **width**, **height** — pixel position/size on the sheet canvas (width/height default ~340×260; omit **x**/**y** to auto-place below/right of the data range)
- optional **id** — if present and matches an existing embedded chart on that sheet, it is replaced

You may return multiple entries in **charts** (e.g. bar + line + pie for different ranges).

Example:
{"charts":[{"kind":"bar","title":"Sales by region","range":{"r0":0,"c0":0,"r1":12,"c1":3}},{"kind":"pie","range":{"r0":0,"c0":5,"r1":8,"c1":7}}]}

No markdown fences; raw JSON only.`,
  },
};

export function parseSlashCommand(line: string): { tool: AiToolId; extra: string } | null {
  const t = line.trim();
  const lower = t.toLowerCase();
  for (const tool of Object.keys(AI_TOOLS) as AiToolId[]) {
    for (const slash of AI_TOOLS[tool].slashes) {
      const s = slash.toLowerCase();
      if (lower === s) return { tool, extra: "" };
      if (lower.startsWith(s + " ")) {
        return { tool, extra: t.slice(slash.length).trim() };
      }
    }
  }
  return null;
}

export function primarySlash(tool: AiToolId): string {
  return AI_TOOLS[tool].slashes[0];
}
