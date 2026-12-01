<script lang="ts">
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { untrack } from "svelte";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import { cn } from "$lib/utils.js";
  import { localizedResourceText, RESOURCE_KIND_LABELS, PREVIEW_RESOURCE_KINDS, type PreviewSelection, type Resource } from "$lib/data/index.js";
  import { RiCheckLine, RiImageLine } from "$lib/icons.js";

  // the preview's engine, sound effect, skin and particle, chosen together and applied at once
  let {
    open = $bindable(false),
    resources,
    selection,
    defaults,
    onapply,
  }: {
    open?: boolean;
    resources: Resource[];
    selection: PreviewSelection;
    defaults: PreviewSelection;
    onapply: (selection: PreviewSelection) => void;
  } = $props();

  const uid = $props.id();
  const groups = $derived(PREVIEW_RESOURCE_KINDS.map((kind) => ({ kind, items: resources.filter((resource) => resource.kind === kind) })));
  let draft = $state<PreviewSelection>({ engine: "", effect: "", skin: "", particle: "" });
  $effect.pre(() => {
    if (open) draft = { ...untrack(() => selection) };
  });

  function apply() {
    onapply({ ...draft });
    open = false;
  }
</script>

<Modal bind:open class="max-w-lg" labelledby={`${uid}-title`}>
  <!-- only while open, so the thumbnails don't load with every level page -->
  {#if open}
    <h2 id={`${uid}-title`} class="text-lg font-semibold">{t("preview.resources")}</h2>
    <div class="mt-4 space-y-5">
      {#each groups as group (group.kind)}
        <fieldset class="space-y-2">
          <legend class="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">{t(RESOURCE_KIND_LABELS[group.kind])}</legend>
          <div class="grid gap-2 sm:grid-cols-2">
            {#each group.items as resource (resource.name)}
              {@const chosen = draft[group.kind] === resource.name}
              <label
                class={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl border p-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/50",
                  chosen ? "border-primary bg-primary/10" : "hover:border-foreground/30",
                )}
              >
                <input type="radio" name={`${uid}-${group.kind}`} value={resource.name} bind:group={draft[group.kind]} class="sr-only" />
                {#if resource.thumbnail}
                  <img src={resource.thumbnail} alt="" loading="lazy" class="bg-muted size-10 shrink-0 rounded-lg object-cover" />
                {:else}
                  <span class="bg-muted text-muted-foreground grid size-10 shrink-0 place-items-center rounded-lg"><RiImageLine class="size-4" /></span>
                {/if}
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-medium">{localizedResourceText(resource.title, i18n.lang)}</span>
                  {#if resource.subtitle}<span class="text-muted-foreground block truncate text-xs">{localizedResourceText(resource.subtitle, i18n.lang)}</span>{/if}
                </span>
                {#if chosen}<RiCheckLine class="text-primary size-4 shrink-0" />{/if}
              </label>
            {/each}
          </div>
        </fieldset>
      {/each}
    </div>
    <div class="mt-5 flex flex-wrap items-center justify-between gap-2">
      <Button type="button" variant="ghost" size="sm" class="rounded-full" onclick={() => (draft = { ...defaults })}>{t("generic.reset")}</Button>
      <div class="flex gap-2">
        <Button type="button" variant="outline" size="sm" class="rounded-full" onclick={() => (open = false)}>{t("generic.cancel")}</Button>
        <Button type="button" size="sm" class="rounded-full" onclick={apply}>{t("generic.apply")}</Button>
      </div>
    </div>
  {/if}
</Modal>
