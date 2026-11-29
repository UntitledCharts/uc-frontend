<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { deleteRecord, staffFailure } from "$lib/data/staff.js";
  import {
    formatAccuracy,
    fullDate,
    grouped,
    relativeTime,
    staffChartPath,
    staffUserPath,
    type Chart,
    type ScoreEntry,
  } from "$lib/data/index.js";
  import FormattedText from "./formatted-text.svelte";
  import GradeLabel from "./grade-label.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import { RiDeleteBinLine, RiMusic2Line } from "$lib/icons.js";

  // one record in a staff list, chart names it for lists across charts
  let { record, chart, ondeleted }: { record: ScoreEntry; chart?: Chart; ondeleted: () => void } = $props();

  let confirmOpen = $state(false);
  const canDelete = $derived(session.can("leaderboard.delete"));

  async function remove(): Promise<string | null> {
    const key = session.sessionKey;
    if (!key) return t("error.unauthorizedBody");
    const res = await deleteRecord(key, record.chart_id, record.id);
    if (!res.ok) return staffFailure(res);
    ondeleted();
    return null;
  }
</script>

<li class="bg-muted/40 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2.5 text-xs">
  <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
    {#if record.account.sonolus_id}
      <a href={staffUserPath(record.account.sonolus_id)} class="font-semibold hover:underline">{record.display_name || record.account.sonolus_username}</a>
    {:else}
      <span class="font-semibold">{record.display_name || t("generic.deletedAccount")}</span>
    {/if}
    <GradeLabel grade={record.grade} class="text-[11px]" />
    <span class="font-heading text-sm font-bold tabular-nums">{grouped(record.arcade_score)}</span>
    <span class="text-muted-foreground tabular-nums">{formatAccuracy(record.accuracy_score)} · ×{record.speed.toFixed(1)}</span>
    <span class="text-muted-foreground tabular-nums">{record.nperfect} / {record.ngreat} / {record.ngood} / {record.nmiss}</span>
    <span class="text-muted-foreground" title={fullDate(record.created_at)}>{relativeTime(record.created_at)}</span>
    {#if chart}
      <a href={staffChartPath(chart.id)} class="text-primary inline-flex min-w-0 items-center gap-1 font-medium hover:underline">
        <RiMusic2Line class="size-3.5 shrink-0" />
        <span class="truncate"><FormattedText text={chart.title} /></span>
      </a>
    {/if}
  </div>
  {#if canDelete}
    <button
      type="button"
      onclick={() => (confirmOpen = true)}
      aria-label={t("staff.deleteRecord")}
      title={t("staff.deleteRecord")}
      class="grid size-7 shrink-0 place-items-center rounded-full text-rose-500 transition-colors hover:bg-rose-500/10"
    >
      <RiDeleteBinLine class="size-4" />
    </button>
  {/if}
</li>

{#if canDelete}
  <ConfirmDialog
    bind:open={confirmOpen}
    title={t("staff.deleteRecordTitle")}
    confirmLabel={t("generic.delete")}
    danger
    onconfirm={remove}
  />
{/if}
