import type { PreviewResources } from "$lib/chart-preview";
import { RESOURCE_KINDS, type Resource, type ResourceKind } from "./types.js";

// the engine, sound effect, skin and particle the chart preview plays with, by name
export type PreviewSelection = Record<ResourceKind, string>;

const COOKIE = "preview-resources";
const YEAR = 31536000;

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const sortOrder = (engine: Resource): number => {
  const order = engine.settings.sort_order;
  return typeof order === "number" ? order : Number.POSITIVE_INFINITY;
};
const find = (list: Resource[], kind: ResourceKind, name: string | null | undefined) =>
  list.find((resource) => resource.kind === kind && resource.name === name);

// what Sonolus picks: its first engine, with that engine's skin for the language, effect and particle
export function defaultSelection(list: Resource[], lang: string): PreviewSelection | null {
  const engine = list.filter((resource) => resource.kind === "engine").sort((a, b) => sortOrder(a) - sortOrder(b))[0];
  if (!engine) return null;
  const wanted: PreviewSelection = {
    engine: engine.name,
    skin: text(record(engine.settings.skin_locales)[lang]) ?? text(engine.settings.skin) ?? "",
    effect: text(engine.settings.effect) ?? "",
    particle: text(engine.settings.particle) ?? "",
  };
  const selection = {} as PreviewSelection;
  for (const kind of RESOURCE_KINDS) {
    const name = (find(list, kind, wanted[kind]) ?? list.find((resource) => resource.kind === kind))?.name;
    if (!name) return null;
    selection[kind] = name;
  }
  return selection;
}

// the saved choice for each kind that still exists, the default for the rest
export function readSelection(list: Resource[], lang: string): PreviewSelection | null {
  const selection = defaultSelection(list, lang);
  if (!selection) return null;
  const saved = savedSelection();
  for (const kind of RESOURCE_KINDS) if (find(list, kind, text(saved[kind]))) selection[kind] = saved[kind] as string;
  return selection;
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
export function saveSelection(selection: PreviewSelection, defaults: PreviewSelection | null): void {
  const same = !!defaults && RESOURCE_KINDS.every((kind) => selection[kind] === defaults[kind]);
  const value = same ? "" : encodeURIComponent(JSON.stringify(selection));
  document.cookie = `${COOKIE}=${value}; path=/; max-age=${same ? 0 : YEAR}; samesite=lax`;
}

// straight from the CDN, which allows the site's origin, null when a file is missing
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
  // the engine's settings move some option defaults, as Sonolus shows them
  const options: Record<string, number> = {};
  for (const [name, override] of Object.entries(record(engine.settings.config_overrides))) {
    const value = record(override).def;
    if (typeof value === "number") options[name] = value;
  }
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
