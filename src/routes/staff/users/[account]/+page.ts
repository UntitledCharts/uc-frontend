import { error } from "@sveltejs/kit";
import { fetchAccountByHandle, fetchAccountStats } from "$lib/data/index.js";
import type { PageLoad } from "./$types";

// opened by handle or account id, like profile pages
export const load: PageLoad = async ({ params, fetch, parent }) => {
  await parent();
  const profile = await fetchAccountByHandle(fetch, params.account);
  if (!profile) error(404);
  return { account: profile.account, stats: await fetchAccountStats(fetch, profile.account.sonolus_id) };
};
