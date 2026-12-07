

import type { ReplayFiles } from "$lib/chart-preview";

export type ImageUrls = { url: string; webp_url: string };

// mod and admin are sets of staff permissions: staff.manage makes an admin, any moderation permission a mod
export const MOD_PERMISSIONS = [
  "chart.visibility",
  "chart.delete",
  "chart.restore",
  "chart.view_hidden",
  "chart.tier",
  "chart.review",
  "chart.metadata",
  "comment.delete",
  "leaderboard.delete",
  "notification.send",
  "report.manage",
  "staff.log",
  "resources.moderate",
] as const;
export const ADMIN_ONLY_PERMISSIONS = ["chart.force_spotlight", "account.ban", "account.delete", "staff.manage", "badge.manage"] as const;
export const STAFF_PERMISSIONS: readonly string[] = [
  ...MOD_PERMISSIONS,
  ...ADMIN_ONLY_PERMISSIONS,
  "chart.hard_delete",
  "account.hard_delete",
  "resources.official",
  "role.mod",
  "role.admin",
  "role.superadmin",
];
// any of these makes an admin, any other staff permission a mod
export const ADMIN_BADGE_PERMISSIONS: readonly string[] = [
  ...ADMIN_ONLY_PERMISSIONS,
  "chart.hard_delete",
  "account.hard_delete",
  "resources.official",
  "role.admin",
  "role.superadmin",
];
// action names the staff log records, and what they act on
export const STAFF_ACTIONS = [
  "visibility_change",
  "schedule_change",
  "notice",
  "chart_tier",
  "edit_metadata",
  "review",
  "unreview",
  "delete",
  "undelete",
  "chart_purge",
  "comment_delete",
  "leaderboard_delete",
  "ban",
  "account_delete",
  "permission_grant",
  "permission_revoke",
  "badge_grant",
  "badge_revoke",
  "report_resolve",
  "report_dismiss",
  "spotlight_nominate",
  "spotlight_withdraw",
  "spotlight_removal_nominate",
  "spotlight_removal_withdraw",
  "resource_create",
  "resource_edit",
  "resource_files",
  "resource_delete",
  "review_request",
] as const;
export const STAFF_TARGETS = ["chart", "account", "comment", "record", "report", "resource"] as const;
export const STAFF_TARGET_LABELS: Record<(typeof STAFF_TARGETS)[number], string> = {
  chart: "staff.targets.chart",
  account: "generic.account",
  comment: "staff.targets.comment",
  record: "staff.targets.record",
  report: "staff.targets.report",
  resource: "staff.targets.resource",
};

// permissions the staff user view uses
export const STAFF_USER_PERMISSIONS: readonly string[] = [
  "account.ban",
  "account.delete",
  "account.hard_delete",
  "staff.manage",
  "badge.manage",
  "staff.log",
  "notification.send",
  "comment.delete",
  "leaderboard.delete",
  "chart.view_hidden",
];

export type AccountBadge = {
  badge: string;
  level: number;
  image: string;
  name_key: string;
  description_key: string;
};

export type Account = {
  sonolus_id: string;
  sonolus_handle: number;
  sonolus_username: string;
  avatar: ImageUrls | null;
  banner: ImageUrls | null;
  description: string | null;
  permissions: string[];
  mod: boolean;
  admin: boolean;
  banned: boolean;
  badges: AccountBadge[];
  // a ban can schedule the account and its content for deletion
  pending_deletion: boolean;
  created_at: string | null;
  followers: number;
  following: number;
};

// full URLs of the chart's files, as the API sends them; null when the chart has none
export type ChartFiles = {
  jacket: string | null;
  music: string | null;
  chart: string | null;
  preview: string | null;
  background: string | null;
  background_v1: string | null;
  background_v3: string | null;
};

export const DIFFICULTIES = ["other", "append", "master", "expert", "hard", "normal", "easy"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

// manual tags are picked by owners and staff, the rest only the server sets
export type OfficialTag = {
  tag: string;
  name_key: string;
  description_key: string;
  manual: boolean;
  warning: boolean;
  exclusive_with: string[];
};

export type Chart = {
  id: string;
  rating: number;
  author: string;
  author_handle: number;
  author_username: string;
  // collaborators the chart credits, in the order they joined
  credited: AccountSummary[];
  // what the viewer may do as owner or collaborator, null without a session
  chart_permissions: string[] | null;
  chart_design: string;
  title: string;
  artists: string;
  // official tags, in display order
  tags: string[];
  custom_tags: string[];
  difficulty: Difficulty | null;
  description: string | null;
  // 0 not picked, 1 staff pick, 2 spotlight
  chart_tier: number;
  revision: number;
  status: "PUBLIC" | "UNLISTED" | "PRIVATE";
  like_count: number;
  comment_count: number;
  created_at: string;
  published_at: string;
  updated_at: string;
  files: ChartFiles;
  // set when the charter scheduled a release; the chart stays hidden until then
  scheduled_publish: string | null;
  // only staff who see hidden charts get a soft-deleted chart, until it's purged
  deleted_at: string | null;
};

// a Spotlight Chart counts as a staff pick too
export const STAFF_PICK_TIER = 1;
export const SPOTLIGHT_TIER = 2;
// the chart_tiers filter for staff picks, Spotlight Charts included
export const STAFF_PICK_TIERS = `${STAFF_PICK_TIER},${SPOTLIGHT_TIER}`;

// in the order the official resources tabs list them
export const PREVIEW_RESOURCE_KINDS = ["engine", "effect", "skin", "particle"] as const;
export const RESOURCE_KINDS = [...PREVIEW_RESOURCE_KINDS, "background"] as const;
export type ResourceTag = { title: string; icon: string };
export type ResourceKind = (typeof RESOURCE_KINDS)[number];
export type Resource = {
  id: string;
  kind: ResourceKind;
  // Sonolus item name, unique within the kind
  name: string;
  official: boolean;
  // its files were uploaded under an older Sonolus version
  outdated: boolean;
  title: string;
  subtitle: string;
  description: string;
  // an official one credits whoever made it, any other names its owner as username#handle
  author: string;
  thumbnail: string | null;
  // download url per Sonolus item field, like data, texture or playData
  files: Record<string, string>;
  // kind-specific, an engine's names the skin, effect and particle it defaults to
  settings: Record<string, unknown>;
  tags: ResourceTag[];
  aliases: string[];
  updated_at: string;
};
export const isStaffPick = (chart: Pick<Chart, "chart_tier">): boolean => chart.chart_tier >= STAFF_PICK_TIER;
export const isSpotlight = (chart: Pick<Chart, "chart_tier">): boolean => chart.chart_tier >= SPOTLIGHT_TIER;

export type ChartViewer = {
  is_owner: boolean;
  chart_permissions: string[];
  staff_permissions: string[];
};

// notice is a moderator's note to the charter, only sent to those who manage the chart's visibility
export type ChartDetails = Chart & { viewer: ChartViewer; notice: string | null };

export type AccountSummary = { id: string; handle: number; username: string };

// read comes with every other one, manage lets a collaborator invite and remove others
export const CHART_PERMISSIONS = ["read", "edit.files", "edit.metadata", "visibility", "credit", "manage"] as const;
export type ChartPermission = (typeof CHART_PERMISSIONS)[number];
// any of these opens the edit page, which shows only the parts each one allows
const EDITING: readonly string[] = ["edit.files", "edit.metadata", "visibility", "manage"];
export const canEditChart = (permissions: readonly string[]): boolean => permissions.some((p) => EDITING.includes(p));

export type Collaborator = { account: AccountSummary; permissions: ChartPermission[]; added_at: string };

export type CollaboratorInvite = {
  id: string;
  chart_id: string;
  chart_title: string;
  account_id: string;
  permissions: ChartPermission[];
  // null once the inviter's account is gone
  inviter: AccountSummary | null;
  jacket: string;
  created_at: string;
  expires_at: string;
};

export type OwnershipOffer = {
  chart_id: string;
  chart_title: string;
  jacket: string;
  owner: AccountSummary;
  account_id: string;
  created_at: string;
  expires_at: string;
};

// notify is the bell for new charts, only shown on the viewer's own lists
export type FollowEntry = { account: Account; created_at: string; notify: boolean | null };

export type ProfileViewer = { following: boolean; notify: boolean; blocked: boolean };

// what a revision changed since the one before, empty for the upload
export const REVISION_CHANGES = [
  "rating",
  "difficulty",
  "tags",
  "title",
  "artists",
  "chart",
  "audio",
  "preview",
  "jacket",
  "background",
  // a revision staff started only to have the chart reviewed again
  "needs_review",
] as const;
export type RevisionChange = (typeof REVISION_CHANGES)[number];

export type ChartReview = { reviewer: AccountSummary; note: string | null; created_at: string };

// status changes visibility or the notice, schedule sets, moves or cancels the release, scheduled_publish releases it
export type ChartVisibilityChange = {
  kind: "status" | "schedule" | "scheduled_publish";
  previous_status: Chart["status"] | null;
  status: Chart["status"] | null;
  previous_publish_at: string | null;
  publish_at: string | null;
  // null for the admin key, the schedule itself or a deleted account
  actor: AccountSummary | null;
  via_admin_key: boolean;
  by_staff: boolean;
  notice: string | null;
  created_at: string;
};

export type ChartRevision = {
  revision: number;
  changes: RevisionChange[];
  created_at: string;
  // both oldest first
  reviews: ChartReview[];
  visibility_changes: ChartVisibilityChange[];
  // who marked a needs_review revision, an account or the admin key
  requested_by: AccountSummary | null;
  requested_by_admin_key: boolean;
};

// what a reply shows of the comment it answers; content is null once that one is deleted or blocked
export type CommentQuote = {
  id: number;
  author: AccountSummary | null;
  content: string | null;
  deleted: boolean;
  blocked: boolean;
};

export type Comment = {
  id: number;
  chart_id: string;
  content: string;
  created_at: string;
  deleted_at: string | null;
  is_own: boolean;
  account: Account;
  // written by someone the viewer blocked, shown folded until asked for
  blocked: boolean;
  reply_to: CommentQuote | null;
  reply_count: number;
};

export type AccountComment = { comment: Comment; chart: Chart | null };

export type AccountRecord = { record: ScoreEntry; chart: Chart };

// included_by names the granted role a permission comes with, those have no grant of their own
export type PermissionGrant = {
  permission: string;
  granted_by: string | null;
  granted_at: string | null;
  included_by: string | null;
};

// roles come first, includes lists what a role grants with it
// includes is what comes with it, roles and a few single permissions like report.manage have some
export type PermissionInfo = { permission: string; description_key: string; role: boolean; includes: string[] };

export type ElevatedAccount = { account: Account; permissions: string[] };

// automatic badges come with staff permissions, script ones only from the server's script, grantable ones from staff
export type BadgeInfo = {
  badge: string;
  max_level: number;
  name_key: string;
  description_key: string;
  kind: "automatic" | "script" | "grantable";
  image: string | null;
};

// replays take an explanation instead of a reason
export type ReportTarget = "chart" | "comment" | "replay";
export const REPORT_TARGETS: readonly ReportTarget[] = ["chart", "comment", "replay"];
export type ReportStatus = "open" | "resolved" | "dismissed";
export const REPORT_STATUSES: readonly ReportStatus[] = ["open", "resolved", "dismissed"];
export type ReportReasons = { chart: string[]; comment: string[] };

// chart is null when staff can't see it, comment and record once they're gone, resolver when a deletion closed it
export type Report = {
  id: number;
  target_type: ReportTarget;
  chart: Chart | null;
  comment: Comment | null;
  record: ScoreEntry | null;
  reporter: AccountSummary | null;
  reason: string | null;
  explanation: string | null;
  status: ReportStatus;
  resolver: AccountSummary | null;
  note: string | null;
  resolved_at: string | null;
  created_at: string;
};

export type SpotlightNomination = { nominator: AccountSummary; created_at: string };
// needed nominations make a chart a spotlight chart, or take it back to a staff pick; own means you can't nominate it
export type ChartSpotlight = {
  needed: number;
  own: boolean;
  nominations: SpotlightNomination[];
  removal_nominations: SpotlightNomination[];
};
export type NominatedChart = { chart: Chart; nominations: number; needed: number; nominated: boolean; own: boolean; latest: string };

export const PROVIDERS = ["discord", "google"] as const;
export type Provider = (typeof PROVIDERS)[number];
export const PROVIDER_NAMES: Record<Provider, string> = { discord: "Discord", google: "Google" };
export type ConnectionInfo = { provider: Provider; display_name: string | null; linked_at: string };

// notifications maps a template key to whether it's sent, only for templates people may turn off
export type AccountSettings = { collaboration_invites: boolean; notifications: Record<string, boolean> };

// actor is null for the admin key or a deleted account
export type StaffAction = {
  id: number;
  actor: AccountSummary | null;
  via_admin_key: boolean;
  action: string;
  target_type: string;
  target_id: string;
  previous_value: string | null;
  new_value: string | null;
  created_at: string;
};

export const LEADERBOARD_TYPES = [
  "arcade_score_speed",
  "accuracy_score",
  "arcade_score_no_speed",
  "rank_match",
  "least_combo_breaks",
  "least_misses",
  "perfect",
] as const;
export type LeaderboardType = (typeof LEADERBOARD_TYPES)[number];

export type ScoreEntry = {
  id: number;
  engine: string;
  grade: string;
  nperfect: number;
  ngreat: number;
  ngood: number;
  nmiss: number;
  arcade_score: number;
  accuracy_score: number;
  speed: number;
  display_name: string;
  account: Account;
  created_at: string;
  chart_id: string;
  replay: ReplayFiles | null;
};

export type Trends = { likes: number[]; comments: number[] };

export const SORT_OPTIONS = [
  "decaying_likes",
  "created_at",
  "published_at",
  "likes",
  "comments",
  "rating",
  "abc",
  "random",
] as const;
export type SortBy = (typeof SORT_OPTIONS)[number];
