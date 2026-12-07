import { t } from "$lib/i18n.svelte.js";
import { SORT_OPTIONS, SPOTLIGHT_TIER, STAFF_PICK_TIER, STAFF_PICK_TIERS, type Difficulty, type SortBy } from "./types.js";
import type { ChartParams } from "./api.js";
import { isDifficulty } from "./tags.js";
import { emptyTagFilter, tagFilterFromParam, tagFilterToParam, tagQuery, type TagFilter } from "./tag-filter.js";

export type SearchType = "newest" | "random" | "quick" | "advanced";

export const searchTypes: { value: SearchType; label: string }[] = [
  { value: "newest", get label() { return t("generic.newest"); } },
  { value: "quick", get label() { return t("search.quick"); } },
  { value: "advanced", get label() { return t("generic.advanced"); } },
  { value: "random", get label() { return t("search.random"); } },
];

export const sortByOptions: { value: SortBy; label: string }[] = [
  { value: "created_at", get label() { return t("search.recent"); } },
  { value: "rating", get label() { return t("generic.rating"); } },
  { value: "likes", get label() { return t("generic.likes"); } },
  { value: "abc", get label() { return t("search.alphabetical"); } },
  { value: "decaying_likes", get label() { return t("search.decayingLikes"); } },
];

// public charts are "recent" by when they first went public; the dashboard's own list goes by upload date
export const browseSortOptions: { value: SortBy; label: string }[] = sortByOptions.map((o) =>
  o.value === "created_at" ? { value: "published_at", get label() { return o.label; } } : o,
);

export const orderOptions: { value: "asc" | "desc"; label: string }[] = [
  { value: "desc", get label() { return t("search.descending"); } },
  { value: "asc", get label() { return t("search.ascending"); } },
];

const RATED_NAMES = ["unrated", "staff_pick", "spotlight"] as const;
export type RatedName = (typeof RATED_NAMES)[number];
// which staff tiers advanced search shows, every one by default
export type RatedFilter = Record<RatedName, boolean>;
const RATED_TIER: Record<RatedName, number> = { unrated: 0, staff_pick: STAFF_PICK_TIER, spotlight: SPOTLIGHT_TIER };

export const ratedOptions: { value: RatedName; label: string }[] = [
  { value: "unrated", get label() { return t("browse.unrated"); } },
  { value: "staff_pick", get label() { return t("generic.staffPick"); } },
  { value: "spotlight", get label() { return t("generic.spotlight"); } },
];

const allRated = (rated: RatedFilter): boolean => RATED_NAMES.every((name) => rated[name]);

// "" when every tier shows, "none" when none does
export function ratedToParam(rated: RatedFilter): string {
  if (allRated(rated)) return "";
  return RATED_NAMES.filter((name) => rated[name]).join(",") || "none";
}

function ratedFromParam(value: string | null): RatedFilter {
  const names = value === null ? RATED_NAMES : value.split(",");
  return { unrated: names.includes("unrated"), staff_pick: names.includes("staff_pick"), spotlight: names.includes("spotlight") };
}

// the chart_tiers filter, undefined when every tier shows
function ratedTiers(rated: RatedFilter): string | undefined {
  if (allRated(rated)) return undefined;
  return RATED_NAMES.filter((name) => rated[name]).map((name) => RATED_TIER[name]).join(",");
}

// the chart fields that both browse and the dashboard filter on
export type ChartFilterFields = {
  staffPick: boolean;
  sortBy: SortBy;
  sortOrder: "asc" | "desc";
  // number inputs bind to number | null
  minRating: number | null;
  maxRating: number | null;
  titleIncludes: string;
  descriptionIncludes: string;
  artistsIncludes: string;
  // "" matches any difficulty or none
  difficulty: Difficulty | "";
  tagFilter: TagFilter;
};

export type Filters = ChartFilterFields & {
  searchType: SearchType;
  // advanced search only, the staff picks chip covers the other search types
  rated: RatedFilter;
  likedByMe: boolean;
  // only charts by or crediting accounts the viewer follows
  following: boolean;
  keywords: string;
  authorHandle: string;
};

// a fresh copy each time, so the tag filter isn't shared
export const defaultFilters = (): Filters => ({
  searchType: "newest",
  staffPick: false,
  rated: ratedFromParam(null),
  likedByMe: false,
  following: false,
  sortBy: "published_at",
  sortOrder: "desc",
  keywords: "",
  minRating: null,
  maxRating: null,
  titleIncludes: "",
  descriptionIncludes: "",
  artistsIncludes: "",
  difficulty: "",
  tagFilter: emptyTagFilter(),
  authorHandle: "",
});
const DEFAULT = defaultFilters();

const isSortBy = (value: string | undefined): value is SortBy => (SORT_OPTIONS as readonly (string | undefined)[]).includes(value);

const rating = (value: string | null): number | null =>
  value !== null && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null;

// min/max rating, the substring filters, difficulty and tags, as GET /v1/charts names them
export function fieldsToApiParams(f: ChartFilterFields): ChartParams {
  const params: ChartParams = {};
  if (f.titleIncludes.trim()) params.title_includes = f.titleIncludes.trim();
  if (f.descriptionIncludes.trim()) params.description_includes = f.descriptionIncludes.trim();
  if (f.artistsIncludes.trim()) params.artists_includes = f.artistsIncludes.trim();
  if (f.minRating !== null) params.min_rating = Math.trunc(f.minRating);
  if (f.maxRating !== null) params.max_rating = Math.trunc(f.maxRating);
  if (f.difficulty) params.difficulty = f.difficulty;
  const tags = tagQuery(f.tagFilter);
  if (tags) params.tag_query = JSON.stringify(tags);
  return params;
}

// query for GET /v1/charts; the random search type goes to fetchRandomCharts instead
export function filtersToApiParams(f: Filters): ChartParams {
  const params: ChartParams = {};

  if (f.searchType === "advanced") {
    const tiers = ratedTiers(f.rated);
    if (tiers !== undefined) params.chart_tiers = tiers;
  } else if (f.staffPick) params.chart_tiers = STAFF_PICK_TIERS;
  if (f.likedByMe) params.liked_by = true;
  if (f.following) params.following = true;
  if (f.authorHandle.trim()) params.owner_handle = f.authorHandle.trim();

  if (f.searchType === "newest" || f.searchType === "quick") {
    if (f.keywords.trim()) params.meta_includes = f.keywords.trim();
    params.sort_by = f.searchType === "newest" ? "published_at" : f.sortBy;
    params.sort_order = f.sortOrder;
  } else if (f.searchType === "advanced") {
    Object.assign(params, fieldsToApiParams(f));
    if (!f.titleIncludes.trim() && f.keywords.trim()) params.title_includes = f.keywords.trim();
    params.sort_by = f.sortBy;
    params.sort_order = f.sortOrder;
  }
  return params;
}

// the URL names of the shared fields; a sort goes in as "by:order"
export function fieldsFromQuery(p: URLSearchParams, f: ChartFilterFields): void {
  if (p.get("staff") === "1") f.staffPick = true;
  const [by, order] = (p.get("sort") ?? "").split(":");
  if (isSortBy(by)) f.sortBy = by;
  if (order === "asc" || order === "desc") f.sortOrder = order;
  f.minRating = rating(p.get("min_rating"));
  f.maxRating = rating(p.get("max_rating"));
  f.titleIncludes = p.get("title") ?? "";
  f.artistsIncludes = p.get("artists") ?? "";
  f.descriptionIncludes = p.get("description") ?? "";
  const difficulty = p.get("difficulty");
  f.difficulty = isDifficulty(difficulty) ? difficulty : "";
  f.tagFilter = tagFilterFromParam(p.get("tags"));
}

export function fieldsToQuery(f: ChartFilterFields, q: URLSearchParams, withSort: boolean): void {
  if (f.staffPick) q.set("staff", "1");
  if (withSort) q.set("sort", `${f.sortBy}:${f.sortOrder}`);
  if (f.minRating !== null) q.set("min_rating", String(f.minRating));
  if (f.maxRating !== null) q.set("max_rating", String(f.maxRating));
  if (f.titleIncludes.trim()) q.set("title", f.titleIncludes.trim());
  if (f.artistsIncludes.trim()) q.set("artists", f.artistsIncludes.trim());
  if (f.descriptionIncludes.trim()) q.set("description", f.descriptionIncludes.trim());
  if (f.difficulty) q.set("difficulty", f.difficulty);
  const tags = tagFilterToParam(f.tagFilter);
  if (tags) q.set("tags", tags);
}

export function filtersFromQuery(p: URLSearchParams): Filters {
  const f = defaultFilters();
  fieldsFromQuery(p, f);
  if (p.get("liked") === "1") f.likedByMe = true;
  if (p.get("following") === "1") f.following = true;
  const type = p.get("type");
  if (type === "newest" || type === "quick" || type === "advanced" || type === "random") {
    f.searchType = type;
  } else if (p.get("sort")) {
    // an explicit sort means it's kept; "newest" always sorts by when charts went public
    f.searchType = f.sortBy === "published_at" && f.sortOrder === "desc" ? "newest" : "quick";
  }
  f.rated = ratedFromParam(p.get("rated"));
  f.keywords = p.get("q") ?? "";
  const handle = p.get("sonolus_handle_is");
  if (handle) {
    f.authorHandle = handle;
    f.searchType = "advanced";
  }
  // links from before Rated Charts filtered advanced search with the staff picks chip
  if (f.searchType === "advanced" && f.staffPick && !p.has("rated")) f.rated = ratedFromParam("staff_pick,spotlight");
  return f;
}

export function filtersToQuery(f: Filters): URLSearchParams {
  const q = new URLSearchParams();
  if (f.searchType !== DEFAULT.searchType) q.set("type", f.searchType);
  if (f.keywords.trim()) q.set("q", f.keywords.trim());
  if (f.likedByMe) q.set("liked", "1");
  if (f.following) q.set("following", "1");
  if (f.authorHandle.trim()) q.set("sonolus_handle_is", f.authorHandle.trim());
  if (f.searchType === "advanced") {
    fieldsToQuery({ ...f, staffPick: false }, q, true);
    const rated = ratedToParam(f.rated);
    if (rated) q.set("rated", rated);
  } else {
    if (f.staffPick) q.set("staff", "1");
    if (f.searchType === "quick") q.set("sort", `${f.sortBy}:${f.sortOrder}`);
  }
  return q;
}

export function isDefault(f: Filters): boolean {
  return (
    f.searchType === DEFAULT.searchType &&
    !f.staffPick &&
    allRated(f.rated) &&
    !f.likedByMe &&
    !f.following &&
    f.sortBy === DEFAULT.sortBy &&
    f.sortOrder === "desc" &&
    f.keywords.trim() === "" &&
    f.minRating === null &&
    f.maxRating === null &&
    f.titleIncludes === "" &&
    f.descriptionIncludes === "" &&
    f.artistsIncludes === "" &&
    f.difficulty === "" &&
    tagFilterToParam(f.tagFilter) === "" &&
    f.authorHandle === ""
  );
}

export function activeFilterCount(f: ChartFilterFields & { authorHandle?: string; rated?: RatedFilter }): number {
  let n = 0;
  if (f.staffPick) n++;
  if (f.rated && !allRated(f.rated)) n++;
  if (f.minRating !== null || f.maxRating !== null) n++;
  if (f.difficulty) n++;
  if (tagQuery(f.tagFilter)) n++;
  if (f.authorHandle?.trim()) n++;
  if (f.titleIncludes || f.descriptionIncludes || f.artistsIncludes) n++;
  return n;
}
