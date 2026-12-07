<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { CHART_PERMISSIONS, type ChartPermission } from "$lib/data/index.js";

  // a collaborator's permissions; viewing comes with every grant, and only what the granter may give is open
  let {
    value = $bindable(),
    grantable,
    disabled = false,
  }: { value: ChartPermission[]; grantable: readonly ChartPermission[]; disabled?: boolean } = $props();

  function toggle(permission: ChartPermission, on: boolean) {
    const rest = value.filter((p) => p !== permission && p !== "read");
    value = ["read", ...(on ? [...rest, permission] : rest)];
  }
</script>

<div class="grid gap-2 sm:grid-cols-2">
  {#each CHART_PERMISSIONS as permission (permission)}
    <label class="flex items-center gap-2.5">
      <input
        type="checkbox"
        class="checkbox checkbox-sm checkbox-primary"
        checked={permission === "read" || value.includes(permission)}
        disabled={disabled || permission === "read" || !grantable.includes(permission)}
        onchange={(e) => toggle(permission, e.currentTarget.checked)}
      />
      <span class="text-sm">{t(`social.permissions.${permission}`)}</span>
    </label>
  {/each}
</div>
