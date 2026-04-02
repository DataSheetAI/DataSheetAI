"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { ChartKind, ChartRangeRect, SheetModel } from "@/lib/spreadsheet/types";
import { cellKey } from "@/lib/spreadsheet/types";
import type { Selection } from "@/lib/spreadsheet/spreadsheetReducer";

export const CHART_COLORS = [
  "#10b981",
  "#6366f1",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
  "#8b5cf6",
];

export function parseChartNumber(s: string): number | null {
  const t = s.trim().replace(/[$,%]/g, "");
  if (t === "") return null;
  const n = Number.parseFloat(t);
  return Number.isFinite(n) ? n : null;
}

export type BuiltChartData = {
  dataKeyFirst: string;
  valueKeys: string[];
  rows: Record<string, string | number>[];
};

function selectionFromRange(range: ChartRangeRect): Selection {
  return { r0: range.r0, c0: range.c0, r1: range.r1, c1: range.c1 };
}

/** Build chart rows from range: first row headers, first column categories, rest numeric. */
export function buildChartDataFromRange(sheet: SheetModel, range: ChartRangeRect): BuiltChartData | null {
  return buildChartDataFromSelection(sheet, selectionFromRange(range));
}

export function buildChartDataFromSelection(sheet: SheetModel, sel: Selection): BuiltChartData | null {
  const r0 = Math.min(sel.r0, sel.r1);
  const r1 = Math.max(sel.r0, sel.r1);
  const c0 = Math.min(sel.c0, sel.c1);
  const c1 = Math.max(sel.c0, sel.c1);
  if (r1 - r0 < 1 || c1 - c0 < 1) return null;

  const headerRow = r0;
  const headers: string[] = [];
  for (let c = c0; c <= c1; c++) {
    const raw = sheet.cells[cellKey(headerRow, c)]?.raw?.trim() ?? "";
    headers.push(raw || `Col ${c + 1}`);
  }

  const dataKeyFirst = headers[0] ?? "category";
  const valueKeys = headers.slice(1);
  if (valueKeys.length === 0) return null;

  const rows: Record<string, string | number>[] = [];
  for (let r = headerRow + 1; r <= r1; r++) {
    const label = (sheet.cells[cellKey(r, c0)]?.raw ?? "").trim() || `Row ${r + 1}`;
    const row: Record<string, string | number> = { [dataKeyFirst]: label };
    let anyNum = false;
    for (let i = 0; i < valueKeys.length; i++) {
      const c = c0 + 1 + i;
      const k = valueKeys[i];
      const raw = sheet.cells[cellKey(r, c)]?.raw ?? "";
      const n = parseChartNumber(raw);
      if (n !== null) {
        row[k] = n;
        anyNum = true;
      } else {
        row[k] = raw;
      }
    }
    if (anyNum) rows.push(row);
  }

  if (rows.length === 0) return null;
  return { dataKeyFirst, valueKeys, rows };
}

function ScatterBody({
  built,
  height,
}: {
  built: BuiltChartData;
  height: number;
}) {
  const { dataKeyFirst, valueKeys, rows } = built;
  let data: { x: number; y: number; label: string }[];
  if (valueKeys.length >= 2) {
    const xk = valueKeys[0];
    const yk = valueKeys[1];
    data = rows
      .map((row) => {
        const x = typeof row[xk] === "number" ? (row[xk] as number) : parseChartNumber(String(row[xk]));
        const y = typeof row[yk] === "number" ? (row[yk] as number) : parseChartNumber(String(row[yk]));
        const label = String(row[dataKeyFirst] ?? "");
        if (x === null || y === null) return null;
        return { x, y, label };
      })
      .filter((p): p is { x: number; y: number; label: string } => p !== null);
  } else {
    const yk = valueKeys[0];
    data = rows
      .map((row, i) => {
        const y = typeof row[yk] === "number" ? (row[yk] as number) : parseChartNumber(String(row[yk]));
        if (y === null) return null;
        return { x: i, y, label: String(row[dataKeyFirst] ?? `${i}`) };
      })
      .filter((p): p is { x: number; y: number; label: string } => p !== null);
  }

  if (data.length === 0) {
    return (
      <p className="flex h-full items-center justify-center text-center text-[11px] text-zinc-500">
        Need numeric columns for scatter (two series, or one for Y vs index).
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-700" />
        <XAxis type="number" dataKey="x" name="X" tick={{ fontSize: 10 }} />
        <YAxis type="number" dataKey="y" name="Y" tick={{ fontSize: 10 }} width={36} />
        <ZAxis range={[60, 60]} />
        <Tooltip cursor={{ strokeDasharray: "3 3" }} />
        <Legend />
        <Scatter name="Points" data={data} fill={CHART_COLORS[0]} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

export function SheetRechartsView({
  kind,
  built,
  height,
}: {
  kind: ChartKind;
  built: BuiltChartData;
  height: number;
}) {
  if (kind === "pie" && built.valueKeys.length > 0) {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={built.rows}
            dataKey={built.valueKeys[0]}
            nameKey={built.dataKeyFirst}
            cx="50%"
            cy="50%"
            outerRadius={Math.min(100, height / 2.8)}
            label
          >
            {built.rows.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    );
  }

  if (kind === "scatter") {
    return <ScatterBody built={built} height={height} />;
  }

  if (kind === "radar") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={built.rows}>
          <PolarGrid className="stroke-zinc-200 dark:stroke-zinc-600" />
          <PolarAngleAxis dataKey={built.dataKeyFirst} tick={{ fontSize: 10 }} />
          <Tooltip />
          <Legend />
          {built.valueKeys.map((k, i) => (
            <Radar
              key={k}
              name={k}
              dataKey={k}
              stroke={CHART_COLORS[i % CHART_COLORS.length]}
              fill={CHART_COLORS[i % CHART_COLORS.length]}
              fillOpacity={0.35}
            />
          ))}
        </RadarChart>
      </ResponsiveContainer>
    );
  }

  if (kind === "composed" && built.valueKeys.length > 0) {
    const lineKeys = built.valueKeys.slice(1);
    const barKey = built.valueKeys[0];
    return (
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={built.rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-700" />
          <XAxis dataKey={built.dataKeyFirst} tick={{ fontSize: 10 }} />
          <YAxis tick={{ fontSize: 10 }} width={36} />
          <Tooltip />
          <Legend />
          <Bar dataKey={barKey} fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
          {lineKeys.map((k, i) => (
            <Line
              key={k}
              type="monotone"
              dataKey={k}
              stroke={CHART_COLORS[(i + 1) % CHART_COLORS.length]}
              strokeWidth={2}
              dot={{ r: 2 }}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    );
  }

  if (kind === "area") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={built.rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-700" />
          <XAxis dataKey={built.dataKeyFirst} tick={{ fontSize: 10 }} />
          <YAxis tick={{ fontSize: 10 }} width={36} />
          <Tooltip />
          <Legend />
          {built.valueKeys.map((k, i) => (
            <Area
              key={k}
              type="monotone"
              dataKey={k}
              stroke={CHART_COLORS[i % CHART_COLORS.length]}
              fill={CHART_COLORS[i % CHART_COLORS.length]}
              fillOpacity={0.3}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  if (kind === "line") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={built.rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-700" />
          <XAxis dataKey={built.dataKeyFirst} tick={{ fontSize: 10 }} />
          <YAxis tick={{ fontSize: 10 }} width={36} />
          <Tooltip />
          <Legend />
          {built.valueKeys.map((k, i) => (
            <Line
              key={k}
              type="monotone"
              dataKey={k}
              stroke={CHART_COLORS[i % CHART_COLORS.length]}
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  /* bar (default) */
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={built.rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-700" />
        <XAxis dataKey={built.dataKeyFirst} tick={{ fontSize: 10 }} />
        <YAxis tick={{ fontSize: 10 }} width={36} />
        <Tooltip />
        <Legend />
        {built.valueKeys.map((k, i) => (
          <Bar key={k} dataKey={k} fill={CHART_COLORS[i % CHART_COLORS.length]} radius={[4, 4, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
