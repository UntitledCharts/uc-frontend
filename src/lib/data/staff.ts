import { API_URL } from "$lib/config.js";
import { t } from "$lib/i18n.svelte.js";
import { formatBytes, formatsLabel, formFailure } from "./uploads.js";
import { RESOURCE_SLOTS, slotFormField, type ResourceSlot } from "./resources.js";
import { apiFetch, bearer, editChart, fetchResource, jsonBody, mapResource, readError, send, type Failure, type Result } from "./api.js";
import { ADMIN_ONLY_PERMISSIONS, MOD_PERMISSIONS, type ReportStatus, type Resource, type ResourceKind, type ResourceTag } from "./types.js";
import type { Severity } from "./notifications.js";

// Chart and account actions for the owner and for staff. Every call carries the signed-in user's own
// session, so the API decides who's allowed to do what; nothing here uses a shared privileged token.

function call(sessionKey: string, method: string, path: string, body?: unknown): Promise<Result> {
  const json = body === undefined ? { headers: {}, body: undefined } : jsonBody(body);
  return send(`${API_URL}${path}`, { method, headers: { ...json.headers, ...bearer(sessionKey) }, body: json.body });
}

// the staff errors the ui can't rule out first, someone else may have got there in between
export function staffFailure(res: Failure): string {
  switch (res.code) {
    case "error.staff.target_outranks":
      return t("staff.outranked");
    case "error.report.closed":
      return t("staff.reportClosed");
    case "error.chart.already_spotlight":
      return t("staff.alreadySpotlight");
    case "error.chart.not_spotlight":
      return t("staff.notSpotlight");
    default:
      return formFailure(res);
  }
}

// an official resource's credit can change too, a blank one clears it
export type ResourceChanges = Partial<Record<"name" | "title" | "subtitle" | "description" | "author", string>> & {
  settings?: Record<string, unknown>;
  skin_locale_changes?: Record<string, string | null>;
  tags?: ResourceTag[];
};

function resourceForm(
  data: ResourceChanges,
  files: { slot: ResourceSlot; file: File }[],
): FormData {
  const form = new FormData();
  form.set("data", JSON.stringify(data));
  for (const { slot, file } of files) form.append(slotFormField(slot), file);
  return form;
}

type UnconfirmedResourceWrite = { ok: false; uncertain: true };
type SavedResource = { ok: true; data: Resource | null };

async function resourceWrite(
  url: string,
  init: RequestInit,
): Promise<Failure | UnconfirmedResourceWrite | { ok: true; response: Response }> {
  const response = await apiFetch(fetch, url, init).catch(() => null);
  if (!response || response.status >= 500) return { ok: false, uncertain: true };
  return response.ok ? { ok: true, response } : readError(response);
}

async function readSavedResource(response: Response, kind: ResourceKind, id?: string): Promise<Resource | null> {
  const body = await response.json().catch(() => null);
  if (
    !body || typeof body.id !== "string" || !body.id || (id && body.id !== id) ||
    body.kind !== kind || body.official !== true ||
    typeof body.name !== "string" || typeof body.title !== "string" ||
    !body.settings || typeof body.settings !== "object" || Array.isArray(body.settings) ||
    !Array.isArray(body.tags)
  ) return null;
  return mapResource(body);
}

export async function createOfficialResource(
  key: string,
  kind: Exclude<ResourceKind, "engine">,
  data: ResourceChanges,
  files: { slot: ResourceSlot; file: File }[],
): Promise<Failure | UnconfirmedResourceWrite | SavedResource> {
  const result = await resourceWrite(`${API_URL}/v1/resources/official/${kind}`, {
    method: "POST", headers: bearer(key), body: resourceForm(data, files),
  });
  return result.ok ? { ok: true, data: await readSavedResource(result.response, kind) } : result;
}

const resourcePath = (kind: ResourceKind, name: string) => `/v1/resources/${kind}/${encodeURIComponent(name)}`;
const resourceIdentity = (id: string) => `?expected_id=${encodeURIComponent(id)}`;

export const deleteResource = (key: string, kind: ResourceKind, name: string, id: string) =>
  resourceWrite(API_URL + resourcePath(kind, name) + resourceIdentity(id), {
    method: "DELETE",
    headers: bearer(key),
  });

export async function saveResource(
  key: string,
  kind: ResourceKind,
  name: string,
  id: string,
  changes: ResourceChanges,
  files: { slot: ResourceSlot; file: File }[],
): Promise<Failure | SavedResource | (UnconfirmedResourceWrite & { resource: Resource | null })> {
  const result = await resourceWrite(API_URL + resourcePath(kind, name) + "/save" + resourceIdentity(id), {
    method: "PATCH",
    headers: bearer(key),
    body: resourceForm(changes, files),
  });
  if (!result.ok && !("uncertain" in result)) return result;
  if (result.ok) {
    const data = await readSavedResource(result.response, kind, id);
    if (data) return { ok: true, data };
  }

  // After a rename the previous name still resolves, so look it up and verify its identity.
  const withoutCache: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });
  let found = await fetchResource(withoutCache, kind, name, id);
  if (!found && changes.name && changes.name !== name) {
    found = await fetchResource(withoutCache, kind, changes.name, id);
  }
  const matching = found?.official ? found : null;
  return result.ok ? { ok: true, data: matching } : { ...result, resource: matching };
}

// file errors name the slot the API reports them under
export function resourceFailure(res: Failure, kind: ResourceKind): string {
  const field = typeof res.params?.field === "string" ? res.params.field : "";
  const slot = RESOURCE_SLOTS[kind].find((candidate) => candidate.field === field);
  if (slot && res.code === "error.resource.invalid_file")
    return t("files.wrongType", [t(`resources.slots.${slot.name}`), formatsLabel(slot.kind)]);
  if (slot && res.code === "error.file.too_large")
    return t("upload.fileTooLarge", [t(`resources.slots.${slot.name}`), formatBytes(Number(res.params?.limit))]);
  switch (res.code) {
    case "error.resource.name_taken":
      return t("resources.nameTaken", [String(res.params?.name ?? "")]);
    case "error.resource.in_use":
      return t("resources.inUse", [Array.isArray(res.params?.engines) ? res.params.engines.join(", ") : ""]);
    case "error.resource.changed":
      return t("resources.changed");
    case "error.route.not_found":
      return t("resources.saveUnavailable");
    case "error.resource.unknown_reference":
      return t("resources.unknownReference", [String(res.params?.name ?? "")]);
    case "error.resource.invalid_localization":
      return t("resources.invalidLocalization");
    case "error.resource.invalid_tag":
      return t("resources.invalidTag");
    case "error.resource.invalid_settings":
      return t("resources.invalidSettings");
    case "error.resource.outdated_engine":
      return t("resources.outdatedEngine");
  }
  return staffFailure(res);
}

// instant purges right away instead of after the grace period, needs chart.hard_delete
export const deleteChart = (key: string, id: string, instant = false) =>
  call(key, "DELETE", `/v1/charts/${id}${instant ? "?instant=true" : ""}`);

// brings back a soft-deleted chart, needs chart.restore
export const restoreChart = (key: string, id: string) => call(key, "POST", `/v1/charts/${id}/restore`);

// force skips the preview rule, publishAt and notice clear on null and stay as they are when left out
export const setChartVisibility = (
  key: string,
  id: string,
  status: "PUBLIC" | "UNLISTED" | "PRIVATE",
  force = false,
  publishAt?: Date | null,
  notice?: string | null,
) =>
  call(key, "PUT", `/v1/charts/${id}/visibility`, {
    status,
    force,
    ...(publishAt === undefined ? {} : { publish_at: publishAt?.toISOString() ?? null }),
    ...(notice === undefined ? {} : { notice }),
  });

// 0 not picked, 1 staff pick, 2 spotlight which also needs chart.force_spotlight; only that permission lowers a spotlight chart
export const setChartTier = (key: string, id: string, tier: number) =>
  call(key, "PUT", `/v1/charts/${id}/tier`, { tier });

// enough nominations make a public chart a spotlight chart, needs chart.tier
export const nominateSpotlight = (key: string, id: string) => call(key, "PUT", `/v1/charts/${id}/spotlight`);

export const withdrawSpotlight = (key: string, id: string) => call(key, "DELETE", `/v1/charts/${id}/spotlight`);

// enough removal nominations take a spotlight chart back to a staff pick, needs chart.tier
export const nominateRemoval = (key: string, id: string) => call(key, "PUT", `/v1/charts/${id}/spotlight/removal`);

export const withdrawRemoval = (key: string, id: string) => call(key, "DELETE", `/v1/charts/${id}/spotlight/removal`);

// needs report.manage
export const closeReport = (key: string, id: number, status: Exclude<ReportStatus, "open">, note: string | null) =>
  call(key, "PUT", `/v1/reports/${id}`, { status, note });

// reviews the current revision, or replaces your earlier note on it
export const reviewChart = (key: string, id: string, note: string | null) =>
  call(key, "PUT", `/v1/charts/${id}/review`, { note });

export const unreviewChart = (key: string, id: string) => call(key, "DELETE", `/v1/charts/${id}/review`);

// sends a reviewed chart back to the review queue with a revision that only asks for a review
export const markNeedsReview = (key: string, id: string) => call(key, "POST", `/v1/charts/${id}/needs-review`);

// staff with chart.metadata can set a rating with decimals on anyone's chart
export const setChartConstant = (key: string, id: string, constant: number) =>
  editChart(key, id, { rating: constant }, {});

// deleteContent also schedules the account and its content for deletion, needs account.delete and unbanning cancels it
export const banAccount = (key: string, accountId: string, deleteContent: boolean) =>
  call(key, "PUT", `/v1/accounts/${accountId}/ban`, { delete: deleteContent });

export const unbanAccount = (key: string, accountId: string) => call(key, "DELETE", `/v1/accounts/${accountId}/ban`);

// deletes the account and everything it stored right away without the grace period, needs account.hard_delete
export const deleteAccount = (key: string, accountId: string) => call(key, "DELETE", `/v1/accounts/${accountId}`);

// the caller has to hold a permission to grant or revoke it
export const setPermission = (key: string, accountId: string, permission: string, granted: boolean) =>
  call(key, granted ? "PUT" : "DELETE", `/v1/accounts/${accountId}/permissions/${permission}`);

export const setBadge = (key: string, accountId: string, badge: string, level: number) =>
  call(key, "PUT", `/v1/accounts/${accountId}/badges/${badge}`, { level });

export const removeBadge = (key: string, accountId: string, badge: string) =>
  call(key, "DELETE", `/v1/accounts/${accountId}/badges/${badge}`);

// critical ones block Sonolus and show a banner on the site until they're read
export type NotificationDraft = { account_id: string; title: string; content: string | null; severity: Severity };

export const sendNotification = (key: string, draft: NotificationDraft) => call(key, "POST", "/v1/notifications", draft);

export const deleteRecord = (key: string, chartId: string, recordId: number) =>
  call(key, "DELETE", `/v1/charts/${chartId}/leaderboards/${recordId}`);

export type AccountAction = "ban" | "unban" | "makeMod" | "unmod" | "makeAdmin" | "unadmin";

// each staff permission is granted and revoked on its own
async function setPermissions(key: string, accountId: string, granted: boolean, permissions: readonly string[]): Promise<Result> {
  for (const permission of permissions) {
    const res = await setPermission(key, accountId, permission, granted);
    if (!res.ok) return res;
  }
  return { ok: true };
}

export function accountAction(key: string, accountId: string, action: AccountAction): Promise<Result> {
  switch (action) {
    case "ban":
      return banAccount(key, accountId, false);
    case "unban":
      return unbanAccount(key, accountId);
    case "makeMod":
      return setPermissions(key, accountId, true, MOD_PERMISSIONS);
    case "unmod":
      return setPermissions(key, accountId, false, MOD_PERMISSIONS);
    case "makeAdmin":
      return setPermissions(key, accountId, true, [...MOD_PERMISSIONS, ...ADMIN_ONLY_PERMISSIONS]);
    case "unadmin":
      return setPermissions(key, accountId, false, ADMIN_ONLY_PERMISSIONS);
  }
}

// The comment's writer and staff with comment.delete can remove a comment.
export const deleteComment = (key: string, chartId: string, commentId: number) =>
  call(key, "DELETE", `/v1/charts/${chartId}/comments/${commentId}`);
