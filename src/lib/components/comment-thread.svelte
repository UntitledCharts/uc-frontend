<script lang="ts">
  import { t, tn } from "$lib/i18n.svelte.js";
  import type { Comment } from "$lib/data/index.js";
  import { relativeTime, profileUrl, userPath } from "$lib/data/index.js";
  import { session } from "$lib/state/session.svelte";
  import { deleteComment } from "$lib/data/staff.js";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";
  import AccountBadges from "./account-badges.svelte";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import OptionsMenu, { menuRow } from "./options-menu.svelte";
  import ReportDialog from "./report-dialog.svelte";
  import CommentQuote from "./comment-quote.svelte";
  import RepliesDialog from "./replies-dialog.svelte";
  import { cn } from "$lib/utils.js";
  import { RiDeleteBinLine, RiFlagLine, RiReplyLine, RiChat3Line } from "$lib/icons.js";

  // Comments on a chart: a plain list. The charter's own are marked and long ones fold. Each comment's
  // options (⋯) appear for its writer, and for staff with comment.delete who hold every staff permission
  // the writer holds; the API checks the same rule when a delete is sent. Anyone else signed in can report it.
  // A reply quotes the comment it answers, which opens that one in the list; comments from accounts the
  // viewer blocked stay folded until they ask to see one.
  let {
    comments = $bindable(),
    chartId,
    charterHandle,
    highlight = null,
    ondeleted,
    onreply,
    onjump,
  }: {
    comments: Comment[];
    chartId: string;
    charterHandle: number;
    highlight?: number | null;
    ondeleted?: () => void;
    onreply?: (comment: Comment) => void;
    onjump?: (id: number) => void;
  } = $props();

  const viewer = $derived(session.user?.permissions ?? []);
  const canManage = (c: Comment) =>
    !!session.user &&
    (c.is_own || (viewer.includes("comment.delete") && c.account.permissions.every((p) => viewer.includes(p))));

  const canReport = (c: Comment) =>
    !!session.user && !session.user.banned && !c.is_own && c.account.sonolus_id !== session.user.sonolus_id;
  const canReply = (c: Comment) => !!onreply && !!session.user && !session.user.banned && !c.deleted_at && !c.blocked;
  let reported = $state<Comment | null>(null);
  let reportOpen = $state(false);

  const LONG = 280;
  let unfolded = $state(new Set<number>());
  let shown = $state(new Set<number>());

  let repliesOf = $state<Comment | null>(null);
  let repliesOpen = $state(false);

  let pending = $state<Comment | null>(null);
  let confirmOpen = $state(false);
  let busy = $state(false);
  let error = $state<string | null>(null);

  $effect(() => {
    if (highlight === null || !comments.some((c) => c.id === highlight)) return;
    document.getElementById(`comment-${highlight}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  async function remove() {
    const key = session.sessionKey;
    if (!key || !pending || !canManage(pending)) return;
    busy = true;
    const res = await deleteComment(key, chartId, pending.id);
    busy = false;
    if (res.ok) {
      const gone = pending.id;
      const moderator = viewer.includes("comment.delete");
      const deletedAt = new Date().toISOString();
      comments = comments.map((c) => (c.id === gone ? { ...c, deleted_at: deletedAt, content: moderator ? c.content : "" } : c));
      confirmOpen = false;
      ondeleted?.();
    } else {
      error = res.error;
    }
  }
</script>

<ul class="divide-border/60 divide-y">
  {#each comments as c (c.id)}
    {@const byCharter = c.account.sonolus_handle === charterHandle}
    {@const folded = c.content.length > LONG && !unfolded.has(c.id)}
    {@const hidden = c.blocked && !shown.has(c.id)}
    <li
      id={`comment-${c.id}`}
      class={cn(
        "group relative flex gap-3 py-3.5 transition-colors first:pt-1",
        highlight === c.id && "bg-primary/10 ring-primary/40 -mx-2 rounded-xl px-2 ring-1",
      )}
    >
      {#if hidden}
        <div class="text-muted-foreground flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-sm italic">
          {t("social.blockedComment")}
          <button
            type="button"
            onclick={() => (shown = new Set(shown).add(c.id))}
            class="text-foreground text-xs font-semibold not-italic hover:underline"
          >
            {t("social.show")}
          </button>
        </div>
      {:else}
        <a href={userPath(c.account.sonolus_handle)} class="shrink-0" aria-label={c.account.sonolus_username}>
          <CoverArt id={c.account.sonolus_id} title={c.account.sonolus_username} src={profileUrl(c.account)} rounded="rounded-full" class="size-9 text-sm" />
        </a>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 pr-8">
            <a href={userPath(c.account.sonolus_handle)} class="link text-sm font-semibold">{c.account.sonolus_username}</a>
            {#if c.account.badges.length}
              <span class="-ml-1 inline-flex items-center gap-1"><AccountBadges badges={c.account.badges} class="size-4" /></span>
            {/if}
            <span class="text-muted-foreground text-xs tabular-nums">#{c.account.sonolus_handle}</span>
            {#if byCharter}
              <span class="text-accent border-accent/40 bg-accent/10 rounded border px-1 py-px text-[10px] font-bold">{t("generic.charter")}</span>
            {/if}
            <time class="text-muted-foreground/80 text-xs" datetime={new Date(c.created_at).toISOString()}>{relativeTime(c.created_at)}</time>
          </div>
          {#if c.reply_to}
            <CommentQuote quote={c.reply_to} {onjump} />
          {/if}
          {#if c.deleted_at}
            <p class="text-muted-foreground mt-1 text-sm italic">{t("levelDetail.deletedComment")}</p>
          {/if}
          {#if c.content}
            <p
              class={cn(
                "mt-1 text-sm leading-relaxed wrap-break-word whitespace-pre-line",
                c.deleted_at ? "text-muted-foreground" : "text-foreground/90",
                folded && "line-clamp-4",
              )}
            >
              <FormattedText text={c.content} linkify />
            </p>
          {/if}
          {#if folded}
            <button type="button" onclick={() => (unfolded = new Set(unfolded).add(c.id))} class="text-muted-foreground hover:text-foreground mt-1 text-xs font-semibold">
              {t("generic.readMore")}
            </button>
          {/if}
          {#if canReply(c) || c.reply_count > 0}
            <div class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              {#if canReply(c)}
                <button
                  type="button"
                  onclick={() => onreply?.(c)}
                  class="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs font-semibold"
                >
                  <RiReplyLine class="size-3.5" />{t("social.reply")}
                </button>
              {/if}
              {#if c.reply_count > 0}
                <button
                  type="button"
                  onclick={() => {
                    repliesOf = c;
                    repliesOpen = true;
                  }}
                  class="text-primary inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                >
                  <RiChat3Line class="size-3.5" />{tn("social.replies", c.reply_count)}
                </button>
              {/if}
            </div>
          {/if}
        </div>
        {#if !c.deleted_at && (canManage(c) || canReport(c))}
          <OptionsMenu label={t("levelDetail.commentOptions")} iconClass="size-4" class="text-muted-foreground hover:bg-muted hover:text-foreground absolute top-2.5 right-0 size-8">
            {#snippet items({ big, close })}
              {#if canReport(c)}
                <button
                  type="button"
                  role="menuitem"
                  onclick={() => {
                    close();
                    reported = c;
                    reportOpen = true;
                  }}
                  class={menuRow(big)}
                >
                  <RiFlagLine class="size-4 shrink-0" />{t("report.commentTitle")}
                </button>
              {/if}
              {#if canManage(c)}
                <button
                  type="button"
                  role="menuitem"
                  onclick={() => {
                    close();
                    pending = c;
                    error = null;
                    confirmOpen = true;
                  }}
                  class={menuRow(big, true)}
                >
                  <RiDeleteBinLine class="size-4 shrink-0" />{t("levelDetail.deleteComment")}
                </button>
              {/if}
            {/snippet}
          </OptionsMenu>
        {/if}
      {/if}
    </li>
  {/each}
</ul>

<ReportDialog bind:open={reportOpen} subject={reported && { kind: "comment", chartId, commentId: reported.id }} />

<RepliesDialog
  bind:open={repliesOpen}
  {chartId}
  comment={repliesOf}
  onjump={(id) => {
    repliesOpen = false;
    onjump?.(id);
  }}
/>

<Modal bind:open={confirmOpen}>
  <div role="alertdialog" aria-labelledby="del-comment-title" class="space-y-4 p-1">
    <div class="space-y-1.5">
      <h2 id="del-comment-title" class="text-lg font-semibold">{t("levelDetail.deleteCommentTitle")}</h2>
      {#if pending}
        <p class="text-muted-foreground line-clamp-3 text-sm">“{pending.content}” — {pending.account.sonolus_username}</p>
      {/if}
      {#if error}<p role="alert" class="text-sm text-rose-500">{error}</p>{/if}
    </div>
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="outline" type="button" class="rounded-full" onclick={() => (confirmOpen = false)}>{t("generic.cancel")}</Button>
      <Button type="button" disabled={busy} onclick={remove} class="rounded-full border-rose-600 bg-rose-600 text-white hover:bg-rose-700">
        <RiDeleteBinLine class="size-4" />{t("levelDetail.deleteComment")}
      </Button>
    </div>
  </div>
</Modal>
