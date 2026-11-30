// Where things live on this site. Written here once so a link is never built by hand.

export const levelPath = (chartId: string) => `/levels/UnCh-${chartId}`;

export const userPath = (handle: number | string) => `/users/${handle}`;

// a replay is named for the chart it was played on and the score's id
export const replayPath = (replayName: string) => `/replays/${replayName}`;

export const editPath = (chartId: string) => `/dashboard/edit/UnCh-${chartId}`;

export const staffChartPath = (chartId: string) => `/staff/charts/${chartId}`;

export const staffUserPath = (account: string | number) => `/staff/users/${encodeURIComponent(String(account))}`;

const SITE = "https://site.invalid";

// a path on this site to go to next, anything else could leave it; browsers read /\host as //host
export function safePath(raw: string | null | undefined, fallback: string): string {
  if (!raw?.startsWith("/")) return fallback;
  try {
    const url = new URL(raw, SITE);
    // a path starting // is another host again when it's used
    if (url.origin !== SITE || url.pathname.startsWith("//")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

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

// the login page, coming back to `url` once logged in; on the login page itself its own next stays
export function loginPath(url: URL): string {
  if (url.pathname === "/login") return `${url.pathname}${url.search}`;
  return `/login?next=${encodeURIComponent(`${url.pathname}${url.search}${url.hash}`)}`;
}
