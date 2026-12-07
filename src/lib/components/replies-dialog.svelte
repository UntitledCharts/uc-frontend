<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { fetchComments, profileUrl, relativeTime, userPath, type Comment } from "$lib/data/index.js";
  import Modal from "./modal.svelte";
  import Pager from "./pager.svelte";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";

  // the replies to one comment, newest first; each one opens in the chart's comments
  let {
    open = $bindable(false),
    chartId,
    comment,
    onjump,
  }: { open?: boolean; chartId: string; comment: Comment | null; onjump: (id: number) => void } = $props();

  const PER_PAGE = 10;
  const uid = $props.id();
  let page = $state(1);
  let replies = $state<Comment[]>([]);
  let pageCount = $state(1);
  let loading = $state(false);
  let shown = $state(new Set<number>());

  $effect.pre(() => {
    void comment?.id;
    page = 1;
    shown = new Set();
    replies = [];
    pageCount = 1;
  });

  $effect(() => {
    const id = comment?.id;
    const p = page;
    if (!open || id === undefined) return;
    let alive = true;
    loading = true;
    fetchComments(fetch, chartId, p - 1, session.sessionKey, id).then((result) => {
      if (!alive) return;
      replies = result.data;
      pageCount = result.pageCount;
      loading = false;
    });
    return () => {
      alive = false;
    };
  });
</script>

<Modal bind:open labelledby={`${uid}-title`} class="max-w-lg">
  <div class="space-y-4 p-1">
    <h2 id={`${uid}-title`} class="text-lg font-semibold">
      {comment ? t("social.repliesTo", [comment.account.sonolus_username]) : ""}
    </h2>
    {#if loading && !replies.length}
      <div class="grid place-items-center py-8"><span class="loading loading-spinner loading-md text-muted-foreground"></span></div>
    {:else}
      <ul class="divide-border/60 max-h-[60vh] divide-y overflow-y-auto">
        {#each replies as reply (reply.id)}
          <li class="py-3">
            {#if reply.blocked && !shown.has(reply.id)}
              <p class="text-muted-foreground text-sm italic">
                {t("social.blockedComment")}
                <button type="button" onclick={() => (shown = new Set(shown).add(reply.id))} class="text-foreground ml-2 text-xs font-semibold not-italic hover:underline">
                  {t("social.show")}
                </button>
              </p>
            {:else}
              <div class="flex gap-2.5">
                <a href={userPath(reply.account.sonolus_handle)} class="shrink-0" aria-label={reply.account.sonolus_username}>
                  <CoverArt id={reply.account.sonolus_id} title={reply.account.sonolus_username} src={profileUrl(reply.account)} rounded="rounded-full" class="size-8 text-xs" />
                </a>
                <div class="min-w-0 flex-1">
                  <p class="flex flex-wrap items-center gap-x-2 text-xs">
                    <a href={userPath(reply.account.sonolus_handle)} class="link text-sm font-semibold">{reply.account.sonolus_username}</a>
                    <time class="text-muted-foreground" datetime={reply.created_at}>{relativeTime(reply.created_at)}</time>
                  </p>
                  {#if reply.deleted_at}
                    <p class="text-muted-foreground mt-0.5 text-sm italic">{t("levelDetail.deletedComment")}</p>
                  {/if}
                  {#if reply.content}
                    <p class="text-foreground/90 mt-0.5 line-clamp-4 text-sm wrap-break-word whitespace-pre-line"><FormattedText text={reply.content} linkify /></p>
                  {/if}
                  <button type="button" onclick={() => onjump(reply.id)} class="text-primary mt-1 text-xs font-semibold hover:underline">
                    {t("social.showInComments")}
                  </button>
                </div>
              </div>
            {/if}
          </li>
        {:else}
          <li class="text-muted-foreground py-6 text-center text-sm">{t("social.noReplies")}</li>
        {/each}
      </ul>
      {#if pageCount > 1}
        <Pager count={pageCount * PER_PAGE} perPage={PER_PAGE} bind:page />
      {/if}
    {/if}
  </div>
</Modal>
