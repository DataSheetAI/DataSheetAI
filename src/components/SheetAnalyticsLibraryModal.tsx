"use client";

import { useEffect, useMemo, useState } from "react";
import type { SheetAnalysisEntry } from "@/lib/sheetAnalyticsStorage";
import { AnalysisMarkdownPreview } from "@/components/AnalysisMarkdownPreview";
import { BarChart2, Trash2, X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  activeSheetId: string;
  activeSheetName: string;
  items: SheetAnalysisEntry[];
  onDelete: (id: string) => void;
};

export function SheetAnalyticsLibraryModal({
  open,
  onClose,
  activeSheetId,
  activeSheetName,
  items,
  onDelete,
}: Props) {
  const [scope, setScope] = useState<"sheet" | "all">("sheet");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (scope === "all") return items;
    return items.filter((x) => x.sheetId === activeSheetId);
  }, [items, scope, activeSheetId]);

  useEffect(() => {
    if (open) setSelectedId(null);
  }, [open, scope]);

  const selected = useMemo(() => {
    if (filtered.length === 0) return null;
    if (selectedId && filtered.some((x) => x.id === selectedId)) {
      return filtered.find((x) => x.id === selectedId)!;
    }
    return filtered[0];
  }, [filtered, selectedId]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Sheet analyses"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex h-[min(90vh,560px)] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-surface-border dark:bg-surface-raised">
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-surface-border">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
              <BarChart2 className="h-4 w-4" aria-hidden />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Saved analyses</h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-500">
                Reports from the Analytics tool, kept per sheet.
              </p>
            </div>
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
        <div className="flex shrink-0 items-center gap-2 border-b border-zinc-200 px-4 py-2 dark:border-surface-border">
          <span className="text-[11px] text-zinc-500">Show:</span>
          <div className="flex rounded-lg border border-zinc-200 p-0.5 dark:border-surface-border">
            <button
              type="button"
              onClick={() => setScope("sheet")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                scope === "sheet"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 dark:text-zinc-400"
              }`}
            >
              {activeSheetName || "This sheet"}
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                scope === "all"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 dark:text-zinc-400"
              }`}
            >
              All sheets
            </button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 divide-x divide-zinc-200 dark:divide-surface-border">
          <ul className="w-[min(40%,220px)] shrink-0 overflow-y-auto py-2">
            {filtered.length === 0 ? (
              <li className="px-3 py-8 text-center text-[11px] text-zinc-500">No saved analyses yet.</li>
            ) : (
              filtered.map((row) => (
                <li key={row.id}>
                  <div className="flex items-stretch gap-0 px-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      className={`min-w-0 flex-1 rounded-lg px-2 py-2 text-left text-[11px] ${
                        selected?.id === row.id
                          ? "bg-accent/15 font-medium text-zinc-900 dark:text-zinc-100"
                          : "hover:bg-zinc-100 dark:hover:bg-surface-overlay"
                      }`}
                    >
                      <div className="line-clamp-2">{row.title}</div>
                      <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-500">
                        {row.sheetName} · {new Date(row.createdAt).toLocaleString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => onDelete(row.id)}
                      className="shrink-0 self-center rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      aria-label={`Delete ${row.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))
            )}
          </ul>
          <div className="min-w-0 flex-1 overflow-y-auto p-4">
            {!selected ? (
              <p className="text-sm text-zinc-500">Select an analysis.</p>
            ) : (
              <article>
                <header className="mb-3 border-b border-zinc-100 pb-2 dark:border-surface-border">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{selected.title}</h3>
                  <p className="text-[11px] text-zinc-500">
                    {selected.sheetName} · {new Date(selected.createdAt).toLocaleString()}
                  </p>
                </header>
                <AnalysisMarkdownPreview source={selected.body} />
              </article>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
