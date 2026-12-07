<script lang="ts">
  import FormattedText from "./formatted-text.svelte";
  import type { RichText } from "$lib/data/index.js";

  // a rendered notification text, the values filled into a template in bold; links off where it sits inside one
  let { parts, linkify = false, links = true }: { parts: RichText; linkify?: boolean; links?: boolean } = $props();
</script>

{#each parts as part, i (i)}
  {#if part.href && links}
    <a href={part.href} class="text-foreground font-semibold hover:underline"><FormattedText text={part.text} /></a>
  {:else if part.bold}
    <strong class="text-foreground font-semibold"><FormattedText text={part.text} /></strong>
  {:else}<FormattedText text={part.text} {linkify} />{/if}
{/each}
