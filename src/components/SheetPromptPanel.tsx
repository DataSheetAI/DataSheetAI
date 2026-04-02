"use client";

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { AiSettings } from "@/lib/settings";
import { AI_TOOLS, parseSlashCommand, primarySlash, type AiToolId } from "@/lib/aiTools";
import { streamAiChat, type ChatMessage } from "@/lib/ai";
import { buildSheetAiContext } from "@/lib/aiContext";
import { buildSheetStatisticsBlock } from "@/lib/sheetStatistics";
import type { Selection } from "@/lib/spreadsheet/spreadsheetReducer";
import type { WorkbookModel } from "@/lib/spreadsheet/types";
import {
  BarChart3,
  BookOpen,
  Copy,
  GripVertical,
  Loader2,
  Send,
  Sigma,
  Sparkles,
  Table,
  TextSelect,
  X,
} from "lucide-react";

type ContextBlock = { id: string; text: string; source: "paste" | "selection" };

type Props = {
  settings: AiSettings;
  workbook: WorkbookModel;
  selection: Selection;
  getSelectionSummary: () => string;
  onApplyPatch: (raw: string) => void;
  /** When Analytics (NO_APPLY) completes, persist for the sheet library modal. */
  onAnalysisSaved?: (entry: {
    sheetId: string;
    sheetName: string;
    title: string;
    body: string;
  }) => void;
};

export type SheetPromptPanelHandle = { runTool: (tool: AiToolId) => void };

const NO_APPLY = /^\s*NO_APPLY:\s*([\s\S]*)$/i;

const SYSTEM: ChatMessage = {
  role: "system",
  content: `You are an expert spreadsheet copilot for a browser grid that supports Excel-style formulas.

When the user wants the workbook changed (fill, fix, formula, restructure, clean, translate, charts):
- Output **only** valid JSON: {"cells":[...]} and/or {"charts":[...]}; optional per-item "sheetName"/"sheetId".
- Coordinates are **0-based** (A1 → r=0,c=0). Put formulas in raw starting with =.
- **charts** items: kind (bar|line|area|pie|scatter|radar|composed), range {r0,c0,r1,c1}, optional title, x, y, width, height.
- Do not wrap in markdown unless necessary; prefer raw JSON only. No commentary before the JSON.

Pure questions or explanations that must **not** modify the sheet:
Start with exactly:
NO_APPLY:
then your answer.`,
};

const QUICK_PROMPTS = [
  "Explain this selection",
  "Suggest formulas for totals",
  "Normalize header row",
  "Flag inconsistencies",
] as const;

function newBlockId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const SheetPromptPanel = forwardRef<SheetPromptPanelHandle, Props>(
  function SheetPromptPanel(
    { settings, workbook, selection, getSelectionSummary, onApplyPatch, onAnalysisSaved },
    ref
  ) {
    const [input, setInput] = useState("");
    const [contextBlocks, setContextBlocks] = useState<ContextBlock[]>([]);
    const [turns, setTurns] = useState<ChatMessage[]>([]);
    const [streaming, setStreaming] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [useSelectionScope, setUseSelectionScope] = useState(true);
    const [includeAllSheets, setIncludeAllSheets] = useState(false);
    const [copied, setCopied] = useState(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const scrollDown = useCallback(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, []);

    const addSelectionAsContext = useCallback(() => {
      const t = getSelectionSummary().trim();
      if (!t) return;
      setContextBlocks((prev) => [...prev, { id: newBlockId(), text: t, source: "selection" }]);
    }, [getSelectionSummary]);

    const onPasteComposer = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const ne = e.nativeEvent as Event & { shiftKey?: boolean };
      if (ne.shiftKey) return;
      const text = e.clipboardData.getData("text/plain");
      if (!text?.trim()) return;
      e.preventDefault();
      setContextBlocks((prev) => [...prev, { id: newBlockId(), text: text.trim(), source: "paste" }]);
    }, []);

    const executeRequest = useCallback(
      async (args: {
        userDisplay: string;
        instructionBody: string;
        triggerTool?: AiToolId | null;
      }) => {
        const { userDisplay, instructionBody, triggerTool = null } = args;
        if (!instructionBody.trim() || streaming) return;

        setError(null);
        const narrowSel = useSelectionScope ? selection : null;

        const gridContext = buildSheetAiContext({
          workbook,
          selection: narrowSel,
          includeAllSheets,
        });

        const contextParts: string[] = [];
        if (contextBlocks.length > 0) {
          contextBlocks.forEach((b, i) => {
            const label = b.source === "paste" ? "Pasted context" : "Context (selection summary)";
            contextParts.push(`### ${label} (${i + 1})\n${b.text}`);
          });
        }
        contextParts.push(gridContext);
        if (triggerTool === "sheet-analytics") {
          const sh = workbook.sheets.find((s) => s.id === workbook.activeSheetId) ?? workbook.sheets[0];
          if (sh) {
            contextParts.push(buildSheetStatisticsBlock(sh, narrowSel));
          }
        }
        if (triggerTool === "sheet-charts") {
          contextParts.push(
            `### Chart placement\nReturn **charts** as in the tool instruction. Ranges use the same header/label/numeric layout as the in-app Chart dialog. Omit **x**/**y** to auto-place on the sheet.`
          );
        }
        if (useSelectionScope && narrowSel) {
          contextParts.push(
            `### Targeting\nPrefer limiting edits to the **selection** when possible unless the user requests whole-sheet changes.`
          );
        }
        contextParts.push(`### Instruction\n${instructionBody}`);

        const userPayload = contextParts.join("\n\n");
        const apiMessages: ChatMessage[] = [SYSTEM, { role: "user", content: userPayload }];

        setTurns((prev) => [...prev, { role: "user", content: userDisplay }]);
        setInput("");
        setContextBlocks([]);
        setStreaming(true);

        let assistant = "";
        setTurns((prev) => [...prev, { role: "assistant", content: "" }]);
        queueMicrotask(() => scrollDown());

        try {
          await streamAiChat(settings, apiMessages, (delta) => {
            assistant += delta;
            setTurns((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last?.role === "assistant") {
                const isNoApply = /^\s*NO_APPLY:/i.test(assistant);
                let display = "";
                if (isNoApply) {
                  display = assistant.replace(/^\s*NO_APPLY:\s*/i, "").trimEnd();
                } else if (assistant.trim()) {
                  display = "Applying updates to your workbook…";
                }
                copy[copy.length - 1] = { ...last, content: display };
              }
              return copy;
            });
            requestAnimationFrame(() => scrollDown());
          });

          const noApplyMatch = assistant.match(NO_APPLY);
          if (noApplyMatch) {
            const answer = noApplyMatch[1].trim();
            setTurns((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last?.role === "assistant") {
                copy[copy.length - 1] = { ...last, content: answer };
              }
              return copy;
            });
            if (triggerTool === "sheet-analytics" && onAnalysisSaved && answer.trim()) {
              const sh = workbook.sheets.find((s) => s.id === workbook.activeSheetId);
              const titleFromHeading =
                answer.match(/^#{1,3}\s*(.+)$/m)?.[1]?.trim() ??
                `Analysis · ${new Date().toLocaleString()}`;
              onAnalysisSaved({
                sheetId: workbook.activeSheetId,
                sheetName: sh?.name ?? "Sheet",
                title: titleFromHeading.slice(0, 120),
                body: answer,
              });
            }
          } else {
            onApplyPatch(assistant);
            setTurns((prev) => {
              const copy = [...prev];
              const last = copy[copy.length - 1];
              if (last?.role === "assistant") {
                copy[copy.length - 1] = {
                  ...last,
                  content: "I applied those updates — check the grid (undo via refresh if needed).",
                };
              }
              return copy;
            });
          }
        } catch (e) {
          setError(e instanceof Error ? e.message : "Request failed");
          setTurns((prev) => prev.slice(0, -2));
        } finally {
          setStreaming(false);
          scrollDown();
        }
      },
      [
        streaming,
        settings,
        workbook,
        selection,
        useSelectionScope,
        includeAllSheets,
        contextBlocks,
        scrollDown,
        onApplyPatch,
        onAnalysisSaved,
        workbook,
      ]
    );

    const send = useCallback(async () => {
      const trimmed = input.trim();
      if (!trimmed || streaming) return;
      const parsed = parseSlashCommand(trimmed);
      const instructionBody = parsed
        ? `${AI_TOOLS[parsed.tool].instruction}${parsed.extra ? `\n\nNotes: ${parsed.extra}` : ""}`
        : trimmed;
      await executeRequest({
        userDisplay: trimmed,
        instructionBody,
        triggerTool: parsed?.tool ?? null,
      });
    }, [input, streaming, executeRequest]);

    const runTool = useCallback(
      (tool: AiToolId) => {
        void executeRequest({
          userDisplay: primarySlash(tool),
          instructionBody: AI_TOOLS[tool].instruction,
          triggerTool: tool,
        });
      },
      [executeRequest]
    );

    useImperativeHandle(ref, () => ({ runTool }), [runTool]);

    const lastAssistant =
      [...turns].reverse().find((m) => m.role === "assistant")?.content ?? "";

    function clearConversation() {
      if (turns.length === 0) return;
      setTurns([]);
      setError(null);
    }

    async function copyLastReply() {
      if (!lastAssistant.trim()) return;
      try {
        await navigator.clipboard.writeText(lastAssistant);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        /* ignore */
      }
    }

    return (
      <div className="flex h-full min-h-0 flex-col border-l border-zinc-200 bg-gradient-to-b from-white to-zinc-50/80 dark:border-surface-border dark:from-surface dark:to-surface-raised">
        <div className="flex shrink-0 items-start gap-2 border-b border-zinc-200/90 px-3 py-2.5 dark:border-surface-border">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent dark:bg-accent/15">
            <Sparkles className="h-4 w-4" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold leading-tight text-zinc-900 dark:text-zinc-100">
              Assistant
            </h2>
            <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-500">
              Grid JSON edits and **charts** on the sheet; **Analytics** saves to “Analyses”. API key in Settings.
            </p>
          </div>
          {turns.length > 0 && (
            <button
              type="button"
              onClick={clearConversation}
              className="shrink-0 rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-200/80 hover:text-zinc-700 dark:hover:bg-surface-overlay dark:hover:text-zinc-200"
              title="Clear conversation"
              aria-label="Clear conversation"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto px-3 py-3"
          role="log"
          aria-live="polite"
          aria-relevant="additions"
        >
          {turns.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-200/90 bg-zinc-50/50 p-3 dark:border-surface-border dark:bg-surface-overlay/40">
              <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">Reference context</p>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-500">
                Turn on <strong>Include all sheets</strong> for lookups across tabs. Add{" "}
                <strong>selection</strong> snippets or paste external notes as blocks. The model sees
                TSV previews and your instructions, then returns JSON cell patches.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    disabled={streaming}
                    onClick={() => {
                      setInput(label);
                      textareaRef.current?.focus();
                    }}
                    className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] text-zinc-700 transition hover:border-accent/40 hover:bg-accent/5 hover:text-zinc-900 disabled:opacity-50 dark:border-surface-border dark:bg-surface-raised dark:text-zinc-300 dark:hover:border-accent/30 dark:hover:bg-surface-overlay dark:hover:text-zinc-100"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <ul className="space-y-3">
            {turns.map((m, i) => {
              const isUser = m.role === "user";
              const isLast = i === turns.length - 1;
              const isThinking = !isUser && streaming && isLast && m.content === "";
              return (
                <li key={i} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[min(100%,20rem)] rounded-2xl px-3 py-2 text-xs shadow-sm ${
                      isUser
                        ? "rounded-br-md border border-emerald-200/80 bg-emerald-50 text-zinc-900 dark:border-emerald-800/50 dark:bg-emerald-950/35 dark:text-zinc-100"
                        : "rounded-bl-md border border-zinc-200/90 bg-white text-zinc-800 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-200"
                    }`}
                  >
                    <div
                      className={`mb-1 text-[10px] font-semibold uppercase tracking-wide ${
                        isUser
                          ? "text-emerald-700 dark:text-emerald-400/90"
                          : "text-zinc-500 dark:text-zinc-500"
                      }`}
                    >
                      {isUser ? "You" : "Assistant"}
                    </div>
                    {isThinking ? (
                      <div className="flex items-center gap-1.5 py-0.5 text-zinc-500 dark:text-zinc-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                        <span className="text-[11px]">Thinking…</span>
                      </div>
                    ) : (
                      <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed">
                        {m.content}
                      </pre>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div ref={bottomRef} />
        </div>

        {error && (
          <div
            className="shrink-0 border-t border-red-200/90 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900/40 dark:bg-red-950/35 dark:text-red-300"
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="shrink-0 space-y-2 border-t border-zinc-200/90 bg-white/90 p-3 backdrop-blur-sm dark:border-surface-border dark:bg-surface-raised/95">
          {contextBlocks.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-600">
                Context
              </span>
              <ul className="max-h-32 space-y-1.5 overflow-y-auto">
                {contextBlocks.map((b) => (
                  <li
                    key={b.id}
                    className="group flex items-start gap-2 rounded-lg border border-zinc-200/90 bg-zinc-50/90 px-2 py-1.5 dark:border-surface-border dark:bg-surface-overlay/80"
                  >
                    <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-medium text-accent dark:text-emerald-400">
                        {b.source === "paste" ? "Pasted" : "Selection"}
                      </div>
                      <p className="line-clamp-3 text-[11px] leading-snug text-zinc-700 dark:text-zinc-300">
                        {b.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setContextBlocks((prev) => prev.filter((x) => x.id !== b.id))}
                      className="shrink-0 rounded p-1 text-zinc-400 opacity-0 transition hover:bg-zinc-200 hover:text-zinc-700 group-hover:opacity-100 dark:hover:bg-surface-raised dark:hover:text-zinc-200"
                      aria-label="Remove context"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={addSelectionAsContext}
              disabled={streaming || !getSelectionSummary().trim()}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:border-surface-border dark:text-zinc-300 dark:hover:bg-surface-overlay"
            >
              <TextSelect className="h-3.5 w-3.5" />
              Add selection
            </button>
            <label className="inline-flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                className="rounded border-zinc-300"
                checked={includeAllSheets}
                onChange={(e) => setIncludeAllSheets(e.target.checked)}
              />
              Include all sheets
            </label>
            <div className="ml-auto flex items-center gap-2">
              <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-500">
                Bias to selection
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={useSelectionScope}
                onClick={() => setUseSelectionScope((v) => !v)}
                className={`relative inline-flex h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 dark:focus-visible:ring-offset-surface-raised ${
                  useSelectionScope ? "bg-accent" : "bg-zinc-200 dark:bg-zinc-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
                    useSelectionScope ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-600">
              Tools
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={streaming}
                onClick={() => runTool("sheet-analytics")}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:border-accent/40 hover:bg-accent/5 disabled:opacity-40 dark:border-surface-border dark:bg-surface-raised dark:text-zinc-200 dark:hover:bg-surface-overlay"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-500" aria-hidden />
                Analytics
              </button>
              <button
                type="button"
                disabled={streaming}
                onClick={() => runTool("clean-sheet")}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:border-accent/40 hover:bg-accent/5 disabled:opacity-40 dark:border-surface-border dark:bg-surface-raised dark:text-zinc-200 dark:hover:bg-surface-overlay"
              >
                <Table className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                Clean sheet
              </button>
              <button
                type="button"
                disabled={streaming}
                onClick={() => runTool("formula-assist")}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:border-accent/40 hover:bg-accent/5 disabled:opacity-40 dark:border-surface-border dark:bg-surface-raised dark:text-zinc-200 dark:hover:bg-surface-overlay"
              >
                <Sigma className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                Formulas
              </button>
              <button
                type="button"
                disabled={streaming}
                onClick={() => runTool("pivot-lite")}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:border-accent/40 hover:bg-accent/5 disabled:opacity-40 dark:border-surface-border dark:bg-surface-raised dark:text-zinc-200 dark:hover:bg-surface-overlay"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                Summarize
              </button>
              <button
                type="button"
                disabled={streaming}
                onClick={() => runTool("data-quality")}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:border-accent/40 hover:bg-accent/5 disabled:opacity-40 dark:border-surface-border dark:bg-surface-raised dark:text-zinc-200 dark:hover:bg-surface-overlay"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                Data quality
              </button>
              <button
                type="button"
                disabled={streaming}
                onClick={() => runTool("sheet-charts")}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 transition hover:border-accent/40 hover:bg-accent/5 disabled:opacity-40 dark:border-surface-border dark:bg-surface-raised dark:text-zinc-200 dark:hover:bg-surface-overlay"
              >
                <BarChart3 className="h-3.5 w-3.5 shrink-0 text-sky-500" aria-hidden />
                Charts
              </button>
            </div>
          </div>

          <div className="relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={onPasteComposer}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder="/analytics · /charts · /clean-sheet · /formulas · /pivot · /dq · or ask…"
              rows={3}
              disabled={streaming}
              className="min-h-[80px] w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 py-2.5 pr-12 text-sm text-zinc-900 shadow-inner placeholder:text-zinc-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60 dark:border-surface-border dark:bg-surface-overlay dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:ring-accent/20"
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={streaming || !input.trim()}
              className="absolute bottom-2 right-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-white shadow-sm transition hover:bg-accent-muted disabled:cursor-not-allowed disabled:opacity-40"
              title="Send (Enter)"
              aria-label="Send message"
            >
              {streaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>

          <p className="text-center text-[10px] text-zinc-400 dark:text-zinc-600">
            Enter to send · Shift+Enter newline · Shift+paste into message
          </p>

          <button
            type="button"
            disabled={!lastAssistant.trim() || streaming}
            onClick={() => void copyLastReply()}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 py-2 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40 dark:border-surface-border dark:text-zinc-300 dark:hover:bg-surface-overlay"
          >
            <Copy className="h-3.5 w-3.5" />
            {copied ? "Copied" : "Copy last reply"}
          </button>
        </div>
      </div>
    );
  }
);
