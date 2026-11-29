// Where things live on this site. Written here once so a link is never built by hand.

export const levelPath = (chartId: string) => `/levels/UnCh-${chartId}`;

export const userPath = (handle: number | string) => `/users/${handle}`;

// a replay is named for the chart it was played on and the score's id
export const replayPath = (replayName: string) => `/replays/${replayName}`;

export const editPath = (chartId: string) => `/dashboard/edit/UnCh-${chartId}`;

export const staffChartPath = (chartId: string) => `/staff/charts/${chartId}`;

export const staffUserPath = (account: string | number) => `/staff/users/${encodeURIComponent(String(account))}`;

// the handle or account id in a pasted handle, id or profile link, null without one
export function accountRefIn(text: string): string | null {
  const value = text.trim();
  const linked = value.match(/\/users\/([^/?#\s]+)/)?.[1];
  if (linked) {
    try {
      return decodeURIComponent(linked);
    } catch {
      return null;
    }
  }
  return /^[A-Za-z0-9_-]+$/.test(value) ? value : null;
}

// the chart id in a pasted id, UnCh-<id>, level page or sonolus link, null without one
export function chartIdIn(text: string): string | null {
  return text.trim().match(/(?<![A-Za-z0-9])(?:unch-)?([A-Za-z0-9]{32})(?![A-Za-z0-9])/i)?.[1] ?? null;
}

// chart and user text may carry :emoji: codes; this is the text without them, for titles and links
export const plainText = (text: string) => text.replace(/:[a-zA-Z0-9_]+:/g, "").trim();
