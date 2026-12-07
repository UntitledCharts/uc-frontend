<script lang="ts">
  import { dev } from "$app/environment";
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import { t } from "$lib/i18n.svelte.js";
  import { ADSENSE_CLIENT, ADSENSE_SLOT, ADS_ENABLED } from "$lib/config.js";
  import { adFree, adGate, adScript, adsReady } from "$lib/state/ads.svelte.js";
  import { cn } from "$lib/utils.js";

  // the box holds an ad's usual height from the first paint, so nothing below it jumps when one fills;
  // it folds away only once AdSense says there's no ad. The dev server shows placeholder boxes instead.
  // pages stay alive across URLs of the same route, so a new URL (or `refresh` value) asks for a new ad
  let {
    fullWidth = true,
    refresh = "",
    class: className,
  }: { fullWidth?: boolean; refresh?: string | number; class?: string } = $props();

  const request = $derived(`${page.url.pathname}${page.url.search}|${refresh}`);
  let mounted = $state(false);
  onMount(() => (mounted = true));

  const push: Attachment<HTMLModElement> = (node) => {
    const params = {};
    try {
      (window.adsbygoogle ??= [] as object[]).push(params);
    } catch {
      void 0;
    }
    return () => {
      // still queued because the script hasn't run yet; left in, it would fill some other slot
      const queue = window.adsbygoogle;
      if (!Array.isArray(queue) || node.dataset.adsbygoogleStatus) return;
      const at = queue.indexOf(params);
      if (at >= 0) queue.splice(at, 1);
    };
  };
</script>

{#if dev && !adFree()}
  <aside aria-label={t("ads.advertisement")} class={cn("w-full", className)}>
    <div class="text-muted-foreground bg-muted/30 grid min-h-[280px] place-items-center rounded-2xl border border-dashed text-xs">
      {t("ads.advertisement")}
    </div>
  </aside>
{:else if ADS_ENABLED && !adFree() && !adScript.failed}
  <aside aria-label={t("ads.advertisement")} class={cn("ad-slot w-full text-center", className)}>
    {#if mounted && adsReady() && adGate.open}
      {#key request}
        <ins
          {@attach push}
          class="adsbygoogle"
          style="display:block"
          data-ad-client={ADSENSE_CLIENT}
          data-ad-slot={ADSENSE_SLOT}
          data-ad-format="auto"
          data-full-width-responsive={fullWidth ? "true" : "false"}
        ></ins>
      {/key}
    {/if}
  </aside>
{/if}

<style>
  .ad-slot {
    min-height: 280px;
    border-radius: 1rem;
    background: color-mix(in oklab, var(--muted) 30%, transparent);
  }
  /* AdSense won't fill a slot without a width, so an empty one keeps it but takes no height or margins.
     blockers' stand-in scripts mark slots filled too, but only a real ad loads its iframe from a url */
  .ad-slot:has(:global([data-ad-status="filled"] iframe[src])) {
    min-height: 0;
    background: none;
  }
  .ad-slot:has(:global([data-ad-status])):not(:has(:global([data-ad-status="filled"] iframe[src]))) {
    min-height: 0;
    height: 0;
    margin-block: 0;
    overflow: hidden;
  }
  /* one that ends a stack drops the gap above it too */
  :global(:has(+ .ad-slot:last-child [data-ad-status]):not(:has(+ .ad-slot:last-child [data-ad-status="filled"] iframe[src]))) {
    margin-block-end: 0;
  }
</style>
