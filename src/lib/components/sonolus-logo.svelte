<script lang="ts">
  import { cn } from "$lib/utils.js";

  // the sonolus S, a white cutout used as a mask so it takes the colour of the text around it
  let { class: className }: { class?: string } = $props();
</script>

<span
  aria-hidden="true"
  class={cn("inline-block size-4 shrink-0 bg-current", className)}
  style="mask: url(/logosonolus.png) center / contain no-repeat; -webkit-mask: url(/logosonolus.png) center / contain no-repeat"
></span>
