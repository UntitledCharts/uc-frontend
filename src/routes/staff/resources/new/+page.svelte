<script lang="ts">
  import { page } from "$app/state";
  import ResourceEditor from "$lib/components/resource-editor.svelte";
  import { RESOURCE_KINDS } from "$lib/data/index.js";

  const kind = $derived(RESOURCE_KINDS.find((candidate) => candidate === page.url.searchParams.get("kind")));
</script>

{#if kind && kind !== "engine"}
  {#key kind}
    <ResourceEditor {kind} />
  {/key}
{/if}
