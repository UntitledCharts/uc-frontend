<script lang="ts">
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { untrack } from "svelte";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import Select from "./select.svelte";
  import { cn } from "$lib/utils.js";
  import { RiArrowDownSLine } from "$lib/icons.js";
  import type { EngineState } from "$lib/chart-preview";
  import { optionDecimals } from "$lib/data/index.js";
  import type { EngineOption } from "@untitledcharts/sonolus-next-rush-preview";

  // every option of the loaded engine, applied together since each change recalculates the chart
  let {
    open = $bindable(false),
    engine,
    onapply,
    onreset,
  }: {
    open?: boolean;
    engine: EngineState;
    onapply: (changes: Record<string, number>) => void;
    onreset: () => void;
  } = $props();

  const uid = $props.id();
  const text = (value: string, fallback?: string) => engine.translate(value, i18n.lang, fallback);
  const groups = $derived.by(() => {
    const titles = new Map(engine.categories.map((category) => [category.name, category.title]));
    const grouped = new Map<string, EngineOption[]>();
    for (const option of engine.options) {
      const key = option.category ?? "";
      grouped.set(key, [...(grouped.get(key) ?? []), option]);
    }
    return [...grouped].map(([key, options]) => ({ key, title: key ? text(titles.get(key) ?? key, key) : "", options }));
  });
  let draft = $state<Record<string, number>>({});
  // categories the viewer folded, kept while the page is open
  let folded = $state<Record<string, boolean>>({});
  $effect.pre(() => {
    if (open) draft = { ...untrack(() => engine.values) };
  });

  function apply() {
    const changes = Object.entries(draft).filter(([name, value]) => engine.values[name] !== value);
    if (changes.length) onapply(Object.fromEntries(changes));
    open = false;
  }

  function reset() {
    onreset();
    open = false;
  }
</script>

{#snippet options(list: EngineOption[])}
  <div class="space-y-3">
    {#each list as option (option.name)}
      {@const label = text(option.title ?? option.name, option.name)}
      {@const available = engine.available[option.name] !== false}
      {@const value = draft[option.name] ?? option.def}
      <div
        inert={!available}
        title={available ? option.description && text(option.description) : t("preview.optionUnavailable")}
        class={cn(!available && "opacity-50")}
      >
        {#if option.type === "slider"}
          <label class="block space-y-1.5">
            <span class="flex items-baseline justify-between gap-3">
              <span class="text-sm">{label}</span>
              <span class="text-muted-foreground text-xs tabular-nums">{value.toFixed(optionDecimals(option.step))}</span>
            </span>
            <input
              type="range"
              min={option.min}
              max={option.max}
              step={option.step > 0 ? option.step : "any"}
              bind:value={draft[option.name]}
              class="range range-primary range-xs w-full"
            />
          </label>
        {:else if option.type === "toggle"}
          <label class="flex cursor-pointer items-center justify-between gap-3">
            <span class="text-sm">{label}</span>
            <input
              type="checkbox"
              checked={value !== 0}
              onchange={(event) => (draft[option.name] = event.currentTarget.checked ? 1 : 0)}
              class="toggle toggle-primary toggle-sm"
            />
          </label>
        {:else}
          <div class="flex items-center justify-between gap-3">
            <span class="text-sm">{label}</span>
            <Select
              bind:value={() => String(draft[option.name] ?? option.def), (next) => (draft[option.name] = Number(next))}
              options={option.values.map((choice, index) => ({ value: String(index), label: text(choice) || String(index + 1) }))}
              ariaLabel={label}
              class="w-44"
            />
          </div>
        {/if}
      </div>
    {/each}
  </div>
{/snippet}

<Modal bind:open class="flex max-h-[min(34rem,calc(100dvh-2rem))] max-w-lg flex-col overflow-hidden p-0" labelledby={`${uid}-title`}>
  {#if open}
    <h2 id={`${uid}-title`} class="px-6 pt-5 pb-3 text-lg font-semibold">{t("generic.engineSettings")}</h2>
    <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-2">
      {#each groups as group (group.key)}
        {#if group.title}
          <details
            open={!folded[group.key]}
            ontoggle={(event) => (folded[group.key] = !event.currentTarget.open)}
            class="group/section border-t first:border-t-0"
          >
            <summary class="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-base font-semibold [&::-webkit-details-marker]:hidden">
              {group.title}
              <RiArrowDownSLine class="text-muted-foreground size-5 shrink-0 transition-transform group-open/section:rotate-180" />
            </summary>
            <div class="pb-4">{@render options(group.options)}</div>
          </details>
        {:else}
          <div class="pb-4">{@render options(group.options)}</div>
        {/if}
      {/each}
    </div>
    <div class="flex flex-wrap items-center justify-between gap-2 border-t px-6 py-3">
      <Button type="button" variant="ghost" size="sm" class="rounded-full" onclick={reset}>{t("generic.reset")}</Button>
      <div class="flex gap-2">
        <Button type="button" variant="outline" size="sm" class="rounded-full" onclick={() => (open = false)}>{t("generic.cancel")}</Button>
        <Button type="button" size="sm" class="rounded-full" onclick={apply}>{t("generic.apply")}</Button>
      </div>
    </div>
  {/if}
</Modal>
