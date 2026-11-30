<script lang="ts" generics="T extends string">
  import { cn } from "$lib/utils.js";

  // tabs that split one staff list, the page keeps which one is open
  let {
    value = $bindable(),
    tabs,
    label,
  }: { value: T; tabs: { value: T; label: string }[]; label: string } = $props();

  // only the open tab is in the tab order, the arrows (and Home, End) move between them
  let list = $state<HTMLDivElement>();
  function onKey(e: KeyboardEvent) {
    const index = tabs.findIndex((tab) => tab.value === value);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const target = step ? (index + step + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (target < 0) return;
    e.preventDefault();
    value = tabs[target].value;
    list?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]?.focus();
  }
</script>

<div bind:this={list} role="tablist" tabindex="-1" aria-label={label} onkeydown={onKey} class="bg-muted/50 inline-flex max-w-full gap-1 overflow-x-auto rounded-xl p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
  {#each tabs as tab (tab.value)}
    <button
      type="button"
      role="tab"
      aria-selected={value === tab.value}
      tabindex={value === tab.value ? 0 : -1}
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
