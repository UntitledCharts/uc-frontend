import { API_URL } from "$lib/config.js";
import { t } from "$lib/i18n.svelte.js";
import { formFailure } from "./uploads.js";
import { bearer, editChart, jsonBody, send, type Failure, type Result } from "./api.js";
import { ADMIN_ONLY_PERMISSIONS, MOD_PERMISSIONS } from "./types.js";

// Chart and account actions for the owner and for staff. Every call carries the signed-in user's own
// session, so the API decides who's allowed to do what; nothing here uses a shared privileged token.

function call(sessionKey: string, method: string, path: string, body?: unknown): Promise<Result> {
  const json = body === undefined ? { headers: {}, body: undefined } : jsonBody(body);
  return send(`${API_URL}${path}`, { method, headers: { ...json.headers, ...bearer(sessionKey) }, body: json.body });
}

// the one staff error the ui can't rule out first
export function staffFailure(res: Failure): string {
  return res.code === "error.staff.target_outranks" ? t("staff.outranked") : formFailure(res);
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

// 0 not picked, 1 staff pick
export const setChartTier = (key: string, id: string, tier: number) =>
  call(key, "PUT", `/v1/charts/${id}/tier`, { tier });

// reviews the current revision, or replaces your earlier note on it
export const reviewChart = (key: string, id: string, note: string | null) =>
  call(key, "PUT", `/v1/charts/${id}/review`, { note });

export const unreviewChart = (key: string, id: string) => call(key, "DELETE", `/v1/charts/${id}/review`);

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

export type NotificationDraft = { account_id: string; title: string; content: string | null };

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
