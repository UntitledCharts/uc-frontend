<script lang="ts" generics="T extends string">
  import { cn } from "$lib/utils.js";

  // tabs that split one staff list, the page keeps which one is open
  let {
    value = $bindable(),
    tabs,
    label,
  }: { value: T; tabs: { value: T; label: string }[]; label: string } = $props();
</script>

<div role="tablist" aria-label={label} class="bg-muted/50 inline-flex max-w-full gap-1 overflow-x-auto rounded-xl p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
  {#each tabs as tab (tab.value)}
    <button
      type="button"
      role="tab"
      aria-selected={value === tab.value}
      onclick={() => (value = tab.value)}
      class={cn(
        "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
        value === tab.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {tab.label}
    </button>
  {/each}
</div>
