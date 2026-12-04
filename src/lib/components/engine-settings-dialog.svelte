<script lang="ts">
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { untrack } from "svelte";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import Select from "./select.svelte";
  import { cn } from "$lib/utils.js";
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

<Modal bind:open class="max-w-lg" labelledby={`${uid}-title`}>
  {#if open}
    <h2 id={`${uid}-title`} class="text-lg font-semibold">{t("generic.engineSettings")}</h2>
    <div class="mt-4 space-y-5">
      {#each groups as group (group.key)}
        <fieldset class="space-y-3">
          {#if group.title}
            <legend class="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">{group.title}</legend>
          {/if}
          {#each group.options as option (option.name)}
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
        </fieldset>
      {/each}
    </div>
    <div class="mt-5 flex flex-wrap items-center justify-between gap-2">
      <Button type="button" variant="ghost" size="sm" class="rounded-full" onclick={reset}>{t("generic.reset")}</Button>
      <div class="flex gap-2">
        <Button type="button" variant="outline" size="sm" class="rounded-full" onclick={() => (open = false)}>{t("generic.cancel")}</Button>
        <Button type="button" size="sm" class="rounded-full" onclick={apply}>{t("generic.apply")}</Button>
      </div>
    </div>
  {/if}
</Modal>
