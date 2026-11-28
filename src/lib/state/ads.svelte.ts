import { ADSENSE_CLIENT } from "$lib/config.js";
import { session } from "$lib/state/session.svelte.js";

export const ADSENSE_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

// set when the AdSense script can't load (usually an ad blocker), so the reserved boxes fold away
export const adScript = $state({ failed: false });

// signed-in mods and admins see no ads at all
export function adFree() {
  return session.user !== null && session.user.role !== "User";
}

// nothing ad-related loads until the session says who's signed in
export function adsReady() {
  return !session.loading && !adFree();
}
