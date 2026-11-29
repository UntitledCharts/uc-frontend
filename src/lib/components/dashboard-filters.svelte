<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import Select from "./select.svelte";
  import TagFilter from "./tag-filter.svelte";
  import { activeFilterCount, difficultyOptions, emptyTagFilter, type ChartFilterFields } from "$lib/data/index.js";
  import { RiStarFill } from "$lib/icons.js";

  // the review queue can't search text, so textFilters hides the text fields
  let { fields = $bindable(), textFilters = true }: { fields: ChartFilterFields; textFilters?: boolean } = $props();

  function clear() {
    fields.staffPick = false;
    fields.minRating = null;
    fields.maxRating = null;
    fields.titleIncludes = "";
    fields.artistsIncludes = "";
    fields.descriptionIncludes = "";
    fields.difficulty = "";
    fields.tagFilter = emptyTagFilter();
  }

  const difficulties = $derived(difficultyOptions(t("generic.any")));

  const inputClass =
    "bg-card focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";
</script>

<div class="bg-card/60 space-y-3 rounded-2xl border p-3 sm:p-4">
  <div class="flex items-center justify-between gap-3">
    <button
      type="button"
      onclick={() => (fields.staffPick = !fields.staffPick)}
      aria-pressed={fields.staffPick}
      class={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
        fields.staffPick
          ? "border-amber-400/40 bg-amber-400/15 text-amber-600 dark:text-amber-300"
          : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
      )}
    >
      <RiStarFill class="size-3" /> {t("browse.staffPicksOnly")}
    </button>
    {#if activeFilterCount(fields) > 0}
      <button type="button" onclick={clear} class="text-primary text-sm hover:underline">{t("generic.clear")}</button>
    {/if}
  </div>
  <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
    <label class="space-y-1">
      <span class="text-muted-foreground text-xs">{t("browse.minRating")}</span>
      <input type="number" inputmode="numeric" placeholder="-999" bind:value={fields.minRating} class={inputClass} />
    </label>
    <label class="space-y-1">
      <span class="text-muted-foreground text-xs">{t("browse.maxRating")}</span>
      <input type="number" inputmode="numeric" placeholder="999" bind:value={fields.maxRating} class={inputClass} />
    </label>
    <div class="space-y-1">
      <span class="text-muted-foreground block text-xs">{t("generic.difficulty")}</span>
      <Select bind:value={fields.difficulty} options={difficulties} ariaLabel={t("generic.difficulty")} class="w-full" />
    </div>
    <div class="sm:col-span-2 lg:col-span-3">
      <TagFilter bind:filter={fields.tagFilter} />
    </div>
    {#if textFilters}
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.titleIncludes")}</span>
        <input type="text" placeholder={t("browse.titlePlaceholder")} bind:value={fields.titleIncludes} class={inputClass} />
      </label>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.artistsIncludes")}</span>
        <input type="text" placeholder={t("browse.artistsPlaceholder")} bind:value={fields.artistsIncludes} class={inputClass} />
      </label>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.descriptionIncludes")}</span>
        <input type="text" placeholder={t("browse.descriptionPlaceholder")} bind:value={fields.descriptionIncludes} class={inputClass} />
      </label>
    {/if}
  </div>
</div>
