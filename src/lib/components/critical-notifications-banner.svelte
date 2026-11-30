<script lang="ts">
  import { t, tn } from "$lib/i18n.svelte.js";
  import { page } from "$app/state";
  import { session } from "$lib/state/session.svelte";
  import { RiArrowRightSLine, RiErrorWarningLine } from "$lib/icons.js";

  // stays under the header until the critical notifications are read, the notifications page shows them itself
  const count = $derived(session.unreadCritical);
  const shown = $derived(count > 0 && !page.url.pathname.startsWith("/notifications"));
</script>

{#if shown}
  <a
    href="/notifications?severity=critical"
    class="mx-auto mt-2 flex max-w-6xl items-center gap-2.5 rounded-full border border-rose-400/40 bg-rose-50/90 px-4 py-2 text-sm text-rose-800 shadow-sm backdrop-blur-xl transition-colors hover:bg-rose-100/90 dark:bg-rose-950/80 dark:text-rose-200 dark:hover:bg-rose-900/80"
  >
    <RiErrorWarningLine class="size-4 shrink-0" />
    <span class="min-w-0 flex-1">{tn("notifications.criticalBanner", count)}</span>
    <span class="inline-flex shrink-0 items-center font-semibold">
      {t("notifications.readNow")}
      <RiArrowRightSLine class="size-4" />
    </span>
  </a>
{/if}
