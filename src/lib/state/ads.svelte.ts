import { ADSENSE_CLIENT } from "$lib/config.js";
import { session } from "$lib/state/session.svelte.js";

export const ADSENSE_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;

const VISIBLE_MS = 2000;
const VISITOR_EVENTS = ["pointerdown", "touchstart", "wheel", "keydown"] as const;

// set when the AdSense script can't load (usually an ad blocker), so the reserved boxes fold away
export const adScript = $state({ failed: false });

// ads wait for someone to be looking: the page is visible and they've touched, scrolled or typed,
// or it stayed visible for two seconds. Instant bounces, background tabs and most bots never load any
export const adGate = $state({ open: false });

export function watchForVisitor(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const open = () => {
    adGate.open = true;
    stop();
  };
  const onInput = (event: Event) => {
    if (event.isTrusted && document.visibilityState === "visible") open();
  };
  const arm = () => {
    clearTimeout(timer);
    if (document.visibilityState === "visible") timer = setTimeout(open, VISIBLE_MS);
  };
  const stop = () => {
    clearTimeout(timer);
    for (const name of VISITOR_EVENTS) window.removeEventListener(name, onInput, true);
    document.removeEventListener("visibilitychange", arm);
  };
  for (const name of VISITOR_EVENTS) window.addEventListener(name, onInput, { capture: true, passive: true });
  document.addEventListener("visibilitychange", arm);
  arm();
  return stop;
}

// signed-in mods and admins see no ads at all
export function adFree() {
  return session.user !== null && session.user.role !== "User";
}

// nothing ad-related loads until the session says who's signed in
export function adsReady() {
  return !session.loading && !adFree();
}
