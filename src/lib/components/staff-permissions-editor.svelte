<script lang="ts">
  import { hasMessage, t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { invalidateAll } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { setPermission, staffFailure } from "$lib/data/staff.js";
  import {
    fetchPermissionCatalog,
    fetchPermissionGrants,
    fullDate,
    type PermissionGrant,
    type PermissionInfo,
  } from "$lib/data/index.js";
  import SaveBar from "./save-bar.svelte";
  import Button from "./button.svelte";

  // staged until saved, and you can only change what you hold yourself
  let { accountId, locked }: { accountId: string; locked: boolean } = $props();

  let catalog = $state<PermissionInfo[]>([]);
  let grants = $state<PermissionGrant[] | null>(null);
  let failed = $state(false);
  let draft = $state<string[]>([]);
  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);
  const key = () => session.sessionKey ?? "";

  // a grant with its own row, as opposed to one that only comes with a role or permission
  const saved = $derived((grants ?? []).filter((g) => g.granted_at !== null || g.included_by === null).map((g) => g.permission));

  async function load(id: string) {
    if (id === accountId) failed = false;
    const [list, held] = await Promise.all([fetchPermissionCatalog(fetch), fetchPermissionGrants(fetch, id, key())]);
    // a load for an account that's no longer shown is dropped
    if (id !== accountId) return;
    catalog = list;
    grants = held;
    failed = !held;
    draft = (held ?? []).filter((g) => g.granted_at !== null || g.included_by === null).map((g) => g.permission);
  }

  $effect(() => {
    const id = accountId;
    grants = null;
    message = null;
    load(id);
  });

  const includes = (permission: string) => catalog.find((p) => p.permission === permission)?.includes ?? [];
  function expand(permission: string): Set<string> {
    const found = new Set<string>();
    const pending = [permission];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      for (const included of includes(next)) {
        if (found.has(included)) continue;
        found.add(included);
        pending.push(included);
      }
    }
    return found;
  }
  // the outermost staged role or permission it comes with, roles first, like the api works it out
  const includedBy = (permission: string) =>
    catalog.find((p) => p.includes.length && p.permission !== permission && draft.includes(p.permission) && expand(p.permission).has(permission))
      ?.permission ?? null;

  const dirty = $derived(draft.length !== saved.length || draft.some((p) => !saved.includes(p)));
  const roles = $derived(catalog.filter((p) => p.role));
  const singles = $derived(catalog.filter((p) => !p.role));
  // heading rows fit their text, every 1fr row grows to the tallest box
  const rows = (columns: number) =>
    [roles, singles]
      .filter((group) => group.length)
      .map((group) => `auto repeat(${Math.ceil(group.length / columns)}, 1fr)`)
      .join(" ");

  function toggle(permission: string) {
    message = null;
    draft = draft.includes(permission) ? draft.filter((p) => p !== permission) : [...draft, permission];
  }

  async function save() {
    const id = accountId;
    busy = true;
    message = null;
    const grant = draft.filter((p) => !saved.includes(p));
    // revokes go first: the api refuses one that a grant already held includes, so after the grants a
    // deselected permission a staged role includes couldn't go. One a role kept from before still
    // includes stays, and shows as included
    const keptIncludes = (permission: string) =>
      catalog.some(
        (p) =>
          p.includes.length &&
          p.permission !== permission &&
          saved.includes(p.permission) &&
          draft.includes(p.permission) &&
          expand(p.permission).has(permission),
      );
    const revoke = saved.filter((p) => !draft.includes(p) && !keptIncludes(p));
    try {
      for (const [permission, granted] of [...revoke.map((p) => [p, false] as const), ...grant.map((p) => [p, true] as const)]) {
        const res = await setPermission(key(), id, permission, granted);
        if (!res.ok) {
          message = { ok: false, text: staffFailure(res) };
          break;
        }
      }
      if (!message) message = { ok: true, text: t("generic.saved") };
      // stays busy until the reload lands, so an edit can't be replaced by it
      await Promise.all([load(id), invalidateAll()]);
    } finally {
      busy = false;
    }
  }

  function reset() {
    draft = [...saved];
    message = null;
  }
</script>

{#snippet row(info: PermissionInfo)}
  {@const role = includedBy(info.permission)}
  {@const grant = grants?.find((g) => g.permission === info.permission && g.granted_at)}
  {@const fixed = locked || busy || !!role || !session.can(info.permission)}
  <li class="min-w-0">
    <label
      class={cn("flex h-full items-start gap-2.5 rounded-xl border px-3 py-2", fixed ? "opacity-70" : "hover:bg-muted/40 cursor-pointer")}
      title={grant?.granted_at ? fullDate(grant.granted_at) : undefined}
    >
      <input
        type="checkbox"
        checked={draft.includes(info.permission) || !!role}
        disabled={fixed}
        onchange={() => toggle(info.permission)}
        class="checkbox checkbox-sm checkbox-primary mt-0.5 shrink-0 rounded-[4px]"
      />
      <span class="min-w-0 space-y-0.5">
        <code class="block truncate font-mono text-xs font-semibold">{info.permission}</code>
        {#if hasMessage(info.description_key)}
          <span class="text-muted-foreground block text-xs leading-snug">{t(info.description_key)}</span>
        {/if}
        {#if role}
          <span class="text-primary block text-xs font-medium">{t("staff.includedBy", [role])}</span>
        {/if}
      </span>
    </label>
  </li>
{/snippet}

{#if failed}
  <div class="text-muted-foreground flex flex-col items-center gap-3 py-6 text-center text-sm">
    <p>{t("generic.error")}</p>
    <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={() => load(accountId)}>{t("generic.tryAgain")}</Button>
  </div>
{:else if grants === null}
  <p class="text-muted-foreground text-sm">{t("generic.loading")}</p>
{:else}
  <ul
    style={`--rows:${rows(1)};--rows-sm:${rows(2)}`}
    class="grid [grid-template-rows:var(--rows)] gap-1.5 sm:grid-cols-2 sm:[grid-template-rows:var(--rows-sm)]"
  >
    {#if roles.length}
      <li class="col-span-full pt-1">
        <h3 class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">{t("staff.roles")}</h3>
      </li>
      {#each roles as info (info.permission)}{@render row(info)}{/each}
    {/if}
    {#if singles.length}
      <li class="col-span-full pt-2">
        <h3 class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">{t("generic.permissions")}</h3>
      </li>
      {#each singles as info (info.permission)}{@render row(info)}{/each}
    {/if}
  </ul>
  <SaveBar {dirty} {busy} {message} onsave={save} onreset={reset} />
{/if}
