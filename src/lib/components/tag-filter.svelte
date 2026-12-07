<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import TagMenu from "./tag-menu.svelte";
  import { officialTags } from "$lib/state/official-tags.svelte.js";
  import {
    chipState,
    countTags,
    cycleChip,
    isGroup,
    setTagMode,
    tagDescription,
    tagLabel,
    MAX_GROUP_LEVEL,
    MAX_QUERY_TAGS,
    type TagCondition,
    type TagFilter,
    type TagGroup,
  } from "$lib/data/index.js";
  import { RiAddLine, RiCheckLine, RiCloseLine, RiForbidLine } from "$lib/icons.js";

  // oninclude hears each tag that becomes required
  let { filter = $bindable(), oninclude }: { filter: TagFilter; oninclude?: (tag: string) => void } = $props();

  function cycle(tag: string) {
    cycleChip(filter, tag);
    if (chipState(filter, tag) === "include") oninclude?.(tag);
  }

  const modes: { value: TagFilter["mode"]; label: string }[] = [
    { value: "simple", get label() { return t("generic.simple"); } },
    { value: "advanced", get label() { return t("generic.advanced"); } },
  ];

  const full = $derived(countTags(filter.root) >= MAX_QUERY_TAGS);
  const unused = (group: TagGroup) =>
    officialTags.list.filter((info) => !group.items.some((item) => !isGroup(item) && item.tag === info.tag));

  const toggle = "rounded-md px-2.5 py-1 text-xs font-medium transition-colors";
  const toggleOn = "bg-background text-foreground shadow-sm";
  const toggleOff = "text-muted-foreground hover:text-foreground";
  const chip = "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors";
  const included = "border-primary/40 bg-primary/10 text-primary";
  const excluded = "border-rose-400/40 bg-rose-400/15 text-rose-600 dark:text-rose-300";
  const idle = "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30";
</script>

{#snippet condition(item: TagCondition, remove: () => void)}
  {@const label = tagLabel(item.tag)}
  <span title={tagDescription(item.tag)} class={cn(chip, "gap-1 pr-1", item.exclude ? excluded : included)}>
    {#if item.exclude}<RiForbidLine class="size-3.5" />{:else}<RiCheckLine class="size-3.5" />{/if}
    <span class="sr-only">{item.exclude ? t("browse.tagExcluded", [label]) : t("browse.tagRequired", [label])}</span>
    <span aria-hidden="true">{label}</span>
    <button
      type="button"
      onclick={remove}
      aria-label={t("generic.removeItem", [label])}
      class="hover:bg-foreground/10 grid size-6 place-items-center rounded-full"
    >
      <RiCloseLine class="size-3.5" />
    </button>
  </span>
{/snippet}

{#snippet group(node: TagGroup, level: number, remove: (() => void) | null)}
  <div class={cn("space-y-2 rounded-xl border p-2 sm:p-2.5", level > 1 && "bg-muted/30")}>
    <div class="flex items-center justify-between gap-2">
      <div role="group" aria-label={t("browse.groupMatch")} class="bg-muted/50 inline-flex items-center rounded-lg border p-0.5">
        <button
          type="button"
          aria-pressed={node.match === "all"}
          onclick={() => (node.match = "all")}
          class={cn(toggle, node.match === "all" ? toggleOn : toggleOff)}
        >
          {t("browse.allOf")}
        </button>
        <button
          type="button"
          aria-pressed={node.match === "any"}
          onclick={() => (node.match = "any")}
          class={cn(toggle, node.match === "any" ? toggleOn : toggleOff)}
        >
          {t("browse.anyOf")}
        </button>
      </div>
      {#if remove}
        <button
          type="button"
          onclick={remove}
          aria-label={t("browse.removeGroup")}
          title={t("browse.removeGroup")}
          class="text-muted-foreground hover:text-foreground hover:bg-muted grid size-8 place-items-center rounded-full transition-colors"
        >
          <RiCloseLine class="size-4" />
        </button>
      {/if}
    </div>
    {#if node.items.some((item) => !isGroup(item))}
      <div class="flex flex-wrap gap-1.5">
        {#each node.items as item, i (i)}
          {#if !isGroup(item)}{@render condition(item, () => node.items.splice(i, 1))}{/if}
        {/each}
      </div>
    {/if}
    {#each node.items as item, i (i)}
      {#if isGroup(item)}{@render group(item, level + 1, () => node.items.splice(i, 1))}{/if}
    {/each}
    <div class="flex flex-wrap gap-1.5">
      <TagMenu
        options={unused(node)}
        disabled={full}
        onpick={(tag) => {
          node.items.push({ tag, exclude: false });
          oninclude?.(tag);
        }}
        class={idle}
      >
        <RiCheckLine class="size-3.5" />
        {t("browse.includeTag")}
      </TagMenu>
      <TagMenu options={unused(node)} disabled={full} onpick={(tag) => node.items.push({ tag, exclude: true })} class={idle}>
        <RiForbidLine class="size-3.5" />
        {t("browse.excludeTag")}
      </TagMenu>
      {#if level < MAX_GROUP_LEVEL}
        <button type="button" onclick={() => node.items.push({ match: "all", items: [] })} class={cn(chip, idle)}>
          <RiAddLine class="size-3.5" />
          {t("browse.addGroup")}
        </button>
      {/if}
    </div>
  </div>
{/snippet}

<div class="space-y-2">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <span class="text-muted-foreground text-xs">{t("generic.tags")}</span>
    <div role="group" aria-label={t("browse.tagFilterMode")} class="bg-muted/50 inline-flex items-center rounded-lg border p-0.5">
      {#each modes as mode (mode.value)}
        <button
          type="button"
          aria-pressed={filter.mode === mode.value}
          onclick={() => setTagMode(filter, mode.value)}
          class={cn(toggle, filter.mode === mode.value ? toggleOn : toggleOff)}
        >
          {mode.label}
        </button>
      {/each}
    </div>
  </div>

  {#if filter.mode === "simple"}
    <div class="flex flex-wrap gap-1.5">
      {#each officialTags.list as info (info.tag)}
        {@const state = chipState(filter, info.tag)}
        {@const label = tagLabel(info.tag)}
        <button
          type="button"
          onclick={() => cycle(info.tag)}
          title={tagDescription(info.tag)}
          aria-label={state === "include" ? t("browse.tagRequired", [label]) : state === "exclude" ? t("browse.tagExcluded", [label]) : label}
          class={cn(chip, state === "include" ? included : state === "exclude" ? excluded : idle)}
        >
          {#if state === "include"}<RiCheckLine class="size-3.5" />{:else if state === "exclude"}<RiForbidLine class="size-3.5" />{/if}
          {label}
        </button>
      {/each}
    </div>
    <p class="text-muted-foreground text-xs">{t("browse.tagChipsHint")}</p>
  {:else}
    {@render group(filter.root, 1, null)}
  {/if}
</div>
