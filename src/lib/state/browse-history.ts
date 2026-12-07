import type { BrowseHistory, HistorySearch } from "$lib/data/index.js";

// What a logged-out browser looked at, oldest first, kept until the next login adds it to that account.
// Searches keep only the structured filters, never typed text.
const KEY = "browse-history";
const MAX_CHARTS = 200;
const MAX_SEARCHES = 100;

function read(): BrowseHistory {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<BrowseHistory> | null;
    return {
      chart_ids: Array.isArray(raw?.chart_ids) ? raw.chart_ids.filter((id): id is string => typeof id === "string") : [],
      searches: Array.isArray(raw?.searches) ? raw.searches.filter((s): s is HistorySearch => !!s && typeof s === "object") : [],
    };
  } catch {
    return { chart_ids: [], searches: [] };
  }
}

function write(history: BrowseHistory): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(history));
  } catch {
    void 0;
  }
}

export function addChart(chartId: string): void {
  const history = read();
  history.chart_ids = [...history.chart_ids.filter((id) => id !== chartId), chartId].slice(-MAX_CHARTS);
  write(history);
}

export function addSearch(search: HistorySearch): void {
  const history = read();
  const same = JSON.stringify(search);
  history.searches = [...history.searches.filter((s) => JSON.stringify(s) !== same), search].slice(-MAX_SEARCHES);
  write(history);
}

export function storedHistory(): BrowseHistory | null {
  const history = read();
  return history.chart_ids.length || history.searches.length ? history : null;
}

export function clearHistory(): void {
  localStorage.removeItem(KEY);
}
