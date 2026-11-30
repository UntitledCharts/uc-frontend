import type { ResourceKind } from "./types.js";
import type { FileKind } from "./uploads.js";

export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  engine: "generic.engines",
  effect: "generic.soundEffects",
  skin: "generic.skins",
  particle: "generic.particles",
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
};

// the data upload is the one form field named apart from the item field
export const slotFormField = (slot: ResourceSlot): string => (slot.field === "data" ? "data_file" : slot.field);
