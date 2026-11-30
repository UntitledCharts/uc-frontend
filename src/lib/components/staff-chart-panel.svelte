<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { goto, invalidateAll } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { setChartTier, setChartConstant, restoreChart, deleteChart, staffFailure } from "$lib/data/staff.js";
  import {
    fullDate,
    plainText,
    relativeTime,
    staffChartPath,
    SPOTLIGHT_TIER,
    STAFF_PICK_TIER,
    type Chart,
    type Failure,
  } from "$lib/data/index.js";
  import DeleteChartDialog from "./delete-chart-dialog.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import VisibilityDialog from "./visibility-dialog.svelte";
  import {
    RiShieldCheckLine,
    RiStarFill,
    RiDeleteBinLine,
    RiArrowRightLine,
    RiArrowGoBackLine,
    RiAwardFill,
  } from "$lib/icons.js";

  // staff tools gated on the account's permissions, the level page renders without a session
  let { chart, staffView = false }: { chart: Chart & { notice?: string | null }; staffView?: boolean } = $props();

  type Status = Chart["status"];
  const statuses: { value: Status; key: string }[] = [
    { value: "PUBLIC", key: "generic.public" },
    { value: "UNLISTED", key: "generic.unlisted" },
    { value: "PRIVATE", key: "generic.private" },
  ];

  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);
  // svelte-ignore state_referenced_locally
  let constant = $state(String(chart.rating));
  let deleteOpen = $state(false);
  let visibilityOpen = $state(false);
  let target = $state<Status>("PRIVATE");

  const canVisibility = $derived(session.can("chart.visibility"));
  const canPick = $derived(session.can("chart.tier"));
  // spotlight only comes from nominations or forcing it on the staff chart page, and only removal nominations end it
  const tier = $derived(Math.min(chart.chart_tier, SPOTLIGHT_TIER));
  const tierLocked = $derived(tier === SPOTLIGHT_TIER);
  const tiers = [
    { value: 0, key: "generic.none", icon: null },
    { value: STAFF_PICK_TIER, key: "generic.staffPick", icon: RiStarFill },
    { value: SPOTLIGHT_TIER, key: "generic.spotlight", icon: RiAwardFill },
  ];
  const canRerate = $derived(!staffView && session.can("chart.metadata"));
  // deleted charts only reach staff who see hidden ones, restorable until purged
  const canDelete = $derived(session.can("chart.delete") && !chart.deleted_at);
  const canRestore = $derived(session.can("chart.restore") && !!chart.deleted_at);
  // purging right away skips the grace period, only on the staff chart page
  const canHardDelete = $derived(staffView && session.can("chart.hard_delete"));
  let hardDeleteOpen = $state(false);
  const name = $derived(plainText(chart.title) || chart.id);

  async function hardDelete(): Promise<string | null> {
    const key = session.sessionKey;
    if (!key) return t("error.unauthorizedBody");
    const res = await deleteChart(key, chart.id, true);
    if (!res.ok) return staffFailure(res);
    goto("/staff/charts");
    return null;
  }

  async function run(action: (key: string) => Promise<{ ok: true } | Failure>, done: string) {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = true;
    message = null;
    const res = await action(key);
    busy = false;
    message = res.ok ? { ok: true, text: done } : { ok: false, text: staffFailure(res) };
    if (res.ok) await invalidateAll();
  }

  // the staff view stays on a deleted chart so it can be restored
  function deleted() {
    if (!staffView) goto("/browse");
    else if (session.can("chart.view_hidden")) invalidateAll();
    else goto("/staff/charts");
  }

  function changeVisibility(status: Status) {
    target = status;
    visibilityOpen = true;
  }

  async function visibilitySaved() {
    message = { ok: true, text: t("generic.saved") };
    await invalidateAll();
  }

  const pill = "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors disabled:opacity-50";
</script>

{#if !staffView || canVisibility || canPick || canRerate || canDelete || canRestore || canHardDelete}
  <section class="bg-card space-y-4 rounded-3xl border border-amber-400/30 p-4 sm:p-5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="inline-flex items-center gap-2 text-base font-semibold">
        <RiShieldCheckLine class="size-5 text-amber-500" />
        {t("staff.title")}
      </h2>
      {#if !staffView}
        <a href={staffChartPath(chart.id)} class="link inline-flex items-center gap-1 text-sm font-medium">
          {t("staff.openInDashboard")}
          <RiArrowRightLine class="size-4" />
        </a>
      {/if}
    </div>

    {#if chart.deleted_at}
      <div class="flex flex-wrap items-center gap-3 rounded-xl border border-rose-400/40 bg-rose-400/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
        <RiDeleteBinLine class="size-4 shrink-0" />
        <span class="min-w-0 flex-1" title={fullDate(chart.deleted_at)}>{t("staff.deletedAt", [relativeTime(chart.deleted_at)])}</span>
        {#if canRestore}
          <button
            type="button"
            disabled={busy}
            onclick={() => run((k) => restoreChart(k, chart.id), t("generic.saved"))}
            class={cn(pill, "bg-background text-foreground hover:bg-muted")}
          >
            <RiArrowGoBackLine class="size-3.5" />
            {t("staff.restore")}
          </button>
        {/if}
      </div>
    {/if}

    {#if canVisibility}
      <div class="space-y-1.5">
        <p class="text-muted-foreground text-xs">{t("generic.visibility")}</p>
        <div class="flex flex-wrap gap-1.5">
          {#each statuses as s (s.value)}
            <button
              type="button"
              disabled={busy || chart.status === s.value}
              aria-pressed={chart.status === s.value}
              onclick={() => changeVisibility(s.value)}
              class={cn(pill, chart.status === s.value ? "border-primary/50 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground")}
            >
              {t(s.key)}
            </button>
          {/each}
        </div>
      </div>
    {/if}

    {#if canPick}
      <div class="space-y-1.5">
        <p class="text-muted-foreground text-xs">{t("staff.tier")}</p>
        <div class="flex flex-wrap gap-1.5">
          {#each tiers as choice (choice.value)}
            <button
              type="button"
              disabled={busy || tierLocked || tier === choice.value || choice.value === SPOTLIGHT_TIER}
              aria-pressed={tier === choice.value}
              onclick={() => run((k) => setChartTier(k, chart.id, choice.value), t("generic.saved"))}
              class={cn(
                pill,
                tier === choice.value
                  ? choice.value
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-600 dark:text-amber-300"
                    : "border-primary/50 bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {#if choice.icon}<choice.icon class="size-3.5" />{/if}
              {t(choice.key)}
            </button>
          {/each}
        </div>
      </div>
    {/if}

    {#if canRerate || canDelete || canHardDelete}
      <div class="flex flex-wrap items-end gap-3">

        {#if canRerate}
          <form
            class="flex items-end gap-1.5"
            onsubmit={(e) => {
              e.preventDefault();
              const n = Number.parseFloat(constant);
              if (!Number.isNaN(n)) run((k) => setChartConstant(k, chart.id, n), t("generic.saved"));
            }}
          >
            <label class="space-y-1">
              <span class="text-muted-foreground block text-xs">{t("staff.constant")}</span>
              <input
                bind:value={constant}
                inputmode="decimal"
                class="bg-background focus-visible:ring-ring/50 h-8 w-20 rounded-full border px-3 text-xs tabular-nums outline-none focus-visible:ring-2"
              />
            </label>
            <button type="submit" disabled={busy} class={cn(pill, "text-muted-foreground hover:text-foreground")}>{t("generic.save")}</button>
          </form>
        {/if}

        {#if canDelete}
          <button
            type="button"
            onclick={() => (deleteOpen = true)}
            class={cn(pill, "ml-auto border-rose-500/40 text-rose-500 hover:bg-rose-500/10")}
          >
            <RiDeleteBinLine class="size-3.5" />
            {t("generic.deleteChart")}
          </button>
        {/if}

        {#if canHardDelete}
          <button
            type="button"
            onclick={() => (hardDeleteOpen = true)}
            class={cn(pill, "border-rose-600 bg-rose-600 text-white hover:bg-rose-700", !canDelete && "ml-auto")}
          >
            <RiDeleteBinLine class="size-3.5" />
            {t("staff.hardDelete")}
          </button>
        {/if}
      </div>
    {/if}

    <!-- always there so a result never pushes the panel taller -->
    <p aria-live="polite" class={cn("min-h-4 truncate text-xs", message?.ok ? "text-emerald-500" : "text-rose-500")} title={message?.text}>
      {message?.text ?? ""}
    </p>
  </section>
{/if}

{#if canVisibility}
  <VisibilityDialog bind:open={visibilityOpen} {chart} initialStatus={target} onsaved={visibilitySaved} />
{/if}
{#if canDelete}
  <DeleteChartDialog bind:open={deleteOpen} {chart} ondeleted={deleted} />
{/if}
{#if canHardDelete}
  <ConfirmDialog
    bind:open={hardDeleteOpen}
    title={t("staff.hardDeleteTitle", [name])}
    body={t("deleteChart.body")}
    confirmLabel={t("staff.hardDeleteConfirm")}
    danger
    requireText={name}
    onconfirm={hardDelete}
  />
{/if}
