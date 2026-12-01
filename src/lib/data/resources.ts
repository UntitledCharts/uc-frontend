import type { ResourceKind } from "./types.js";
import type { FileKind } from "./uploads.js";

export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  engine: "generic.engines",
  effect: "generic.soundEffects",
  skin: "generic.skins",
  particle: "generic.particles",
  background: "resources.backgrounds",
};

// name is the Sonolus item field and the key in a resource's files, field the one the API reports errors under
export type ResourceSlot = { name: string; field: string; kind: FileKind; optional?: boolean };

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
    { name: "image", field: "image", kind: "resourceImage" },
    { name: "configuration", field: "configuration", kind: "resourceData" },
  ],
};

// the data upload is the one form field named apart from the item field
export const slotFormField = (slot: ResourceSlot): string => (slot.field === "data" ? "data_file" : slot.field);

const LOCALIZE = "##LOCALIZE:";

export function localizedResourceText(text: string, locale: string): string {
  function translate(expression: string): string | undefined {
    if (!expression.startsWith(LOCALIZE)) return undefined;
    try {
      const translations: unknown = JSON.parse(expression.slice(LOCALIZE.length));
      if (!translations || typeof translations !== "object" || Array.isArray(translations)) return undefined;
      const entries = Object.entries(translations);
      if (!entries.length || entries.some(([, value]) => typeof value !== "string")) return undefined;
      const normalize = (tag: string) => tag.toLowerCase().replaceAll("_", "-");
      return entries.find(([tag]) => normalize(tag) === normalize(locale))?.[1]
        ?? entries.find(([tag]) => tag === "en")?.[1]
        ?? entries[0][1];
    } catch {
      return undefined;
    }
  }

  return translate(text) ?? text.split("\n").map((line) => translate(line) ?? line).join("\n");
}
