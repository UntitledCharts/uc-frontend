<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "$lib/utils.js";
  import { anchorTo, dismissible, holdScroll, portal, type Anchor } from "$lib/portal.js";
  import { tagDescription, tagLabel, type OfficialTag } from "$lib/data/index.js";

  let {
    options,
    onpick,
    disabled = false,
    class: className,
    children,
  }: {
    options: OfficialTag[];
    onpick: (tag: string) => void;
    disabled?: boolean;
    class?: string;
    children: Snippet;
  } = $props();

  let open = $state(false);
  let root = $state<HTMLDetailsElement>();
  let summary = $state<HTMLElement>();
  let list = $state<HTMLUListElement>();
  let pos = $state<Anchor>({ top: 0, left: 0, width: 0, up: false, maxHeight: 288 });
  const inactive = $derived(disabled || !options.length);

  function pick(tag: string) {
    open = false;
    onpick(tag);
  }

  $effect.pre(() => {
    if (open && summary) pos = anchorTo(summary, 256, 288);
  });

  $effect(() => {
    if (!open) return;
    return dismissible(() => [root, list], () => (open = false));
  });

  $effect(() => {
    if (open && inactive) open = false;
  });
</script>

<details bind:this={root} bind:open class={cn("dropdown", inactive && "pointer-events-none opacity-50")}>
  <summary
    bind:this={summary}
    aria-disabled={inactive}
    tabindex={inactive ? -1 : undefined}
    class={cn(
      "focus-visible:ring-ring/50 inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-full border px-3 text-xs font-semibold outline-none select-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden",
      className,
    )}
  >
    {@render children()}
  </summary>
  {#if open}
    <ul
      bind:this={list}
      use:portal
      use:holdScroll
      class={cn(
        "bg-popover/80 menu ring-foreground/10 fixed z-[80] max-h-72 flex-nowrap overflow-y-auto rounded-lg p-1 shadow-md ring-1 backdrop-blur-2xl backdrop-saturate-150",
        pos.up && "-translate-y-full",
      )}
      style={`top:${pos.top}px;left:${pos.left}px;width:${pos.width}px;max-height:${pos.maxHeight}px`}
    >
      {#each options as option (option.tag)}
        {@const description = tagDescription(option.tag)}
        <li>
          <button type="button" onclick={() => pick(option.tag)} class="flex flex-col items-start gap-0.5 text-left">
            <span class="text-sm font-medium">{tagLabel(option.tag)}</span>
            {#if description}<span class="text-muted-foreground text-xs leading-snug">{description}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</details>
