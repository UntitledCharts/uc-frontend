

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
  "staff.log",
] as const;
export const ADMIN_ONLY_PERMISSIONS = ["account.ban", "account.delete", "staff.manage", "badge.manage"] as const;
export const STAFF_PERMISSIONS: readonly string[] = [
  ...MOD_PERMISSIONS,
  ...ADMIN_ONLY_PERMISSIONS,
  "chart.hard_delete",
  "account.hard_delete",
  "role.mod",
  "role.admin",
  "role.superadmin",
];
// any of these makes an admin, any other staff permission a mod
export const ADMIN_BADGE_PERMISSIONS: readonly string[] = [
  ...ADMIN_ONLY_PERMISSIONS,
  "chart.hard_delete",
  "account.hard_delete",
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
] as const;
export const STAFF_TARGETS = ["chart", "account", "comment", "record"] as const;
export const STAFF_TARGET_LABELS: Record<(typeof STAFF_TARGETS)[number], string> = {
  chart: "staff.targets.chart",
  account: "generic.account",
  comment: "staff.targets.comment",
  record: "staff.targets.record",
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
  chart_design: string;
  title: string;
  artists: string;
  // official tags, in display order
  tags: string[];
  custom_tags: string[];
  difficulty: Difficulty | null;
  description: string | null;
  // 0 not picked, 1 staff pick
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

export const STAFF_PICK_TIER = 1;
export const isStaffPick = (chart: Pick<Chart, "chart_tier">): boolean => chart.chart_tier >= STAFF_PICK_TIER;

export type ChartViewer = {
  is_owner: boolean;
  chart_permissions: string[];
  staff_permissions: string[];
};

// notice is a moderator's note to the charter, only sent to those who manage the chart's visibility
export type ChartDetails = Chart & { viewer: ChartViewer; notice: string | null };

export type AccountSummary = { id: string; handle: number; username: string };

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
};

export type Comment = {
  id: number;
  chart_id: string;
  content: string;
  created_at: string;
  deleted_at: string | null;
  is_own: boolean;
  account: Account;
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
export type PermissionInfo = { permission: string; description_key: string; includes: string[] };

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
  replay_data_hash: string | null;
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
