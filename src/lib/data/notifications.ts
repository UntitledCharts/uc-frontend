import { hasMessage, i18n, t } from "$lib/i18n.svelte.js";
import { API_URL, apiFetch, bearer, jsonBody, send, type Paged, type Result } from "./api.js";
import { relativeTime } from "./format.js";
import { levelPath, userPath } from "./paths.js";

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
export const NOTIFICATION_KINDS = ["charts", "comments", "social", "account", "staff"] as const;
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

// a template's words with the values it was filled with marked, so those can show bold; a value can link
export type RichText = { text: string; bold: boolean; href?: string }[];

// an invite or ownership offer the notification can still be answered from, while it's pending
export type NotificationAnswer = ({ kind: "invite"; id: string } | { kind: "offer"; chartId: string }) & { expires: string };

// quote is the moderator notice or a comment, shown in a block of its own; href is where the notification leads
export type RenderedNotification = {
  title: RichText;
  body: RichText | null;
  quote: { label: string; text: string } | null;
  href: string | null;
  answer: NotificationAnswer | null;
};

const plain = (value: string): RichText => [{ text: value, bold: false }];

function rich(key: string, values: Record<string, string | RichText> = {}): RichText {
  return t(key)
    .split(/\{(\w+)\}/)
    .flatMap((part, i): RichText => {
      if (i % 2 === 0) return [{ text: part, bold: false }];
      const value = values[part] ?? `{${part}}`;
      return typeof value === "string" ? [{ text: value, bold: true }] : value;
    })
    .filter((part) => part.text !== "");
}

const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((item): item is string => typeof item === "string") : []);

// an account named in the params, linked to its profile when its id came along
const person = (name: string, id: string): RichText => [{ text: name, bold: true, href: id ? userPath(id) : undefined }];

// up to three names of a grouped notification, newest first, as a list when they're everyone and comma
// separated ahead of "and N others"; the ids line up with them unless someone was renamed in between, then
// the names stay unlinked
function actorList(p: Record<string, unknown>, more: number): RichText {
  const names = texts(p.actors);
  const ids = texts(p.actor_ids);
  const linked = names.length <= ids.length;
  const name = (i: number): RichText => [{ text: names[i], bold: true, href: linked ? userPath(ids[i]) : undefined }];
  if (more) return names.flatMap((_, i): RichText => [...(i ? plain(", ") : []), ...name(i)]);
  let next = 0;
  return new Intl.ListFormat(i18n.locale)
    .formatToParts(names)
    .flatMap((part): RichText => (part.type === "element" ? name(next++) : plain(part.value)));
}

function whileAhead(key: string, at: unknown): RichText {
  const time = Date.parse(text(at));
  return time > Date.now() ? [...plain(" "), ...rich(key, { 1: relativeTime(time) })] : [];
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
  const none = { quote: null, answer: null };
  if (n.template === null) return { title: plain(n.title ?? ""), body: n.content ? plain(n.content) : null, href: null, ...none };
  const base = `notifications.templates.${n.template}`;
  const p = n.params;
  const chart = text(p.chart);
  const chartId = text(p.chart_id);
  const href = chartId ? levelPath(chartId) : null;
  // a template from a newer api than this site
  if (!hasMessage(`${base}.title`)) return { title: rich("notifications.fallback.title"), body: rich("notifications.fallback.body"), href, ...none };
  const title = rich(`${base}.title`);
  switch (n.template) {
    case "account_banned":
      return { title, body: rich(p.deletion ? `${base}.bodyDeletion` : `${base}.body`), href: null, ...none };
    // a deleted chart can't be opened, not even by its owner
    case "chart_deleted":
      return { title, body: rich(`${base}.body`, { chart }), href: null, ...none };
    case "chart_visibility": {
      const notice = text(p.notice);
      return {
        title,
        body: rich(`${base}.body`, { chart, status: label(STATUS_KEYS, text(p.status)) }),
        quote: notice ? { label: t("visibility.notice"), text: notice } : null,
        href,
        answer: null,
      };
    }
    case "comment_deleted": {
      const comment = text(p.comment);
      return {
        title,
        body: rich(chart ? `${base}.body` : `${base}.bodyNoChart`, { chart }),
        quote: comment ? { label: t("notifications.deletedComment"), text: comment } : null,
        href,
        answer: null,
      };
    }
    case "chart_metadata": {
      const fields = (Array.isArray(p.fields) ? p.fields : []).map((f) => label(FIELD_KEYS, text(f)));
      return { title, body: rich(`${base}.body`, { chart, fields: new Intl.ListFormat(i18n.locale).format(fields) }), href, ...none };
    }
    // the chart stays closed to them until they accept, the dashboard lists the invite
    case "collaboration_invite": {
      const id = text(p.invite_id);
      const answer: NotificationAnswer | null = id ? { kind: "invite", id, expires: text(p.expires_at) } : null;
      return { title, body: rich(`${base}.body`, { chart, inviter: text(p.inviter) }), href: "/dashboard", quote: null, answer };
    }
    case "collaboration_accepted":
      return { title, body: rich(`${base}.body`, { chart, collaborator: person(text(p.collaborator), text(p.collaborator_id)) }), href, ...none };
    case "collaboration_permissions": {
      const granted = texts(p.permissions).map((permission) => t(`social.permissions.${permission}`));
      return { title, body: rich(`${base}.body`, { chart, permissions: new Intl.ListFormat(i18n.locale).format(granted) }), href, ...none };
    }
    case "ownership_offer": {
      const answer: NotificationAnswer | null = chartId ? { kind: "offer", chartId, expires: text(p.expires_at) } : null;
      return { title, body: rich(`${base}.body`, { chart, owner: person(text(p.owner), text(p.owner_id)) }), href, quote: null, answer };
    }
    case "ownership_accepted":
    case "followed_published":
      return { title, body: rich(`${base}.body`, { chart, owner: person(text(p.owner), text(p.owner_id)) }), href, ...none };
    case "followed_scheduled": {
      const body = [...rich(`${base}.body`, { chart, owner: person(text(p.owner), text(p.owner_id)) }), ...whileAhead(`${base}.when`, p.publish_at)];
      return { title, body, href, ...none };
    }
    // "A, B and 3 others", the names newest first; comments also show the newest one
    case "chart_comment":
    case "comment_reply":
    case "new_follower": {
      const more = Math.max(texts(p.actor_ids).length - texts(p.actors).length, 0);
      const variant = more === 0 ? "body" : more === 1 ? "bodyOneMore" : "bodyMore";
      const body = rich(`${base}.${variant}`, { chart, actors: actorList(p, more), more: String(more) });
      const comment = text(p.comment);
      const first = texts(p.actor_ids)[0];
      return {
        title,
        body,
        quote: n.template !== "new_follower" && comment ? { label: t(`${base}.latest`), text: comment } : null,
        href: n.template === "new_follower" ? (first ? userPath(first) : null) : href,
        answer: null,
      };
    }
    case "report_sent":
    case "report_dismissed":
    case "report_resolved": {
      const target = REPORT_TARGETS.includes(text(p.target)) ? text(p.target) : "chart";
      return { title, body: rich(`${base}.${target}`, { chart }), href, ...none };
    }
    default:
      return { title, body: rich(`${base}.body`, { chart }), href, ...none };
  }
}
