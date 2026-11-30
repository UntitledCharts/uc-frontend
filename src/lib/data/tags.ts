import { hasMessage, t } from "$lib/i18n.svelte.js";
import { officialTags } from "$lib/state/official-tags.svelte.js";
import { DIFFICULTIES, type Chart, type Difficulty, type OfficialTag } from "./types.js";

// difficulty names stay in english in every language
export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  other: "Other",
  append: "Append",
  master: "Master",
  expert: "Expert",
  hard: "Hard",
  normal: "Normal",
  easy: "Easy",
};

export const isDifficulty = (value: string | null): value is Difficulty =>
  (DIFFICULTIES as readonly (string | null)[]).includes(value);

// "" stands for no difficulty, worded by `empty`
export const difficultyOptions = (empty: string): { value: Difficulty | ""; label: string }[] => [
  { value: "", label: empty },
  ...DIFFICULTIES.map((value) => ({ value, label: DIFFICULTY_NAMES[value] })),
];

export function tagInfo(tag: string): OfficialTag | undefined {
  return officialTags.list.find((info) => info.tag === tag);
}

// every tag counts as known while the list is missing
export const isKnownTag = (tag: string): boolean => !officialTags.list.length || !!tagInfo(tag);

export const isManualTag = (tag: string): boolean => !!tagInfo(tag)?.manual;

export const manualTags = (): OfficialTag[] => officialTags.list.filter((info) => info.manual);

const message = (key: string): string | undefined => (hasMessage(key) ? t(key) : undefined);

export const tagName = (tag: string): string => message(tagInfo(tag)?.name_key ?? `tags.${tag}.name`) ?? tag;

export const tagDescription = (tag: string): string | undefined =>
  message(tagInfo(tag)?.description_key ?? `tags.${tag}.description`);

export const tagLabel = (tag: string): string => (tagInfo(tag)?.warning ? `⚠️ ${tagName(tag)}` : tagName(tag));

function rank(tag: string): number {
  const index = officialTags.list.findIndex((info) => info.tag === tag);
  return index === -1 ? officialTags.list.length : index;
}

// the api already lists warning tags first
export const inTagOrder = (tags: string[]): string[] => [...tags].sort((a, b) => rank(a) - rank(b));

// picking a tag drops the ones it can't be used with
export function pickTag(tags: string[], tag: string): string[] {
  const exclusive = tagInfo(tag)?.exclusive_with ?? [];
  return inTagOrder([...tags.filter((other) => other !== tag && !exclusive.includes(other)), tag]);
}

export type ChartLabel = { key: string; text: string; title?: string };

// difficulty, then official tags, custom tags never show here
export function chartLabels(chart: Pick<Chart, "difficulty" | "tags">): ChartLabel[] {
  const difficulty = chart.difficulty ? [{ key: `difficulty:${chart.difficulty}`, text: DIFFICULTY_NAMES[chart.difficulty] }] : [];
  return [
    ...difficulty,
    ...inTagOrder(chart.tags).map((tag) => ({ key: tag, text: tagLabel(tag), title: tagDescription(tag) })),
  ];
}
