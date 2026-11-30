import { isKnownTag } from "./tags.js";

// simple mode is chips that all must match, advanced mode is nested all of / any of groups, both become tag_query

export type TagCondition = { tag: string; exclude: boolean };
export type TagGroup = { match: "all" | "any"; items: TagItem[] };
export type TagItem = TagCondition | TagGroup;
export type TagFilter = { mode: "simple" | "advanced"; chips: TagCondition[]; root: TagGroup };

export type TagQuery = { tag: string } | { and: TagQuery[] } | { or: TagQuery[] } | { not: TagQuery };

// the api caps queries at 8 levels and 32 tags, an excluded tag in a level 6 group sits at level 8
export const MAX_GROUP_LEVEL = 6;
export const MAX_QUERY_TAGS = 32;

export const isGroup = (item: TagItem): item is TagGroup => "items" in item;

export const emptyTagFilter = (): TagFilter => ({ mode: "simple", chips: [], root: { match: "all", items: [] } });

export function countTags(group: TagGroup): number {
  return group.items.reduce((n, item) => n + (isGroup(item) ? countTags(item) : 1), 0);
}

function groupLevels(group: TagGroup): number {
  return 1 + Math.max(0, ...group.items.filter(isGroup).map(groupLevels));
}

function groupQuery(group: TagGroup): TagQuery | null {
  const parts = group.items
    .map((item) => (isGroup(item) ? groupQuery(item) : item.exclude ? { not: { tag: item.tag } } : { tag: item.tag }))
    .filter((part): part is TagQuery => part !== null);
  if (parts.length <= 1) return parts[0] ?? null;
  return group.match === "all" ? { and: parts } : { or: parts };
}

export function tagQuery(filter: TagFilter): TagQuery | null {
  return filter.mode === "simple" ? groupQuery({ match: "all", items: filter.chips }) : groupQuery(filter.root);
}

export function chipState(filter: TagFilter, tag: string): "include" | "exclude" | null {
  const chip = filter.chips.find((c) => c.tag === tag);
  return chip ? (chip.exclude ? "exclude" : "include") : null;
}

// off, then must include, then must not include, then off again
// an edited chip list replaces whatever advanced tree it came from
export function cycleChip(filter: TagFilter, tag: string): void {
  const index = filter.chips.findIndex((c) => c.tag === tag);
  if (index === -1) filter.chips.push({ tag, exclude: false });
  else if (!filter.chips[index].exclude) filter.chips[index].exclude = true;
  else filter.chips.splice(index, 1);
  filter.root = { match: "all", items: filter.chips.map((c) => ({ ...c })) };
}

// chips of a flat "all of" group, null when the group can't be shown as chips
function asChips(group: TagGroup): TagCondition[] | null {
  const conditions = group.items.filter((item): item is TagCondition => !isGroup(item));
  if (conditions.length !== group.items.length) return null;
  if (group.match === "any" && conditions.length > 1) return null;
  if (new Set(conditions.map((c) => c.tag)).size !== conditions.length) return null;
  return conditions.map((c) => ({ ...c }));
}

// the current filter carries over when the other mode can show it
export function setTagMode(filter: TagFilter, mode: TagFilter["mode"]): void {
  if (mode === filter.mode) return;
  if (mode === "advanced" && (filter.chips.length || !filter.root.items.length))
    filter.root = { match: "all", items: filter.chips.map((c) => ({ ...c })) };
  if (mode === "simple") filter.chips = asChips(filter.root) ?? [];
  filter.mode = mode;
}

// url form: simple "gimmick,-stamina", advanced "all(gimmick,any(fingers_3,-stamina))", a minus excludes
const conditionText = (c: TagCondition) => `${c.exclude ? "-" : ""}${c.tag}`;
const groupText = (group: TagGroup): string =>
  `${group.match}(${group.items.map((item) => (isGroup(item) ? groupText(item) : conditionText(item))).join(",")})`;

export function tagFilterToParam(filter: TagFilter): string {
  if (filter.mode === "simple") return filter.chips.map(conditionText).join(",");
  return filter.root.items.length ? groupText(filter.root) : "";
}

const TAG = /^-?[a-z0-9_]+$/;

function parseCondition(text: string): TagCondition | null {
  if (!TAG.test(text)) return null;
  const exclude = text.startsWith("-");
  const tag = exclude ? text.slice(1) : text;
  return isKnownTag(tag) ? { tag, exclude } : null;
}

function parseGroup(text: string, at: number): { group: TagGroup; end: number } | null {
  const open = text.indexOf("(", at);
  const match = text.slice(at, open);
  if (match !== "all" && match !== "any") return null;
  const group: TagGroup = { match, items: [] };
  let i = open + 1;
  while (i < text.length && text[i] !== ")") {
    if (text.startsWith("all(", i) || text.startsWith("any(", i)) {
      const inner = parseGroup(text, i);
      if (!inner) return null;
      group.items.push(inner.group);
      i = inner.end;
    } else {
      const stop = text.slice(i).search(/[,)]/);
      const end = stop === -1 ? text.length : i + stop;
      const condition = parseCondition(text.slice(i, end));
      if (condition) group.items.push(condition);
      i = end;
    }
    if (text[i] === ",") i++;
  }
  return text[i] === ")" ? { group, end: i + 1 } : null;
}

export function tagFilterFromParam(value: string | null): TagFilter {
  const filter = emptyTagFilter();
  const text = (value ?? "").replace(/\s+/g, "");
  if (text.startsWith("all(") || text.startsWith("any(")) {
    const parsed = parseGroup(text, 0);
    if (parsed && parsed.end === text.length && groupLevels(parsed.group) <= MAX_GROUP_LEVEL && countTags(parsed.group) <= MAX_QUERY_TAGS)
      return { ...filter, mode: "advanced", root: parsed.group };
    return filter;
  }
  const seen = new Set<string>();
  for (const part of text.split(",")) {
    const condition = parseCondition(part);
    if (condition && !seen.has(condition.tag) && filter.chips.length < MAX_QUERY_TAGS) {
      seen.add(condition.tag);
      filter.chips.push(condition);
    }
  }
  return filter;
}
