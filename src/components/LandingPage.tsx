import Link from "next/link";

const agents = [
  {
    name: "Clean & format",
    blurb:
      "Normalize headers, trim noise, and suggest consistent number formats across large paste-ins—without inventing data you did not provide.",
  },
  {
    name: "Formula assistant",
    blurb:
      "Translate totals, lookups, and checks into working Excel-style formulas the grid understands, with ranges and cross-sheet refs when helpful.",
  },
  {
    name: "Summarize blocks",
    blurb:
      "Place compact subtotals, frequency tables, or KPI strips in empty space so the original table stays intact.",
  },
  {
    name: "Data quality",
    blurb:
      "Find blanks, duplicates, and inconsistent labels; propose safe fixes or helper columns instead of silent guesswork.",
  },
];

const capabilities = [
  "Familiar grid: rows, columns, merge, freeze top row, sort & filter, clipboard",
  "Formula bar with SUM, AVERAGE, IF, ranges, sheet refs, dates, text helpers",
  "Formatting: bold, italic, underline, align, number formats, colors",
  "Import/export: Excel (.xlsx) and CSV; workbook stays in localStorage",
  "Assistant sees TSV previews, pasted reference blocks, and optional multi-sheet context",
  "Slash-tools: /clean-sheet, /formulas, /pivot, /dq—your API key stays in the browser",
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f4fbf7] text-[#0f172a] antialiased selection:bg-emerald-900/10">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-7 sm:px-10">
        <Link
          href="/"
          className="text-[15px] font-semibold tracking-tight text-emerald-950 transition opacity-90 hover:opacity-100"
        >
          DataSheetAI
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href="/sheet"
            className="rounded-full bg-emerald-950 px-5 py-2.5 text-sm font-medium text-emerald-50 transition hover:bg-emerald-900"
          >
            Open workspace
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pb-16 pt-4 sm:px-10 sm:pb-24 sm:pt-6">
          <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-emerald-700/80">
            Spreadsheets, context, agents
          </p>
          <h1 className="mt-5 max-w-3xl font-landing-serif text-[2.35rem] font-normal leading-[1.06] tracking-[-0.02em] text-emerald-950 sm:text-5xl sm:leading-[1.04] lg:text-[3.1rem]">
            A Cursor-style surface for Excel work—formulas, formatting, and AI that respects your grid.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-emerald-900/80 sm:text-[1.125rem]">
            Model rows on a fast canvas, wire formulas with proper references, import real workbooks, and route the
            assistant with sheet context blocks—not a disconnected chat dump.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <Link
              href="/sheet"
              className="inline-flex w-fit items-center justify-center rounded-full bg-emerald-950 px-7 py-3.5 text-sm font-medium text-emerald-50 transition hover:bg-emerald-900"
            >
              Launch editor
            </Link>
            <p className="text-sm text-emerald-800/70">Local-first workbook · Bring your own key · Modern UI</p>
          </div>
        </section>

        <section className="border-y border-emerald-100 bg-white/80 px-6 py-14 sm:px-10">
          <div className="mx-auto max-w-6xl">
            <p className="text-center font-landing-serif text-lg text-emerald-950 sm:text-xl">The workspace</p>
            <p className="mx-auto mt-2 max-w-2xl text-center text-sm leading-relaxed text-emerald-900/70">
              Formula bar, ribbon-style controls, multi-sheet tabs, and a dedicated assistant that writes JSON cell
              patches you can see applied instantly.
            </p>
            <div className="mx-auto mt-10 max-w-4xl overflow-hidden rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-950 to-emerald-900 p-6 text-emerald-50 shadow-[0_24px_80px_-20px_rgba(6,78,59,0.55)] ring-1 ring-emerald-950/10">
              <div className="rounded-xl border border-white/10 bg-emerald-950/50 p-4 backdrop-blur">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="flex-1 rounded-lg border border-white/10 bg-black/20 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-200/80">Grid</p>
                    <div className="mt-3 grid grid-cols-4 gap-1 text-[11px]">
                      {["Product", "Qty", "Price", "Total"].map((h) => (
                        <div key={h} className="rounded bg-white/10 px-1 py-1 font-medium">
                          {h}
                        </div>
                      ))}
                      {["Alpha", "12", "19.5", "=B2*C2"].map((h) => (
                        <div key={h} className="rounded bg-white/5 px-1 py-1">
                          {h}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex w-full flex-col rounded-lg border border-white/10 bg-black/25 p-3 sm:w-64">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-emerald-200/80">
                      Assistant
                    </p>
                    <p className="mt-2 text-[12px] leading-relaxed text-emerald-100/90">
                      “Add a VAT column using 9% on totals, leave source data untouched.”
                    </p>
                    <p className="mt-3 rounded-md bg-emerald-500/15 px-2 py-1 font-mono text-[10px] text-emerald-100">
                      {`{ "cells":[{"r":1,"c":4,"raw":"=D2*1.09"}]}`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-20 sm:px-10">
          <div className="max-w-xl">
            <h2 className="font-landing-serif text-2xl font-normal text-emerald-950 sm:text-[1.75rem]">
              Built-in agents
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-emerald-900/75">
              Slash commands route the model with tight instructions for spreadsheet-shaped outputs—structured JSON
              cells, not essays.
            </p>
          </div>
          <ul className="mt-12 grid gap-10 sm:grid-cols-2 sm:gap-x-16 sm:gap-y-12">
            {agents.map((a) => (
              <li key={a.name}>
                <h3 className="text-sm font-semibold text-emerald-950">{a.name}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-emerald-900/75">{a.blurb}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-emerald-100 bg-white px-6 py-20 sm:px-10">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-landing-serif text-2xl font-normal text-emerald-950 sm:text-[1.75rem]">
              Spreadsheet toolkit
            </h2>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 sm:gap-x-16 sm:gap-y-4">
              {capabilities.map((line) => (
                <li key={line} className="flex gap-3 text-[15px] leading-snug text-emerald-900/85">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-emerald-700" aria-hidden />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-24 text-center sm:px-10">
          <p className="font-landing-serif text-2xl font-normal text-emerald-950 sm:text-[1.85rem]">Try the workspace</p>
          <Link
            href="/sheet"
            className="mt-8 inline-flex items-center justify-center rounded-full border border-emerald-200 bg-transparent px-7 py-3.5 text-sm font-medium text-emerald-950 transition hover:border-emerald-400 hover:bg-white"
          >
            Open DataSheetAI
          </Link>
        </section>

        <footer className="border-t border-emerald-100 px-6 py-10 sm:px-10">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 text-sm text-emerald-800/70 sm:flex-row sm:items-center">
            <span className="font-medium text-emerald-950">DataSheetAI</span>
            <span className="text-[13px]">Serious grids, minimal friction.</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
