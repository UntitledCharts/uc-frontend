<script lang="ts">
  import { segments } from "$lib/i18n.svelte.js";

  // a translated "type {1} to confirm" line with the name on a chip one click selects, and its input
  let { template, name, value = $bindable("") }: { template: string; name: string; value?: string } = $props();

  const uid = $props.id();
</script>

<div class="space-y-1.5">
  <p id={`${uid}-label`} class="text-sm">
    {#each segments(template) as part, i (i)}
      {#if part === 1}
        <span class="bg-muted text-foreground rounded-md border px-1.5 py-0.5 font-semibold break-all select-all">{name}</span>
      {:else if typeof part === "string"}{part}{/if}
    {/each}
  </p>
  <input
    bind:value
    type="text"
    autocomplete="off"
    spellcheck="false"
    aria-labelledby={`${uid}-label`}
    placeholder={name}
    class="bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2"
  />
</div>
