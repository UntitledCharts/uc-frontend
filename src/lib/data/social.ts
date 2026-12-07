import {
  API_URL,
  apiFetch,
  auth,
  bearer,
  getJson,
  getList,
  jsonBody,
  mapAccount,
  mapSummary,
  rawList,
  readError,
  send,
  type Failure,
  type Paged,
  type Result,
} from "./api.js";
import { t } from "$lib/i18n.svelte.js";
import { statusMessage } from "$lib/errors.js";
import {
  CHART_PERMISSIONS,
  type Account,
  type ChartPermission,
  type Collaborator,
  type CollaboratorInvite,
  type FollowEntry,
  type OwnershipOffer,
} from "./types.js";

type Fetch = typeof fetch;
type Raw = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v : "");

const permissions = (v: unknown): ChartPermission[] =>
  Array.isArray(v) ? CHART_PERMISSIONS.filter((permission) => v.includes(permission)) : [];

function withBody(sessionKey: string, method: string, body: unknown): RequestInit {
  const json = jsonBody(body);
  return { method, headers: { ...json.headers, ...bearer(sessionKey) }, body: json.body };
}

function paged<T>(json: Raw | null, map: (r: Raw) => T): Paged<T> | null {
  if (!json) return null;
  return { data: rawList(json.items).map(map), pageCount: Math.max(1, typeof json.page_count === "number" ? json.page_count : 1) };
}

const account = (id: string) => `${API_URL}/v1/accounts/${encodeURIComponent(id)}`;

// the bell starts on for a new follow
export const followAccount = (sessionKey: string, accountId: string): Promise<Result> =>
  send(`${account(accountId)}/follow`, withBody(sessionKey, "PUT", { notify: true }));

// only changes the bell of an existing follow, never follows
export const setFollowBell = (sessionKey: string, accountId: string, notify: boolean): Promise<Result> =>
  send(`${account(accountId)}/follow`, withBody(sessionKey, "PATCH", { notify }));

export const unfollowAccount = (sessionKey: string, accountId: string): Promise<Result> =>
  send(`${account(accountId)}/follow`, { method: "DELETE", headers: bearer(sessionKey) });

export const blockAccount = (sessionKey: string, accountId: string): Promise<Result> =>
  send(`${account(accountId)}/block`, { method: "PUT", headers: bearer(sessionKey) });

export const unblockAccount = (sessionKey: string, accountId: string): Promise<Result> =>
  send(`${account(accountId)}/block`, { method: "DELETE", headers: bearer(sessionKey) });

const mapFollow = (r: Raw): FollowEntry => ({
  account: mapAccount(r.account as Raw),
  created_at: str(r.created_at),
  notify: typeof r.notify === "boolean" ? r.notify : null,
});

// newest first; the bell state only comes back on the viewer's own lists
export async function fetchFollows(
  fetchFn: Fetch,
  accountId: string,
  list: "followers" | "following",
  page: number,
  sessionKey?: string | null,
): Promise<Paged<FollowEntry> | null> {
  return paged(await getJson(fetchFn, `${account(accountId)}/${list}?page=${page}`, auth(sessionKey)), mapFollow);
}

export async function fetchBlocks(fetchFn: Fetch, sessionKey: string, page: number): Promise<Paged<FollowEntry> | null> {
  return paged(await getJson(fetchFn, `${API_URL}/v1/me/blocks?page=${page}`, auth(sessionKey)), mapFollow);
}

// an account by its handle, null when there's none
export async function findAccount(fetchFn: Fetch, handle: string): Promise<Account | null> {
  if (!/^\d+$/.test(handle)) return null;
  const json = await getJson(fetchFn, `${API_URL}/v1/accounts/by-handle/${handle}`);
  return json && typeof json.id === "string" ? mapAccount(json) : null;
}

const chart = (id: string) => `${API_URL}/v1/charts/${id}`;

// which of the chart's notifications the viewer gets, by template
export async function fetchChartNotifications(fetchFn: Fetch, sessionKey: string, chartId: string): Promise<Record<string, boolean> | null> {
  const json = await getJson(fetchFn, `${chart(chartId)}/notification-settings`, auth(sessionKey));
  const notifications = json?.notifications;
  if (!notifications || typeof notifications !== "object") return null;
  return Object.fromEntries(
    Object.entries(notifications as Raw).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean"),
  );
}

export const updateChartNotifications = (sessionKey: string, chartId: string, notifications: Record<string, boolean>): Promise<Result> =>
  send(`${chart(chartId)}/notification-settings`, withBody(sessionKey, "PATCH", { notifications }));

const mapInvite = (r: Raw): CollaboratorInvite => ({
  id: str(r.id),
  chart_id: str(r.chart_id),
  chart_title: str(r.chart_title),
  account_id: str(r.account_id),
  permissions: permissions(r.permissions),
  inviter: r.inviter ? mapSummary(r.inviter as Raw) : null,
  jacket: str(r.jacket),
  created_at: str(r.created_at),
  expires_at: str(r.expires_at),
});

const mapOffer = (r: Raw): OwnershipOffer => ({
  chart_id: str(r.chart_id),
  chart_title: str(r.chart_title),
  jacket: str(r.jacket),
  owner: mapSummary((r.owner ?? {}) as Raw),
  account_id: str(r.account_id),
  created_at: str(r.created_at),
  expires_at: str(r.expires_at),
});

// pending invites only come back for collaborators who may manage the others
export type CollaboratorList = { collaborators: Collaborator[]; invites: CollaboratorInvite[] };

export async function fetchCollaborators(fetchFn: Fetch, sessionKey: string, chartId: string): Promise<CollaboratorList | null> {
  const json = await getJson(fetchFn, `${chart(chartId)}/collaborators`, auth(sessionKey));
  if (!json) return null;
  return {
    collaborators: rawList(json.collaborators).map((c) => ({
      account: mapSummary((c.account ?? {}) as Raw),
      permissions: permissions(c.permissions),
      added_at: str(c.added_at),
    })),
    invites: rawList(json.invites).map(mapInvite),
  };
}

// asking again replaces the earlier invite with these permissions
export const inviteCollaborator = (sessionKey: string, chartId: string, accountId: string, granted: ChartPermission[]): Promise<Result> =>
  send(`${chart(chartId)}/collaborators`, withBody(sessionKey, "POST", { account_id: accountId, permissions: granted }));

export const setCollaboratorPermissions = (sessionKey: string, chartId: string, accountId: string, granted: ChartPermission[]): Promise<Result> =>
  send(`${chart(chartId)}/collaborators/${encodeURIComponent(accountId)}`, withBody(sessionKey, "PATCH", { permissions: granted }));

// removes a collaborator or cancels their invite; with the caller's own id it leaves the chart
export const removeCollaborator = (sessionKey: string, chartId: string, accountId: string): Promise<Result> =>
  send(`${chart(chartId)}/collaborators/${encodeURIComponent(accountId)}`, { method: "DELETE", headers: bearer(sessionKey) });

// still pending, newest first
export async function fetchMyInvites(fetchFn: Fetch, sessionKey: string): Promise<CollaboratorInvite[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/me/collaboration-invites`, auth(sessionKey));
  return list && list.map(mapInvite);
}

export const answerInvite = (sessionKey: string, inviteId: string, accept: boolean): Promise<Result> =>
  send(`${API_URL}/v1/me/collaboration-invites/${encodeURIComponent(inviteId)}/${accept ? "accept" : "decline"}`, {
    method: "POST",
    headers: bearer(sessionKey),
  });

export async function fetchMyOffers(fetchFn: Fetch, sessionKey: string): Promise<OwnershipOffer[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/me/ownership-offers`, auth(sessionKey));
  return list && list.map(mapOffer);
}

export const answerOffer = (sessionKey: string, chartId: string, accept: boolean): Promise<Result> =>
  send(`${API_URL}/v1/me/ownership-offers/${chartId}/${accept ? "accept" : "decline"}`, { method: "POST", headers: bearer(sessionKey) });

// the chart's pending offer, null when there's none, undefined when it couldn't be read
export async function fetchTransfer(fetchFn: Fetch, sessionKey: string, chartId: string): Promise<OwnershipOffer | null | undefined> {
  try {
    const res = await apiFetch(fetchFn, `${chart(chartId)}/transfer`, auth(sessionKey));
    if (res.status === 404) return null;
    return res.ok ? mapOffer(await res.json()) : undefined;
  } catch {
    return undefined;
  }
}

export async function offerTransfer(sessionKey: string, chartId: string, accountId: string): Promise<{ ok: true; offer: OwnershipOffer } | Failure> {
  try {
    const res = await apiFetch(fetch, `${chart(chartId)}/transfer`, withBody(sessionKey, "POST", { account_id: accountId }));
    if (!res.ok) return await readError(res);
    return { ok: true, offer: mapOffer(await res.json()) };
  } catch {
    return { ok: false, error: statusMessage(0), code: null };
  }
}

export const cancelTransfer = (sessionKey: string, chartId: string): Promise<Result> =>
  send(`${chart(chartId)}/transfer`, { method: "DELETE", headers: bearer(sessionKey) });

export type ActivityEvent =
  | { type: "preview" | "dwell"; chart_id: string; seconds: number }
  | { type: "open_in_sonolus"; chart_id: string }
  | { type: "tag_click"; tag: string };

// keepalive lets a report sent while the page closes still arrive
export function reportActivity(sessionKey: string, events: ActivityEvent[], keepalive = false): Promise<Result> {
  return send(`${API_URL}/v1/me/activity`, { ...withBody(sessionKey, "POST", { events }), keepalive });
}

export type HistorySearch = {
  tag_query?: string;
  min_rating?: number;
  max_rating?: number;
  difficulty?: string;
  chart_tiers?: string;
};
export type BrowseHistory = { chart_ids: string[]; searches: HistorySearch[] };

export const mergeHistory = (sessionKey: string, history: BrowseHistory): Promise<Result> =>
  send(`${API_URL}/v1/me/interests/merge`, withBody(sessionKey, "POST", history));

// codes these routes answer with that the page can't rule out first, the rest keep the generic wording
const FAILURES: Record<string, string> = {
  "error.account.not_found": "social.errors.accountNotFound",
  "error.follow.blocked": "social.errors.followBlocked",
  "error.follow.not_following": "social.errors.notFollowing",
  "error.comment.blocked": "social.errors.commentBlocked",
  "error.comment.not_found": "social.errors.commentGone",
  "error.collaboration.account_banned": "social.errors.accountBanned",
  "error.collaboration.already_member": "social.errors.alreadyMember",
  "error.collaboration.cannot_grant": "social.errors.cannotGrant",
  "error.collaboration.cannot_manage_manager": "social.errors.cannotManageManager",
  "error.collaboration.invite_not_found": "social.errors.inviteGone",
  "error.collaboration.invites_disabled": "social.errors.invitesDisabled",
  "error.collaboration.not_member": "social.errors.notMember",
  "error.collaboration.owner": "social.errors.isOwner",
  "error.ownership.blocked": "social.errors.transferBlocked",
  "error.ownership.not_collaborator": "social.errors.notCollaborator",
  "error.ownership.not_owner": "social.errors.notOwner",
  "error.ownership.offer_not_found": "social.errors.offerGone",
};

export function socialFailure(res: Failure): string {
  const limit = res.params?.limit;
  if (res.code === "error.follow.limit") return t("social.errors.followLimit", [String(limit ?? "")]);
  if (res.code === "error.block.limit") return t("social.errors.blockLimit", [String(limit ?? "")]);
  if (res.code === "error.collaboration.limit") return t("social.errors.collaboratorLimit", [String(limit ?? "")]);
  const key = res.code ? FAILURES[res.code] : undefined;
  return key ? t(key) : res.error;
}
