<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { RiCloseLine } from "$lib/icons.js";
  import CharCount from "./char-count.svelte";

  // custom tags as chips, comma, enter or blur adds one and backspace on an empty field removes the last
  let {
    value = $bindable(),
    max,
    maxLength,
    id,
    placeholder,
  }: { value: string[]; max: number; maxLength: number; id?: string; placeholder?: string } = $props();

  let draft = $state("");
  let full = $state(false);
  let input = $state<HTMLInputElement | null>(null);

  const SEPARATORS = /[,，、\n]/;

  function add(parts: string[]) {
    const next = [...value];
    for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
      if (next.some((tag) => tag.toLowerCase() === part.toLowerCase())) continue;
      if (next.length >= max) {
        full = true;
        break;
      }
      next.push(part);
    }
    if (next.length !== value.length) value = next;
  }

  function remove(index: number) {
    value = value.filter((_, i) => i !== index);
    full = false;
    input?.focus();
  }

  // everything before the last comma becomes tags, the rest stays in the field, not while an ime is composing
  function split() {
    if (!SEPARATORS.test(draft)) return;
    const parts = draft.split(SEPARATORS);
    draft = parts.pop() ?? "";
    add(parts);
  }

  function oninput(e: Event) {
    if (!(e as InputEvent).isComposing) split();
  }

  // the pasted text replaces what's selected in the field
  function onpaste(e: ClipboardEvent) {
    const text = e.clipboardData?.getData("text") ?? "";
    if (!SEPARATORS.test(text)) return;
    e.preventDefault();
    const field = e.currentTarget as HTMLInputElement;
    const start = field.selectionStart ?? draft.length;
    const end = field.selectionEnd ?? draft.length;
    add((draft.slice(0, start) + text + draft.slice(end)).split(SEPARATORS));
    draft = "";
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      add([draft]);
      draft = "";
    } else if (e.key === "Backspace" && !draft && value.length) {
      e.preventDefault();
      remove(value.length - 1);
    }
  }

  function onblur() {
    add([draft]);
    draft = "";
  }
</script>

<div class="space-y-1">
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    onclick={() => input?.focus()}
    class="bg-background focus-within:ring-ring/50 flex min-h-10 w-full cursor-text flex-wrap items-center gap-1.5 rounded-xl border px-2 py-1.5 focus-within:ring-2"
  >
    {#each value as tag, i (tag)}
      <span class="bg-muted inline-flex h-7 max-w-full items-center gap-0.5 rounded-full pr-0.5 pl-2.5 text-xs font-medium">
        <span class="truncate">{tag}</span>
        <button
          type="button"
          onclick={(e) => {
            e.stopPropagation();
            remove(i);
          }}
          aria-label={t("generic.removeItem", [tag])}
          class="hover:bg-foreground/10 grid size-6 shrink-0 place-items-center rounded-full"
        >
          <RiCloseLine class="size-3.5" />
        </button>
      </span>
    {/each}
    <input
      bind:this={input}
      bind:value={draft}
      {id}
      type="text"
      maxlength={maxLength}
      placeholder={value.length ? undefined : placeholder}
      enterkeyhint="done"
      {oninput}
      oncompositionend={split}
      {onpaste}
      {onkeydown}
      {onblur}
      class="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none"
    />
  </div>
  <!-- the length counts per tag, so it only shows for the one being typed -->
  {#if full || draft}
    <div class="flex items-baseline gap-2">
      {#if full}<p class="text-xs text-rose-600 dark:text-rose-400">{t("upload.tooManyTags", [max])}</p>{/if}
      {#if draft}<CharCount value={draft} max={maxLength} class="ml-auto" />{/if}
    </div>
  {/if}
</div>
