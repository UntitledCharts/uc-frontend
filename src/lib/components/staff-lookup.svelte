<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { goto } from "$app/navigation";
  import Button from "./button.svelte";
  import { RiSearchLine } from "$lib/icons.js";

  // a box to paste an id or link into, path maps it to the page to open or null
  let {
    title,
    hint,
    placeholder,
    invalid,
    path,
  }: { title: string; hint: string; placeholder: string; invalid: string; path: (text: string) => string | null } = $props();

  const uid = $props.id();
  let value = $state("");
  let error = $state<string | null>(null);

  function open(e: SubmitEvent) {
    e.preventDefault();
    const target = path(value);
    error = target ? null : invalid;
    if (target) goto(target);
  }
</script>

<section class="bg-card space-y-3 rounded-2xl border p-4 sm:p-5">
  <div class="space-y-0.5">
    <h2 class="text-lg font-semibold tracking-tight">{title}</h2>
    <p class="text-muted-foreground text-sm">{hint}</p>
  </div>
  <form onsubmit={open} class="flex flex-col gap-2 sm:flex-row">
    <div class="relative min-w-0 flex-1">
      <RiSearchLine class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
      <input
        bind:value
        type="text"
        autocomplete="off"
        spellcheck="false"
        aria-label={title}
        aria-invalid={!!error}
        aria-describedby={error ? `${uid}-error` : undefined}
        {placeholder}
        class="bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border pr-3 pl-9 text-sm outline-none focus-visible:ring-2"
      />
    </div>
    <Button type="submit" class="shrink-0 rounded-full">{t("generic.open")}</Button>
  </form>
  {#if error}
    <p id={`${uid}-error`} class="text-sm text-rose-600 dark:text-rose-400">{error}</p>
  {/if}
</section>
