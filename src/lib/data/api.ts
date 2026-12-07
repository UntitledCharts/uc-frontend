import type {
  Account,
  AccountSettings,
  AccountBadge,
  AccountComment,
  AccountRecord,
  BadgeInfo,
  ElevatedAccount,
  PermissionGrant,
  PermissionInfo,
  StaffAction,
  Chart,
  ChartDetails,
  ChartFiles,
  ChartSpotlight,
  ConnectionInfo,
  NominatedChart,
  Provider,
  Report,
  ReportReasons,
  ReportStatus,
  ReportTarget,
  AccountSummary,
  CommentQuote,
  ProfileViewer,
  ChartRevision,
  ChartViewer,
  ChartVisibilityChange,
  Comment,
  Difficulty,
  ImageUrls,
  OfficialTag,
  ScoreEntry,
  Trends,
  LeaderboardType,
} from "./types.js";

import {
  ADMIN_BADGE_PERMISSIONS,
  DIFFICULTIES,
  PROVIDERS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  RESOURCE_KINDS,
  STAFF_PERMISSIONS,
  REVISION_CHANGES,
  type Resource,
  type ResourceKind,
  type RevisionChange,
} from "./types.js";
import { API_URL } from "$lib/config.js";
import { statusMessage } from "$lib/errors.js";

export { API_URL };

type Fetch = typeof fetch;

type Raw = Record<string, unknown>;

export type Failure = { ok: false; error: string; code: string | null; params?: Record<string, unknown> };

export type Result = { ok: true } | Failure;


function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}
function num(v: unknown, fallback = 0): number {
  return typeof v === "number" ? v : fallback;
}
function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((item): item is string => typeof item === "string") : [];
}
export const rawList = (v: unknown): Raw[] => (Array.isArray(v) ? (v as Raw[]) : []);
export const mapSummary = (a: Raw): AccountSummary => ({ id: str(a.id), handle: num(a.handle), username: str(a.username, "Unknown") });
function difficulty(v: unknown): Difficulty | null {
  return (DIFFICULTIES as readonly unknown[]).includes(v) ? (v as Difficulty) : null;
}

export function bearer(key: string): Record<string, string> {
  return { Authorization: `Bearer ${key}` };
}

let unauthorized: ((key: string) => void) | null = null;

export function onUnauthorized(handler: (key: string) => void): void {
  unauthorized = handler;
}

function sentKey(init?: RequestInit): string | null {
  const header = new Headers(init?.headers).get("Authorization");
  return header?.startsWith("Bearer ") ? header.slice(7) : null;
}

// a 401 means the session sent along stopped working: the session state hears about it, and reads are
// tried again without it so public pages still load
export async function apiFetch(fetchFn: Fetch, url: string, init?: RequestInit): Promise<Response> {
  const res = await fetchFn(url, init);
  const key = res.status === 401 ? sentKey(init) : null;
  if (!key) return res;
  unauthorized?.(key);
  if ((init?.method ?? "GET").toUpperCase() !== "GET") return res;
  const headers = new Headers(init?.headers);
  headers.delete("Authorization");
  return fetchFn(url, { ...init, headers });
}

// Failures come back as {"error": "error.x.y", "params": {...}}. The message is the generic one for the status;
// callers that expect a code word it themselves from `code` and `params`.
export async function readError(res: Response): Promise<Failure> {
  const body = (await res.json().catch(() => null)) as { error?: unknown; params?: Raw } | null;
  const code = typeof body?.error === "string" ? body.error : null;
  if (!code) return { ok: false, error: statusMessage(res.status), code: null };
  return { ok: false, error: statusMessage(res.status), code, params: body?.params ?? {} };
}

export async function send(url: string, init: RequestInit): Promise<Result> {
  try {
    const res = await apiFetch(fetch, url, init);
    return res.ok ? { ok: true } : await readError(res);
  } catch {
    return { ok: false, error: statusMessage(0), code: null };
  }
}

export const auth = (sessionKey?: string | null): RequestInit | undefined =>
  sessionKey ? { headers: bearer(sessionKey) } : undefined;

export function jsonBody(body: unknown): { headers: Record<string, string>; body: string } {
  return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export async function getJson(
  fetchFn: Fetch,
  url: string,
  init?: RequestInit,
): Promise<Raw | null> {
  try {
    const res = await apiFetch(fetchFn, url, init);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getList(fetchFn: Fetch, url: string, init?: RequestInit): Promise<Raw[] | null> {
  try {
    const res = await apiFetch(fetchFn, url, init);
    if (!res.ok) return null;
    const json = await res.json();
    return Array.isArray(json) ? json : null;
  } catch {
    return null;
  }
}

export function query(params: Record<string, string | number | boolean | string[] | undefined>): string {
  const qs = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) qs.append(name, String(item));
  }
  return qs.toString();
}

function fileUrl(files: Raw, name: keyof ChartFiles): string | null {
  const file = files[name] as Raw | null | undefined;
  return file && typeof file.url === "string" ? file.url : null;
}

function mapFiles(files: Raw): ChartFiles {
  return {
    jacket: fileUrl(files, "jacket"),
    music: fileUrl(files, "music"),
    chart: fileUrl(files, "chart"),
    preview: fileUrl(files, "preview"),
    background: fileUrl(files, "background"),
    background_v1: fileUrl(files, "background_v1"),
    background_v3: fileUrl(files, "background_v3"),
  };
}

export function mapChart(r: Raw): Chart {
  const created = str(r.created_at);
  const owner = (r.owner ?? {}) as Raw;
  return {
    id: str(r.id),
    rating: num(r.rating),
    author: str(owner.id),
    author_handle: num(owner.handle),
    author_username: str(owner.username, "Unknown"),
    credited: rawList(r.credited).map(mapSummary),
    chart_permissions: Array.isArray(r.chart_permissions) ? strings(r.chart_permissions) : null,
    chart_design: str(r.charter) || str(owner.username),
    title: str(r.title),
    artists: str(r.artists),
    tags: strings(r.tags),
    custom_tags: strings(r.custom_tags),
    difficulty: difficulty(r.difficulty),
    description: typeof r.description === "string" ? r.description : null,
    chart_tier: num(r.chart_tier),
    revision: num(r.revision, 1),
    status: (str(r.status, "PUBLIC") as Chart["status"]) || "PUBLIC",
    like_count: num(r.like_count),
    comment_count: num(r.comment_count),
    created_at: created,
    published_at: str(r.published_at) || created,
    updated_at: str(r.updated_at) || created,
    files: mapFiles((r.files ?? {}) as Raw),
    scheduled_publish: str(r.scheduled_publish) || null,
    deleted_at: str(r.deleted_at) || null,
  };
}

function mapViewer(v: Raw = {}): ChartViewer {
  const list = (value: unknown) => (Array.isArray(value) ? (value as string[]) : []);
  return {
    is_owner: !!v.is_owner,
    chart_permissions: list(v.chart_permissions),
    staff_permissions: list(v.staff_permissions),
  };
}

function mapImage(v: unknown): ImageUrls | null {
  const image = v as Raw | null | undefined;
  return image && typeof image.url === "string" && typeof image.webp_url === "string"
    ? { url: image.url, webp_url: image.webp_url }
    : null;
}

function mapBadges(v: unknown): AccountBadge[] {
  if (!Array.isArray(v)) return [];
  return (v as Raw[])
    .filter((b) => typeof b.badge === "string" && typeof b.image === "string")
    .map((b) => ({
      badge: str(b.badge),
      level: num(b.level, 1),
      image: str(b.image),
      name_key: str(b.name_key) || `badges.${str(b.badge)}.name`,
      description_key: str(b.description_key) || `badges.${str(b.badge)}.description`,
    }));
}

export function mapAccount(a: Raw = {}): Account {
  const permissions = Array.isArray(a.permissions) ? (a.permissions as string[]) : [];
  return {
    sonolus_id: str(a.id),
    sonolus_handle: num(a.handle),
    sonolus_username: str(a.username, "Unknown"),
    avatar: mapImage(a.avatar),
    banner: mapImage(a.banner),
    description: typeof a.description === "string" ? a.description : null,
    permissions,
    mod: permissions.some((p) => STAFF_PERMISSIONS.includes(p)),
    admin: permissions.some((p) => ADMIN_BADGE_PERMISSIONS.includes(p)),
    banned: !!a.banned,
    badges: mapBadges(a.badges),
    pending_deletion: !!a.pending_deletion,
    created_at: str(a.created_at) || null,
    followers: num(a.followers),
    following: num(a.following),
  };
}

// null for a malformed list so the cached copy is kept
export function mapOfficialTags(json: unknown): OfficialTag[] | null {
  if (!Array.isArray(json)) return null;
  return (json as Raw[])
    .filter((tag) => typeof tag.tag === "string")
    .map((tag) => ({
      tag: str(tag.tag),
      name_key: str(tag.name_key),
      description_key: str(tag.description_key),
      manual: tag.manual !== false,
      warning: !!tag.warning,
      exclusive_with: strings(tag.exclusive_with),
    }));
}

export type ChartParams = Record<string, string | number | boolean | string[] | undefined>;

function mapPage(json: Raw | null): { data: Chart[]; pageCount: number } {
  if (!json) return { data: [], pageCount: 1 };
  const data = Array.isArray(json.items) ? (json.items as Raw[]).map(mapChart) : [];
  return { data, pageCount: Math.max(1, num(json.page_count, 1)) };
}

export async function fetchCharts(
  fetchFn: Fetch,
  params: ChartParams,
  sessionKey?: string | null,
): Promise<{ data: Chart[]; pageCount: number }> {
  return mapPage(await getJson(fetchFn, `${API_URL}/v1/charts?${query(params)}`, auth(sessionKey)));
}

// The charts API always pages by 10. Grids want 12 (fills 2, 3 or 4 columns), so this reads `count`
// charts starting at `offset` from whichever API pages cover them.
const API_PAGE = 10;
export async function fetchChartsWindow(
  fetchFn: Fetch,
  params: ChartParams,
  offset: number,
  count: number,
  sessionKey?: string | null,
): Promise<{ data: Chart[]; total: number }> {
  const first = Math.floor(offset / API_PAGE);
  const last = Math.floor((offset + count - 1) / API_PAGE);
  const pages = await Promise.all(
    Array.from({ length: last - first + 1 }, (_, i) =>
      fetchCharts(fetchFn, { ...params, page: first + i }, sessionKey),
    ),
  );
  // random sorts can repeat a chart across two pages
  const seen = new Set<string>();
  const all = pages.flatMap((r) => r.data).filter((c) => !seen.has(c.id) && seen.add(c.id));
  const start = offset - first * API_PAGE;
  return { data: all.slice(start, start + count), total: (pages[0]?.pageCount ?? 1) * API_PAGE };
}

// The random endpoint hands out 5 charts a call, so a grid takes a few calls; they can repeat a chart.
const RANDOM_BATCH = 5;
export async function fetchRandomCharts(fetchFn: Fetch, count: number): Promise<{ data: Chart[]; total: number }> {
  const url = `${API_URL}/v1/charts/random`;
  const batches = await Promise.all(
    Array.from({ length: Math.ceil(count / RANDOM_BATCH) }, () => getList(fetchFn, url)),
  );
  const seen = new Set<string>();
  const data = batches
    .flatMap((b) => (b ?? []).map(mapChart))
    .filter((c) => !seen.has(c.id) && seen.add(c.id))
    .slice(0, count);
  return { data, total: data.length };
}

// private charts only come back with the owner's or staff's session, preview doesn't count as an open
export async function fetchChart(
  fetchFn: Fetch,
  id: string,
  sessionKey?: string | null,
  preview = false,
): Promise<ChartDetails | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/charts/${id}${preview ? "?is_preview=true" : ""}`, auth(sessionKey));
  return json && json.id
    ? { ...mapChart(json), viewer: mapViewer(json.viewer as Raw), notice: str(json.notice) || null }
    : null;
}

// public charts with an unreviewed current revision, oldest first, needs chart.review
export async function fetchReviewQueue(
  fetchFn: Fetch,
  sessionKey: string,
  params: ChartParams,
): Promise<{ data: Chart[]; pageCount: number } | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/charts/review-queue?${query(params)}`, auth(sessionKey));
  return json ? mapPage(json) : null;
}


const STATUSES: readonly unknown[] = ["PUBLIC", "UNLISTED", "PRIVATE"];
const status = (v: unknown): Chart["status"] | null => (STATUSES.includes(v) ? (v as Chart["status"]) : null);
const VISIBILITY_KINDS: readonly unknown[] = ["status", "schedule", "scheduled_publish"];

function mapVisibilityChange(c: Raw): ChartVisibilityChange | null {
  if (!VISIBILITY_KINDS.includes(c.kind)) return null;
  return {
    kind: c.kind as ChartVisibilityChange["kind"],
    previous_status: status(c.previous_status),
    status: status(c.status),
    previous_publish_at: str(c.previous_publish_at) || null,
    publish_at: str(c.publish_at) || null,
    actor: c.actor ? mapSummary(c.actor as Raw) : null,
    via_admin_key: !!c.via_admin_key,
    by_staff: !!c.by_staff,
    notice: str(c.notice) || null,
    created_at: str(c.created_at),
  };
}

export async function fetchRevisions(fetchFn: Fetch, id: string, sessionKey: string): Promise<ChartRevision[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/charts/${id}/revisions`, auth(sessionKey));
  if (!list) return null;
  return list.map((r) => ({
    revision: num(r.revision, 1),
    changes: strings(r.changes).filter((c): c is RevisionChange => (REVISION_CHANGES as readonly string[]).includes(c)),
    created_at: str(r.created_at),
    reviews: rawList(r.reviews).map((review) => ({
      reviewer: mapSummary((review.reviewer ?? {}) as Raw),
      note: str(review.note) || null,
      created_at: str(review.created_at),
    })),
    visibility_changes: rawList(r.visibility_changes)
      .map(mapVisibilityChange)
      .filter((c): c is ChartVisibilityChange => c !== null),
    requested_by: r.requested_by ? mapSummary(r.requested_by as Raw) : null,
    requested_by_admin_key: !!r.requested_by_admin_key,
  }));
}

// Public details of a chart that's scheduled but not released yet (title, artists, cover, release
// time). Returns null for charts that aren't scheduled.
export async function fetchScheduledChart(fetchFn: Fetch, id: string): Promise<Chart | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/charts/${id}/schedule`);
  if (!json || !json.id) return null;
  return mapChart({
    ...json,
    files: { jacket: json.jacket, background: json.background, background_v3: json.background_v3 },
  });
}

export async function fetchMyCharts(
  fetchFn: Fetch,
  sessionKey: string,
  params: ChartParams = {},
): Promise<{ data: Chart[]; pageCount: number }> {
  const merged: ChartParams = {
    status: "ALL",
    sort_by: "created_at",
    sort_order: "desc",
    page: 0,
    ...params,
  };
  // the api reads PUBLIC as every public chart on the site, the dashboard means only the caller's
  if (merged.status === "PUBLIC") merged.status = "PUBLIC_MINE";
  return mapPage(await getJson(fetchFn, `${API_URL}/v1/charts?${query(merged)}`, { headers: bearer(sessionKey) }));
}

export type UploadData = {
  rating: number;
  title: string;
  artists: string;
  author: string;
  description: string;
  status: "PRIVATE" | "UNLISTED";
  includes_background: boolean;
  includes_preview: boolean;
  // manual official tags only
  tags: string[];
  custom_tags: string[];
  difficulty?: Difficulty;
};

export type UploadFiles = {
  chart_file: File;
  jacket_image: File;
  audio_file: File;
  preview_file?: File | null;
  background_image?: File | null;
};

type FileFields = { [K in keyof UploadFiles]?: File | null };

function appendFiles(fd: FormData, files: FileFields) {
  for (const [field, file] of Object.entries(files)) if (file) fd.append(field, file);
}

// uploads always land private; making them public is a separate step on the edit page
export async function uploadChart(
  sessionKey: string,
  data: UploadData,
  files: UploadFiles,
): Promise<{ ok: true; id: string } | Failure> {
  const fd = new FormData();
  fd.append("data", JSON.stringify(data));
  appendFiles(fd, files);
  try {
    const res = await apiFetch(fetch, `${API_URL}/v1/charts`, { method: "POST", headers: bearer(sessionKey), body: fd });
    if (!res.ok) return await readError(res);
    const result = await res.json();
    return { ok: true, id: str(result.id) };
  } catch {
    return { ok: false, error: statusMessage(0), code: null };
  }
}

async function uploadAccountImage(url: string, key: string, file: File): Promise<{ ok: true; image: ImageUrls | null } | Failure> {
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await apiFetch(fetch, url, { method: "PUT", headers: bearer(key), body: fd });
    if (!res.ok) return await readError(res);
    return { ok: true, image: mapImage(await res.json().catch(() => null)) };
  } catch {
    return { ok: false, error: statusMessage(0), code: null };
  }
}

export function uploadProfileImage(key: string, file: File): Promise<{ ok: true; image: ImageUrls | null } | Failure> {
  return uploadAccountImage(`${API_URL}/v1/me/avatar`, key, file);
}

export function uploadBanner(key: string, file: File): Promise<{ ok: true; image: ImageUrls | null } | Failure> {
  return uploadAccountImage(`${API_URL}/v1/me/banner`, key, file);
}

export function removeProfileImage(key: string): Promise<Result> {
  return send(`${API_URL}/v1/me/avatar`, { method: "DELETE", headers: bearer(key) });
}

export function removeBanner(key: string): Promise<Result> {
  return send(`${API_URL}/v1/me/banner`, { method: "DELETE", headers: bearer(key) });
}

export function updateAccount(key: string, fields: { description: string }): Promise<Result> {
  const { headers, body } = jsonBody({ description: fields.description });
  return send(`${API_URL}/v1/me`, { method: "PATCH", headers: { ...headers, ...bearer(key) }, body });
}

// only the fields that are present get changed
export type EditData = {
  title?: string;
  artists?: string;
  author?: string;
  rating?: number;
  description?: string;
  // manual official tags only
  tags?: string[];
  custom_tags?: string[];
  // null clears it, refused while public or scheduled
  difficulty?: Difficulty | null;
  includes_jacket?: boolean;
  includes_audio?: boolean;
  includes_chart?: boolean;
  includes_preview?: boolean;
  includes_background?: boolean;
  delete_background?: boolean;
};

export function editChart(sessionKey: string, id: string, data: EditData, files: FileFields): Promise<Result> {
  const fd = new FormData();
  fd.append("data", JSON.stringify(data));
  appendFiles(fd, files);
  return send(`${API_URL}/v1/charts/${id}`, { method: "PATCH", headers: bearer(sessionKey), body: fd });
}

// viewer is how the signed-in caller stands with the account, null for their own or without a session
export type Profile = { account: Account; charts: Chart[]; collaborations: Chart[]; viewer: ProfileViewer | null };

export async function fetchProfile(fetchFn: Fetch, id: string, sessionKey?: string | null): Promise<Profile | null> {
  const j = await getJson(fetchFn, `${API_URL}/v1/accounts/${encodeURIComponent(id)}`, auth(sessionKey));
  if (!j || !j.account) return null;
  const charts = (value: unknown) => (Array.isArray(value) ? (value as Raw[]).map(mapChart) : []);
  const viewer = j.viewer as Raw | null | undefined;
  return {
    account: mapAccount(j.account as Raw),
    charts: charts(j.charts),
    collaborations: charts(j.collaborations),
    viewer: viewer ? { following: !!viewer.following, notify: !!viewer.notify, blocked: !!viewer.blocked } : null,
  };
}

// profile pages are addressed by handle, but an account id works too
export async function fetchAccountByHandle(fetchFn: Fetch, handle: string, sessionKey?: string | null): Promise<Profile | null> {
  const h = /^\d+$/.test(handle) ? await getJson(fetchFn, `${API_URL}/v1/accounts/by-handle/${handle}`) : null;
  return fetchProfile(fetchFn, h && typeof h.id === "string" ? h.id : handle, sessionKey);
}

function mapQuote(q: Raw): CommentQuote {
  return {
    id: num(q.id),
    author: q.author ? mapSummary(q.author as Raw) : null,
    content: typeof q.content === "string" ? q.content : null,
    deleted: !!q.deleted,
    blocked: !!q.blocked,
  };
}

export function mapComment(r: Raw): Comment {
  return {
    id: num(r.id),
    chart_id: str(r.chart_id),
    content: str(r.content),
    created_at: str(r.created_at),
    deleted_at: str(r.deleted_at) || null,
    is_own: !!r.is_own,
    account: mapAccount(r.author as Raw),
    blocked: !!r.blocked,
    reply_to: r.reply_to ? mapQuote(r.reply_to as Raw) : null,
    reply_count: num(r.reply_count),
  };
}

// the API pages comments by 10 and lists deleted ones too, blanked unless you moderate; replyTo lists only
// the replies to that comment
export async function fetchComments(
  fetchFn: Fetch,
  id: string,
  page = 0,
  sessionKey?: string | null,
  replyTo?: number,
): Promise<{ data: Comment[]; pageCount: number }> {
  const json = await getJson(
    fetchFn,
    `${API_URL}/v1/charts/${id}/comments?${query({ page, reply_to: replyTo })}`,
    auth(sessionKey),
  );
  if (!json) return { data: [], pageCount: 1 };
  const items = Array.isArray(json.items) ? (json.items as Raw[]) : [];
  const data = items.map(mapComment);
  return { data, pageCount: Math.max(1, num(json.page_count, 1)) };
}

// the comments page a comment sits on, counted from 0, null once it's gone
export async function fetchCommentPage(
  fetchFn: Fetch,
  chartId: string,
  commentId: number,
  sessionKey?: string | null,
): Promise<number | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/charts/${chartId}/comments/${commentId}`, auth(sessionKey));
  return json && typeof json.page === "number" ? json.page : null;
}

export async function postComment(
  sessionKey: string,
  chartId: string,
  content: string,
  replyTo?: number,
): Promise<{ ok: true; comment: Comment } | Failure> {
  const { headers, body } = jsonBody({ content, reply_to: replyTo });
  try {
    const res = await apiFetch(fetch, `${API_URL}/v1/charts/${chartId}/comments`, {
      method: "POST",
      headers: { ...headers, ...bearer(sessionKey) },
      body,
    });
    if (!res.ok) return await readError(res);
    return { ok: true, comment: mapComment(await res.json()) };
  } catch {
    return { ok: false, error: statusMessage(0), code: null };
  }
}

export async function fetchTrends(fetchFn: Fetch, id: string, sessionKey?: string | null): Promise<Trends> {
  const json = await getJson(fetchFn, `${API_URL}/v1/charts/${id}/trends`, auth(sessionKey));
  if (!json) return { likes: [], comments: [] };
  return {
    likes: Array.isArray(json.likes) ? (json.likes as number[]) : [],
    comments: Array.isArray(json.comments) ? (json.comments as number[]) : [],
  };
}

export function mapScore(r: Raw): ScoreEntry {
  const replay = (r.replay ?? {}) as Raw;
  const data = ((replay.data ?? {}) as Raw).url;
  const configuration = ((replay.configuration ?? {}) as Raw).url;
  return {
    id: num(r.id),
    engine: str(r.engine),
    grade: str(r.grade),
    nperfect: num(r.perfect),
    ngreat: num(r.great),
    ngood: num(r.good),
    nmiss: num(r.miss),
    arcade_score: num(r.arcade_score),
    accuracy_score: num(r.accuracy_score),
    speed: num(r.speed),
    display_name: str(r.display_name),
    account: mapAccount(r.submitter as Raw),
    created_at: str(r.created_at),
    chart_id: str(r.chart_id),
    replay: typeof data === "string" && typeof configuration === "string" ? { data, configuration } : null,
  };
}

// The API only allows limit=3 or limit=10.
export async function fetchLeaderboard(
  fetchFn: Fetch,
  id: string,
  type: LeaderboardType,
  page = 0,
  limit = 10,
  sessionKey?: string | null,
): Promise<Paged<ScoreEntry> | null> {
  const json = await getJson(
    fetchFn,
    `${API_URL}/v1/charts/${id}/leaderboards?${query({ page, limit, leaderboard_type: type })}`,
    auth(sessionKey),
  );
  if (!json) return null;
  const data = Array.isArray(json.items) ? (json.items as Raw[]).map(mapScore) : [];
  return { data, pageCount: Math.max(1, num(json.page_count, 1)) };
}

export async function fetchScore(
  fetchFn: Fetch,
  chartId: string,
  scoreId: number,
  sessionKey?: string | null,
): Promise<ScoreEntry | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/charts/${chartId}/leaderboards/${scoreId}`, auth(sessionKey));
  return json && json.record ? mapScore(json.record as Raw) : null;
}

export function replayName(chartId: string, scoreId: number): string {
  return `UnCh-${chartId}-${scoreId}`;
}

export type Paged<T> = { data: T[]; pageCount: number };

function paged<T>(json: Raw | null, map: (r: Raw) => T): Paged<T> | null {
  if (!json) return null;
  const items = Array.isArray(json.items) ? (json.items as Raw[]) : [];
  return { data: items.map(map), pageCount: Math.max(1, num(json.page_count, 1)) };
}

// every comment on a chart incl deleted ones, their text only shows for comment.delete holders
export async function fetchChartComments(fetchFn: Fetch, id: string, page: number, sessionKey: string): Promise<Paged<Comment> | null> {
  return paged(await getJson(fetchFn, `${API_URL}/v1/charts/${id}/comments?page=${page}`, auth(sessionKey)), mapComment);
}

// an account's comments across charts, newest first incl deleted, needs comment.delete
export async function fetchAccountComments(
  fetchFn: Fetch,
  accountId: string,
  page: number,
  sessionKey: string,
): Promise<Paged<AccountComment> | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/accounts/${encodeURIComponent(accountId)}/comments?page=${page}`, auth(sessionKey));
  return paged(json, (r) => ({ comment: mapComment(r.comment as Raw), chart: r.chart ? mapChart(r.chart as Raw) : null }));
}

// an account's records across charts, needs leaderboard.delete
export async function fetchAccountRecords(
  fetchFn: Fetch,
  accountId: string,
  page: number,
  sessionKey: string,
): Promise<Paged<AccountRecord> | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/accounts/${encodeURIComponent(accountId)}/records?page=${page}&limit=10`, auth(sessionKey));
  return paged(json, (r) => ({ record: mapScore(r.record as Raw), chart: mapChart(r.chart as Raw) }));
}

// needs staff.manage
export async function fetchPermissionGrants(fetchFn: Fetch, accountId: string, sessionKey: string): Promise<PermissionGrant[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/accounts/${encodeURIComponent(accountId)}/permissions`, auth(sessionKey));
  return list
    ? list.map((g) => ({
        permission: str(g.permission),
        granted_by: str(g.granted_by) || null,
        granted_at: str(g.granted_at) || null,
        included_by: str(g.included_by) || null,
      }))
    : null;
}

export async function fetchPermissionCatalog(fetchFn: Fetch): Promise<PermissionInfo[]> {
  const list = (await getList(fetchFn, `${API_URL}/v1/permissions`)) ?? [];
  return list.map((p) => ({
    permission: str(p.permission),
    description_key: str(p.description_key),
    role: p.role === true,
    includes: strings(p.includes),
  }));
}

// every account holding a staff permission or role, by username, needs staff.manage
export async function fetchElevatedAccounts(fetchFn: Fetch, sessionKey: string): Promise<ElevatedAccount[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/staff/accounts`, auth(sessionKey));
  return list ? list.map((e) => ({ account: mapAccount(e.account as Raw), permissions: strings(e.permissions) })) : null;
}

export async function fetchBadgeCatalog(fetchFn: Fetch): Promise<BadgeInfo[]> {
  const list = (await getList(fetchFn, `${API_URL}/v1/badges`)) ?? [];
  return list.map((b) => {
    const levels = Array.isArray(b.levels) ? (b.levels as Raw[]) : [];
    return {
      badge: str(b.badge),
      max_level: num(b.max_level, 1),
      name_key: str(b.name_key),
      description_key: str(b.description_key),
      kind: b.kind === "automatic" || b.kind === "grantable" ? b.kind : "script",
      image: levels.length ? str(levels[0].image) || null : null,
    };
  });
}

export type StaffActionFilters = {
  actor_id?: string;
  action?: string;
  target_type?: string;
  target_id?: string;
  since?: string;
  until?: string;
};

// newest first, 50 a page, needs staff.manage
export async function fetchStaffActions(
  fetchFn: Fetch,
  sessionKey: string,
  filters: StaffActionFilters,
  page: number,
): Promise<Paged<StaffAction> | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/staff-actions?${query({ ...filters, page })}`, auth(sessionKey));
  return paged(json, (a) => ({
    id: num(a.id),
    actor: a.actor ? mapSummary(a.actor as Raw) : null,
    via_admin_key: !!a.via_admin_key,
    action: str(a.action),
    target_type: str(a.target_type),
    target_id: str(a.target_id),
    previous_value: typeof a.previous_value === "string" ? a.previous_value : null,
    new_value: typeof a.new_value === "string" ? a.new_value : null,
    created_at: str(a.created_at),
  }));
}

export async function fetchReportReasons(fetchFn: Fetch): Promise<ReportReasons | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/reports/reasons`);
  return json ? { chart: strings(json.chart), comment: strings(json.comment) } : null;
}

function mapReport(r: Raw): Report {
  const target = REPORT_TARGETS.find((type) => type === r.target_type) ?? "chart";
  return {
    id: num(r.id),
    target_type: target,
    chart: r.chart ? mapChart(r.chart as Raw) : null,
    comment: r.comment ? mapComment(r.comment as Raw) : null,
    record: r.record ? mapScore(r.record as Raw) : null,
    reporter: r.reporter ? mapSummary(r.reporter as Raw) : null,
    reason: str(r.reason) || null,
    explanation: str(r.explanation) || null,
    status: REPORT_STATUSES.find((status) => status === r.status) ?? "open",
    resolver: r.resolver ? mapSummary(r.resolver as Raw) : null,
    note: str(r.note) || null,
    resolved_at: str(r.resolved_at) || null,
    created_at: str(r.created_at),
  };
}

// open ones oldest first, closed ones newest first, 20 a page, needs report.manage
export async function fetchReports(
  fetchFn: Fetch,
  sessionKey: string,
  status: ReportStatus,
  target: ReportTarget | null,
  page: number,
): Promise<Paged<Report> | null> {
  const json = await getJson(
    fetchFn,
    `${API_URL}/v1/reports?${query({ status, target_type: target ?? undefined, page })}`,
    auth(sessionKey),
  );
  return paged(json, mapReport);
}

// reports about the chart itself, newest first, needs report.manage
export async function fetchChartReports(fetchFn: Fetch, id: string, sessionKey: string): Promise<Report[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/charts/${id}/reports`, auth(sessionKey));
  return list ? list.map(mapReport) : null;
}

// needs chart.tier
export async function fetchChartSpotlight(fetchFn: Fetch, id: string, sessionKey: string): Promise<ChartSpotlight | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/charts/${id}/spotlight`, auth(sessionKey));
  if (!json) return null;
  const nominations = (value: unknown) =>
    rawList(value).map((n) => ({ nominator: mapSummary((n.nominator ?? {}) as Raw), created_at: str(n.created_at) }));
  return {
    needed: num(json.needed, 1),
    own: !!json.own,
    nominations: nominations(json.nominations),
    removal_nominations: nominations(json.removal_nominations),
  };
}

// public charts with a nomination that aren't spotlight yet, or spotlight charts nominated for removal,
// most nominated first, 10 a page, needs chart.tier
const isResourceKind = (value: unknown): value is ResourceKind => (RESOURCE_KINDS as readonly unknown[]).includes(value);

export function mapResource(r: Raw): Resource | null {
  if (!isResourceKind(r.kind)) return null;
  const thumbnail = r.thumbnail as Raw | null | undefined;
  const files: Record<string, string> = {};
  for (const [field, file] of Object.entries((r.files as Raw | null | undefined) ?? {})) {
    const url = (file as Raw | null)?.url;
    if (typeof url === "string") files[field] = url;
  }
  return {
    id: str(r.id),
    kind: r.kind,
    name: str(r.name),
    official: !!r.official,
    outdated: !!r.outdated,
    title: str(r.title),
    subtitle: str(r.subtitle),
    description: str(r.description),
    author: str(r.author),
    thumbnail: thumbnail && typeof thumbnail.url === "string" ? thumbnail.url : null,
    files,
    settings: r.settings && typeof r.settings === "object" && !Array.isArray(r.settings) ? (r.settings as Raw) : {},
    tags: Array.isArray(r.tags)
      ? r.tags.flatMap((tag) => tag && typeof tag === "object" ? [{ title: str(tag.title), icon: str(tag.icon) }] : [])
      : [],
    aliases: strings(r.aliases),
    updated_at: str(r.updated_at),
  };
}

// the official resources Sonolus uses by default, all current ones at once
export async function fetchOfficialResources(fetchFn: Fetch): Promise<Resource[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/resources/official`);
  return list && list.map(mapResource).filter((resource): resource is Resource => resource !== null);
}

export async function fetchManagedResources(fetchFn: Fetch, key: string): Promise<Resource[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/resources/official/manage`, auth(key));
  return list && list.map(mapResource).filter((resource): resource is Resource => resource !== null);
}

export async function fetchResource(
  fetchFn: Fetch,
  kind: ResourceKind,
  name: string,
  expectedId?: string,
): Promise<Resource | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/resources/${kind}/${encodeURIComponent(name)}`);
  const resource = json ? mapResource(json) : null;
  return resource && (!expectedId || resource.id === expectedId) ? resource : null;
}

export async function fetchSpotlightQueue(
  fetchFn: Fetch,
  sessionKey: string,
  page: number,
  removal: boolean,
): Promise<Paged<NominatedChart> | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/staff/spotlight?page=${page}${removal ? "&removal=true" : ""}`, auth(sessionKey));
  return paged(json, (n) => ({
    chart: mapChart(n.chart as Raw),
    nominations: num(n.nominations),
    needed: num(n.needed, 1),
    nominated: !!n.nominated,
    own: !!n.own,
    latest: str(n.latest),
  }));
}

export const mapProviders = (body: unknown): Provider[] | undefined =>
  Array.isArray(body) ? PROVIDERS.filter((provider) => body.includes(provider)) : undefined;

export async function fetchConnections(fetchFn: Fetch, sessionKey: string): Promise<ConnectionInfo[] | null> {
  const list = await getList(fetchFn, `${API_URL}/v1/me/connections`, auth(sessionKey));
  if (!list) return null;
  return list.flatMap((c) => {
    const provider = PROVIDERS.find((p) => p === c.provider);
    return provider ? [{ provider, display_name: str(c.display_name) || null, linked_at: str(c.linked_at) }] : [];
  });
}

export async function fetchSettings(fetchFn: Fetch, sessionKey: string): Promise<AccountSettings | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/me/settings`, auth(sessionKey));
  if (!json) return null;
  const notifications = json.notifications && typeof json.notifications === "object" ? (json.notifications as Raw) : {};
  return {
    collaboration_invites: !!json.collaboration_invites,
    notifications: Object.fromEntries(Object.entries(notifications).filter((entry): entry is [string, boolean] => typeof entry[1] === "boolean")),
  };
}

// only the fields given change, notifications is replaced as a whole
export function updateSettings(sessionKey: string, changes: Partial<AccountSettings>): Promise<Result> {
  const json = jsonBody(changes);
  return send(`${API_URL}/v1/me/settings`, { method: "PATCH", headers: { ...json.headers, ...bearer(sessionKey) }, body: json.body });
}

export async function fetchMe(fetchFn: Fetch, sessionKey: string): Promise<Account | null> {
  const json = await getJson(fetchFn, `${API_URL}/v1/me`, auth(sessionKey));
  return json?.account ? mapAccount(json.account as Raw) : null;
}

export async function fetchAccountById(fetchFn: Fetch, id: string): Promise<Account | null> {
  return (await fetchProfile(fetchFn, id))?.account ?? null;
}

export type AccountStats = {
  chartsPublished: number;
  likesReceived: number;
  commentsReceived: number;
  likedCharts: number;
  commentsWritten: number;
};

export async function fetchAccountStats(fetchFn: Fetch, id: string): Promise<AccountStats | null> {
  const j = await getJson(fetchFn, `${API_URL}/v1/accounts/${encodeURIComponent(id)}/stats`);
  if (!j) return null;
  return {
    chartsPublished: num(j.charts_published),
    likesReceived: num(j.likes_received),
    commentsReceived: num(j.comments_received),
    likedCharts: num(j.liked_charts),
    commentsWritten: num(j.comments),
  };
}
