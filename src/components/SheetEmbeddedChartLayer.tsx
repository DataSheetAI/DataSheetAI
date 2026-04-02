"use client";

import { useCallback, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";
import type { EmbeddedChartModel, SheetModel } from "@/lib/spreadsheet/types";
import { buildChartDataFromRange, SheetRechartsView } from "@/components/SheetChartRendering";

const HEADER_PX = 28;

type Props = {
  sheet: SheetModel;
  charts: EmbeddedChartModel[];
  onRemove: (id: string) => void;
  onMoveEnd: (id: string, x: number, y: number) => void;
};

export function SheetEmbeddedChartLayer({ sheet, charts, onRemove, onMoveEnd }: Props) {
  const dragRef = useRef<{ id: string; startX: number; startY: number; ox: number; oy: number } | null>(
    null
  );
  const [livePos, setLivePos] = useState<{ id: string; x: number; y: number } | null>(null);

  const onHeaderPointerDown = useCallback((e: React.PointerEvent, ch: EmbeddedChartModel) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const x = livePos?.id === ch.id ? livePos.x : ch.x;
    const y = livePos?.id === ch.id ? livePos.y : ch.y;
    dragRef.current = { id: ch.id, startX: e.clientX, startY: e.clientY, ox: x, oy: y };
  }, [livePos]);

  const onHeaderPointerMove = useCallback((e: React.PointerEvent, ch: EmbeddedChartModel) => {
    const d = dragRef.current;
    if (!d || d.id !== ch.id) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    setLivePos({ id: ch.id, x: d.ox + dx, y: d.oy + dy });
  }, []);

  const endDrag = useCallback(
    (e: React.PointerEvent, ch: EmbeddedChartModel) => {
      const d = dragRef.current;
      if (!d || d.id !== ch.id) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      const x = Math.max(0, d.ox + dx);
      const y = Math.max(0, d.oy + dy);
      dragRef.current = null;
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      setLivePos(null);
      onMoveEnd(ch.id, x, y);
    },
    [onMoveEnd]
  );

  if (charts.length === 0) return null;

  return (
    <>
      {charts.map((ch) => {
        const built = buildChartDataFromRange(sheet, ch.range);
        const left = livePos?.id === ch.id ? livePos.x : ch.x;
        const top = livePos?.id === ch.id ? livePos.y : ch.y;
        const bodyH = Math.max(80, ch.height - HEADER_PX - 8);
        return (
          <div
            key={ch.id}
            className="pointer-events-auto absolute z-20 flex flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg dark:border-surface-border dark:bg-zinc-900"
            style={{
              left,
              top,
              width: ch.width,
              height: ch.height,
            }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div
              className="flex h-7 shrink-0 cursor-grab items-center gap-1 border-b border-zinc-200 bg-zinc-50 px-1.5 active:cursor-grabbing dark:border-surface-border dark:bg-zinc-800"
              onPointerDown={(e) => onHeaderPointerDown(e, ch)}
              onPointerMove={(e) => onHeaderPointerMove(e, ch)}
              onPointerUp={(e) => endDrag(e, ch)}
              onPointerCancel={(e) => endDrag(e, ch)}
            >
              <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-zinc-700 dark:text-zinc-200">
                {ch.title || `${ch.kind} chart`}
              </span>
              <button
                type="button"
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-800 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                aria-label="Remove chart"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(ch.id);
                }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 p-1">
              {!built ? (
                <p className="p-2 text-center text-[10px] text-zinc-500">Invalid or empty data range.</p>
              ) : (
                <SheetRechartsView kind={ch.kind} built={built} height={bodyH} />
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
