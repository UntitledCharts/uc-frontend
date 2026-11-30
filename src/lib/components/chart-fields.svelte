<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Select from "./select.svelte";
  import TagPicker from "./tag-picker.svelte";
  import EmojiTextarea from "./emoji-textarea.svelte";
  import CustomTagsInput from "./custom-tags-input.svelte";
  import { difficultyOptions, type ChartFieldValues } from "$lib/data/index.js";
  import type { Limits } from "$lib/data/limits.js";
  import CharCount from "./char-count.svelte";

  // the chart details fields the upload, edit and staff forms share
  let {
    values = $bindable(),
    limits,
    decimalRating = false,
    difficultyRequired = false,
    descriptionRequired = false,
    placeholders = false,
  }: {
    values: ChartFieldValues;
    limits: Limits;
    decimalRating?: boolean;
    difficultyRequired?: boolean;
    descriptionRequired?: boolean;
    placeholders?: boolean;
  } = $props();

  const difficulties = $derived(difficultyOptions(t("generic.none")).filter((o) => o.value || !difficultyRequired));
  const hint = (key: string) => (placeholders ? t(key) : undefined);
  const uid = $props.id();

  const inputClass =
    "bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";
</script>

<div class="clear-both grid gap-4 sm:grid-cols-2">
  <label class="space-y-1.5">
    <span class="flex items-baseline justify-between gap-2"><span class="text-sm font-medium">{t("generic.title")}</span><CharCount value={values.title} max={limits.text.title} /></span>
    <input type="text" bind:value={values.title} required maxlength={limits.text.title} class={inputClass} placeholder={hint("upload.titlePlaceholder")} />
  </label>
  <label class="space-y-1.5">
    <span class="flex items-baseline justify-between gap-2"><span class="text-sm font-medium">{t("generic.artists")}</span><CharCount value={values.artists} max={limits.text.artists} /></span>
    <input type="text" bind:value={values.artists} required maxlength={limits.text.artists} class={inputClass} placeholder={hint("upload.artistsPlaceholder")} />
  </label>
  <label class="space-y-1.5">
    <span class="flex items-baseline justify-between gap-2"><span class="text-sm font-medium">{t("generic.charter")}</span><CharCount value={values.author} max={limits.text.author} /></span>
    <input type="text" bind:value={values.author} required maxlength={limits.text.author} class={inputClass} placeholder={hint("upload.charterPlaceholder")} />
  </label>
  <label class="space-y-1.5">
    <span class="text-sm font-medium">{t("generic.rating")}</span>
    <input
      type="number"
      inputmode={decimalRating ? "decimal" : "numeric"}
      step={decimalRating ? "any" : undefined}
      min={limits.rating.min}
      max={limits.rating.max}
      bind:value={values.rating}
      required
      class={inputClass}
      placeholder={hint("upload.ratingPlaceholder")}
    />
  </label>
  <div class="space-y-1.5">
    <span class="block text-sm font-medium">{t("generic.difficulty")}</span>
    <Select bind:value={values.difficulty} options={difficulties} ariaLabel={t("generic.difficulty")} class="w-full" />
    <p class="text-muted-foreground text-xs">{t("upload.difficultyHint")}</p>
  </div>
  <div class="space-y-1.5 sm:col-span-2">
    <span class="block text-sm font-medium">{t("generic.tags")} <span class="text-muted-foreground font-normal">{t("generic.optional")}</span></span>
    <TagPicker bind:value={values.tags} />
  </div>
  <div class="space-y-1.5 sm:col-span-2">
    <label for={`${uid}-custom-tags`} class="block text-sm font-medium"
      >{t("generic.customTags")} <span class="text-muted-foreground font-normal">{t("generic.optional")}</span></label
    >
    <CustomTagsInput
      bind:value={values.customTags}
      id={`${uid}-custom-tags`}
      max={limits.text.tags_count}
      maxLength={limits.text.per_tag}
      placeholder={t("generic.commaSeparatedTags")}
    />
  </div>
  <div class="space-y-1.5 sm:col-span-2">
    <span class="flex items-baseline justify-between gap-2">
      <span class="text-sm font-medium"
        >{t("generic.description")}{#if !descriptionRequired}
          <span class="text-muted-foreground font-normal">{t("generic.optional")}</span>{/if}</span
      >
      <CharCount value={values.description} max={limits.text.description} />
    </span>
    <EmojiTextarea
      bind:value={values.description}
      maxlength={limits.text.description}
      rows={4}
      class="bg-background focus-visible:ring-ring/50 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
      placeholder={hint("upload.descriptionPlaceholder")}
      required={descriptionRequired}
    />
  </div>
</div>
