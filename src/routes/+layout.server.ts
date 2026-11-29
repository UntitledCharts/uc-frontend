import { API_URL } from "$lib/config.js";
import { mapOfficialTags } from "$lib/data/api.js";
import type { OfficialTag } from "$lib/data/types.js";
import type { LayoutServerLoad } from "./$types";

const ASSETS_TTL_MS = 300_000;
const ASSETS_RETRY_MS = 30_000;

// site-wide lists every page needs, a failed fetch keeps the last copy and retries sooner
function cached<T>(path: string, read: (body: unknown) => T | undefined, initial: T): (fetchFn: typeof fetch) => Promise<T> {
  let entry = { value: initial, expires: 0 };
  return async (fetchFn) => {
    if (Date.now() < entry.expires) return entry.value;
    try {
      const res = await fetchFn(`${API_URL}${path}`);
      if (!res.ok) throw new Error(String(res.status));
      const value = read(await res.json());
      if (value === undefined) throw new Error(path);
      entry = { value, expires: Date.now() + ASSETS_TTL_MS };
    } catch {
      entry = { value: entry.value, expires: Date.now() + ASSETS_RETRY_MS };
    }
    return entry.value;
  };
}

type AssetsBody = { banner_webp?: { url: string } | null; banner?: { url: string } | null };

const defaultBanner = cached<string | null>(
  "/v1/assets",
  (body) => (body as AssetsBody).banner_webp?.url ?? (body as AssetsBody).banner?.url ?? null,
  null,
);
const officialTags = cached<OfficialTag[]>("/v1/tags", (body) => mapOfficialTags(body) ?? undefined, []);

export const load: LayoutServerLoad = async ({ locals, fetch }) => {
  const [banner, tags] = await Promise.all([defaultBanner(fetch), officialTags(fetch)]);
  return { lang: locals.lang, discord: locals.discord, defaultBanner: banner, officialTags: tags };
};
