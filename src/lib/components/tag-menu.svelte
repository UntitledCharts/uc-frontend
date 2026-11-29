<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "$lib/utils.js";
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
  const inactive = $derived(disabled || !options.length);

  function pick(tag: string) {
    open = false;
    onpick(tag);
  }

  $effect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (root && !root.contains(e.target as Node)) open = false;
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") open = false;
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  });

  $effect(() => {
    if (open && inactive) open = false;
  });
</script>

<details bind:this={root} bind:open class={cn("dropdown", inactive && "pointer-events-none opacity-50")}>
  <summary
    aria-disabled={inactive}
    tabindex={inactive ? -1 : undefined}
    class={cn(
      "focus-visible:ring-ring/50 inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-full border px-3 text-xs font-semibold outline-none select-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden",
      className,
    )}
  >
    {@render children()}
  </summary>
  <ul
    class="bg-popover/80 dropdown-content menu ring-foreground/10 z-50 mt-1 max-h-72 w-64 max-w-[calc(100vw-2rem)] flex-nowrap overflow-y-auto rounded-lg p-1 shadow-md ring-1 backdrop-blur-2xl backdrop-saturate-150"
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
</details>
