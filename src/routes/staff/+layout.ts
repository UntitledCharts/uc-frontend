import { error } from "@sveltejs/kit";
import { fetchMe, STAFF_PERMISSIONS } from "$lib/data/index.js";
import { storedSessionKey } from "$lib/state/session.svelte";
import type { LayoutLoad } from "./$types";

export const ssr = false;

// the staff dashboard looks like any missing page to everyone without a staff permission
export const load: LayoutLoad = async ({ fetch }) => {
  const key = storedSessionKey();
  const account = key ? await fetchMe(fetch, key) : null;
  if (!account?.permissions.some((p) => STAFF_PERMISSIONS.includes(p))) error(404);
  return { permissions: account.permissions };
};
