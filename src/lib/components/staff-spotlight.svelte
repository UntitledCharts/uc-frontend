<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { invalidateAll } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { nominateRemoval, nominateSpotlight, setChartTier, staffFailure, withdrawRemoval, withdrawSpotlight } from "$lib/data/staff.js";
  import {
    fetchChartSpotlight,
    fullDate,
    isSpotlight,
    relativeTime,
    SPOTLIGHT_TIER,
    STAFF_PICK_TIER,
    staffUserPath,
    type ChartDetails,
    type ChartSpotlight,
    type Result,
    type SpotlightNomination,
  } from "$lib/data/index.js";
  import StaffSection from "./staff-section.svelte";
  import Button from "./button.svelte";
  import { RiAwardFill, RiAwardLine } from "$lib/icons.js";

  // a chart's spotlight nominations, or its removal nominations once it's a spotlight chart, needs chart.tier
  // the page leaves it out for your own charts and collaborations, you can't nominate those either way
  let { chart }: { chart: ChartDetails } = $props();

  let spotlight = $state<ChartSpotlight | null>(null);
  let loading = $state(true);
  let failed = $state(false);
  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);

  const me = $derived(session.user?.sonolus_id ?? "");
  const lit = $derived(isSpotlight(chart));
  const shown = $derived(spotlight ? (lit ? spotlight.removal_nominations : spotlight.nominations) : []);
  const mine = $derived(shown.some((n) => n.nominator.id === me));
  const canNominate = $derived(!mine && !chart.deleted_at && (lit || chart.status === "PUBLIC"));
  const canForce = $derived(!lit && !chart.deleted_at && session.can("chart.force_spotlight"));
  // the same permission takes it out again, down to a staff pick like enough removal nominations do
  const canForceRemove = $derived(lit && !chart.deleted_at && session.can("chart.force_spotlight"));

  let latestLoad = 0;
  async function load(id: string) {
    const request = ++latestLoad;
    loading = true;
    const result = await fetchChartSpotlight(fetch, id, session.sessionKey ?? "");
    if (request !== latestLoad || id !== chart.id) return;
    spotlight = result;
    failed = !result;
    loading = false;
  }

  $effect(() => {
    void chart.id;
    message = null;
  });
  // reaching either count changes the tier, which clears or starts the other list
  $effect(() => {
    void chart.chart_tier;
    load(chart.id);
  });

  async function act(request: (key: string) => Promise<Result>) {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = true;
    message = null;
    const res = await request(key);
    busy = false;
    if (!res.ok) {
      message = { ok: false, text: staffFailure(res) };
      return;
    }
    await Promise.all([load(chart.id), invalidateAll()]);
    message = { ok: true, text: t("generic.saved") };
  }

  const toggle = () =>
    act((key) =>
      lit
        ? mine
          ? withdrawRemoval(key, chart.id)
          : nominateRemoval(key, chart.id)
        : mine
          ? withdrawSpotlight(key, chart.id)
          : nominateSpotlight(key, chart.id),
    );
  const force = () => act((key) => setChartTier(key, chart.id, SPOTLIGHT_TIER));
  const forceRemove = () => act((key) => setChartTier(key, chart.id, STAFF_PICK_TIER));
</script>

{#snippet nominators(list: SpotlightNomination[], empty: string)}
  {#if list.length}
    <ul class="flex flex-wrap gap-1.5">
      {#each list as nomination (nomination.nominator.id)}
        <li class="bg-muted/50 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs">
          <a href={staffUserPath(nomination.nominator.id)} class="link font-semibold">{nomination.nominator.username}</a>
          <span class="text-muted-foreground" title={fullDate(nomination.created_at)}>{relativeTime(nomination.created_at)}</span>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="text-muted-foreground text-sm">{empty}</p>
  {/if}
{/snippet}

<StaffSection
  title={t("generic.spotlight")}
  icon={RiAwardLine}
  hint={spotlight ? (lit ? t("staff.removalNeeded", [spotlight.needed]) : t("staff.spotlightNeeded", [spotlight.needed])) : undefined}
  list={{ loading, failed, empty: false, emptyText: "", retry: () => load(chart.id) }}
>
  {#if spotlight}
    {#if lit}
      <p class="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm font-medium text-amber-700 dark:text-amber-300">
        <RiAwardFill class="size-4 shrink-0" />
        {t("staff.inSpotlight")}
      </p>
    {/if}
    <div class="space-y-2">
      <p class="text-sm font-semibold tabular-nums">
        {lit ? t("staff.removalCount", [shown.length, spotlight.needed]) : t("staff.nominationCount", [shown.length, spotlight.needed])}
      </p>
      {@render nominators(shown, lit ? t("staff.noRemovalNominations") : t("staff.noNominations"))}
    </div>
    <div class="flex flex-wrap items-center gap-2">
      {#if mine}
        <Button type="button" size="sm" variant="outline" disabled={busy} class="rounded-full" onclick={toggle}>
          {t("staff.withdraw")}
        </Button>
      {:else if canNominate}
        <Button type="button" size="sm" variant={lit ? "outline" : "default"} disabled={busy} class="rounded-full" onclick={toggle}>
          <RiAwardLine class="size-4" />
          {lit ? t("staff.nominateRemoval") : t("staff.nominate")}
        </Button>
      {/if}
      {#if canForce}
        <Button type="button" size="sm" variant="outline" disabled={busy} class="rounded-full" onclick={force}>
          <RiAwardFill class="size-4 text-amber-500" />
          {t("staff.forceSpotlight")}
        </Button>
      {/if}
      {#if canForceRemove}
        <Button type="button" size="sm" variant="outline" disabled={busy} class="rounded-full" onclick={forceRemove}>
          <RiAwardLine class="size-4" />
          {t("staff.forceRemoveSpotlight")}
        </Button>
      {/if}
      <p
        aria-live="polite"
        title={message?.text}
        class={cn("min-w-0 flex-1 truncate text-sm", message?.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}
      >
        {message?.text ?? ""}
      </p>
    </div>
  {/if}
</StaffSection>
