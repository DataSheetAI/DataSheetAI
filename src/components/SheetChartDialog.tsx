"use client";

import { useMemo, useState } from "react";
import type { ChartKind, SheetModel } from "@/lib/spreadsheet/types";
import type { Selection } from "@/lib/spreadsheet/spreadsheetReducer";
import {
  buildChartDataFromSelection,
  SheetRechartsView,
} from "@/components/SheetChartRendering";
import {
  BarChart3,
  ChartScatter,
  GitBranch,
  Layers,
  LineChart as LineChartIcon,
  PieChart as PieChartIcon,
  Radar as RadarIcon,
  X,
} from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  sheet: SheetModel;
  sel: Selection;
  onPlaceOnSheet?: (payload: { kind: ChartKind; title?: string }) => void;
};

const KINDS: { id: ChartKind; label: string; icon: typeof BarChart3 }[] = [
  { id: "bar", label: "Bar", icon: BarChart3 },
  { id: "line", label: "Line", icon: LineChartIcon },
  { id: "area", label: "Area", icon: Layers },
  { id: "pie", label: "Pie", icon: PieChartIcon },
  { id: "scatter", label: "Scatter", icon: ChartScatter },
  { id: "radar", label: "Radar", icon: RadarIcon },
  { id: "composed", label: "Mixed", icon: GitBranch },
];

export { buildChartDataFromSelection };

export function SheetChartDialog({ open, onClose, sheet, sel, onPlaceOnSheet }: Props) {
  const [kind, setKind] = useState<ChartKind>("bar");
  const [title, setTitle] = useState("");

  const built = useMemo(() => buildChartDataFromSelection(sheet, sel), [sheet, sel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Chart from selection"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-surface-border dark:bg-surface-raised">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-surface-border">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Chart</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-500">
              First row = headers, first column = categories, other columns numeric. Preview below; you
              can place the chart on the sheet.
            </p>
          </div>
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
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
            Title (optional)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Q1 sales"
            className="w-full rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs outline-none focus:border-accent dark:border-surface-border dark:bg-surface dark:text-zinc-100"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 px-4 py-2 dark:border-surface-border">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKind(k.id)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                kind === k.id
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-zinc-200 dark:border-surface-border"
              }`}
            >
              <k.icon className="h-3.5 w-3.5" /> {k.label}
            </button>
          ))}
        </div>

        <div className="min-h-[280px] flex-1 p-4">
          {!built ? (
            <p className="text-center text-sm text-zinc-500 dark:text-zinc-500">
              Select at least two rows and two columns with numeric data in columns after the first.
            </p>
          ) : (
            <SheetRechartsView kind={kind} built={built} height={300} />
          )}
        </div>

        {onPlaceOnSheet && built ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 px-4 py-3 dark:border-surface-border">
            <button
              type="button"
              onClick={() => {
                onPlaceOnSheet({ kind, title: title.trim() || undefined });
                setTitle("");
                onClose();
              }}
              className="rounded-lg bg-accent px-3 py-2 text-xs font-medium text-white hover:opacity-95"
            >
              Place on sheet
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
