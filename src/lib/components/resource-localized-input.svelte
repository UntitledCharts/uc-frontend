<script lang="ts">
  import { tick } from "svelte";
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { RiAddLine, RiDeleteBinLine, RiTranslate2 } from "$lib/icons.js";
  import { cn } from "$lib/utils.js";
  import {
    normalizeResourceLocale,
    parseResourceTranslations,
    serializeResourceTranslations,
    splitResourceTextPrefix,
    type ResourceTranslation,
  } from "$lib/data/resources.js";
  import Button from "./button.svelte";
  import CharCount from "./char-count.svelte";

  let {
    value = $bindable(),
    label,
    limit,
    required = false,
    requireEnglish,
    multiline = false,
    class: className,
  }: {
    value: string;
    label: string;
    limit: number;
    required?: boolean;
    requireEnglish: boolean;
    multiline?: boolean;
    class?: string;
  } = $props();

  const uid = $props.id();
  const languages = [
    "en", "ko", "ja", "zhs", "zh", "zh-Hans", "zh-Hant", "zh-CN", "zh-TW", "de", "el", "es", "fr",
    "id", "it", "pl", "pt", "pt-BR", "ru", "th", "tl", "tr", "vi",
  ];
  const english = { locale: "en", text: "" };
  const parsed = $derived(parseResourceTranslations(value));
  const rows = $derived(parsed && [
    parsed.rows.find(({ locale }) => locale === "en") ?? english,
    ...parsed.rows.filter(({ locale }) => locale !== "en"),
  ]);
  const options = $derived([...new Set([...languages, ...(rows?.map(({ locale }) => locale) ?? [])])]);
  const occupied = $derived(new Set(rows?.map(({ locale }) => normalizeResourceLocale(locale))));
  const preferred = $derived(languages.find((locale) => normalizeResourceLocale(locale) === normalizeResourceLocale(i18n.lang)));
  const nextLocale = $derived(
    [preferred, ...languages].find((locale) => locale && locale !== "en" && !occupied.has(normalizeResourceLocale(locale))),
  );
  const inputClass = "bg-background focus-visible:ring-ring/50 min-w-0 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";
  const addLabel = $derived(t("resources.addTextTranslation", [label]));

  function write(next: ResourceTranslation[], prefix = parsed?.prefix ?? "") {
    value = serializeResourceTranslations(prefix, next);
  }

  async function addLanguage() {
    if (!nextLocale) return;
    const { prefix, expression } = splitResourceTextPrefix(value);
    const next = [...(rows ?? [{ locale: "en", text: expression }]), { locale: nextLocale, text: "" }];
    write(next, prefix);
    await tick();
    document.getElementById(`${uid}-${next.length - 1}`)?.focus();
  }

  function update(index: number, patch: Partial<ResourceTranslation>) {
    if (rows) write(rows.map((row, current) => current === index ? { ...row, ...patch } : row));
  }

  function remove(index: number) {
    if (!rows) return;
    if (rows.length === 1) value = (parsed?.prefix ?? "") + rows[0].text;
    else write(rows.filter((_, current) => current !== index));
  }
</script>

{#snippet field(id: string, text: string, updateText: (value: string) => void, needed: boolean, accessibleName?: string)}
  {#if multiline}
    <textarea id={id} value={text} oninput={(event) => updateText(event.currentTarget.value)}
      required={needed} aria-label={accessibleName} maxlength="20000" rows="3"
      class={cn(inputClass, "py-2")}></textarea>
  {:else}
    <input id={id} type="text" value={text} oninput={(event) => updateText(event.currentTarget.value)}
      required={needed} aria-label={accessibleName} maxlength="20000" class={cn(inputClass, "h-10")} />
  {/if}
{/snippet}

<div class={cn("min-w-0 space-y-1.5", className)}>
  <div class="flex items-baseline justify-between gap-2">
    <label for={`${uid}-0`} class="text-sm font-medium">{label}</label>
    {#if !rows && !value.includes("##LOCALIZE:")}<CharCount {value} max={limit} />{/if}
  </div>
  {#if rows}
    <div class="space-y-2">
      {#each rows as row, index (index)}
        <div class="flex items-start gap-2">
          {#if row.locale === "en"}
            <span class="bg-muted flex h-10 w-20 shrink-0 items-center rounded-xl px-3 text-sm">en{requireEnglish ? " *" : ""}</span>
          {:else}
            <select value={row.locale} aria-label={t("resources.translationLanguage", [label, row.locale])}
              onchange={(event) => update(index, { locale: event.currentTarget.value })}
              class={cn(inputClass, "h-10 w-20 shrink-0 px-2")}>
              {#each options as locale (locale)}
                <option value={locale} disabled={locale !== row.locale && occupied.has(normalizeResourceLocale(locale))}>{locale}</option>
              {/each}
            </select>
          {/if}
          <div class="min-w-0 flex-1">
            {@render field(`${uid}-${index}`, row.text, (text) => update(index, { text }), row.locale === "en" && requireEnglish,
              t("resources.translationText", [label, row.locale]))}
            <CharCount value={row.text} max={limit} class="block text-right" />
          </div>
          {#if row.locale !== "en" || rows.length === 1}
            {@const removeLabel = rows.length === 1 ? t("resources.usePlainText") : t("resources.removeTextTranslation", [row.locale])}
            <Button variant="ghost" size="icon" class="shrink-0 rounded-xl" onclick={() => remove(index)}
              aria-label={removeLabel} title={removeLabel}>
              <RiDeleteBinLine class="size-4" />
            </Button>
          {:else}
            <div class="w-10 shrink-0" aria-hidden="true"></div>
          {/if}
        </div>
      {/each}
      <Button variant="ghost" size="sm" class="rounded-xl" onclick={addLanguage} disabled={!nextLocale} aria-label={addLabel}>
        <RiAddLine class="size-4" />{t("resources.addLocale")}
      </Button>
    </div>
  {:else}
    <div class="flex items-start gap-2">
      {@render field(`${uid}-0`, value, (text) => (value = text), required)}
      <Button variant="outline" size="icon" class="shrink-0 rounded-xl" onclick={addLanguage}
        disabled={value.includes("##LOCALIZE:")} aria-label={addLabel} title={addLabel}>
        <RiTranslate2 class="size-4" />
      </Button>
    </div>
  {/if}
</div>
