# DataSheetAI

**Live app:** [https://datasheetai.vercel.app/](https://datasheetai.vercel.app/)

DataSheetAI is a browser-based spreadsheet workspace with a **Cursor-style assistant**: you work on a fast grid with real formulas and formatting, while AI proposes structured updates you can apply in one shot—cell patches as JSON, slash-routed tools, and optional analytics that stay in your session.

It is built for people who want Excel-like workflows without leaving the tab: multi-sheet workbooks, a formula bar, ribbon controls, import/export, and an assistant that **sees your selection and sheet context** instead of a disconnected chat.

---

## What you get

- **Serious grid** — Rows, columns, merge, freeze, sort, filter, clipboard, find, number formats, and styles that behave like a desktop sheet.
- **Real formulas** — Excel-style syntax (ranges, cross-sheet refs, common functions) evaluated on the canvas with a proper formula bar.
- **Import & export** — Open **.xlsx / .xls** workbooks or **.csv** (CSV can load into the active sheet while keeping other tabs). Export **Excel (all sheets)** or **CSV** per sheet or **ZIP of every sheet as CSV**.
- **Embedded charts** — Bar, line, area, pie, scatter, radar, and mixed charts—preview in a dialog, then **place them on the sheet**, drag to reposition, or remove when you are done.
- **AI that respects the grid** — The assistant outputs **JSON cell updates** you apply instantly; slash commands tighten the behavior for cleaning, formulas, pivots, data quality, full-sheet analytics, and **chart placement**.

Your workbook is stored **locally** in the browser (localStorage). Bring your **own API key** in settings so requests stay under your control.

---

## Built-in agents (slash commands)

| Command | Role |
| --- | --- |
| `/clean-sheet`, `/clean` | Normalize and format without inventing data |
| `/formulas`, `/fx` | Repair or build robust formulas |
| `/pivot`, `/summarize` | Summaries and KPI blocks in free space |
| `/dq`, `/data-quality` | Quality passes and safe fixes |
| `/analytics`, `/analyze` | Deep analytics report (saved to **Analyses**) |
| `/charts`, `/viz` | Embed one or more charts on the sheet via JSON |

---

## Run locally

```bash
bun install
bun dev
```

Then open the URL shown in the terminal (typically `http://localhost:3000`).

---

## Tech stack

Next.js, React, TypeScript, Tailwind CSS, **xlsx** for file I/O, **Recharts** for charts, local-first persistence.

---

**Try it:** [Open DataSheetAI →](https://datasheetai.vercel.app/)
