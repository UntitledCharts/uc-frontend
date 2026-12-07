<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { fetchBlocks, profileUrl, socialFailure, unblockAccount, userPath, type FollowEntry } from "$lib/data/index.js";
  import Pager from "./pager.svelte";
  import Button from "./button.svelte";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";

  // the accounts the viewer blocked, newest first; unblocking one keeps its row until the page reloads
  const PER_PAGE = 20;
  let page = $state(1);
  let entries = $state<FollowEntry[]>([]);
  let pageCount = $state(1);
  let loading = $state(true);
  let failed = $state(false);
  let unblocked = $state(new Set<string>());
  let busy = $state<string | null>(null);
  let error = $state<string | null>(null);

  $effect(() => {
    const key = session.sessionKey;
    const p = page;
    if (!key) return;
    let alive = true;
    loading = true;
    failed = false;
    fetchBlocks(fetch, key, p - 1).then((result) => {
      if (!alive) return;
      entries = result?.data ?? [];
      unblocked = new Set();
      pageCount = result?.pageCount ?? 1;
      failed = !result;
      loading = false;
    });
    return () => {
      alive = false;
    };
  });

  async function unblock(id: string) {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = id;
    error = null;
    const res = await unblockAccount(key, id);
    busy = null;
    if (res.ok) unblocked = new Set(unblocked).add(id);
    else error = socialFailure(res);
  }
</script>

<section class="space-y-4 p-6">
  <div class="space-y-1">
    <h2 class="text-base font-semibold">{t("settings.blocked")}</h2>
    <p class="text-muted-foreground text-sm">{t("settings.blockedHint")}</p>
  </div>
  {#if loading && !entries.length}
    <div class="grid place-items-center py-8"><span class="loading loading-spinner loading-md text-primary"></span></div>
  {:else if failed}
    <p class="text-muted-foreground text-sm">{t("generic.error")}</p>
  {:else}
    <ul class="divide-border/60 divide-y">
      {#each entries as entry (entry.account.sonolus_id)}
        {@const id = entry.account.sonolus_id}
        <li class="flex items-center gap-3 py-2.5">
          <a href={userPath(entry.account.sonolus_handle)} class="flex min-w-0 flex-1 items-center gap-3">
            <CoverArt {id} title={entry.account.sonolus_username} src={profileUrl(entry.account)} rounded="rounded-full" class="size-9 shrink-0 text-sm" />
            <span class="min-w-0">
              <span class="block truncate text-sm font-semibold"><FormattedText text={entry.account.sonolus_username} /></span>
              <span class="text-muted-foreground block text-xs tabular-nums">#{entry.account.sonolus_handle}</span>
            </span>
          </a>
          {#if unblocked.has(id)}
            <span class="text-muted-foreground shrink-0 text-xs font-semibold">{t("settings.unblocked")}</span>
          {:else}
            <Button type="button" size="sm" variant="outline" disabled={busy !== null} onclick={() => unblock(id)} class="shrink-0 rounded-full">
              {t("social.unblock")}
            </Button>
          {/if}
        </li>
      {:else}
        <li class="text-muted-foreground py-6 text-center text-sm">{t("settings.noBlocked")}</li>
      {/each}
    </ul>
    {#if error}<p role="alert" class="text-sm text-rose-500">{error}</p>{/if}
    {#if pageCount > 1}
      <Pager count={pageCount * PER_PAGE} perPage={PER_PAGE} bind:page />
    {/if}
  {/if}
</section>
