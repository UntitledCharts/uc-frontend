import type { OfficialTag } from "$lib/data/types.js";

export const officialTags = $state<{ list: OfficialTag[] }>({ list: [] });

export function useOfficialTags(list: OfficialTag[]): void {
  officialTags.list = list;
}
