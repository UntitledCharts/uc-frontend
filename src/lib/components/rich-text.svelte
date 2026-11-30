<script lang="ts">
  import FormattedText from "./formatted-text.svelte";
  import type { RichText } from "$lib/data/index.js";

  // a rendered notification text, the values filled into a template in bold
  let { parts, linkify = false }: { parts: RichText; linkify?: boolean } = $props();
</script>

{#each parts as part, i (i)}
  {#if part.bold}
    <strong class="text-foreground font-semibold"><FormattedText text={part.text} /></strong>
  {:else}<FormattedText text={part.text} {linkify} />{/if}
{/each}
