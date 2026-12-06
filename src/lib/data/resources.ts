import type { ResourceKind } from "./types.js";
import type { FileKind } from "./uploads.js";

export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  engine: "generic.engines",
  effect: "generic.soundEffects",
  skin: "generic.skins",
  particle: "generic.particles",
  background: "resources.backgrounds",
};

export function staffResourceHref(kind: ResourceKind, name: string, id?: string): string {
  const path = `/staff/resources/${kind}/${encodeURIComponent(name)}`;
  return id ? `${path}?resourceId=${encodeURIComponent(id)}` : path;
}

// name is the Sonolus item field and the key in a resource's files, field the one the API reports errors under
export type ResourceSlot = { name: string; field: string; kind: FileKind; optional?: boolean; label?: string };

const THUMBNAIL: ResourceSlot = { name: "thumbnail", field: "thumbnail", kind: "resourceImage" };
const DATA: ResourceSlot = { name: "data", field: "data", kind: "resourceData" };
const TEXTURE: ResourceSlot = { name: "texture", field: "texture", kind: "resourceImage" };

// every file is required apart from an engine's rom
export const RESOURCE_SLOTS: Record<ResourceKind, ResourceSlot[]> = {
  engine: [
    THUMBNAIL,
    { name: "playData", field: "play_data", kind: "resourceData" },
    { name: "watchData", field: "watch_data", kind: "resourceData" },
    { name: "previewData", field: "preview_data", kind: "resourceData" },
    { name: "tutorialData", field: "tutorial_data", kind: "resourceData" },
    { name: "configuration", field: "configuration", kind: "resourceData" },
    { name: "rom", field: "rom", kind: "resourceRom", optional: true },
  ],
  effect: [THUMBNAIL, DATA, { name: "audio", field: "audio", kind: "resourceArchive" }],
  skin: [THUMBNAIL, DATA, TEXTURE],
  particle: [THUMBNAIL, DATA, TEXTURE],
  background: [
    THUMBNAIL,
    DATA,
    { name: "image", field: "image", kind: "resourceImage", label: "generic.backgroundImage" },
    { name: "configuration", field: "configuration", kind: "resourceData" },
  ],
};

// the data upload is the one form field named apart from the item field
export const slotFormField = (slot: ResourceSlot): string => (slot.field === "data" ? "data_file" : slot.field);
export const slotLabel = (slot: ResourceSlot): string => slot.label ?? `resources.slots.${slot.name}`;

const LOCALIZE = "##LOCALIZE:";

export const normalizeResourceLocale = (tag: string): string => tag.trim().toLowerCase().replaceAll("_", "-");

// Locales supported by the Sonolus client for ##LOCALIZE text.
export const RESOURCE_TRANSLATION_LOCALES = ["en", "ko", "ja", "zhs", "zht", "el", "es", "fr", "id", "it", "ru", "tr"] as const;

export function resourceTranslationLocale(locale: string): string {
  const normalized = normalizeResourceLocale(locale);
  const [language, ...subtags] = normalized.split("-");
  if (language !== "zh") return normalized;
  return subtags.some((tag) => tag === "hant" || tag === "hk" || tag === "tw" || tag === "mo") ? "zht" : "zhs";
}

export type ResourceTranslation = { locale: string; text: string };

export function splitResourceTextPrefix(text: string): { prefix: string; expression: string } {
  // Keep Sonolus text functions that wrap the localized argument.
  let expression = text;
  while (expression.startsWith("#") && !expression.startsWith(LOCALIZE)) {
    const colon = expression.indexOf(":");
    if (colon === -1 || expression.slice(0, colon) === "##") break;
    expression = expression.slice(colon + 1);
  }
  return { prefix: text.slice(0, text.length - expression.length), expression };
}

export function parseResourceTranslations(text: string): { prefix: string; rows: ResourceTranslation[] } | null {
  const { prefix, expression } = splitResourceTextPrefix(text);
  if (!expression.startsWith(LOCALIZE)) return null;
  try {
    const translations: unknown = JSON.parse(expression.slice(LOCALIZE.length));
    if (!translations || typeof translations !== "object" || Array.isArray(translations)) return null;
    const entries = Object.entries(translations);
    if (!entries.length || entries.some(([locale, value]) => !locale || typeof value !== "string")) return null;
    return {
      prefix,
      rows: entries.map(([locale, text]) => ({ locale, text })),
    };
  } catch {
    return null;
  }
}

export function serializeResourceTranslations(prefix: string, rows: ResourceTranslation[]): string {
  const ordered = [...rows].sort((a, b) => Number(b.locale === "en") - Number(a.locale === "en"));
  const translations = Object.fromEntries(ordered.map(({ locale, text }) => [locale, text]));
  return prefix + LOCALIZE + JSON.stringify(translations);
}

export function localizedResourceText(text: string, locale: string): string {
  const normalized = resourceTranslationLocale(locale);
  function translate(expression: string): string | undefined {
    const localized = parseResourceTranslations(expression);
    if (!localized) return undefined;
    return localized.rows.find(({ locale }) => normalizeResourceLocale(locale) === normalized)?.text
      ?? localized.rows.find(({ locale }) => resourceTranslationLocale(locale) === normalized)?.text
      ?? localized.rows.find(({ locale }) => locale === "en")?.text
      ?? localized.rows[0].text;
  }

  return translate(text) ?? text.split("\n").map((line) => translate(line) ?? line).join("\n");
}
