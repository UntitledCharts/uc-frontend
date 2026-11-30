import { API_URL } from "$lib/config.js";
import { t } from "$lib/i18n.svelte.js";

// what GET /v1/limits accepts for a chart's text, custom tags, level and files
export type Limits = {
  files: { jacket: number; chart: number; audio: number; preview: number; background: number; avatar: number; banner: number; resource: number };
  text: {
    title: number;
    artists: number;
    author: number;
    description: number;
    account_description: number;
    per_tag: number;
    tags_count: number;
    comment: number;
    review_note: number;
    notice: number;
    notification_title: number;
    notification_content: number;
    report_explanation: number;
    report_note: number;
    resource_title: number;
    resource_subtitle: number;
    resource_description: number;
    resource_author: number;
  };
  rating: { min: number; max: number; decimal_places: number };
  min_music_seconds: number;
};

const numbers = (value: unknown): value is Record<string, number> =>
  !!value && typeof value === "object" && Object.values(value).every((item) => typeof item === "number");

// the API's whole answer, or undefined when any part is missing: the backend requires every value
export function readLimits(body: unknown): Limits | undefined {
  const json = body as { files?: unknown; text?: unknown; rating?: unknown; min_music_seconds?: unknown } | null;
  if (!json || !numbers(json.files) || !numbers(json.text) || !numbers(json.rating) || typeof json.min_music_seconds !== "number") return;
  const { tag, ...text } = json.text;
  const limits = {
    files: json.files,
    text: { ...text, per_tag: tag },
    rating: json.rating,
    min_music_seconds: json.min_music_seconds,
  } as unknown as Limits;
  const fileKeys: (keyof Limits["files"])[] = ["jacket", "chart", "audio", "preview", "background", "avatar", "banner", "resource"];
  const textKeys: (keyof Limits["text"])[] = [
    "title",
    "artists",
    "author",
    "description",
    "account_description",
    "per_tag",
    "tags_count",
    "comment",
    "review_note",
    "notice",
    "notification_title",
    "notification_content",
    "report_explanation",
    "report_note",
    "resource_title",
    "resource_subtitle",
    "resource_description",
    "resource_author",
  ];
  const ratingKeys: (keyof Limits["rating"])[] = ["min", "max", "decimal_places"];
  const complete =
    fileKeys.every((key) => typeof limits.files[key] === "number") &&
    textKeys.every((key) => typeof limits.text[key] === "number") &&
    ratingKeys.every((key) => typeof limits.rating[key] === "number");
  return complete ? limits : undefined;
}

const mb = (bytes: number) => `${Math.round((bytes / 1048576) * 10) / 10} MB`;

// The first thing that breaks a limit, worded for the person filling the form, or null when all is fine.
export function checkLimits(
  limits: Limits,
  input: { customTags: string[]; rating: number; files: Partial<Record<keyof Limits["files"], File | null | undefined>> },
): string | null {
  if (input.customTags.length > limits.text.tags_count) return t("upload.tooManyTags", [String(limits.text.tags_count)]);
  const long = input.customTags.find((tag) => tag.length > limits.text.per_tag);
  if (long) return t("upload.tagTooLong", [long, String(limits.text.per_tag)]);
  if (input.rating < limits.rating.min || input.rating > limits.rating.max)
    return t("upload.ratingRange", [String(limits.rating.min), String(limits.rating.max)]);
  for (const [kind, file] of Object.entries(input.files) as [keyof Limits["files"], File | null | undefined][]) {
    if (file && file.size > limits.files[kind]) return t("upload.fileTooLarge", [file.name, mb(limits.files[kind])]);
  }
  return null;
}
