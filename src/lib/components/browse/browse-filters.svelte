<script lang="ts">
  import { tagPicked } from "$lib/state/tracking.js";
  import { t } from "$lib/i18n.svelte.js";
  import Select from "$lib/components/select.svelte";
  import TagFilter from "$lib/components/tag-filter.svelte";
  import { cn } from "$lib/utils.js";
  import {
    searchTypes,
    browseSortOptions,
    orderOptions,
    difficultyOptions,
    ratedOptions,
    type Filters,
  } from "$lib/data/index.js";
  import { RiStarFill, RiEqualizerLine, RiHeart3Fill, RiUserFollowLine } from "$lib/icons.js";
  import { session } from "$lib/state/session.svelte";

  let { filters = $bindable() }: { filters: Filters } = $props();

  const showSort = $derived(filters.searchType !== "random" && filters.searchType !== "newest");
  const isAdvanced = $derived(filters.searchType === "advanced");
  const difficulties = $derived(difficultyOptions(t("generic.any")));

  const inputClass =
    "bg-card focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";
</script>

<div
  class="bg-card/60 supports-backdrop-filter:bg-card/40 relative z-30 space-y-3 rounded-2xl border p-3 backdrop-blur-xl sm:p-4"
>
  <div class="flex flex-wrap items-center gap-2.5">
    <RiEqualizerLine class="text-muted-foreground size-4" />

    <Select
      bind:value={filters.searchType}
      options={searchTypes}
      label={t("browse.type")}
      ariaLabel={t("browse.searchType")}
      class="sm:w-40"
    />

    {#if showSort}
      <Select
        bind:value={filters.sortBy}
        options={browseSortOptions}
        label={t("generic.sort")}
        ariaLabel={t("generic.sortBy")}
        class="sm:w-48"
      />

      <Select
        bind:value={filters.sortOrder}
        options={orderOptions}
        label={t("generic.order")}
        ariaLabel={t("generic.order")}
        class="sm:w-40"
      />

      {#if !isAdvanced}
        <button
          type="button"
          onclick={() => (filters.staffPick = !filters.staffPick)}
          aria-pressed={filters.staffPick}
          class={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
            filters.staffPick
              ? "border-amber-400/40 bg-amber-400/15 text-amber-600 dark:text-amber-300"
              : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
          )}
        >
          <RiStarFill class="size-3" /> {t("generic.staffPicks")}
        </button>
      {/if}
    {/if}

    {#if session.isLoggedIn && filters.searchType !== "random"}
      <button
        type="button"
        onclick={() => (filters.likedByMe = !filters.likedByMe)}
        aria-pressed={filters.likedByMe}
        class={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
          filters.likedByMe
            ? "border-rose-400/40 bg-rose-400/15 text-rose-600 dark:text-rose-300"
            : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
        )}
      >
        <RiHeart3Fill class="size-3" /> {t("browse.likedByMe")}
      </button>
      <button
        type="button"
        onclick={() => (filters.following = !filters.following)}
        aria-pressed={filters.following}
        class={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
          filters.following
            ? "border-primary/40 bg-primary/10 text-primary"
            : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
        )}
      >
        <RiUserFollowLine class="size-3" /> {t("browse.following")}
      </button>
    {/if}
  </div>

  {#if isAdvanced}
    <div class="grid gap-2.5 border-t pt-3 sm:grid-cols-2 lg:grid-cols-3">
      <fieldset class="sm:col-span-2 lg:col-span-3 space-y-1">
      <legend class="text-muted-foreground text-xs">{t("browse.ratedCharts")}</legend>
      <div class="flex flex-wrap gap-x-5 gap-y-2 pt-1">
        {#each ratedOptions as option (option.value)}
          <label class="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" bind:checked={filters.rated[option.value]} class="checkbox checkbox-sm checkbox-primary rounded-[4px]" />
            {option.label}
          </label>
        {/each}
      </div>
    </fieldset>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.minRating")}</span>
        <input type="number" min="1" max="99" placeholder="e.g. 25" bind:value={filters.minRating} class={inputClass} />
      </label>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.maxRating")}</span>
        <input type="number" min="1" max="99" placeholder="e.g. 32" bind:value={filters.maxRating} class={inputClass} />
      </label>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.charterHandle")}</span>
        <input type="text" placeholder="e.g. 78302" bind:value={filters.authorHandle} class={inputClass} />
      </label>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.titleIncludes")}</span>
        <input type="text" placeholder={t("browse.titlePlaceholder")} bind:value={filters.titleIncludes} class={inputClass} />
      </label>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.artistsIncludes")}</span>
        <input type="text" placeholder={t("browse.artistsPlaceholder")} bind:value={filters.artistsIncludes} class={inputClass} />
      </label>
      <label class="space-y-1">
        <span class="text-muted-foreground text-xs">{t("browse.descriptionIncludes")}</span>
        <input type="text" placeholder={t("browse.descriptionPlaceholder")} bind:value={filters.descriptionIncludes} class={inputClass} />
      </label>
      <div class="space-y-1">
        <span class="text-muted-foreground block text-xs">{t("generic.difficulty")}</span>
        <Select bind:value={filters.difficulty} options={difficulties} ariaLabel={t("generic.difficulty")} class="w-full" />
      </div>
      <div class="sm:col-span-2 lg:col-span-3">
        <TagFilter bind:filter={filters.tagFilter} oninclude={tagPicked} />
      </div>
    </div>
  {/if}
</div>
