<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { fetchFollows, profileUrl, userPath, type FollowEntry } from "$lib/data/index.js";
  import Modal from "./modal.svelte";
  import Pager from "./pager.svelte";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";
  import AccountBadges from "./account-badges.svelte";

  // an account's followers or the accounts it follows, newest first
  let {
    open = $bindable(false),
    accountId,
    list,
    count,
  }: { open?: boolean; accountId: string; list: "followers" | "following"; count: number } = $props();

  const PER_PAGE = 20;
  const uid = $props.id();
  let page = $state(1);
  let entries = $state<FollowEntry[]>([]);
  let pageCount = $state(1);
  let loading = $state(false);
  let failed = $state(false);

  $effect.pre(() => {
    void list;
    void accountId;
    page = 1;
    entries = [];
    pageCount = 1;
  });

  $effect(() => {
    const p = page;
    const which = list;
    const id = accountId;
    if (!open) return;
    let alive = true;
    loading = true;
    failed = false;
    fetchFollows(fetch, id, which, p - 1, session.sessionKey).then((result) => {
      if (!alive) return;
      entries = result?.data ?? [];
      pageCount = result?.pageCount ?? 1;
      failed = !result;
      loading = false;
    });
    return () => {
      alive = false;
    };
  });
</script>

<Modal bind:open labelledby={`${uid}-title`}>
  <div class="space-y-4 p-1">
    <h2 id={`${uid}-title`} class="text-lg font-semibold">
      {list === "followers" ? t("social.followersTitle", [count]) : t("social.followingTitle", [count])}
    </h2>
    {#if loading && !entries.length}
      <div class="grid place-items-center py-8"><span class="loading loading-spinner loading-md text-muted-foreground"></span></div>
    {:else if failed}
      <p class="text-muted-foreground py-6 text-center text-sm">{t("generic.error")}</p>
    {:else}
      <ul class="max-h-[60vh] space-y-1 overflow-y-auto">
        {#each entries as entry (entry.account.sonolus_id)}
          <li>
            <a
              href={userPath(entry.account.sonolus_handle)}
              onclick={() => (open = false)}
              class="hover:bg-muted flex items-center gap-3 rounded-xl px-2 py-2 transition-colors"
            >
              <CoverArt id={entry.account.sonolus_id} title={entry.account.sonolus_username} src={profileUrl(entry.account)} rounded="rounded-full" class="size-9 shrink-0 text-sm" />
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-1.5">
                  <span class="truncate text-sm font-semibold"><FormattedText text={entry.account.sonolus_username} /></span>
                  <AccountBadges badges={entry.account.badges} class="size-4" />
                </span>
                <span class="text-muted-foreground block text-xs tabular-nums">#{entry.account.sonolus_handle}</span>
              </span>
            </a>
          </li>
        {:else}
          <li class="text-muted-foreground py-6 text-center text-sm">
            {list === "followers" ? t("social.noFollowers") : t("social.noFollowing")}
          </li>
        {/each}
      </ul>
      {#if pageCount > 1}
        <Pager count={pageCount * PER_PAGE} perPage={PER_PAGE} bind:page />
      {/if}
    {/if}
  </div>
</Modal>
