<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import type { CommentQuote } from "$lib/data/index.js";
  import FormattedText from "./formatted-text.svelte";
  import { RiCornerDownRightLine } from "$lib/icons.js";

  // the comment a reply answers, a deleted or blocked one only says so; the rest opens it in the list
  let { quote, onjump }: { quote: CommentQuote; onjump?: (id: number) => void } = $props();

  const hidden = $derived(quote.deleted || quote.blocked || quote.content === null);
  const name = $derived(quote.author ? `${quote.author.username}#${quote.author.handle}` : t("generic.deletedAccount"));
</script>

{#snippet body()}
  <span class="text-muted-foreground flex items-center gap-1 font-semibold">
    <RiCornerDownRightLine class="size-3.5 shrink-0" />
    {#if quote.deleted}
      {t("social.quoteDeleted")}
    {:else if quote.blocked}
      {t("social.quoteBlocked")}
    {:else}
      <span class="truncate">{t("social.replyingTo", [name])}</span>
    {/if}
  </span>
  {#if !hidden}
    <span class="text-muted-foreground mt-0.5 line-clamp-2 block wrap-break-word whitespace-pre-line"><FormattedText text={quote.content ?? ""} /></span>
  {/if}
{/snippet}

{#if hidden || !onjump}
  <div class="bg-muted/40 mt-1 rounded-lg border-l-2 px-2.5 py-1.5 text-xs">{@render body()}</div>
{:else}
  <button
    type="button"
    onclick={() => onjump(quote.id)}
    title={t("social.goToQuote")}
    class="bg-muted/40 hover:bg-muted mt-1 block w-full rounded-lg border-l-2 px-2.5 py-1.5 text-left text-xs transition-colors"
  >
    {@render body()}
  </button>
{/if}
