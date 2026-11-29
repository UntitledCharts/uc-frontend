<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { deleteComment, staffFailure } from "$lib/data/staff.js";
  import { fullDate, relativeTime, staffChartPath, staffUserPath, type Chart, type Comment } from "$lib/data/index.js";
  import FormattedText from "./formatted-text.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import { RiDeleteBinLine, RiMusic2Line } from "$lib/icons.js";

  // one comment in a staff list incl deleted ones, chart names it for lists across charts
  let { comment, chart, ondeleted }: { comment: Comment; chart?: Chart | null; ondeleted: () => void } = $props();

  let confirmOpen = $state(false);
  const canDelete = $derived(session.can("comment.delete") && !comment.deleted_at);

  async function remove(): Promise<string | null> {
    const key = session.sessionKey;
    if (!key) return t("error.unauthorizedBody");
    const res = await deleteComment(key, comment.chart_id, comment.id);
    if (!res.ok) return staffFailure(res);
    ondeleted();
    return null;
  }
</script>

<li class="bg-muted/40 space-y-1.5 rounded-xl px-3 py-2.5">
  <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
    {#if comment.account.sonolus_id}
      <a href={staffUserPath(comment.account.sonolus_id)} class="font-semibold hover:underline">{comment.account.sonolus_username}</a>
    {:else}
      <span class="text-muted-foreground font-semibold">{t("generic.deletedAccount")}</span>
    {/if}
    <span class="text-muted-foreground" title={fullDate(comment.created_at)}>{relativeTime(comment.created_at)}</span>
    {#if comment.deleted_at}
      <span class="rounded-full border border-rose-400/40 bg-rose-400/10 px-1.5 py-px text-[10px] font-semibold text-rose-600 dark:text-rose-300">
        {t("staff.deleted")}
      </span>
    {/if}
    {#if chart}
      <a href={staffChartPath(chart.id)} class="text-primary inline-flex min-w-0 items-center gap-1 font-medium hover:underline">
        <RiMusic2Line class="size-3.5 shrink-0" />
        <span class="truncate"><FormattedText text={chart.title} /></span>
      </a>
    {/if}
    {#if canDelete}
      <button
        type="button"
        onclick={() => (confirmOpen = true)}
        aria-label={t("levelDetail.deleteComment")}
        title={t("levelDetail.deleteComment")}
        class="ml-auto grid size-7 place-items-center rounded-full text-rose-500 transition-colors hover:bg-rose-500/10"
      >
        <RiDeleteBinLine class="size-4" />
      </button>
    {/if}
  </div>
  <p class="text-sm wrap-break-word whitespace-pre-line"><FormattedText text={comment.content} /></p>
</li>

{#if canDelete}
  <ConfirmDialog
    bind:open={confirmOpen}
    title={t("levelDetail.deleteCommentTitle")}
    confirmLabel={t("generic.delete")}
    danger
    onconfirm={remove}
  />
{/if}
