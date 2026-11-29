<script lang="ts">
  import { hasMessage, t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import Pager from "./pager.svelte";
  import Button from "./button.svelte";
  import {
    fetchStaffActions,
    fullDate,
    relativeTime,
    staffChartPath,
    staffUserPath,
    STAFF_TARGET_LABELS,
    type StaffAction,
    type StaffActionFilters,
  } from "$lib/data/index.js";

  // the staff log, newest first, 50 a page
  let { filters }: { filters: StaffActionFilters } = $props();

  const PER_PAGE = 50;
  let actions = $state<StaffAction[]>([]);
  let pageCount = $state(0);
  let current = $state(1);
  let loading = $state(true);
  let failed = $state(false);
  let reload = $state(0);

  let filterSig = "";
  $effect(() => {
    const sig = JSON.stringify(filters);
    if (filterSig && sig !== filterSig) current = 1;
    filterSig = sig;
  });

  let token = 0;
  $effect(() => {
    reload;
    const key = session.sessionKey;
    const query = { ...filters };
    const pageIndex = current - 1;
    if (!key) return;
    const mine = ++token;
    loading = true;
    fetchStaffActions(fetch, key, query, pageIndex).then((result) => {
      if (mine !== token) return;
      failed = !result;
      actions = result?.data ?? [];
      pageCount = result?.pageCount ?? 0;
      loading = false;
    });
  });

  const actionLabel = (action: string) => (hasMessage(`staff.actions.${action}`) ? t(`staff.actions.${action}`) : action);
  const targetLabel = (type: string) =>
    type in STAFF_TARGET_LABELS ? t(STAFF_TARGET_LABELS[type as keyof typeof STAFF_TARGET_LABELS]) : type;
  const targetHref = (entry: StaffAction) =>
    entry.target_type === "chart" ? staffChartPath(entry.target_id) : entry.target_type === "account" ? staffUserPath(entry.target_id) : null;
</script>

{#snippet value(text: string | null)}
  <code class="bg-muted/60 min-w-0 truncate rounded px-1.5 py-0.5 font-mono text-[11px]" title={text ?? ""}>{text ?? "-"}</code>
{/snippet}

{#if loading}
  <div class="space-y-1.5">
    {#each Array(4) as _, i (i)}
      <div class="bg-muted/40 h-14 animate-pulse rounded-xl motion-reduce:animate-none"></div>
    {/each}
  </div>
{:else if failed}
  <div class="text-muted-foreground flex flex-col items-center gap-3 rounded-2xl border border-dashed py-10 text-center text-sm">
    <p>{t("generic.error")}</p>
    <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={() => reload++}>{t("generic.tryAgain")}</Button>
  </div>
{:else if actions.length === 0}
  <p class="text-muted-foreground rounded-2xl border border-dashed py-10 text-center text-sm">{t("staff.noActions")}</p>
{:else}
  <ul class="space-y-1.5">
    {#each actions as entry (entry.id)}
      {@const href = targetHref(entry)}
      <li class="bg-muted/40 space-y-1.5 rounded-xl px-3 py-2.5 text-xs">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          {#if entry.actor}
            <a href={staffUserPath(entry.actor.id)} class="font-semibold hover:underline">{entry.actor.username}</a>
          {:else}
            <span class="font-semibold">{entry.via_admin_key ? t("staff.adminKey") : t("generic.deletedAccount")}</span>
          {/if}
          <span class="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-semibold">{actionLabel(entry.action)}</span>
          <span class="text-muted-foreground">{targetLabel(entry.target_type)}</span>
          {#if href}
            <a {href} class="text-primary min-w-0 truncate font-mono hover:underline">{entry.target_id}</a>
          {:else}
            <span class="min-w-0 truncate font-mono">{entry.target_id}</span>
          {/if}
          <span class="text-muted-foreground ml-auto" title={fullDate(entry.created_at)}>{relativeTime(entry.created_at)}</span>
        </div>
        {#if entry.previous_value !== null || entry.new_value !== null}
          <div class="flex min-w-0 items-center gap-1.5">
            {@render value(entry.previous_value)}
            <span class="text-muted-foreground shrink-0" aria-hidden="true">→</span>
            {@render value(entry.new_value)}
          </div>
        {/if}
      </li>
    {/each}
  </ul>
  <Pager count={pageCount * PER_PAGE} perPage={PER_PAGE} bind:page={current} />
{/if}
