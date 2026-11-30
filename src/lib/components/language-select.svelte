<script lang="ts">
  import { cn } from "$lib/utils.js";
  import { anchorTo, dismissible, holdScroll, menuFocus, portal, type Anchor } from "$lib/portal.js";
  import { RiArrowDownSLine, RiCheckLine, RiTranslate2 } from "$lib/icons.js";
  import { LANGUAGES, i18n, setLanguage, t } from "$lib/i18n.svelte.js";

  let { up = false, class: className }: { up?: boolean; class?: string } = $props();

  let open = $state(false);
  let root = $state<HTMLDetailsElement>();
  let summary = $state<HTMLElement>();
  let list = $state<HTMLUListElement>();
  let pos = $state<Anchor>({ top: 0, left: 0, width: 0, up: false, maxHeight: 288 });
  const entries = Object.entries(LANGUAGES);
  const current = $derived(LANGUAGES[i18n.lang]);

  async function choose(code: string) {
    open = false;
    summary?.focus();
    await setLanguage(code);
  }

  $effect.pre(() => {
    if (open && summary) pos = anchorTo(summary, 208, 288, up);
  });

  $effect(() => {
    if (!open) return;
    return dismissible(() => [root, list], () => (open = false));
  });
</script>

<details bind:this={root} bind:open class={cn("dropdown", className)}>
  <summary
    bind:this={summary}
    aria-label={t("generic.language")}
    class="bg-card focus-visible:ring-ring/50 flex h-10 w-full cursor-pointer list-none items-center justify-between gap-2 rounded-xl border px-3 text-sm outline-none select-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden"
  >
    <span class="flex min-w-0 items-center gap-2 truncate">
      <RiTranslate2 class="text-muted-foreground size-4 shrink-0" />
      <span class="truncate font-medium">{current?.name ?? i18n.lang}</span>
    </span>
    <RiArrowDownSLine class={cn("text-muted-foreground size-4 shrink-0 transition-transform", open !== up && "rotate-180")} />
  </summary>

  {#if open}
    <ul
      bind:this={list}
      use:portal
      use:holdScroll
      use:menuFocus={{ trigger: () => summary, close: () => (open = false) }}
      role="listbox"
      tabindex="-1"
      aria-label={t("generic.language")}
      class={cn(
        "bg-popover/90 menu ring-foreground/10 fixed z-[80] max-h-72 flex-nowrap overflow-y-auto rounded-xl p-1 shadow-lg ring-1 backdrop-blur-2xl backdrop-saturate-150",
        pos.up && "-translate-y-full",
      )}
      style={`top:${pos.top}px;left:${pos.left}px;width:${pos.width}px;max-height:${pos.maxHeight}px`}
    >
      {#each entries as [code, lang] (code)}
        {@const active = code === i18n.lang}
        <li>
          <button
            type="button"
            role="option"
            aria-selected={active}
            lang={lang.locale}
            onclick={() => choose(code)}
            class={cn("justify-between gap-3", active && "bg-accent text-accent-foreground font-medium")}
          >
            <span class="flex min-w-0 flex-col items-start leading-tight">
              <span class="truncate">{lang.name}</span>
              {#if lang.english_name !== lang.name}
                <span class="text-[11px] opacity-70">{lang.english_name}</span>
              {/if}
            </span>
            {#if active}<RiCheckLine class="size-4 shrink-0" />{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</details>
