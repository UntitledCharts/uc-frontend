<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import StaffChartRow from "$lib/components/staff-chart-row.svelte";
  import DashboardFilters from "$lib/components/dashboard-filters.svelte";
  import Pager from "$lib/components/pager.svelte";
  import { cn } from "$lib/utils.js";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import {
    activeFilterCount,
    defaultFilters,
    fetchReviewQueue,
    fieldsFromQuery,
    fieldsToQuery,
    queueParams,
    queueQuery,
    rememberQueueQuery,
    type Chart,
    type ChartFilterFields,
  } from "$lib/data/index.js";
  import { RiArrowDownSLine, RiCheckLine, RiEqualizerLine, RiSearchLine } from "$lib/icons.js";

  // needs chart.review, the tab only shows with it
  const canReview = $derived(session.can("chart.review"));

  // filters live in the url and come back from earlier in the session when it has none
  function startFields(): ChartFilterFields {
    const fields = defaultFilters();
    fieldsFromQuery(new URLSearchParams(page.url.search || queueQuery()), fields);
    return fields;
  }

  const PER_PAGE = 10;
  const start = startFields();
  let fields = $state(start);
  let filtersOpen = $state(activeFilterCount(start) > 0);
  let queuePage = $state(1);
  const filterCount = $derived(activeFilterCount(fields));

  function toQuery(): string {
    const q = new URLSearchParams();
    fieldsToQuery(fields, q, false);
    return q.toString();
  }

  let written = page.url.searchParams.toString();
  $effect(() => {
    const qs = toQuery();
    rememberQueueQuery(qs);
    if (qs === written) return;
    written = qs;
    replaceState(qs ? `${page.url.pathname}?${qs}` : page.url.pathname, page.state);
  });

  let filterSig: string | null = null;
  $effect(() => {
    const sig = toQuery();
    if (filterSig !== null && sig !== filterSig) queuePage = 1;
    filterSig = sig;
  });

  let charts = $state<Chart[]>([]);
  let pageCount = $state(0);
  let loading = $state(true);
  let failed = $state(false);
  let reload = $state(0);
  let reqToken = 0;
  $effect(() => {
    reload;
    const key = session.sessionKey;
    const params = { ...queueParams(fields), page: queuePage - 1 };
    if (!canReview || !key) return;
    const mine = ++reqToken;
    loading = true;
    fetchReviewQueue(fetch, key, params).then((result) => {
      if (mine !== reqToken) return;
      failed = !result;
      charts = result?.data ?? [];
      pageCount = result?.pageCount ?? 0;
      loading = false;
    });
  });
</script>

<Seo title={t("staff.reviewQueue")} metaTitle="Review queue" />

{#if canReview}
  <section class="space-y-5">
    <div class="flex items-end justify-between gap-3">
      <div class="space-y-0.5">
        <h2 class="text-lg font-semibold tracking-tight">{t("staff.reviewQueue")}</h2>
        <p class="text-muted-foreground text-sm">{t("staff.reviewQueueHint")}</p>
      </div>
      <button
        type="button"
        onclick={() => (filtersOpen = !filtersOpen)}
        aria-expanded={filtersOpen}
        aria-controls="queue-filters"
        aria-label={t("generic.filters")}
        class={cn(
          "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm transition-colors",
          filterCount > 0 ? "border-primary/40 bg-primary/10 text-primary" : "bg-card hover:bg-muted",
        )}
      >
        <RiEqualizerLine class="size-4" />
        <span class="hidden sm:inline">{t("generic.filters")}</span>
        {#if filterCount > 0}<span class="tabular-nums">{filterCount}</span>{/if}
        <RiArrowDownSLine class={cn("hidden size-4 transition-transform sm:block", filtersOpen && "rotate-180")} />
      </button>
    </div>

    <div id="queue-filters" hidden={!filtersOpen}>
      <DashboardFilters bind:fields textFilters={false} />
    </div>

    {#if loading}
      <div class="space-y-2.5">
        {#each Array(5) as _, i (i)}
          <div class="bg-card flex items-center gap-4 rounded-2xl border p-2">
            <div class="bg-muted size-14 shrink-0 animate-pulse rounded-xl motion-reduce:animate-none"></div>
            <div class="flex-1 space-y-2">
              <div class="bg-muted h-3.5 w-1/2 animate-pulse rounded motion-reduce:animate-none"></div>
              <div class="bg-muted h-3 w-1/3 animate-pulse rounded motion-reduce:animate-none"></div>
            </div>
          </div>
        {/each}
      </div>
    {:else if failed}
      <div class="text-muted-foreground flex flex-col items-center gap-3 rounded-2xl border border-dashed py-16 text-center text-sm">
        <p>{t("generic.error")}</p>
        <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={() => reload++}>{t("generic.tryAgain")}</Button>
      </div>
    {:else if charts.length === 0}
      <div class="text-muted-foreground flex flex-col items-center gap-2 rounded-2xl border border-dashed py-16 text-center text-sm">
        {#if filterCount > 0}
          <RiSearchLine class="size-8 opacity-50" />
          <p>{t("browse.noMatches")}</p>
        {:else}
          <RiCheckLine class="size-8 opacity-50" />
          <p>{t("staff.queueEmpty")}</p>
        {/if}
      </div>
    {:else}
      <div class="space-y-2.5">
        {#each charts as chart (chart.id)}
          <StaffChartRow {chart} />
        {/each}
      </div>
      <Pager count={pageCount * PER_PAGE} perPage={PER_PAGE} bind:page={queuePage} />
    {/if}
  </section>
{/if}
