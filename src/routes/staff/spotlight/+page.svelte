<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import Pager from "$lib/components/pager.svelte";
  import CoverArt from "$lib/components/cover-art.svelte";
  import LevelBadge from "$lib/components/level-badge.svelte";
  import FormattedText from "$lib/components/formatted-text.svelte";
  import StaffSection from "$lib/components/staff-section.svelte";
  import StaffTabs from "$lib/components/staff-tabs.svelte";
  import { PagedList } from "$lib/state/paged-list.svelte.js";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { nominateRemoval, nominateSpotlight, staffFailure, withdrawRemoval, withdrawSpotlight } from "$lib/data/staff.js";
  import { coverUrl, fetchSpotlightQueue, fullDate, relativeTime, staffChartPath, type NominatedChart } from "$lib/data/index.js";
  import { RiAwardFill, RiAwardLine } from "$lib/icons.js";

  // charts nominated for spotlight, or spotlight charts nominated for removal, most nominated first, needs chart.tier
  // nobody nominates their own charts or collaborations, so those rows have no button
  const PER_PAGE = 10;
  const canNominate = $derived(session.can("chart.tier"));

  type Tab = "nominations" | "removal";
  const startTab: Tab = page.url.searchParams.get("tab") === "removal" ? "removal" : "nominations";
  let tab = $state<Tab>(startTab);
  const removal = $derived(tab === "removal");
  const tabList = $derived<{ value: Tab; label: string }[]>([
    { value: "nominations", label: t("staff.nominationsTab") },
    { value: "removal", label: t("staff.removalNominationsTab") },
  ]);

  const queue = new PagedList<NominatedChart>((index) => fetchSpotlightQueue(fetch, session.sessionKey ?? "", index, removal));
  let tabFor = startTab;
  $effect.pre(() => {
    if (tab === tabFor) return;
    tabFor = tab;
    queue.items = [];
    queue.page = 1;
    replaceState(tab === "removal" ? `${page.url.pathname}?tab=removal` : page.url.pathname, page.state);
  });
  $effect(() => {
    void tab;
    void queue.page;
    if (canNominate && session.sessionKey) queue.fetch();
  });

  let busy = $state<string | null>(null);
  let errors = $state<Record<string, string>>({});

  async function toggle(item: NominatedChart) {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = item.chart.id;
    const id = item.chart.id;
    const res = removal
      ? item.nominated
        ? await withdrawRemoval(key, id)
        : await nominateRemoval(key, id)
      : item.nominated
        ? await withdrawSpotlight(key, id)
        : await nominateSpotlight(key, id);
    busy = null;
    errors = { ...errors, [item.chart.id]: res.ok ? "" : staffFailure(res) };
    if (res.ok) await queue.fetch();
  }
</script>

<Seo title={t("generic.spotlight")} metaTitle="Spotlight" />

{#if canNominate}
  <StaffSection
    title={t("generic.spotlight")}
    icon={RiAwardLine}
    hint={removal ? t("staff.removalHint") : t("staff.spotlightHint")}
    list={{
      loading: queue.loading,
      failed: queue.failed,
      empty: !queue.items.length,
      emptyText: removal ? t("staff.removalEmpty") : t("staff.spotlightEmpty"),
      retry: queue.fetch,
    }}
  >
    {#snippet tabs()}
      <StaffTabs bind:value={tab} tabs={tabList} label={t("generic.spotlight")} />
    {/snippet}
    <ul class="space-y-2.5">
      {#each queue.items as item (item.chart.id)}
        <li class="bg-card flex flex-wrap items-center gap-3 rounded-2xl border p-2 pr-3 sm:flex-nowrap sm:gap-4 sm:pr-4">
          <a href={staffChartPath(item.chart.id)} class="group flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
            <CoverArt id={item.chart.id} title={item.chart.title} src={coverUrl(item.chart)} rounded="rounded-xl" class="size-14 shrink-0" />
            <div class="min-w-0 flex-1 space-y-1">
              <p class="truncate text-[15px] font-bold group-hover:underline"><FormattedText text={item.chart.title} /></p>
              <p class="text-muted-foreground truncate text-xs">
                <FormattedText text={item.chart.artists} /> · <span class="text-accent font-bold"><FormattedText text={item.chart.chart_design} /></span>
              </p>
              <LevelBadge level={item.chart.rating} size="sm" />
            </div>
          </a>
          <div class="flex shrink-0 flex-col items-end gap-1.5">
            <span class="inline-flex items-center gap-1 text-sm font-semibold tabular-nums">
              <RiAwardFill class="size-4 text-amber-500" />
              {removal ? t("staff.removalCount", [item.nominations, item.needed]) : t("staff.nominationCount", [item.nominations, item.needed])}
            </span>
            <span class="text-muted-foreground text-xs" title={fullDate(item.latest)}>{relativeTime(item.latest)}</span>
          </div>
          {#if !item.own}
            <div class="flex shrink-0 flex-col items-end gap-1">
              <Button
                type="button"
                size="sm"
                variant={item.nominated ? "outline" : "default"}
                disabled={busy !== null}
                class="rounded-full"
                onclick={() => toggle(item)}
              >
                {item.nominated ? t("staff.withdraw") : removal ? t("staff.nominateRemoval") : t("staff.nominate")}
              </Button>
              {#if errors[item.chart.id]}
                <p class="max-w-48 text-right text-xs text-rose-600 dark:text-rose-400">{errors[item.chart.id]}</p>
              {/if}
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    <Pager count={queue.pageCount * PER_PAGE} perPage={PER_PAGE} bind:page={queue.page} />
  </StaffSection>
{/if}
