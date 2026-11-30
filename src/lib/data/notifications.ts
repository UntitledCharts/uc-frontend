import { hasMessage, i18n, t } from "$lib/i18n.svelte.js";
import { API_URL, apiFetch, bearer, jsonBody, send, type Paged, type Result } from "./api.js";
import { relativeTime } from "./format.js";

export const SEVERITIES = ["critical", "important", "moderate", "informational"] as const;
export type Severity = (typeof SEVERITIES)[number];

// a template the site words itself from params, or a staff message in title and content when template is null
export type UserNotification = {
  id: number;
  template: string | null;
  params: Record<string, unknown>;
  severity: Severity;
  title: string | null;
  content: string | null;
  is_read: boolean;
  created_at: string;
};

export type NotificationPage = Paged<UserNotification> & { unread: number; unreadCritical: number };

// staff is their own messages, the rest group the templates; no filter means everything
export const NOTIFICATION_KINDS = ["charts", "comments", "account", "staff"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];
export type NotificationFilter = { kind: NotificationKind | null; severity: Severity | null; unread: boolean };

function filterQuery(filter: NotificationFilter): string {
  const query = new URLSearchParams();
  if (filter.kind) query.set("kind", filter.kind);
  if (filter.severity) query.set("severity", filter.severity);
  if (filter.unread) query.set("only_unread", "true");
  return query.toString();
}

type Raw = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === "string" ? v : "");

function mapNotification(r: Raw): UserNotification {
  return {
    id: typeof r.id === "number" ? r.id : 0,
    template: text(r.template) || null,
    params: r.params && typeof r.params === "object" ? (r.params as Record<string, unknown>) : {},
    severity: SEVERITIES.find((s) => s === r.severity) ?? "moderate",
    title: text(r.title) || null,
    content: text(r.content) || null,
    is_read: !!r.is_read,
    created_at: text(r.created_at),
  };
}

// newest first, the api takes up to 100 a page
export async function fetchNotifications(
  fetchFn: typeof fetch,
  sessionKey: string,
  page: number,
  limit: number,
  filter: NotificationFilter,
): Promise<NotificationPage | null> {
  try {
    const query = filterQuery(filter);
    const url = `${API_URL}/v1/me/notifications?page=${page}&limit=${limit}${query ? `&${query}` : ""}`;
    const res = await apiFetch(fetchFn, url, { headers: bearer(sessionKey) });
    if (!res.ok) return null;
    const json = (await res.json()) as Raw;
    const items = Array.isArray(json.items) ? (json.items as Raw[]) : [];
    return {
      data: items.map(mapNotification),
      pageCount: Math.max(1, typeof json.page_count === "number" ? json.page_count : 1),
      unread: typeof json.unread_count === "number" ? json.unread_count : 0,
      unreadCritical: typeof json.unread_critical === "number" ? json.unread_critical : 0,
    };
  } catch {
    return null;
  }
}

// all unread ones the filter shows in one list, at most 1000, for paging after they're marked read
export async function fetchUnreadNotifications(
  fetchFn: typeof fetch,
  sessionKey: string,
  filter: NotificationFilter,
): Promise<UserNotification[] | null> {
  const all: UserNotification[] = [];
  for (let page = 0; page < 10; page++) {
    const result = await fetchNotifications(fetchFn, sessionKey, page, 100, { ...filter, unread: true });
    if (!result) return null;
    all.push(...result.data);
    if (result.data.length < 100) break;
  }
  return all;
}

// every page of the list the same filter shows
// only the notifications a list showed are read, nothing is sent when they all already are
export function markNotificationsRead(sessionKey: string, shown: UserNotification[]): Promise<Result> {
  const ids = shown.filter((notification) => !notification.is_read).map((notification) => notification.id);
  if (!ids.length) return Promise.resolve({ ok: true });
  const json = jsonBody({ ids });
  return send(`${API_URL}/v1/me/notifications/read`, {
    method: "POST",
    headers: { ...json.headers, ...bearer(sessionKey) },
    body: json.body,
  });
}

export const deleteNotification = (sessionKey: string, id: number): Promise<Result> =>
  send(`${API_URL}/v1/me/notifications/${id}`, { method: "DELETE", headers: bearer(sessionKey) });

// a template's words with the values it was filled with marked, so those can show bold
export type RichText = { text: string; bold: boolean }[];

// the moderator notice or the deleted comment, shown in a block of its own
export type RenderedNotification = {
  title: RichText;
  body: RichText | null;
  quote: { label: string; text: string } | null;
  chartId: string | null;
};

const plain = (value: string): RichText => [{ text: value, bold: false }];

function rich(key: string, values: Record<string, string> = {}): RichText {
  return t(key)
    .split(/\{(\w+)\}/)
    .map((part, i) => (i % 2 ? { text: values[part] ?? `{${part}}`, bold: true } : { text: part, bold: false }))
    .filter((part) => part.text !== "");
}

const STATUS_KEYS: Record<string, string> = { PUBLIC: "generic.public", UNLISTED: "generic.unlisted", PRIVATE: "generic.private" };
const FIELD_KEYS: Record<string, string> = {
  title: "generic.title",
  artists: "generic.artists",
  charter: "generic.charter",
  rating: "generic.rating",
  difficulty: "generic.difficulty",
  tags: "generic.tags",
  custom_tags: "generic.customTags",
  description: "generic.description",
};

const REPORT_TARGETS = ["chart", "comment", "replay"];

const label = (keys: Record<string, string>, value: string) => (keys[value] ? t(keys[value]) : value);

export function renderNotification(n: UserNotification): RenderedNotification {
  if (n.template === null) return { title: plain(n.title ?? ""), body: n.content ? plain(n.content) : null, quote: null, chartId: null };
  const base = `notifications.templates.${n.template}`;
  const p = n.params;
  const chart = text(p.chart);
  const chartId = text(p.chart_id) || null;
  // a template from a newer api than this site
  if (!hasMessage(`${base}.title`)) return { title: rich("notifications.fallback.title"), body: rich("notifications.fallback.body"), quote: null, chartId };
  const title = rich(`${base}.title`);
  switch (n.template) {
    case "account_banned":
      return { title, body: rich(p.deletion ? `${base}.bodyDeletion` : `${base}.body`), quote: null, chartId: null };
    // a deleted chart can't be opened, not even by its owner
    case "chart_deleted":
      return { title, body: rich(`${base}.body`, { chart }), quote: null, chartId: null };
    case "chart_visibility": {
      const notice = text(p.notice);
      return {
        title,
        body: rich(`${base}.body`, { chart, status: label(STATUS_KEYS, text(p.status)) }),
        quote: notice ? { label: t("visibility.notice"), text: notice } : null,
        chartId,
      };
    }
    case "comment_deleted": {
      const comment = text(p.comment);
      return {
        title,
        body: rich(chart ? `${base}.body` : `${base}.bodyNoChart`, { chart }),
        quote: comment ? { label: t("notifications.deletedComment"), text: comment } : null,
        chartId,
      };
    }
    case "chart_metadata": {
      const fields = (Array.isArray(p.fields) ? p.fields : []).map((f) => label(FIELD_KEYS, text(f)));
      return { title, body: rich(`${base}.body`, { chart, fields: new Intl.ListFormat(i18n.locale).format(fields) }), quote: null, chartId };
    }
    // the expiry only while it's ahead, an expired invite just says who invited
    case "collaboration_invite": {
      const body = rich(`${base}.body`, { chart, inviter: text(p.inviter) });
      const expires = Date.parse(text(p.expires_at));
      if (expires > Date.now()) body.push(...plain(" "), ...rich(`${base}.expires`, { 1: relativeTime(expires) }));
      return { title, body, quote: null, chartId };
    }
    case "report_sent":
    case "report_dismissed":
    case "report_resolved": {
      const target = REPORT_TARGETS.includes(text(p.target)) ? text(p.target) : "chart";
      return { title, body: rich(`${base}.${target}`, { chart }), quote: null, chartId };
    }
    default:
      return { title, body: rich(`${base}.body`, { chart }), quote: null, chartId };
  }
}
