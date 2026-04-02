"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
} from "react";
import {
  BarChart3,
  Bold,
  Filter,
  LayoutPanelTop,
  Italic,
  Merge,
  Plus,
  Redo2,
  Trash2,
  Underline,
} from "lucide-react";
import { colIndexToLetters, formatA1 } from "@/lib/spreadsheet/address";
import { formatDisplayedValue } from "@/lib/spreadsheet/display";
import { evaluateFormulaOnSheet } from "@/lib/spreadsheet/formula";
import type { ChartKind, NumFormat } from "@/lib/spreadsheet/types";
import { cellKey } from "@/lib/spreadsheet/types";
import { defaultChartPlacement, gridContentSize } from "@/lib/sheetChartGeometry";
import {
  colWidthPx,
  createWorkbook,
  getActiveSheet,
  rowHeightPx,
} from "@/lib/spreadsheet/workbookFactory";
import { initialSpreadsheetState, spreadsheetReducer } from "@/lib/spreadsheet/spreadsheetReducer";
import { applyAiSheetPatch } from "@/lib/aiSheetApply";
import { defaultAiSettings, loadSettings, type AiSettings } from "@/lib/settings";
import {
  exportSheetToCsv,
  exportWorkbookToCsvZip,
  exportWorkbookToXlsx,
  importCsvIntoActiveWorkbook,
  importXlsxToWorkbook,
} from "@/lib/xlsxIO";
import { SettingsModal } from "@/components/SettingsModal";
import { AiPanelResizeHandle } from "@/components/AiPanelResizeHandle";
import { SheetPromptPanel } from "@/components/SheetPromptPanel";
import { SheetAppToolbar } from "@/components/SheetAppToolbar";
import { SheetChartDialog } from "@/components/SheetChartDialog";
import { SheetEmbeddedChartLayer } from "@/components/SheetEmbeddedChartLayer";
import { FormulaReferenceModal } from "@/components/FormulaReferenceModal";
import { SheetAnalyticsLibraryModal } from "@/components/SheetAnalyticsLibraryModal";
import { FindInSheetModal } from "@/components/FindInSheetModal";
import { KeyboardShortcutsModal } from "@/components/KeyboardShortcutsModal";
import { selectionToA1 } from "@/lib/aiContext";
import {
  appendSheetAnalytics,
  loadSheetAnalytics,
  removeSheetAnalytics,
  type SheetAnalysisEntry,
} from "@/lib/sheetAnalyticsStorage";

const PANEL_KEY = "datasheetai-ai-panel-width";

type InlineEditCell = { r: number; c: number };

function clampPanelWidth(px: number): number {
  if (typeof window === "undefined") return px;
  const max = Math.min(720, window.innerWidth - 320);
  return Math.min(max, Math.max(280, px));
}

export function SpreadsheetWorkspace() {
  const [state, dispatch] = useReducer(spreadsheetReducer, undefined, initialSpreadsheetState);
  const sheet = useMemo(() => getActiveSheet(state.workbook), [state.workbook]);
  const [settings, setSettings] = useState<AiSettings>(defaultAiSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelWidth, setPanelWidth] = useState(400);
  const [resizing, setResizing] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const dragStartRef = useRef<{ x: number; w: number } | null>(null);
  const widthRef = useRef(400);
  const sheetMainRef = useRef<HTMLElement>(null);
  const fileImportRef = useRef<HTMLInputElement>(null);
  const formulaBarRef = useRef<HTMLInputElement>(null);
  const inlineCellInputRef = useRef<HTMLInputElement>(null);
  const selectAllOnInlineFocusRef = useRef(false);
  /** Anchor cell for Shift+click range extend (Excel-style), not the min corner of selection. */
  const selectionAnchorRef = useRef<{ r: number; c: number }>({ r: 0, c: 0 });
  const dragSelectingRef = useRef(false);
  const headerDragModeRef = useRef<"none" | "col" | "row">("none");
  const headerDragAnchorCRef = useRef(0);
  const headerDragAnchorRRef = useRef(0);
  /** Short window around pointerdown (double rAF); can expire before blur. */
  const suppressFormulaBarBlurCommitRef = useRef(false);
  /** After grid navigation we already committed; ignore the formula bar blur that follows focus(). */
  const skipNextFormulaBarBlurCommitRef = useRef(false);
  const [formulaBar, setFormulaBar] = useState("");
  const [formulaBarFocused, setFormulaBarFocused] = useState(false);
  const [inlineEdit, setInlineEdit] = useState<InlineEditCell | null>(null);
  const [chartOpen, setChartOpen] = useState(false);
  const [formulaRefOpen, setFormulaRefOpen] = useState(false);
  const [analyticsLibOpen, setAnalyticsLibOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [analyticsItems, setAnalyticsItems] = useState<SheetAnalysisEntry[]>([]);
  const inlineEditRef = useRef<InlineEditCell | null>(null);
  const formulaTextRef = useRef(formulaBar);

  const beginGridInteraction = useCallback(() => {
    suppressFormulaBarBlurCommitRef.current = true;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        suppressFormulaBarBlurCommitRef.current = false;
      });
    });
  }, []);

  useEffect(() => {
    inlineEditRef.current = inlineEdit;
  }, [inlineEdit]);

  useEffect(() => {
    formulaTextRef.current = formulaBar;
  }, [formulaBar]);

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  useEffect(() => {
    setAnalyticsItems(loadSheetAnalytics());
  }, []);

  /** Commit inline edit when clicking outside the sheet (mousedown hits something outside main). */
  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (sheetMainRef.current?.contains(t)) return;
      const ed = inlineEditRef.current;
      if (!ed) return;
      dispatch({
        type: "SET_CELL",
        r: ed.r,
        c: ed.c,
        raw: formulaTextRef.current,
      });
      setInlineEdit(null);
    };
    document.addEventListener("mousedown", onDocMouseDown, true);
    return () => document.removeEventListener("mousedown", onDocMouseDown, true);
  }, [dispatch]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PANEL_KEY);
      if (raw) {
        const n = Number.parseInt(raw, 10);
        if (!Number.isNaN(n)) {
          const w = clampPanelWidth(n);
          setPanelWidth(w);
          widthRef.current = w;
        }
      }
    } catch {
      /* */
    }
  }, []);

  useEffect(() => {
    widthRef.current = panelWidth;
  }, [panelWidth]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setIsDesktop(mq.matches);
    const onChange = () => setIsDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: MouseEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dx = start.x - e.clientX;
      const next = clampPanelWidth(start.w + dx);
      setPanelWidth(next);
      widthRef.current = next;
    };
    const onUp = () => {
      setResizing(false);
      dragStartRef.current = null;
      try {
        localStorage.setItem(PANEL_KEY, String(widthRef.current));
      } catch {
        /* */
      }
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, [resizing]);

  const onResizeMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      dragStartRef.current = { x: e.clientX, w: panelWidth };
      setResizing(true);
    },
    [panelWidth]
  );

  const sel = state.selection;
  const anchorR = Math.min(sel.r0, sel.r1);
  const anchorC = Math.min(sel.c0, sel.c1);

  /** Keep shift+extend anchor aligned with the active cell when selection is a single cell. */
  useEffect(() => {
    if (sel.r0 === sel.r1 && sel.c0 === sel.c1) {
      selectionAnchorRef.current = { r: sel.r0, c: sel.c0 };
    }
  }, [sel.r0, sel.r1, sel.c0, sel.c1]);

  useEffect(() => {
    if (formulaBarFocused || inlineEdit) return;
    const raw = sheet.cells[cellKey(anchorR, anchorC)]?.raw ?? "";
    setFormulaBar(raw);
  }, [sheet.id, anchorR, anchorC, sheet.cells, formulaBarFocused, inlineEdit]);

  useEffect(() => {
    setInlineEdit(null);
  }, [sheet.id]);

  useEffect(() => {
    const onUp = () => {
      dragSelectingRef.current = false;
      headerDragModeRef.current = "none";
    };
    window.addEventListener("mouseup", onUp);
    return () => window.removeEventListener("mouseup", onUp);
  }, []);

  const getSelectionSummary = useCallback(() => {
    const parts: string[] = [];
    parts.push(`Range ${selectionToA1(sel)} on "${sheet.name}"`);
    const rows: string[] = [];
    const r0 = Math.min(sel.r0, sel.r1);
    const r1 = Math.max(sel.r0, sel.r1);
    const c0 = Math.min(sel.c0, sel.c1);
    const c1 = Math.max(sel.c0, sel.c1);
    for (let r = r0; r <= r1; r++) {
      const row: string[] = [];
      for (let c = c0; c <= c1; c++) {
        row.push(sheet.cells[cellKey(r, c)]?.raw ?? "");
      }
      rows.push(row.join("\t"));
    }
    parts.push(rows.join("\n"));
    return parts.join("\n\n");
  }, [sel, sheet]);

  const onApplyAiPatch = useCallback(
    (raw: string) => {
      const applied = applyAiSheetPatch(raw, state.workbook);
      if (applied) dispatch({ type: "SET_WORKBOOK", wb: applied });
    },
    [state.workbook]
  );

  const visibleRows = Math.min(sheet.rowCount, 160);
  const visibleCols = Math.min(sheet.colCount, 36);

  const chartsOnSheet = sheet.charts ?? [];
  const { h: gridPixelH } = gridContentSize(sheet, visibleRows, visibleCols);
  const maxChartBottom = chartsOnSheet.reduce((m, ch) => Math.max(m, ch.y + ch.height), 0);
  const chartPadBottom = Math.max(0, maxChartBottom - gridPixelH + 32);

  const onPlaceChartOnSheet = useCallback(
    (payload: { kind: ChartKind; title?: string }) => {
      const r0 = Math.min(sel.r0, sel.r1);
      const r1 = Math.max(sel.r0, sel.r1);
      const c0 = Math.min(sel.c0, sel.c1);
      const c1 = Math.max(sel.c0, sel.c1);
      const range = { r0, c0, r1, c1 };
      const width = 340;
      const height = 260;
      const pos = defaultChartPlacement(sheet, range, width);
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? `chart-${crypto.randomUUID().slice(0, 10)}`
          : `chart-${Date.now().toString(36)}`;
      dispatch({
        type: "ADD_EMBEDDED_CHART",
        chart: {
          id,
          kind: payload.kind,
          title: payload.title,
          range,
          x: pos.x,
          y: pos.y,
          width,
          height,
        },
      });
    },
    [sel, sheet]
  );

  function cellDisplay(r: number, c: number): string {
    const m = sheet.cells[cellKey(r, c)];
    if (m?.mergeAnchor) return "";
    const raw = m?.raw ?? "";
    if (!raw.startsWith("=")) return raw;
    const v = evaluateFormulaOnSheet(state.workbook, sheet, r, c, raw);
    return formatDisplayedValue(m, v);
  }

  function commitActiveEdit() {
    if (inlineEdit) {
      dispatch({ type: "SET_CELL", r: inlineEdit.r, c: inlineEdit.c, raw: formulaBar });
      setInlineEdit(null);
      return;
    }
    dispatch({ type: "SET_CELL", r: anchorR, c: anchorC, raw: formulaBar });
  }

  function enterInlineEdit(
    r: number,
    c: number,
    mode: "replaceFirstKey" | "keep",
    firstKey?: string
  ) {
    commitActiveEdit();
    const raw = sheet.cells[cellKey(r, c)]?.raw ?? "";
    setInlineEdit({ r, c });
    selectAllOnInlineFocusRef.current = mode === "keep";
    if (mode === "replaceFirstKey" && firstKey !== undefined) {
      setFormulaBar(firstKey);
    } else {
      setFormulaBar(raw);
    }
    window.requestAnimationFrame(() => {
      inlineCellInputRef.current?.focus();
    });
  }

  function cancelInlineEdit() {
    if (!inlineEdit) return;
    const raw = sheet.cells[cellKey(inlineEdit.r, inlineEdit.c)]?.raw ?? "";
    setFormulaBar(raw);
    setInlineEdit(null);
  }

  function selectionFromTo(
    a: { r: number; c: number },
    b: { r: number; c: number }
  ): { r0: number; c0: number; r1: number; c1: number } {
    return {
      r0: Math.min(a.r, b.r),
      c0: Math.min(a.c, b.c),
      r1: Math.max(a.r, b.r),
      c1: Math.max(a.c, b.c),
    };
  }

  function formulaBarTextForNavigation(
    nextSel: { r0: number; c0: number; r1: number; c1: number },
    preAnchorR: number,
    preAnchorC: number,
    formulaSnapshot: string
  ): string {
    const tlR = Math.min(nextSel.r0, nextSel.r1);
    const tlC = Math.min(nextSel.c0, nextSel.c1);
    if (preAnchorR === tlR && preAnchorC === tlC) {
      return formulaSnapshot;
    }
    return sheet.cells[cellKey(tlR, tlC)]?.raw ?? "";
  }

  /** Commit + select already ran; block duplicate SET_CELL when formula bar blurs after focus(main). */
  function finishGridCellNavigation(
    nextSel: { r0: number; c0: number; r1: number; c1: number },
    preAnchorR: number,
    preAnchorC: number,
    formulaSnapshot: string
  ) {
    skipNextFormulaBarBlurCommitRef.current = true;
    setFormulaBarFocused(false);
    setFormulaBar(formulaBarTextForNavigation(nextSel, preAnchorR, preAnchorC, formulaSnapshot));
    window.setTimeout(() => {
      sheetMainRef.current?.focus();
      if (skipNextFormulaBarBlurCommitRef.current) {
        skipNextFormulaBarBlurCommitRef.current = false;
      }
    }, 0);
  }

  function toolbarSelectAllVisible() {
    const preAR = anchorR;
    const preAC = anchorC;
    const formulaSnap = formulaBar;
    beginGridInteraction();
    commitActiveEdit();
    selectionAnchorRef.current = { r: 0, c: 0 };
    headerDragModeRef.current = "none";
    dragSelectingRef.current = false;
    const nextSel = { r0: 0, c0: 0, r1: visibleRows - 1, c1: visibleCols - 1 };
    dispatch({ type: "SELECT", sel: nextSel });
    finishGridCellNavigation(nextSel, preAR, preAC, formulaSnap);
  }

  function toolbarFindGoToCell(r: number, c: number) {
    const preAR = anchorR;
    const preAC = anchorC;
    const formulaSnap = formulaBar;
    beginGridInteraction();
    commitActiveEdit();
    selectionAnchorRef.current = { r, c };
    headerDragModeRef.current = "none";
    dragSelectingRef.current = false;
    const nextSel = { r0: r, c0: c, r1: r, c1: c };
    dispatch({ type: "SELECT", sel: nextSel });
    finishGridCellNavigation(nextSel, preAR, preAC, formulaSnap);
  }

  function onInsertFormulaSnippet(text: string) {
    setFormulaBar(text);
    setFormulaRefOpen(false);
    window.requestAnimationFrame(() => {
      formulaBarRef.current?.focus();
      setFormulaBarFocused(true);
    });
  }

  function onAnalysisSavedFromAi(entry: {
    sheetId: string;
    sheetName: string;
    title: string;
    body: string;
  }) {
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `an-${Date.now()}`;
    const row: SheetAnalysisEntry = {
      id,
      sheetId: entry.sheetId,
      sheetName: entry.sheetName,
      title: entry.title,
      body: entry.body,
      createdAt: Date.now(),
    };
    setAnalyticsItems(appendSheetAnalytics(row));
    setAnalyticsLibOpen(true);
  }

  function onDeleteAnalysisEntry(id: string) {
    setAnalyticsItems(removeSheetAnalytics(id));
  }

  function onGridMouseDown(r: number, c: number, e: React.MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const preAR = anchorR;
    const preAC = anchorC;
    const formulaSnap = formulaBar;
    beginGridInteraction();
    headerDragModeRef.current = "none";
    commitActiveEdit();
    let nextSel: { r0: number; c0: number; r1: number; c1: number };
    if (e.shiftKey) {
      const anchor = selectionAnchorRef.current;
      nextSel = selectionFromTo(anchor, { r, c });
      dispatch({ type: "SELECT", sel: nextSel });
    } else {
      selectionAnchorRef.current = { r, c };
      nextSel = { r0: r, c0: c, r1: r, c1: c };
      dispatch({ type: "SELECT", sel: nextSel });
      dragSelectingRef.current = true;
    }
    finishGridCellNavigation(nextSel, preAR, preAC, formulaSnap);
  }

  function onGridCellMouseEnter(r: number, c: number, e: React.MouseEvent) {
    if (!dragSelectingRef.current || e.buttons !== 1) return;
    if (headerDragModeRef.current === "col") {
      const ac = headerDragAnchorCRef.current;
      dispatch({
        type: "SELECT",
        sel: {
          r0: 0,
          c0: Math.min(ac, c),
          r1: visibleRows - 1,
          c1: Math.max(ac, c),
        },
      });
      return;
    }
    if (headerDragModeRef.current === "row") {
      const ar = headerDragAnchorRRef.current;
      dispatch({
        type: "SELECT",
        sel: {
          r0: Math.min(ar, r),
          c0: 0,
          r1: Math.max(ar, r),
          c1: visibleCols - 1,
        },
      });
      return;
    }
    const anchor = selectionAnchorRef.current;
    dispatch({
      type: "SELECT",
      sel: selectionFromTo(anchor, { r, c }),
    });
  }

  function onCornerMouseDown(e: React.MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const preAR = anchorR;
    const preAC = anchorC;
    const formulaSnap = formulaBar;
    beginGridInteraction();
    commitActiveEdit();
    selectionAnchorRef.current = { r: 0, c: 0 };
    headerDragModeRef.current = "none";
    dragSelectingRef.current = false;
    const nextSel = { r0: 0, c0: 0, r1: visibleRows - 1, c1: visibleCols - 1 };
    dispatch({ type: "SELECT", sel: nextSel });
    finishGridCellNavigation(nextSel, preAR, preAC, formulaSnap);
  }

  function onColHeaderMouseDown(c: number, e: React.MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const preAR = anchorR;
    const preAC = anchorC;
    const formulaSnap = formulaBar;
    beginGridInteraction();
    commitActiveEdit();
    let nextSel: { r0: number; c0: number; r1: number; c1: number };
    if (e.shiftKey) {
      const ac = selectionAnchorRef.current.c;
      nextSel = {
        r0: 0,
        c0: Math.min(ac, c),
        r1: visibleRows - 1,
        c1: Math.max(ac, c),
      };
      dispatch({ type: "SELECT", sel: nextSel });
    } else {
      selectionAnchorRef.current = { r: 0, c };
      headerDragAnchorCRef.current = c;
      headerDragModeRef.current = "col";
      dragSelectingRef.current = true;
      nextSel = { r0: 0, c0: c, r1: visibleRows - 1, c1: c };
      dispatch({ type: "SELECT", sel: nextSel });
    }
    finishGridCellNavigation(nextSel, preAR, preAC, formulaSnap);
  }

  function onColHeaderMouseEnter(c: number, e: React.MouseEvent) {
    if (!dragSelectingRef.current || e.buttons !== 1) return;
    if (headerDragModeRef.current !== "col") return;
    const ac = headerDragAnchorCRef.current;
    dispatch({
      type: "SELECT",
      sel: {
        r0: 0,
        c0: Math.min(ac, c),
        r1: visibleRows - 1,
        c1: Math.max(ac, c),
      },
    });
  }

  function onRowHeaderMouseDown(r: number, e: React.MouseEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const preAR = anchorR;
    const preAC = anchorC;
    const formulaSnap = formulaBar;
    beginGridInteraction();
    commitActiveEdit();
    let nextSel: { r0: number; c0: number; r1: number; c1: number };
    if (e.shiftKey) {
      const ar = selectionAnchorRef.current.r;
      nextSel = {
        r0: Math.min(ar, r),
        c0: 0,
        r1: Math.max(ar, r),
        c1: visibleCols - 1,
      };
      dispatch({ type: "SELECT", sel: nextSel });
    } else {
      selectionAnchorRef.current = { r, c: 0 };
      headerDragAnchorRRef.current = r;
      headerDragModeRef.current = "row";
      dragSelectingRef.current = true;
      nextSel = { r0: r, c0: 0, r1: r, c1: visibleCols - 1 };
      dispatch({ type: "SELECT", sel: nextSel });
    }
    finishGridCellNavigation(nextSel, preAR, preAC, formulaSnap);
  }

  function onRowHeaderMouseEnter(r: number, e: React.MouseEvent) {
    if (!dragSelectingRef.current || e.buttons !== 1) return;
    if (headerDragModeRef.current !== "row") return;
    const ar = headerDragAnchorRRef.current;
    dispatch({
      type: "SELECT",
      sel: {
        r0: Math.min(ar, r),
        c0: 0,
        r1: Math.max(ar, r),
        c1: visibleCols - 1,
      },
    });
  }

  function onGridDoubleClick(r: number, c: number, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const m = sheet.cells[cellKey(r, c)];
    if (m?.mergeAnchor) return;
    enterInlineEdit(r, c, "keep");
  }

  function onSheetAreaKeyDown(e: React.KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (target.isContentEditable || target.closest("[contenteditable='true']")) {
      return;
    }
    if (target.closest("[data-ai-panel]")) {
      return;
    }

    if ((e.key === "f" || e.key === "F") && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setFindOpen(true);
      return;
    }

    const single = sel.r0 === sel.r1 && sel.c0 === sel.c1;
    let r0 = anchorR;
    let c0 = anchorC;
    if (e.key === "ArrowDown") {
      r0 = Math.min(visibleRows - 1, r0 + 1);
      dispatch({ type: "SELECT", sel: { r0, c0, r1: r0, c1: c0 } });
      e.preventDefault();
    } else if (e.key === "ArrowUp") {
      r0 = Math.max(0, r0 - 1);
      dispatch({ type: "SELECT", sel: { r0, c0, r1: r0, c1: c0 } });
      e.preventDefault();
    } else if (e.key === "ArrowRight") {
      c0 = Math.min(visibleCols - 1, c0 + 1);
      dispatch({ type: "SELECT", sel: { r0, c0, r1: r0, c1: c0 } });
      e.preventDefault();
    } else if (e.key === "ArrowLeft") {
      c0 = Math.max(0, c0 - 1);
      dispatch({ type: "SELECT", sel: { r0, c0, r1: r0, c1: c0 } });
      e.preventDefault();
    } else if (e.key === "Enter" && single && !inlineEdit) {
      commitActiveEdit();
      r0 = Math.min(visibleRows - 1, r0 + 1);
      dispatch({ type: "SELECT", sel: { r0, c0, r1: r0, c1: c0 } });
      e.preventDefault();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      if (inlineEdit) return;
      dispatch({ type: "CLEAR" });
      e.preventDefault();
    } else if (e.key === "F2") {
      e.preventDefault();
      if (!single) return;
      enterInlineEdit(anchorR, anchorC, "keep");
    } else if (
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !(e.key === " " && e.shiftKey)
    ) {
      if (!single) {
        e.preventDefault();
        formulaBarRef.current?.focus();
        setFormulaBar(e.key);
        return;
      }
      e.preventDefault();
      enterInlineEdit(anchorR, anchorC, "replaceFirstKey", e.key);
    }
  }

  function onInlineCellKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const from = inlineEdit;
    if (e.key === "Enter") {
      e.preventDefault();
      if (!from) return;
      commitActiveEdit();
      const r = Math.min(visibleRows - 1, from.r + 1);
      dispatch({ type: "SELECT", sel: { r0: r, c0: from.c, r1: r, c1: from.c } });
      window.setTimeout(() => sheetMainRef.current?.focus(), 0);
    } else if (e.key === "Tab") {
      e.preventDefault();
      if (!from) return;
      commitActiveEdit();
      const c = Math.min(
        visibleCols - 1,
        Math.max(0, from.c + (e.shiftKey ? -1 : 1))
      );
      dispatch({ type: "SELECT", sel: { r0: from.r, c0: c, r1: from.r, c1: c } });
      window.setTimeout(() => sheetMainRef.current?.focus(), 0);
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelInlineEdit();
      window.setTimeout(() => sheetMainRef.current?.focus(), 0);
    }
  }

  async function onImportFile(f: File | null, input: HTMLInputElement | null) {
    try {
      if (!f) return;
      const lower = f.name.toLowerCase();
      if (lower.endsWith(".csv")) {
        const wb = await importCsvIntoActiveWorkbook(f, state.workbook);
        if (wb) dispatch({ type: "SET_WORKBOOK", wb });
      } else {
        const wb = await importXlsxToWorkbook(f);
        dispatch({ type: "SET_WORKBOOK", wb });
      }
    } finally {
      if (input) input.value = "";
    }
  }

  return (
    <div className="flex h-screen min-h-0 flex-col bg-zinc-100 dark:bg-surface">
      <input
        ref={fileImportRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => void onImportFile(e.target.files?.[0] ?? null, e.currentTarget)}
      />
      <SheetAppToolbar
        onImportClick={() => fileImportRef.current?.click()}
        onExportExcel={() => void exportWorkbookToXlsx(state.workbook)}
        onExportCsvZip={() => void exportWorkbookToCsvZip(state.workbook)}
        onExportCsv={() => {
          const csv = exportSheetToCsv(sheet);
          const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${sheet.name || "sheet"}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        panelOpen={panelOpen}
        onTogglePanel={() => setPanelOpen((p) => !p)}
        onOpenFormulaReference={() => setFormulaRefOpen(true)}
        onOpenAnalysisLibrary={() => setAnalyticsLibOpen(true)}
        analysisCount={analyticsItems.length}
        onOpenFind={() => setFindOpen(true)}
        onFreezeTopRow={() =>
          dispatch({ type: "SET_FREEZE", rows: 1, cols: sheet.frozenCols ?? 0 })
        }
        onSelectAllVisible={toolbarSelectAllVisible}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-zinc-200 bg-white px-2 py-1.5 dark:border-surface-border dark:bg-surface-raised">
        <div className="flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-600 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-400">
          <Merge className="h-3.5 w-3.5 shrink-0" />
          <button
            type="button"
            className="font-medium hover:text-zinc-900 dark:hover:text-zinc-100"
            onClick={() => dispatch({ type: "MERGE_SELECTION" })}
          >
            Merge
          </button>
          <span className="text-zinc-300 dark:text-zinc-700">·</span>
          <button
            type="button"
            className="font-medium hover:text-zinc-900 dark:hover:text-zinc-100"
            onClick={() => dispatch({ type: "UNMERGE_SELECTION" })}
          >
            Unmerge
          </button>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-50 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-100 dark:hover:bg-surface"
          onClick={() => setChartOpen(true)}
          title="Create a chart from the current selection"
        >
          <BarChart3 className="h-3.5 w-3.5" /> Chart
        </button>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-50 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-100 dark:hover:bg-surface"
            onClick={() => dispatch({ type: "SET_STYLE", patch: { bold: true } })}
          >
            <Bold className="h-3.5 w-3.5" /> Bold
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-50 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-100 dark:hover:bg-surface"
            onClick={() => dispatch({ type: "SET_STYLE", patch: { italic: true } })}
          >
            <Italic className="h-3.5 w-3.5" /> Italic
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-50 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-100 dark:hover:bg-surface"
            onClick={() => dispatch({ type: "SET_STYLE", patch: { underline: true } })}
          >
            <Underline className="h-3.5 w-3.5" /> Underline
          </button>
        </div>
        <div className="flex items-center gap-1">
          <label className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-700 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-300">
            <span className="text-zinc-500">Format</span>
            <select
              className="max-w-[7rem] bg-transparent text-[11px] outline-none"
              onChange={(e) =>
                dispatch({
                  type: "SET_NUM_FORMAT",
                  format: e.target.value as NumFormat,
                })
              }
              defaultValue="general"
            >
              <option value="general">General</option>
              <option value="number">Number</option>
              <option value="currency">Currency</option>
              <option value="percent">Percent</option>
              <option value="date">Date</option>
              <option value="scientific">Scientific</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium hover:bg-zinc-50 dark:border-surface-border dark:bg-surface-overlay dark:hover:bg-surface"
            onClick={() => dispatch({ type: "SET_STYLE", patch: { align: "left" } })}
          >
            Left
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium hover:bg-zinc-50 dark:border-surface-border dark:bg-surface-overlay dark:hover:bg-surface"
            onClick={() => dispatch({ type: "SET_STYLE", patch: { align: "center" } })}
          >
            Center
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium hover:bg-zinc-50 dark:border-surface-border dark:bg-surface-overlay dark:hover:bg-surface"
            onClick={() => dispatch({ type: "SET_STYLE", patch: { align: "right" } })}
          >
            Right
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1 border-l border-zinc-200 pl-2 dark:border-surface-border">
          <button
            type="button"
            title="Copy"
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "COPY" })}
          >
            Copy
          </button>
          <button
            type="button"
            title="Cut"
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "CUT" })}
          >
            Cut
          </button>
          <button
            type="button"
            title="Paste"
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "PASTE" })}
          >
            Paste
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "INSERT_ROWS", at: anchorR, count: 1 })}
          >
            <Plus className="h-3.5 w-3.5" /> Row
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "INSERT_COLS", at: anchorC, count: 1 })}
          >
            <Plus className="h-3.5 w-3.5 rotate-90" /> Col
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] text-red-900 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200"
            onClick={() => dispatch({ type: "DELETE_ROWS", at: anchorR, count: 1 })}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Row
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-[11px] text-red-900 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200"
            onClick={() => dispatch({ type: "DELETE_COLS", at: anchorC, count: 1 })}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Col
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1 border-l border-zinc-200 pl-2 dark:border-surface-border">
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "SORT_SELECTION", dir: "asc" })}
          >
            Sort A→Z
          </button>
          <button
            type="button"
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "SORT_SELECTION", dir: "desc" })}
          >
            Sort Z→A
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "TOGGLE_FILTER" })}
          >
            <Filter className="h-3.5 w-3.5" /> Filter
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "SET_FREEZE", rows: 1, cols: sheet.frozenCols ?? 0 })}
          >
            <LayoutPanelTop className="h-3.5 w-3.5" /> Freeze top row
          </button>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <select
            className="max-w-[8rem] rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-100"
            value={state.workbook.activeSheetId}
            onChange={(e) => dispatch({ type: "SET_ACTIVE_SHEET", id: e.target.value })}
          >
            {state.workbook.sheets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] dark:border-surface-border dark:bg-surface-overlay"
            onClick={() => dispatch({ type: "ADD_SHEET" })}
          >
            <Plus className="h-3.5 w-3.5" /> Sheet
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
            onClick={() => {
              if (window.confirm("Reset workbook to a blank sheet?")) {
                dispatch({ type: "SET_WORKBOOK", wb: createWorkbook() });
              }
            }}
          >
            <Redo2 className="h-3.5 w-3.5" /> New workbook
          </button>
        </div>
      </div>

      {sheet.filterCol !== undefined && (
        <div className="flex items-center gap-2 border-b border-zinc-200 bg-amber-50 px-3 py-2 text-xs dark:border-amber-900/40 dark:bg-amber-950/30">
          <span className="font-medium text-amber-950 dark:text-amber-200">Filter column</span>
          <input
            className="rounded-md border border-amber-200 bg-white px-2 py-1 text-xs dark:border-amber-900/60 dark:bg-surface-overlay dark:text-zinc-100"
            placeholder="Contains…"
            value={sheet.filterText ?? ""}
            onChange={(e) => dispatch({ type: "SET_FILTER", text: e.target.value })}
          />
          <button
            type="button"
            className="text-amber-900 underline dark:text-amber-300"
            onClick={() => dispatch({ type: "TOGGLE_FILTER" })}
          >
            Clear filter
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <main
          ref={sheetMainRef}
          tabIndex={0}
          onKeyDown={onSheetAreaKeyDown}
          className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden p-2 outline-none focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-surface"
        >
          <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 dark:border-surface-border dark:bg-surface-raised">
            <span className="w-14 shrink-0 text-[11px] font-mono text-zinc-500">
              {formatA1(anchorR, anchorC)}
            </span>
            <input
              ref={formulaBarRef}
              data-formula-bar
              className="min-w-0 flex-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-sm outline-none focus:border-accent dark:border-surface-border dark:bg-surface dark:text-zinc-100"
              value={formulaBar}
              onChange={(e) => setFormulaBar(e.target.value)}
              onFocus={() => setFormulaBarFocused(true)}
              onBlur={(e) => {
                setFormulaBarFocused(false);
                if (skipNextFormulaBarBlurCommitRef.current) {
                  skipNextFormulaBarBlurCommitRef.current = false;
                  return;
                }
                if (suppressFormulaBarBlurCommitRef.current) return;
                const rel = e.relatedTarget as HTMLElement | null;
                if (
                  rel &&
                  (rel.closest("[data-sheet-grid]") ||
                    rel.hasAttribute("data-inline-cell") ||
                    rel === inlineCellInputRef.current)
                ) {
                  return;
                }
                commitActiveEdit();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  commitActiveEdit();
                  e.preventDefault();
                  window.setTimeout(() => sheetMainRef.current?.focus(), 0);
                }
              }}
              spellCheck={false}
              aria-label="Formula bar"
            />
            <div className="hidden text-[10px] text-zinc-400 sm:block">
              Σ · SUM · IF · ranges · multi-sheet refs
            </div>
          </div>

          <div className="sheet-scroll min-h-0 flex-1" tabIndex={-1}>
            <div
              className="relative inline-block min-w-full"
              style={{ paddingBottom: chartPadBottom }}
            >
              <table
                data-sheet-grid
                className="sheet-grid w-max select-none text-left text-xs"
              >
              <thead>
                <tr>
                  <th
                    className="corner-header h-7 w-10 cursor-crosshair select-none hover:bg-zinc-100 dark:hover:bg-surface-overlay"
                    style={{ width: 40, minWidth: 40 }}
                    onMouseDown={onCornerMouseDown}
                    title="Select all"
                  />
                  {Array.from({ length: visibleCols }, (_, c) => (
                    <th
                      key={c}
                      className="col-header h-7 cursor-pointer select-none border border-zinc-200 px-1 text-center hover:bg-zinc-100 dark:border-surface-border dark:hover:bg-surface-overlay"
                      style={{ width: colWidthPx(sheet, c), minWidth: colWidthPx(sheet, c) }}
                      onMouseDown={(e) => onColHeaderMouseDown(c, e)}
                      onMouseEnter={(e) => onColHeaderMouseEnter(c, e)}
                      title="Select column · drag to extend · Shift+click to add columns"
                    >
                      {colIndexToLetters(c)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: visibleRows }, (_, r) => {
                  if (sheet.hiddenRows?.[r]) return null;
                  return (
                    <tr key={r} style={{ height: rowHeightPx(sheet, r) }}>
                      <td
                        className="row-header w-10 cursor-pointer select-none border border-zinc-200 text-center hover:bg-zinc-100 dark:border-surface-border dark:hover:bg-surface-overlay"
                        style={{ height: rowHeightPx(sheet, r) }}
                        onMouseDown={(e) => onRowHeaderMouseDown(r, e)}
                        onMouseEnter={(e) => onRowHeaderMouseEnter(r, e)}
                        title="Select row · drag to extend · Shift+click to add rows"
                      >
                        {r + 1}
                      </td>
                      {(() => {
                        const cells: ReactElement[] = [];
                        for (let c = 0; c < visibleCols; ) {
                          const m = sheet.cells[cellKey(r, c)];
                          if (m?.mergeAnchor) {
                            c += 1;
                            continue;
                          }
                          const merge = m?.merge;
                          const colSpan = merge?.colSpan ?? 1;
                          const rowSpan = merge?.rowSpan ?? 1;
                          const active =
                            r >= Math.min(sel.r0, sel.r1) &&
                            r <= Math.max(sel.r0, sel.r1) &&
                            c >= Math.min(sel.c0, sel.c1) &&
                            c <= Math.max(sel.c0, sel.c1);
                          cells.push(
                            <td
                              key={`${r},${c}`}
                              colSpan={colSpan > 1 ? colSpan : undefined}
                              rowSpan={rowSpan > 1 ? rowSpan : undefined}
                              className={`border border-zinc-200 align-top dark:border-surface-border ${
                                active
                                  ? "bg-emerald-50/80 ring-1 ring-emerald-400/40 dark:bg-emerald-950/30"
                                  : "bg-white dark:bg-surface-raised"
                              }`}
                              style={{
                                width: colWidthPx(sheet, c),
                                minWidth: colWidthPx(sheet, c),
                                height: rowHeightPx(sheet, r),
                                fontWeight: m?.style?.bold ? 700 : 400,
                                fontStyle: m?.style?.italic ? "italic" : "normal",
                                textDecoration: m?.style?.underline ? "underline" : undefined,
                                textAlign: m?.style?.align ?? "left",
                                color: m?.style?.fg,
                                backgroundColor: m?.style?.bg,
                              }}
                              onMouseDown={(e) => onGridMouseDown(r, c, e)}
                              onMouseEnter={(e) => onGridCellMouseEnter(r, c, e)}
                              onDoubleClick={(e) => onGridDoubleClick(r, c, e)}
                            >
                              {inlineEdit?.r === r && inlineEdit?.c === c ? (
                                <input
                                  ref={inlineCellInputRef}
                                  data-inline-cell
                                  className="sheet-cell-input box-border min-h-[1.35rem] w-full max-w-none rounded-none px-1 py-0.5 font-[inherit] text-[inherit] outline-none ring-0 focus:ring-2 focus:ring-accent/50"
                                  style={{
                                    fontWeight: m?.style?.bold ? 700 : 400,
                                    fontStyle: m?.style?.italic ? "italic" : "normal",
                                    textAlign: (m?.style?.align ?? "left") as CSSProperties["textAlign"],
                                    color: m?.style?.fg,
                                    backgroundColor: m?.style?.bg ?? "transparent",
                                  }}
                                  value={formulaBar}
                                  onChange={(e) => setFormulaBar(e.target.value)}
                                  onMouseDown={(ev) => ev.stopPropagation()}
                                  onFocus={(ev) => {
                                    setFormulaBarFocused(true);
                                    if (selectAllOnInlineFocusRef.current) {
                                      ev.target.select();
                                      selectAllOnInlineFocusRef.current = false;
                                    }
                                  }}
                                  onBlur={() => {
                                    setFormulaBarFocused(false);
                                    /* Commit is handled by mousedown on the target cell (or formula bar blur). */
                                  }}
                                  onKeyDown={onInlineCellKeyDown}
                                  spellCheck={false}
                                  aria-label={`Edit cell ${formatA1(r, c)}`}
                                />
                              ) : (
                                <div className="max-h-24 overflow-hidden px-1 py-0.5">{cellDisplay(r, c)}</div>
                              )}
                            </td>
                          );
                          c += colSpan;
                        }
                        return cells;
                      })()}
                    </tr>
                  );
                })}
              </tbody>
            </table>
              <SheetEmbeddedChartLayer
                sheet={sheet}
                charts={chartsOnSheet}
                onRemove={(id) => dispatch({ type: "REMOVE_EMBEDDED_CHART", id })}
                onMoveEnd={(id, x, y) => dispatch({ type: "MOVE_EMBEDDED_CHART", id, x, y })}
              />
            </div>
          </div>
        </main>

        {panelOpen && <AiPanelResizeHandle onMouseDown={onResizeMouseDown} />}
        <aside
          data-ai-panel
          className={`flex h-[min(42vh,320px)] shrink-0 flex-col overflow-hidden border-t border-zinc-200 bg-white dark:border-surface-border dark:bg-surface md:h-auto md:min-w-[280px] md:max-w-[min(90vw,720px)] md:rounded-l-xl md:border-l md:border-t-0 md:shadow-[inset_1px_0_0_rgba(0,0,0,0.04)] dark:md:shadow-[inset_1px_0_0_rgba(255,255,255,0.04)] ${
            resizing ? "select-none md:will-change-[width]" : ""
          } ${!panelOpen ? "hidden" : ""}`}
          style={
            isDesktop
              ? { width: panelWidth }
              : { width: "100%", maxWidth: "100%" }
          }
        >
          <SheetPromptPanel
            settings={settings}
            workbook={state.workbook}
            selection={sel}
            getSelectionSummary={getSelectionSummary}
            onApplyPatch={onApplyAiPatch}
            onAnalysisSaved={onAnalysisSavedFromAi}
          />
        </aside>
      </div>

      <SheetChartDialog
        open={chartOpen}
        onClose={() => setChartOpen(false)}
        sheet={sheet}
        sel={sel}
        onPlaceOnSheet={onPlaceChartOnSheet}
      />

      <FormulaReferenceModal
        open={formulaRefOpen}
        onClose={() => setFormulaRefOpen(false)}
        onInsertSnippet={onInsertFormulaSnippet}
      />

      <SheetAnalyticsLibraryModal
        open={analyticsLibOpen}
        onClose={() => setAnalyticsLibOpen(false)}
        activeSheetId={sheet.id}
        activeSheetName={sheet.name}
        items={analyticsItems}
        onDelete={onDeleteAnalysisEntry}
      />

      <FindInSheetModal
        open={findOpen}
        onClose={() => setFindOpen(false)}
        sheet={sheet}
        rowCap={visibleRows}
        colCap={visibleCols}
        onGoToCell={toolbarFindGoToCell}
      />

      <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={(s) => setSettings(s)}
      />
    </div>
  );
}
