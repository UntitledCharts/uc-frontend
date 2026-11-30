<script lang="ts">
  import { tn } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";

  // how many notifications are unread, nothing at zero
  let { count, class: className }: { count: number; class?: string } = $props();
</script>

{#if count > 0}
  <span
    aria-label={tn("notifications.unreadCount", count)}
    class={cn(
      "bg-primary text-primary-foreground inline-grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] leading-none font-bold tabular-nums",
      className,
    )}
  >
    {count > 99 ? "99+" : count}
  </span>
{/if}
