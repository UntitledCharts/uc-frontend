<script lang="ts">
  import { page } from "$app/state";
  import ResourceEditor from "$lib/components/resource-editor.svelte";
  import { RESOURCE_KINDS } from "$lib/data/index.js";

  const kind = $derived(RESOURCE_KINDS.find((candidate) => candidate === page.params.kind));
  const name = $derived(page.params.name);
  const expectedId = $derived(page.url.searchParams.get("resourceId") || undefined);
</script>

{#if kind && name}
  {#key `${kind}/${name}/${expectedId ?? ""}`}
    <ResourceEditor {kind} {name} {expectedId} />
  {/key}
{/if}
