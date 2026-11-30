<script lang="ts">
  import { hasMessage, t } from "$lib/i18n.svelte.js";
  import type { AccountBadge } from "$lib/data/index.js";
  import { badgePopover } from "$lib/state/badge-popover.svelte.js";
  import { cn } from "$lib/utils.js";

  // a badge opens its card on click, without following a link it sits in
  let { badges, class: className }: { badges: AccountBadge[]; class?: string } = $props();

  function open(e: Event, badge: AccountBadge) {
    e.preventDefault();
    e.stopPropagation();
    badgePopover.toggle(badge, e.currentTarget as HTMLElement);
  }
</script>

{#each badges as b (b.badge)}
  {@const label = hasMessage(b.name_key) ? t(b.name_key) : b.badge}
  <span
    role="button"
    tabindex="0"
    aria-label={label}
    aria-haspopup="dialog"
    onclick={(e) => open(e, b)}
    onkeydown={(e) => {
      if (e.key === "Enter" || e.key === " ") open(e, b);
    }}
    class="focus-visible:ring-ring/50 inline-flex shrink-0 cursor-pointer rounded-sm outline-none focus-visible:ring-2"
  >
    <img
      src={b.image}
      alt=""
      width="128"
      height="128"
      loading="lazy"
      draggable="false"
      class={cn("inline-block size-[1.15em] shrink-0 select-none", className)}
    />
  </span>
{/each}
