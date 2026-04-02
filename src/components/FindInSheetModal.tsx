"use client";

import { useMemo, useState } from "react";
import type { SheetModel } from "@/lib/spreadsheet/types";
import { cellKey } from "@/lib/spreadsheet/types";
import { formatA1 } from "@/lib/spreadsheet/address";
import { Search, X } from "lucide-react";

const MAX_MATCHES = 80;

type Props = {
  open: boolean;
  onClose: () => void;
  sheet: SheetModel;
  rowCap: number;
  colCap: number;
  onGoToCell: (r: number, c: number) => void;
};

export function FindInSheetModal({ open, onClose, sheet, rowCap, colCap, onGoToCell }: Props) {
  const [q, setQ] = useState("");

  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const out: { r: number; c: number; preview: string }[] = [];
    const rows = Math.min(sheet.rowCount, rowCap);
    const cols = Math.min(sheet.colCount, colCap);
    for (let r = 0; r < rows && out.length < MAX_MATCHES; r++) {
      for (let c = 0; c < cols && out.length < MAX_MATCHES; c++) {
        const raw = sheet.cells[cellKey(r, c)]?.raw ?? "";
        if (raw.toLowerCase().includes(t)) {
          out.push({ r, c, preview: raw.length > 80 ? `${raw.slice(0, 77)}…` : raw });
        }
      }
    }
    return out;
  }, [q, sheet.cells, sheet.rowCount, sheet.colCount, rowCap, colCap]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Find in sheet"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[min(80vh,480px)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-surface-border dark:bg-surface-raised">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-surface-border">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Find in sheet</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-surface-overlay"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="border-b border-zinc-200 px-4 py-2 dark:border-surface-border">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search cell values…"
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-8 pr-3 text-sm outline-none focus:border-accent dark:border-surface-border dark:bg-surface dark:text-zinc-100"
              autoFocus
            />
          </label>
          <p className="mt-1 text-[10px] text-zinc-500">
            Searches visible grid area (first {rowCap}×{colCap} cells). Up to {MAX_MATCHES} matches.
          </p>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {q.trim() === "" ? (
            <li className="py-6 text-center text-xs text-zinc-500">Type to search.</li>
          ) : matches.length === 0 ? (
            <li className="py-6 text-center text-xs text-zinc-500">No matches.</li>
          ) : (
            matches.map((m) => (
              <li key={`${m.r},${m.c}`}>
                <button
                  type="button"
                  onClick={() => {
                    onGoToCell(m.r, m.c);
                    onClose();
                  }}
                  className="flex w-full flex-col rounded-lg px-2 py-2 text-left hover:bg-zinc-100 dark:hover:bg-surface-overlay"
                >
                  <span className="font-mono text-[11px] font-semibold text-accent">
                    {formatA1(m.r, m.c)}
                  </span>
                  <span className="line-clamp-2 text-[11px] text-zinc-700 dark:text-zinc-300">{m.preview}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
