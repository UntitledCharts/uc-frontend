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

// The locale codes Sonolus uses as ##LOCALIZE keys, from https://i18n.sonolus.com/list.json, English first.
export const RESOURCE_TRANSLATION_LOCALES = [
  "en", "el", "es", "fr", "id", "it", "ja", "ko", "pt", "ru", "tr", "vi", "zhs", "zht",
] as const;

// The Sonolus code for a site or BCP 47 language tag: zh_tw becomes zht, zh-CN becomes zhs, ko-KR becomes ko.
export function resourceTranslationLocale(locale: string): string {
  const normalized = normalizeResourceLocale(locale);
  const [language, ...subtags] = normalized.split("-");
  if (language === "zh") {
    return subtags.some((tag) => tag === "hant" || tag === "tw" || tag === "hk" || tag === "mo") ? "zht" : "zhs";
  }
  return (RESOURCE_TRANSLATION_LOCALES as readonly string[]).includes(language) ? language : normalized;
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

// Untranslated rows are left out, so Sonolus falls back to English for them instead of showing blank text,
// and English alone stays plain text since that is what every locale would show. It stays wrapped inside a text
// function such as #PREFIX_LIST:, where the site shows the plain argument differently, and when it starts with #,
// after any spaces, since plain (and trimmed when saved) it would read as a text key or a ##LOCALIZE expression.
export function serializeResourceTranslations(prefix: string, rows: ResourceTranslation[]): string {
  // text that is only spaces counts as untranslated too, so it never stands in as a blank translation
  const filled = rows.filter(({ text }) => text.trim() !== "");
  if (!filled.length) return prefix;
  if (!prefix && filled.length === 1 && filled[0].locale === "en" && !filled[0].text.trimStart().startsWith("#")) return filled[0].text;
  return prefix + LOCALIZE + JSON.stringify(Object.fromEntries(filled.map(({ locale, text }) => [locale, text])));
}

export function localizedResourceText(text: string, locale: string): string {
  const exact = normalizeResourceLocale(locale);
  const sonolus = resourceTranslationLocale(locale);
  function translate(expression: string): string | undefined {
    const localized = parseResourceTranslations(expression);
    if (!localized) return undefined;
    const { rows } = localized;
    // text of only spaces is untranslated, as it is when saving
    const pick = (matches: (locale: string) => boolean) => rows.find((row) => row.text.trim() !== "" && matches(row.locale))?.text;
    // the site language (its exact tag, then its Sonolus code such as zht, then another tag for it),
    // then English, then whichever translation comes first
    return pick((tag) => normalizeResourceLocale(tag) === exact)
      ?? pick((tag) => normalizeResourceLocale(tag) === sonolus)
      ?? pick((tag) => resourceTranslationLocale(tag) === sonolus)
      ?? pick((tag) => tag === "en")
      ?? pick((tag) => resourceTranslationLocale(tag) === "en")
      ?? pick(() => true)
      ?? rows[0].text;
  }

  return translate(text) ?? text.split("\n").map((line) => translate(line) ?? line).join("\n");
}
