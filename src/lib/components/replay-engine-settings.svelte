<script lang="ts">
  import { onMount } from "svelte";
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { engineConfiguration, fetchOfficialResources, optionDecimals, sonolusJson } from "$lib/data/index.js";
  import type { EngineOption } from "@untitledcharts/sonolus-next-rush-preview";

  // the engine options a replay was recorded with, changed ones stand out from the engine's defaults
  let { configuration, engine }: { configuration: string; engine: string } = $props();

  type Loaded = {
    recorded: Map<string, number>;
    options: EngineOption[];
    categories: Map<string, string>;
    defaults: Record<string, number>;
    translate: (text: string, language: string, fallback?: string) => string;
  };
  let loaded = $state<Loaded | null>(null);

  const list = <T,>(value: unknown, item: (entry: unknown) => entry is T): T[] =>
    Array.isArray(value) ? value.filter(item) : [];
  const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
  const isString = (value: unknown): value is string => typeof value === "string";
  const isOption = (value: unknown): value is EngineOption =>
    !!value && typeof value === "object" && isString((value as EngineOption).name) && isNumber((value as EngineOption).def);

  onMount(() => {
    void (async () => {
      const [replay, resources, { translateEngineText }] = await Promise.all([
        sonolusJson(configuration),
        fetchOfficialResources(fetch),
        import("@untitledcharts/sonolus-next-rush-preview"),
      ]);
      const found = resources && engineConfiguration(resources, engine);
      const config = found ? ((await sonolusJson(found.url).catch(() => null)) as Record<string, unknown> | null) : null;
      const options = list(config?.options, isOption);
      const record = (replay ?? {}) as Record<string, unknown>;
      const values = list(record.options, isNumber);
      // without recorded names the values follow the engine's option order
      const names = Array.isArray(record.optionNames) ? list(record.optionNames, isString) : options.map((option) => option.name);
      loaded = {
        recorded: new Map(names.map((name, index) => [name, values[index]] as const).filter((entry) => entry[1] !== undefined)),
        options: options.length ? options : names.map((name) => ({ name, def: Number.NaN, type: "slider", min: 0, max: 0, step: 0 })),
        categories: new Map(
          list(config?.optionCategories, (entry): entry is { name: string; title: string } =>
            !!entry && typeof entry === "object" && isString((entry as { name: unknown }).name) && isString((entry as { title: unknown }).title),
          ).map((category) => [category.name, category.title]),
        ),
        defaults: found?.defaults ?? {},
        translate: translateEngineText,
      };
    })().catch(() => (loaded = null));
  });

  const format = (option: EngineOption, value: number, text: (value: string) => string) => {
    if (option.type === "toggle") return value !== 0 ? t("generic.on") : t("generic.off");
    if (option.type === "select") return text(option.values[value] ?? "") || String(value + 1);
    return option.step > 0 ? value.toFixed(optionDecimals(option.step)) : String(value);
  };

  const groups = $derived.by(() => {
    if (!loaded) return [];
    const { recorded, options, categories, defaults, translate } = loaded;
    const text = (value: string, fallback?: string) => translate(value, i18n.lang, fallback);
    const grouped = new Map<string, { title: string; rows: { name: string; label: string; value: string; changed: boolean }[] }>();
    for (const option of options) {
      const value = recorded.get(option.name);
      if (value === undefined) continue;
      const key = option.category ?? "";
      let group = grouped.get(key);
      if (!group) {
        group = { title: key ? text(categories.get(key) ?? key, key) : "", rows: [] };
        grouped.set(key, group);
      }
      const def = defaults[option.name] ?? option.def;
      group.rows.push({
        name: option.name,
        label: text(option.title ?? option.name, option.name),
        value: format(option, value, text),
        changed: Number.isFinite(def) && value !== def,
      });
    }
    return [...grouped].map(([key, group]) => ({ key, ...group }));
  });
</script>

{#if groups.length}
  <div class="space-y-4 border-t pt-5">
    <h2 class="text-sm font-semibold">{t("generic.engineSettings")}</h2>
    {#each groups as group (group.key)}
      <div>
        {#if group.title}
          <h3 class="text-muted-foreground mb-1 text-xs font-semibold tracking-wide uppercase">{group.title}</h3>
        {/if}
        <dl class="grid gap-x-8 sm:grid-cols-2">
          {#each group.rows as row (row.name)}
            <div class="flex items-baseline justify-between gap-3 border-b py-1.5 text-sm">
              <dt class="min-w-0 truncate" title={row.label}>{row.label}</dt>
              <dd class={cn("shrink-0 tabular-nums", row.changed ? "font-semibold" : "text-muted-foreground")}>{row.value}</dd>
            </div>
          {/each}
        </dl>
      </div>
    {/each}
  </div>
{/if}
