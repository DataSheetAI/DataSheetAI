"use client";

import { useMemo, useState } from "react";
import { FORMULA_REFERENCE, type FormulaEntry } from "@/lib/formulaCatalog";
import { Copy, Search, X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Puts example (with leading =) into the formula bar when provided */
  onInsertSnippet?: (formulaText: string) => void;
};

export function FormulaReferenceModal({ open, onClose, onInsertSnippet }: Props) {
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState<string | null>(null); // rowKey

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return FORMULA_REFERENCE;
    return FORMULA_REFERENCE.map((g) => ({
      ...g,
      items: g.items.filter(
        (it) =>
          it.name.toLowerCase().includes(t) ||
          it.description.toLowerCase().includes(t) ||
          it.syntax.toLowerCase().includes(t)
      ),
    })).filter((g) => g.items.length > 0);
  }, [q]);

  if (!open) return null;

  async function copyExample(rowKey: string, ex: string) {
    try {
      await navigator.clipboard.writeText(ex.startsWith("=") ? ex : `=${ex}`);
      setCopied(rowKey);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      /* */
    }
  }

  function insertExample(ex: string) {
    const raw = ex.startsWith("=") ? ex : `=${ex}`;
    onInsertSnippet?.(raw);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Formula reference"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[min(90vh,640px)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-surface-border dark:bg-surface-raised">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-surface-border">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Formula reference</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-500">
              Functions supported by this grid. Click <strong>Insert</strong> to send an example to the formula bar.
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
        <div className="border-b border-zinc-200 px-3 py-2 dark:border-surface-border">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search functions…"
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pl-8 pr-3 text-sm outline-none focus:border-accent dark:border-surface-border dark:bg-surface dark:text-zinc-100"
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">No matches.</p>
          ) : (
            filtered.map((group) => (
              <section key={group.id} className="mb-6 last:mb-0">
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-accent dark:text-emerald-400">
                  {group.label}
                </h3>
                <ul className="space-y-2">
                  {group.items.map((it) => (
                    <FormulaRow
                      key={`${group.id}-${it.name}`}
                      rowKey={`${group.id}-${it.name}`}
                      item={it}
                      copiedKey={copied}
                      onCopy={(ex) => void copyExample(`${group.id}-${it.name}`, ex)}
                      onInsert={onInsertSnippet ? insertExample : undefined}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function FormulaRow({
  rowKey,
  item,
  copiedKey,
  onCopy,
  onInsert,
}: {
  rowKey: string;
  item: FormulaEntry;
  copiedKey: string | null;
  onCopy: (ex: string) => void;
  onInsert?: (ex: string) => void;
}) {
  const ex = item.example ?? `=${item.name}(`;
  return (
    <li className="rounded-lg border border-zinc-200/90 bg-zinc-50/50 p-2.5 dark:border-surface-border dark:bg-surface-overlay/50">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">{item.name}</span>
        <code className="max-w-full break-all text-[11px] text-zinc-600 dark:text-zinc-400">{item.syntax}</code>
      </div>
      <p className="mt-1.5 text-[12px] leading-snug text-zinc-700 dark:text-zinc-300">{item.description}</p>
      {item.example ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-emerald-800 dark:bg-surface dark:text-emerald-300">
            {item.example}
          </code>
          <button
            type="button"
            onClick={() => void onCopy(item.example!)}
            className="inline-flex items-center gap-1 rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 hover:bg-white dark:border-surface-border dark:text-zinc-400 dark:hover:bg-surface"
          >
            <Copy className="h-3 w-3" />
            {copiedKey === rowKey ? "Copied" : "Copy"}
          </button>
          {onInsert ? (
            <button
              type="button"
              onClick={() => onInsert(item.example!)}
              className="rounded border border-accent/40 bg-accent/10 px-2 py-0.5 text-[10px] font-medium text-accent hover:bg-accent/20"
            >
              Insert
            </button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
