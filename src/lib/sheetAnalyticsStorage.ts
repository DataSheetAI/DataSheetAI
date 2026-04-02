export const ANALYTICS_STORAGE_KEY = "datasheetai-sheet-analytics-v1";

export type SheetAnalysisEntry = {
  id: string;
  sheetId: string;
  sheetName: string;
  title: string;
  createdAt: number;
  body: string;
};

type Store = { version: 1; items: SheetAnalysisEntry[] };

export function loadSheetAnalytics(): SheetAnalysisEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ANALYTICS_STORAGE_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as Store;
    if (!p?.items || !Array.isArray(p.items)) return [];
    return p.items.filter(
      (x) =>
        x &&
        typeof x.id === "string" &&
        typeof x.sheetId === "string" &&
        typeof x.body === "string"
    );
  } catch {
    return [];
  }
}

export function saveSheetAnalytics(items: SheetAnalysisEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    const store: Store = { version: 1, items };
    localStorage.setItem(ANALYTICS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* quota */
  }
}

export function appendSheetAnalytics(entry: SheetAnalysisEntry): SheetAnalysisEntry[] {
  const items = loadSheetAnalytics();
  items.unshift(entry);
  saveSheetAnalytics(items);
  return items;
}

export function removeSheetAnalytics(id: string): SheetAnalysisEntry[] {
  const items = loadSheetAnalytics().filter((x) => x.id !== id);
  saveSheetAnalytics(items);
  return items;
}
