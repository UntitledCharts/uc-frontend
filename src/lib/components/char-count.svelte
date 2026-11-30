<script lang="ts">
  import { cn } from "$lib/utils.js";

  // how much of a text limit is used, red once over it
  let { value, max, class: className }: { value: string; max: number; class?: string } = $props();
</script>

<span class={cn("text-muted-foreground text-[11px] tabular-nums", value.length > max && "text-rose-500", className)}>{value.length}/{max}</span>
