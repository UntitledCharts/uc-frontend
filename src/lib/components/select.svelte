<script lang="ts" generics="T extends string">
  import { cn } from "$lib/utils.js";
  import { anchorTo, dismissible, holdScroll, menuFocus, portal, type Anchor } from "$lib/portal.js";
  import { RiArrowDownSLine, RiCheckLine } from "$lib/icons.js";

  type Option = { value: T; label: string };

  let {
    value = $bindable(),
    options,
    label,
    ariaLabel,
    compact = false,
    class: className,
  }: {
    value: T;
    options: readonly Option[];
    label?: string;
    ariaLabel?: string;
    // smaller text and padding, for rows of several selects on phones
    compact?: boolean;
    class?: string;
  } = $props();

  let open = $state(false);
  let root = $state<HTMLDetailsElement>();
  let summary = $state<HTMLElement>();
  let list = $state<HTMLUListElement>();
  let pos = $state<Anchor>({ top: 0, left: 0, width: 0, up: false, maxHeight: 256 });

  const selectedLabel = $derived(options.find((o) => o.value === value)?.label ?? "");

  function choose(v: T) {
    value = v;
    open = false;
    summary?.focus();
  }

  // the list floats on the page so a card with hidden overflow can't cut it off
  $effect.pre(() => {
    if (open && summary) pos = anchorTo(summary, 160, 256);
  });

  $effect(() => {
    if (!open) return;
    return dismissible(() => [root, list], () => (open = false));
  });
</script>

<details bind:this={root} bind:open class={cn("dropdown", className)}>
  <summary
    bind:this={summary}
    aria-label={ariaLabel}
    class={cn(
      "bg-card focus-visible:ring-ring/50 flex w-full cursor-pointer list-none items-center justify-between gap-1 rounded-xl border outline-none select-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden",
      compact ? "h-9 px-2.5 text-xs" : "h-10 px-3 text-sm",
    )}
  >
    <span class="flex min-w-0 items-center gap-1.5">
      {#if label}<span class="text-muted-foreground text-xs">{label}</span>{/if}
      <span class="truncate">{selectedLabel}</span>
    </span>
    <RiArrowDownSLine
      class={cn(
        "text-muted-foreground size-4 shrink-0 transition-transform",
        open && "rotate-180",
      )}
    />
  </summary>

  {#if open}
    <ul
      bind:this={list}
      use:portal
      use:holdScroll
      use:menuFocus={{ trigger: () => summary, close: () => (open = false) }}
      role="listbox"
      tabindex="-1"
      aria-label={ariaLabel}
      class={cn(
        "bg-popover/80 menu ring-foreground/10 fixed z-[80] max-h-64 flex-nowrap overflow-y-auto rounded-lg p-1 shadow-md ring-1 backdrop-blur-2xl backdrop-saturate-150",
        pos.up && "-translate-y-full",
      )}
      style={`top:${pos.top}px;left:${pos.left}px;width:${pos.width}px;max-height:${pos.maxHeight}px`}
    >
      {#each options as o (o.value)}
        {@const active = o.value === value}
        <li>
          <button
            type="button"
            role="option"
            aria-selected={active}
            onclick={() => choose(o.value)}
            class={cn(
              "justify-between gap-2",
              active && "bg-accent text-accent-foreground font-medium",
            )}
          >
            {o.label}
            {#if active}<RiCheckLine class="size-4 shrink-0" />{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</details>
