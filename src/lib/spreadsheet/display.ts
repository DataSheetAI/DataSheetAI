import type { CellModel, NumFormat } from "./types";

function clampDecimals(n: number | undefined): number {
  if (n === undefined || !Number.isFinite(n)) return 2;
  return Math.max(0, Math.min(12, Math.floor(n)));
}

export function formatDisplayedValue(model: CellModel | undefined, computed: unknown): string {
  if (!model) return "";
  const raw = model.raw ?? "";
  if (raw.startsWith("=")) {
    if (computed === undefined || computed === null) return "";
    if (typeof computed === "boolean") return computed ? "TRUE" : "FALSE";
    if (typeof computed === "string") return computed;
    if (typeof computed === "number" && Number.isNaN(computed)) return "#NUM!";
    if (typeof computed === "number" && !Number.isFinite(computed)) {
      return computed > 0 ? "∞" : computed < 0 ? "-∞" : "";
    }
    return formatNumberLike(computed as number, model.style?.format, model.style?.decimals);
  }
  return raw;
}

export function formatNumberLike(n: number, fmt: NumFormat | undefined, decimals?: number): string {
  const dec = clampDecimals(decimals);
  const f = fmt ?? "general";
  if (f === "currency") {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(n);
  }
  if (f === "percent") {
    return new Intl.NumberFormat(undefined, {
      style: "percent",
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    }).format(n);
  }
  if (f === "scientific") {
    return n.toExponential(Math.min(6, dec));
  }
  if (f === "date") {
    const ms = (n - 25569) * 86400 * 1000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return String(n);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }
  if (f === "number" || f === "general") {
    return new Intl.NumberFormat(undefined, {
      minimumFractionDigits: f === "number" ? dec : 0,
      maximumFractionDigits: dec,
    }).format(n);
  }
  return String(n);
}
