"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

type Props = {
  /** Raw markdown (leading NO_APPLY: is stripped if present). */
  source: string;
};

/** Defensive: older saves or model slip-ups. */
export function normalizeStoredAnalysisMarkdown(source: string): string {
  return source.replace(/^\s*NO_APPLY:\s*/i, "").trimStart();
}

const mdComponents: Partial<Components> = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};

export function AnalysisMarkdownPreview({ source }: Props) {
  const md = normalizeStoredAnalysisMarkdown(source);

  return (
    <div
      className={[
        "analysis-markdown max-w-none text-zinc-800 dark:text-zinc-200",
        "prose prose-sm prose-zinc max-w-none dark:prose-invert",
        "prose-headings:font-semibold prose-headings:text-zinc-900 dark:prose-headings:text-zinc-100",
        "prose-h1:text-lg prose-h1:mb-3 prose-h1:mt-6 prose-h1:border-b prose-h1:border-zinc-200 prose-h1:pb-2 first:prose-h1:mt-0 dark:prose-h1:border-surface-border",
        "prose-h2:text-base prose-h2:mb-2 prose-h2:mt-5",
        "prose-h3:text-sm prose-h3:mb-2 prose-h3:mt-4",
        "prose-p:leading-relaxed prose-p:text-[13px]",
        "prose-li:text-[13px] prose-li:my-0.5",
        "prose-strong:text-zinc-900 dark:prose-strong:text-zinc-100",
        "prose-code:rounded-md prose-code:bg-zinc-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-[12px] prose-code:font-normal prose-code:before:content-none prose-code:after:content-none",
        "dark:prose-code:bg-zinc-800/90 dark:prose-code:text-emerald-200",
        "prose-pre:rounded-lg prose-pre:border prose-pre:border-zinc-200 prose-pre:bg-zinc-50 prose-pre:shadow-inner dark:prose-pre:border-surface-border dark:prose-pre:bg-zinc-950/60",
        "prose-pre:text-[12px] prose-pre:leading-relaxed",
        "prose-blockquote:border-l-4 prose-blockquote:border-accent/60 prose-blockquote:bg-zinc-50/80 prose-blockquote:py-0.5 prose-blockquote:not-italic dark:prose-blockquote:bg-zinc-900/40",
        "prose-table:block prose-table:overflow-x-auto prose-table:text-[12px]",
        "prose-th:bg-zinc-100 prose-th:font-semibold dark:prose-th:bg-zinc-800/80",
        "prose-th:border prose-th:border-zinc-200 prose-td:border prose-td:border-zinc-200 dark:prose-th:border-surface-border dark:prose-td:border-surface-border",
        "prose-a:text-emerald-700 prose-a:font-medium prose-a:no-underline hover:prose-a:underline dark:prose-a:text-emerald-400",
        "prose-hr:border-zinc-200 dark:prose-hr:border-surface-border",
        "prose-ul:list-disc prose-ol:list-decimal",
      ].join(" ")}
    >
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
        {md}
      </ReactMarkdown>
    </div>
  );
}
