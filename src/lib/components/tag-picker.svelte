<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import TagMenu from "./tag-menu.svelte";
  import { manualTags, pickTag, tagDescription, tagInfo, tagLabel } from "$lib/data/index.js";
  import { RiAddLine, RiCloseLine } from "$lib/icons.js";

  // the official tags a charter picks, picking one drops those it can't be used with
  let { value = $bindable() }: { value: string[] } = $props();

  const options = $derived(manualTags().filter((info) => !value.includes(info.tag)));
</script>

<div class="flex flex-wrap items-center gap-1.5">
  {#each value as tag (tag)}
    {@const label = tagLabel(tag)}
    <span
      title={tagDescription(tag)}
      class={cn(
        "inline-flex h-8 items-center gap-1 rounded-full border pr-1 pl-3 text-xs font-semibold",
        tagInfo(tag)?.warning ? "border-amber-400/40 bg-amber-400/15 text-amber-700 dark:text-amber-300" : "border-primary/40 bg-primary/10 text-primary",
      )}
    >
      {label}
      <button
        type="button"
        onclick={() => (value = value.filter((other) => other !== tag))}
        aria-label={t("generic.removeItem", [label])}
        class="hover:bg-foreground/10 grid size-6 place-items-center rounded-full"
      >
        <RiCloseLine class="size-3.5" />
      </button>
    </span>
  {/each}
  <TagMenu {options} onpick={(tag) => (value = pickTag(value, tag))} class="bg-background text-muted-foreground hover:text-foreground border-dashed">
    <RiAddLine class="size-3.5" />
    {t("generic.addTag")}
  </TagMenu>
</div>
