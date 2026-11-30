import { error } from "@sveltejs/kit";
import { PROVIDERS } from "$lib/data/index.js";
import type { PageLoad } from "./$types";

// the provider sends people back here, what to do with it lives in this browser's session storage
export const ssr = false;

export const load: PageLoad = ({ params, url }) => {
  const provider = PROVIDERS.find((p) => p === params.provider);
  if (!provider) error(404);
  return {
    provider,
    code: url.searchParams.get("code"),
    state: url.searchParams.get("state"),
    cancelled: url.searchParams.has("error"),
  };
};
