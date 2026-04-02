"use client";

import { X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
};

const ROWS: [string, string][] = [
  ["Arrow keys", "Move selection"],
  ["Enter", "Commit and move down"],
  ["Tab (in cell editor)", "Commit and move across"],
  ["F2", "Edit active cell"],
  ["Shift + click / drag", "Extend selection"],
  ["Delete / Backspace", "Clear selection"],
  ["Ctrl/Cmd + C / X / V", "Use ribbon Copy / Cut / Paste"],
];

export function KeyboardShortcutsModal({ open, onClose }: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-surface-border dark:bg-surface-raised">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-surface-border">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-surface-overlay"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <table className="w-full text-left text-[12px]">
          <tbody>
            {ROWS.map(([k, v]) => (
              <tr key={k} className="border-t border-zinc-100 dark:border-surface-border">
                <td className="w-[40%] px-4 py-2 font-mono text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                  {k}
                </td>
                <td className="px-4 py-2 text-zinc-600 dark:text-zinc-400">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
