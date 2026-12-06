import type { PreviewResources } from "$lib/chart-preview";
import { normalizeResourceLocale, resourceTranslationLocale } from "./resources.js";
import { PREVIEW_RESOURCE_KINDS, type Resource } from "./types.js";

// the engine, sound effect, skin and particle the chart preview plays with, by name
export type PreviewSelection = Record<(typeof PREVIEW_RESOURCE_KINDS)[number], string>;

const COOKIE = "preview-resources";
const YEAR = 31536000;

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const sortOrder = (engine: Resource): number => {
  const order = engine.settings.sort_order;
  return typeof order === "number" ? order : Number.POSITIVE_INFINITY;
};
function find(list: Resource[], kind: keyof PreviewSelection, name: string | null | undefined) {
  if (name == null) return undefined;
  const matching = list.filter((resource) => resource.kind === kind);
  const canonical = matching.find((resource) => resource.name === name);
  if (canonical) return canonical;
  const aliases = matching.filter((resource) => resource.aliases.includes(name));
  return aliases.length === 1 ? aliases[0] : undefined;
}

export function defaultEngine(list: Resource[]): Resource | undefined {
  return list.filter((resource) => resource.kind === "engine").sort((a, b) =>
    Number(b.settings.is_default === true) - Number(a.settings.is_default === true) ||
    sortOrder(a) - sortOrder(b) ||
    (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  )[0];
}

// the skin set for the site language: an exact locale first, then its Sonolus code (zh_tw finds zht), then the same language
function localeSkin(locales: Record<string, unknown>, lang: string): string | null {
  const entries = Object.entries(locales);
  const exact = normalizeResourceLocale(lang);
  const sonolus = resourceTranslationLocale(lang);
  const found = entries.find(([locale]) => normalizeResourceLocale(locale) === exact)
    ?? entries.find(([locale]) => normalizeResourceLocale(locale) === sonolus)
    ?? entries.find(([locale]) => resourceTranslationLocale(locale) === sonolus);
  return found ? text(found[1]) : null;
}

// a skin with the files the preview loads
const loadable = (skin: Resource | undefined): skin is Resource => !!skin?.files.data && !!skin.files.texture;

// the first skin the preview can load: the one set for the site language, then the engine's own, then any in the
// catalog, passing over the unavailable ones. With none loadable, the engine's own or the first, as before, so the
// preview reports the failure.
function defaultSkin(list: Resource[], engine: Resource, lang: string, unavailable: ReadonlySet<string>): Resource | undefined {
  const own = find(list, "skin", text(engine.settings.skin));
  const skins = list.filter((resource) => resource.kind === "skin");
  return [find(list, "skin", localeSkin(record(engine.settings.skin_locales), lang)), own, ...skins]
    .find((skin) => loadable(skin) && !unavailable.has(skin.name))
    ?? own
    ?? skins[0];
}

// unavailable names skins whose files were found missing, which the default then passes over
export function defaultSelection(list: Resource[], lang: string, unavailable: ReadonlySet<string> = new Set()): PreviewSelection | null {
  const engine = defaultEngine(list);
  if (!engine) return null;
  const wanted = { effect: text(engine.settings.effect), particle: text(engine.settings.particle) };
  const pick = (kind: "effect" | "particle") => find(list, kind, wanted[kind]) ?? list.find((resource) => resource.kind === kind);
  const skin = defaultSkin(list, engine, lang, unavailable);
  const effect = pick("effect");
  const particle = pick("particle");
  if (!skin || !effect || !particle) return null;
  return { engine: engine.name, skin: skin.name, effect: effect.name, particle: particle.name };
}

// What fetching a skin's files the way the preview does shows: missing (a 4xx), failing (a server error, a rate
// limit or timeout answer, or a failure only this skin has while the control file loads), fine, or unknown (no
// answer in time, or the control file fails too, as when offline).
export type SkinCheck = "missing" | "failing" | "fine" | "unknown";

export async function checkSkinFiles(skin: Resource, control: string | null, timeout = 8000): Promise<SkinCheck> {
  const urls = [skin.files.data, skin.files.texture];
  if (urls.some((url) => !url)) return "missing";
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeout);
  const status = async (url: string): Promise<number | "rejected" | "timeout"> => {
    try {
      const response = await fetch(url, { signal: abort.signal });
      void response.body?.cancel();
      return response.status;
    } catch {
      return abort.signal.aborted ? "timeout" : "rejected";
    }
  };
  try {
    const results = await Promise.all(urls.map((url) => status(url as string)));
    // 408 and 429 pass with time, so they count as failing, which takes twice, rather than missing
    const passing = (result: number) => result === 408 || result === 429 || result >= 500;
    if (results.some((result) => typeof result === "number" && result >= 400 && !passing(result))) return "missing";
    if (results.some((result) => typeof result === "number" && passing(result))) return "failing";
    if (results.includes("timeout")) return "unknown";
    if (!results.includes("rejected")) return "fine";
    const controlled = control ? await status(control) : "rejected";
    return typeof controlled === "number" && controlled < 400 ? "failing" : "unknown";
  } finally {
    clearTimeout(timer);
    abort.abort();
  }
}

// the saved choice for each kind that still exists, the default for the rest
export function readSelection(list: Resource[], lang: string, unavailable: ReadonlySet<string> = new Set()): PreviewSelection | null {
  const selection = defaultSelection(list, lang, unavailable);
  if (!selection) return null;
  const saved = savedSelection();
  for (const kind of PREVIEW_RESOURCE_KINDS) {
    const resource = find(list, kind, text(saved[kind]));
    if (resource) selection[kind] = resource.name;
  }
  return selection;
}

// whether the skin is the one saved from the resource picker
export function isSavedSkin(list: Resource[], name: string): boolean {
  return find(list, "skin", text(savedSelection().skin))?.name === name;
}

function savedSelection(): Record<string, unknown> {
  if (typeof document === "undefined") return {};
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${COOKIE}=`));
  if (!entry) return {};
  try {
    return record(JSON.parse(decodeURIComponent(entry.slice(COOKIE.length + 1))));
  } catch {
    return {};
  }
}

// the defaults aren't saved, so they follow whatever Sonolus defaults to later
// The skin only when it was chosen, so a default skin kept after failing isn't pinned for later visits.
export function saveSelection(selection: PreviewSelection, defaults: PreviewSelection | null, skinChosen: boolean): void {
  // each kind on its own, so one changed kind doesn't pin the default of the others
  const kept = PREVIEW_RESOURCE_KINDS.filter((kind) => selection[kind] !== defaults?.[kind] && (kind !== "skin" || skinChosen));
  const chosen = Object.fromEntries(kept.map((kind) => [kind, selection[kind]]));
  const same = Object.keys(chosen).length === 0;
  const value = same ? "" : encodeURIComponent(JSON.stringify(chosen));
  document.cookie = `${COOKIE}=${value}; path=/; max-age=${same ? 0 : YEAR}; samesite=lax`;
}

// straight from the CDN, which allows the site's origin, null when a file is missing
// the engine's settings move some option defaults, as Sonolus shows them
function engineDefaults(engine: Resource): Record<string, number> {
  const options: Record<string, number> = {};
  for (const [name, override] of Object.entries(record(engine.settings.config_overrides))) {
    const value = record(override).def;
    if (typeof value === "number") options[name] = value;
  }
  return options;
}

// the configuration of an engine found by name or alias, with the defaults its settings move
export function engineConfiguration(list: Resource[], name: string): { url: string; defaults: Record<string, number> } | null {
  const engine = find(list, "engine", name);
  const url = engine?.files.configuration;
  return engine && url ? { url, defaults: engineDefaults(engine) } : null;
}

export function previewResources(list: Resource[], selection: PreviewSelection): PreviewResources | null {
  const engine = find(list, "engine", selection.engine);
  const skin = find(list, "skin", selection.skin);
  const effect = find(list, "effect", selection.effect);
  const particle = find(list, "particle", selection.particle);
  if (!engine || !skin || !effect || !particle) return null;
  const file = (resource: Resource, field: string) => resource.files[field] ?? null;
  const watch = file(engine, "watchData");
  const configuration = file(engine, "configuration");
  const skinData = file(skin, "data");
  const skinTexture = file(skin, "texture");
  const particleData = file(particle, "data");
  const particleTexture = file(particle, "texture");
  const effectData = file(effect, "data");
  const effectAudio = file(effect, "audio");
  if (!watch || !configuration || !skinData || !skinTexture || !particleData || !particleTexture || !effectData || !effectAudio)
    return null;
  const options = engineDefaults(engine);
  return {
    watch,
    configuration,
    rom: file(engine, "rom"),
    skin: { data: skinData, texture: skinTexture },
    particle: { data: particleData, texture: particleTexture },
    effect: { data: effectData, audio: effectAudio },
    options,
  };
}
