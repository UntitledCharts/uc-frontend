<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import CoverArt from "./cover-art.svelte";
  import LevelBadge from "./level-badge.svelte";
  import FormattedText from "./formatted-text.svelte";
  import { chartDate, chartLabels, coverUrl, fullDate, relativeTime, staffChartPath, type Chart } from "$lib/data/index.js";
  import { RiArrowRightSLine } from "$lib/icons.js";

  // a chart in a staff list, linking to the staff chart view
  let { chart }: { chart: Chart } = $props();

  const statusKeys = { PUBLIC: "generic.public", UNLISTED: "generic.unlisted", PRIVATE: "generic.private" } as const;
</script>

<a
  href={staffChartPath(chart.id)}
  class="bg-card hover:bg-muted/50 group flex items-center gap-3 rounded-2xl border p-2 pr-3 transition-colors sm:gap-4 sm:pr-4"
>
  <CoverArt id={chart.id} title={chart.title} src={coverUrl(chart)} rounded="rounded-xl" class="size-14 shrink-0" />
  <div class="min-w-0 flex-1 space-y-1">
    <p class="truncate text-[15px] font-bold"><FormattedText text={chart.title} /></p>
    <p class="text-muted-foreground truncate text-xs">
      <FormattedText text={chart.artists} /> · <span class="text-accent font-bold"><FormattedText text={chart.chart_design} /></span>
    </p>
    <div class="flex flex-wrap items-center gap-1.5">
      <LevelBadge level={chart.rating} size="sm" />
      {#if chart.status !== "PUBLIC"}
        <span class="text-muted-foreground rounded-full border px-2 py-0.5 text-[10px] font-semibold">{t(statusKeys[chart.status])}</span>
      {/if}
      {#each chartLabels(chart).slice(0, 3) as label (label.key)}
        <span class="bg-muted/70 text-muted-foreground rounded-full px-2 py-0.5 text-[10px]" title={label.title}>{label.text}</span>
      {/each}
    </div>
  </div>
  <div class="text-muted-foreground hidden shrink-0 flex-col items-end gap-1 text-xs tabular-nums sm:flex">
    <span class="font-medium">{t("staff.revisionShort", [chart.revision])}</span>
    <span title={fullDate(chartDate(chart))}>{relativeTime(chartDate(chart))}</span>
  </div>
  <RiArrowRightSLine class="text-muted-foreground size-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
</a>
