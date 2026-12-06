<script lang="ts">
  import { tick } from "svelte";
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { RiAddLine, RiDeleteBinLine, RiTranslate2 } from "$lib/icons.js";
  import { cn } from "$lib/utils.js";
  import {
    parseResourceTranslations,
    resourceTranslationLocale,
    RESOURCE_TRANSLATION_LOCALES,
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
  const languages: readonly string[] = RESOURCE_TRANSLATION_LOCALES;

  // The rows being edited, in stored order since that decides the fallback when there is no English. They live
  // here rather than in value so a language that was just added keeps its row while its text is still empty.
  let prefix = $state("");
  let rows = $state<ResourceTranslation[] | null>(null);
  let written: string | undefined;

  function read(text: string) {
    written = text;
    const parsed = parseResourceTranslations(text);
    prefix = parsed?.prefix ?? "";
    // a missing English row goes first, and is only saved once it has text
    rows = parsed && (parsed.rows.some(({ locale }) => locale === "en") ? parsed.rows : [{ locale: "en", text: "" }, ...parsed.rows]);
  }

  // follow value when it changes from outside, such as loading or saving the resource
  $effect.pre(() => {
    if (value !== written) read(value);
  });

  // shown with English first, each keeping its index in rows
  const shown = $derived(
    rows?.map((row, index) => ({ row, index })).sort((a, b) => Number(b.row.locale === "en") - Number(a.row.locale === "en")),
  );
  const options = $derived([...new Set([...languages, ...(rows?.map(({ locale }) => locale) ?? [])])]);
  const occupied = $derived(new Set(rows?.map(({ locale }) => resourceTranslationLocale(locale))));
  // a language another row already has, by Sonolus code, so a stored en-US row can't also become en
  const taken = (locale: string, index: number) =>
    rows?.some((row, other) => other !== index && resourceTranslationLocale(row.locale) === resourceTranslationLocale(locale)) ?? false;
  const preferred = $derived(resourceTranslationLocale(i18n.lang));
  const nextLocale = $derived(
    [preferred, ...languages].find((locale) => languages.includes(locale) && locale !== "en" && !occupied.has(locale)),
  );
  const inputClass = "bg-background focus-visible:ring-ring/50 min-w-0 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";
  const addLabel = $derived(t("resources.addTextTranslation", [label]));

  function write(next: ResourceTranslation[]) {
    rows = next;
    written = value = serializeResourceTranslations(prefix, next);
  }

  async function addLanguage() {
    if (!nextLocale) return;
    if (!rows) {
      const split = splitResourceTextPrefix(value);
      prefix = split.prefix;
      rows = [{ locale: "en", text: split.expression }];
    }
    write([...rows, { locale: nextLocale, text: "" }]);
    await tick();
    document.getElementById(`${uid}-${rows.length - 1}`)?.focus();
  }

  function update(index: number, patch: Partial<ResourceTranslation>) {
    if (rows) write(rows.map((row, current) => (current === index ? { ...row, ...patch } : row)));
  }

  function remove(index: number) {
    if (!rows) return;
    const next = rows.length === 1 ? rows : rows.filter((_, current) => current !== index);
    if (next.length > 1) {
      write(next);
      return;
    }
    // back to a single plain field once only English is left
    rows = null;
    written = value = prefix + next[0].text;
  }

  function typePlain(text: string) {
    // pasted ##LOCALIZE text opens as rows, so its English row can be required like any other
    if (parseResourceTranslations(text)) read(text);
    written = value = text;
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
    <label for={`${uid}-${shown?.[0]?.index ?? 0}`} class="text-sm font-medium">{label}</label>
    {#if !rows && !value.includes("##LOCALIZE:")}<CharCount {value} max={limit} />{/if}
  </div>
  {#if rows}
    <div class="space-y-2">
      {#each shown ?? [] as { row, index } (index)}
        <div class="flex items-start gap-2">
          {#if row.locale === "en"}
            <span class="bg-muted flex h-10 w-20 shrink-0 items-center rounded-xl px-3 text-sm">en{requireEnglish ? " *" : ""}</span>
          {:else}
            <select value={row.locale} aria-label={t("resources.translationLanguage", [label, row.locale])}
              onchange={(event) => update(index, { locale: event.currentTarget.value })}
              class={cn(inputClass, "h-10 w-20 shrink-0 px-2")}>
              {#each options as locale (locale)}
                <option value={locale} disabled={taken(locale, index)}>{locale}</option>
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
      {@render field(`${uid}-0`, value, typePlain, required)}
      <Button variant="outline" size="icon" class="shrink-0 rounded-xl" onclick={addLanguage}
        disabled={value.includes("##LOCALIZE:")} aria-label={addLabel} title={addLabel}>
        <RiTranslate2 class="size-4" />
      </Button>
    </div>
  {/if}
</div>
