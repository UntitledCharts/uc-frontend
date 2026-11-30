import { fetchReviewQueue, type ChartParams } from "./api.js";
import { defaultFilters, fieldsFromQuery, fieldsToApiParams, type ChartFilterFields } from "./browse.js";
import { STAFF_PICK_TIERS } from "./types.js";

// queue filters stay for the tab's session so next in queue follows them and skips passed charts
const QUERY_KEY = "unch:staff:queue";
const SKIPPED_KEY = "unch:staff:skipped";
const NEXT_PAGES = 5;

export const queueParams = (fields: ChartFilterFields): ChartParams => ({
  ...fieldsToApiParams(fields),
  ...(fields.staffPick ? { chart_tiers: STAFF_PICK_TIERS } : {}),
});

export function queueQuery(): string {
  try {
    return sessionStorage.getItem(QUERY_KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberQueueQuery(query: string): void {
  try {
    if (query) sessionStorage.setItem(QUERY_KEY, query);
    else sessionStorage.removeItem(QUERY_KEY);
  } catch {
    void 0;
  }
}

function skipped(): string[] {
  try {
    const list: unknown = JSON.parse(sessionStorage.getItem(SKIPPED_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function skip(id: string): void {
  try {
    sessionStorage.setItem(SKIPPED_KEY, JSON.stringify([...new Set([...skipped(), id])]));
  } catch {
    void 0;
  }
}

// the oldest queued chart the reviewer didn't pass over or upload, null when none and false when the queue didn't load
export async function nextInQueue(sessionKey: string, currentId: string, reviewerId: string): Promise<string | null | false> {
  skip(currentId);
  const passed = new Set(skipped());
  const fields = defaultFilters();
  fieldsFromQuery(new URLSearchParams(queueQuery()), fields);
  const params = queueParams(fields);
  for (let page = 0; page < NEXT_PAGES; page++) {
    const result = await fetchReviewQueue(fetch, sessionKey, { ...params, page });
    if (!result) return false;
    const next = result.data.find((chart) => chart.id !== currentId && !passed.has(chart.id) && chart.author !== reviewerId);
    if (next) return next.id;
    if (page + 1 >= result.pageCount) return null;
  }
  return null;
}
