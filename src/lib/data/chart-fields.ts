import { t } from "$lib/i18n.svelte.js";
import type { EditData } from "./api.js";
import { isManualTag } from "./tags.js";
import type { Chart, Difficulty } from "./types.js";

// the text, level, difficulty and tag fields the upload, edit and staff forms share
export type ChartFieldValues = {
  title: string;
  artists: string;
  author: string;
  // number inputs bind to number | null
  rating: number | null;
  difficulty: Difficulty | "";
  // manual official tags only, the server sets the rest
  tags: string[];
  customTags: string[];
  description: string;
};

export const emptyChartFields = (): ChartFieldValues => ({
  title: "",
  artists: "",
  author: "",
  rating: null,
  difficulty: "",
  tags: [],
  customTags: [],
  description: "",
});

export const chartFields = (chart: Chart): ChartFieldValues => ({
  title: chart.title,
  artists: chart.artists,
  author: chart.chart_design,
  rating: chart.rating,
  difficulty: chart.difficulty ?? "",
  tags: chart.tags.filter(isManualTag),
  customTags: [...chart.custom_tags],
  description: chart.description ?? "",
});

// only staff with chart.metadata may set a level with decimals
export function ratingProblem(rating: number | null, wholeOnly: boolean, decimalPlaces: number): string | null {
  if (rating === null || !Number.isFinite(rating)) return t("upload.ratingNumber");
  if (wholeOnly && !Number.isInteger(rating)) return t("upload.ratingWhole");
  return Number(rating.toFixed(decimalPlaces)) === rating ? null : t("upload.ratingPrecision", [decimalPlaces]);
}

// required text only made of spaces gets past the browser's own required check
export function blankField(values: ChartFieldValues, descriptionRequired: boolean): string | null {
  const required: [string, string][] = [
    [values.title, "generic.title"],
    [values.artists, "generic.artists"],
    [values.author, "generic.charter"],
  ];
  if (descriptionRequired) required.push([values.description, "generic.description"]);
  const blank = required.find(([value]) => !value.trim());
  return blank ? t("generic.required", [t(blank[1])]) : null;
}

const sameTags = (a: string[], b: string[]) => [...a].sort().join(",") === [...b].sort().join(",");

// the fields that differ from the saved chart, as PATCH /v1/charts/{id} takes them
// saved is the form's starting point, so a tag list that loads later can't make an untouched manual tag look removed
export function chartFieldChanges(chart: Chart, values: ChartFieldValues, saved: ChartFieldValues = chartFields(chart)): EditData {
  const changes: EditData = {};
  if (values.title.trim() !== chart.title) changes.title = values.title.trim();
  if (values.artists.trim() !== chart.artists) changes.artists = values.artists.trim();
  if (values.author.trim() !== chart.chart_design) changes.author = values.author.trim();
  if (values.rating !== null && values.rating !== chart.rating) changes.rating = values.rating;
  if (values.difficulty !== saved.difficulty) changes.difficulty = values.difficulty || null;
  if (values.description.trim() !== saved.description) changes.description = values.description.trim();
  if (!sameTags(values.tags, saved.tags)) changes.tags = [...values.tags];
  if (JSON.stringify(values.customTags) !== JSON.stringify(chart.custom_tags)) changes.custom_tags = [...values.customTags];
  return changes;
}
