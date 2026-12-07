<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { PendingAnswers, type Answered } from "$lib/state/pending-answers.svelte.js";
  import { relativeTime, type NotificationAnswer } from "$lib/data/index.js";
  import Button from "./button.svelte";
  import { RiCheckLine, RiCloseLine } from "$lib/icons.js";

  // Accept and Decline for an invite or ownership offer while it's pending, with when it expires, then what was answered
  let { pending, answer, onanswered }: { pending: PendingAnswers; answer: NotificationAnswer; onanswered?: (result: Answered) => void } =
    $props();

  let busy = $state(false);
  let error = $state<string | null>(null);
  const answered = $derived(pending.answered[PendingAnswers.id(answer)]);
  const expires = $derived(Date.parse(answer.expires));
  const expiryKey = $derived(
    answer.kind === "invite" ? "notifications.templates.collaboration_invite.expires" : "notifications.templates.ownership_offer.expires",
  );

  async function reply(accept: boolean) {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = true;
    error = await pending.answer(key, answer, accept);
    busy = false;
    const result = pending.answered[PendingAnswers.id(answer)];
    if (!error && result) onanswered?.(result);
  }

  function retry() {
    const key = session.sessionKey;
    if (key) void pending.load(fetch, key);
  }
</script>

{#if answered}
  <p class="text-muted-foreground mt-2 text-xs font-semibold">{t(`social.answered.${answered}`)}</p>
{:else if pending.pending(answer)}
  {#if expires > Date.now()}
    <p class="text-muted-foreground mt-1 text-xs">{t(expiryKey, [relativeTime(expires)])}</p>
  {/if}
  <div class="mt-2 flex flex-wrap items-center gap-2">
    <Button type="button" size="sm" disabled={busy} onclick={() => reply(true)} class="rounded-full">
      <RiCheckLine class="size-4" />{t("social.accept")}
    </Button>
    <Button type="button" size="sm" variant="outline" disabled={busy} onclick={() => reply(false)} class="rounded-full">
      <RiCloseLine class="size-4" />{t("social.decline")}
    </Button>
  </div>
{:else if pending.failed}
  <div class="mt-2 flex flex-wrap items-center gap-2 text-xs">
    <span class="text-muted-foreground">{t("generic.error")}</span>
    <Button type="button" size="sm" variant="outline" onclick={retry} class="rounded-full">{t("generic.tryAgain")}</Button>
  </div>
{/if}
{#if error}<p role="alert" class="mt-1 text-xs text-rose-500">{error}</p>{/if}
