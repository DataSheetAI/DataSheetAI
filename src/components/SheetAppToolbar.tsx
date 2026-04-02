"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart2,
  ChevronDown,
  FileDown,
  FileUp,
  FunctionSquare,
  Keyboard,
  MoreHorizontal,
  PanelRight,
  Printer,
  Search,
  Settings,
  Snowflake,
  Table2,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

type Props = {
  onImportClick: () => void;
  onExportExcel: () => void;
  onExportCsvZip: () => void;
  onExportCsv: () => void;
  onOpenSettings: () => void;
  panelOpen: boolean;
  onTogglePanel: () => void;
  onOpenFormulaReference: () => void;
  onOpenAnalysisLibrary: () => void;
  analysisCount: number;
  onOpenFind: () => void;
  onFreezeTopRow: () => void;
  onSelectAllVisible: () => void;
  onOpenShortcuts: () => void;
};

export function SheetAppToolbar({
  onImportClick,
  onExportExcel,
  onExportCsvZip,
  onExportCsv,
  onOpenSettings,
  panelOpen,
  onTogglePanel,
  onOpenFormulaReference,
  onOpenAnalysisLibrary,
  analysisCount,
  onOpenFind,
  onFreezeTopRow,
  onSelectAllVisible,
  onOpenShortcuts,
}: Props) {
  const exportWrapRef = useRef<HTMLDivElement>(null);
  const moreWrapRef = useRef<HTMLDivElement>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!exportWrapRef.current?.contains(e.target as Node)) setExportOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [exportOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!moreWrapRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [moreOpen]);

  return (
    <header className="flex h-11 w-full shrink-0 items-center gap-1 border-b border-zinc-200 bg-white px-2 dark:border-surface-border dark:bg-surface-raised">
      <Link
        href="/"
        className="mr-2 flex shrink-0 items-center gap-2 rounded-md px-2 py-1 font-mono text-xs font-semibold tracking-tight text-zinc-800 transition hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-200 dark:hover:bg-surface-overlay dark:hover:text-white"
        title="Home"
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-accent/15 text-accent">
          <Table2 className="h-3.5 w-3.5" aria-hidden />
        </span>
        DataSheetAI
      </Link>
      <button
        type="button"
        onClick={onImportClick}
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
        title="Import Excel (.xlsx, .xls) replaces the workbook; CSV loads into the active sheet only"
      >
        <FileUp className="h-3.5 w-3.5" />
        Import
      </button>
      <div ref={exportWrapRef} className="relative">
        <button
          type="button"
          aria-expanded={exportOpen}
          aria-haspopup="menu"
          onClick={() => setExportOpen((v) => !v)}
          className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs transition ${
            exportOpen
              ? "bg-zinc-200 text-zinc-900 dark:bg-surface-overlay dark:text-zinc-100"
              : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
          }`}
          title="Export workbook (all sheets) or active sheet only"
        >
          Export
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform ${exportOpen ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
        {exportOpen ? (
          <div
            role="menu"
            aria-label="Export format"
            className="absolute left-0 top-full z-[200] mt-1 min-w-[11rem] overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-surface-border dark:bg-zinc-900"
          >
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onExportExcel();
                setExportOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
              Excel workbook (all sheets)
            </button>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onExportCsvZip();
                setExportOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
              CSV — all sheets (.zip)
            </button>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onExportCsv();
                setExportOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
              CSV (active sheet)
            </button>
          </div>
        ) : null}
      </div>

      <div className="mx-1 hidden h-5 w-px bg-zinc-200 sm:block dark:bg-surface-border" />

      <button
        type="button"
        onClick={onOpenFormulaReference}
        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
        title="All supported functions"
      >
        <FunctionSquare className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Formulas</span>
      </button>
      <button
        type="button"
        onClick={onOpenFind}
        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
        title="Find in sheet (Ctrl+F)"
      >
        <Search className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Find</span>
      </button>
      <button
        type="button"
        onClick={onOpenAnalysisLibrary}
        className="relative flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
        title="Saved AI analyses for this workbook"
      >
        <BarChart2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Analyses</span>
        {analysisCount > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-violet-600 px-1 text-[9px] font-bold text-white">
            {analysisCount > 99 ? "99+" : analysisCount}
          </span>
        ) : null}
      </button>

      <div ref={moreWrapRef} className="relative">
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          onClick={() => setMoreOpen((v) => !v)}
          className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs transition ${
            moreOpen
              ? "bg-zinc-200 text-zinc-900 dark:bg-surface-overlay dark:text-zinc-100"
              : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
          }`}
          title="More Excel-like actions"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">More</span>
        </button>
        {moreOpen ? (
          <div
            role="menu"
            className="absolute left-0 top-full z-[200] mt-1 min-w-[12rem] overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-lg dark:border-surface-border dark:bg-zinc-900"
          >
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onFreezeTopRow();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Snowflake className="h-3.5 w-3.5 shrink-0 text-sky-500" />
              Freeze top row
            </button>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSelectAllVisible();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Table2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              Select visible area
            </button>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                window.print();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Printer className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              Print…
            </button>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onOpenShortcuts();
                setMoreOpen(false);
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Keyboard className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              Keyboard shortcuts
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex-1" />
      <ThemeToggle />
      <button
        type="button"
        onClick={onTogglePanel}
        className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs ${
          panelOpen
            ? "bg-zinc-200 text-zinc-900 dark:bg-surface-overlay dark:text-zinc-100"
            : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-surface-overlay"
        }`}
        title="Toggle AI panel"
      >
        <PanelRight className="h-3.5 w-3.5" />
        AI
      </button>
      <button
        type="button"
        onClick={onOpenSettings}
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
        title="AI connection settings"
      >
        <Settings className="h-3.5 w-3.5" />
        Settings
      </button>
    </header>
  );
}
