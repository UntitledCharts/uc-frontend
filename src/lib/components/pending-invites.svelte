<script lang="ts">
  import { i18n, segments, t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { levelPath, userPath, type NotificationAnswer } from "$lib/data/index.js";
  import { PendingAnswers, type Answered } from "$lib/state/pending-answers.svelte.js";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";
  import AnswerButtons from "./answer-buttons.svelte";
  import Button from "./button.svelte";

  // collaboration invites and ownership offers waiting on the viewer, hidden while there are none
  let { pending, onaccepted }: { pending: PendingAnswers; onaccepted: () => void } = $props();

  type Row = {
    key: string;
    chartId: string;
    title: string;
    jacket: string;
    text: string;
    who: string;
    whoHandle: number | null;
    answer: NotificationAnswer;
    permissions: string[];
  };
  // answered ones stay until the page reloads or the account changes, so what was answered shows in place
  let done = $state<Row[]>([]);
  $effect.pre(() => {
    void session.sessionKey;
    done = [];
  });
  const rows = $derived<Row[]>([
    ...pending.offers.map((offer) => ({
      key: PendingAnswers.id(PendingAnswers.ofOffer(offer)),
      chartId: offer.chart_id,
      title: offer.chart_title,
      jacket: offer.jacket,
      text: "dashboard.offerFrom",
      who: offer.owner.username,
      whoHandle: offer.owner.handle,
      answer: PendingAnswers.ofOffer(offer),
      permissions: [],
    })),
    ...pending.invites.map((invite) => ({
      key: PendingAnswers.id(PendingAnswers.ofInvite(invite)),
      chartId: invite.chart_id,
      title: invite.chart_title,
      jacket: invite.jacket,
      text: "dashboard.inviteFrom",
      who: invite.inviter?.username ?? t("generic.deletedAccount"),
      whoHandle: invite.inviter?.handle ?? null,
      answer: PendingAnswers.ofInvite(invite),
      permissions: invite.permissions,
    })),
    ...done,
  ]);

  function answered(row: Row, result: Answered) {
    done = [...done, row];
    if (result === "accepted") onaccepted();
  }

  function retry() {
    const key = session.sessionKey;
    if (key) void pending.load(fetch, key);
  }
</script>

{#if rows.length || pending.failed}
  <section class="space-y-3">
    <div class="space-y-0.5">
      <h2 class="text-lg font-semibold tracking-tight">{t("dashboard.pendingTitle")}</h2>
      <p class="text-muted-foreground text-sm">{t("dashboard.pendingHint")}</p>
    </div>
    {#if pending.failed}
      <div class="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
        <p>{t("generic.error")}</p>
        <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={retry}>{t("generic.tryAgain")}</Button>
      </div>
    {/if}
    <ul class="grid gap-3 sm:grid-cols-2">
      {#each rows as row (row.key)}
        <li class="bg-card flex gap-3 rounded-2xl p-3">
          <CoverArt id={row.chartId} title={row.title} src={row.jacket || null} rounded="rounded-xl" class="size-16 shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-bold">
              {#if row.answer.kind === "offer"}
                <a href={levelPath(row.chartId)} class="link"><FormattedText text={row.title} /></a>
              {:else}
                <FormattedText text={row.title} />
              {/if}
            </p>
            <p class="text-muted-foreground truncate text-xs">
              {#each segments(t(row.text)) as part, i (i)}
                {#if typeof part === "string"}{part}{:else if row.whoHandle !== null}
                  <a href={userPath(row.whoHandle)} class="text-foreground font-semibold hover:underline">{row.who}</a>
                {:else}<span class="text-foreground font-semibold">{row.who}</span>{/if}
              {/each}
            </p>
            {#if row.permissions.length}
              <p class="text-muted-foreground mt-0.5 line-clamp-2 text-xs">
                {new Intl.ListFormat(i18n.locale).format(row.permissions.map((permission) => t(`social.permissions.${permission}`)))}
              </p>
            {/if}
            <AnswerButtons {pending} answer={row.answer} onanswered={(result) => answered(row, result)} />
          </div>
        </li>
      {/each}
    </ul>
  </section>
{/if}
