<script lang="ts">
  import { segments, t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { session } from "$lib/state/session.svelte";
  import { closeReport, deleteComment, deleteRecord, staffFailure } from "$lib/data/staff.js";
  import {
    coverUrl,
    formatAccuracy,
    fullDate,
    grouped,
    reasonName,
    relativeTime,
    replayName,
    staffChartPath,
    staffUserPath,
    type AccountSummary,
    type Report,
  } from "$lib/data/index.js";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";
  import GradeLabel from "./grade-label.svelte";
  import Button from "./button.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import DeleteChartDialog from "./delete-chart-dialog.svelte";
  import VisibilityDialog from "./visibility-dialog.svelte";
  import { RiCheckLine, RiCloseLine, RiDeleteBinLine, RiEyeLine, RiMusic2Line, RiPlayFill } from "$lib/icons.js";
  import CharCount from "./char-count.svelte";

  // one report with what it's about, open ones get closed here with an optional note
  // staff act on the reported thing here too, that leaves the report open until they close it
  let { report, noteLimit, onchanged }: { report: Report; noteLimit: number; onchanged: () => void } = $props();

  const TARGETS = { chart: "staff.targets.chart", comment: "staff.targets.comment", replay: "staff.targets.replay" } as const;
  const chip = "rounded-full border px-2 py-0.5 text-[11px] font-semibold";

  let note = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);

  async function close(status: "resolved" | "dismissed") {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = true;
    error = null;
    const res = await closeReport(key, report.id, status, note.trim() || null);
    busy = false;
    if (res.ok) onchanged();
    else error = staffFailure(res);
  }

  const chart = $derived(report.target_type === "chart" && report.chart && !report.chart.deleted_at ? report.chart : null);
  const comment = $derived(report.target_type === "comment" && report.comment && !report.comment.deleted_at ? report.comment : null);
  const record = $derived(report.target_type === "replay" ? report.record : null);
  const canDelete = $derived(
    chart ? session.can("chart.delete") : comment ? session.can("comment.delete") : record ? session.can("leaderboard.delete") : false,
  );
  const canVisibility = $derived(!!chart && session.can("chart.visibility"));

  let chartDeleteOpen = $state(false);
  let confirmOpen = $state(false);
  let visibilityOpen = $state(false);

  function askDelete() {
    if (chart) chartDeleteOpen = true;
    else confirmOpen = true;
  }

  async function removeTarget(): Promise<string | null> {
    const key = session.sessionKey;
    if (!key) return t("error.unauthorizedBody");
    const res = comment
      ? await deleteComment(key, comment.chart_id, comment.id)
      : record
        ? await deleteRecord(key, record.chart_id, record.id)
        : null;
    if (res && !res.ok) return staffFailure(res);
    onchanged();
    return null;
  }

  const iconButton =
    "text-muted-foreground hover:bg-muted grid size-7 shrink-0 place-items-center rounded-full transition-colors";
</script>

{#snippet person(account: AccountSummary | null)}
  {#if account}
    <a href={staffUserPath(account.id)} class="link font-semibold">{account.username}</a>
  {:else}
    <span class="text-muted-foreground font-semibold">{t("generic.deletedAccount")}</span>
  {/if}
{/snippet}

{#snippet byline(template: string, account: AccountSummary | null)}
  <span class="text-muted-foreground">
    {#each segments(template) as part, i (i)}
      {#if part === 1}{@render person(account)}{:else if typeof part === "string"}{part}{/if}
    {/each}
  </span>
{/snippet}

<li class="bg-card space-y-3 rounded-2xl border p-3 sm:p-4">
  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
    <span class={cn(chip, "border-rose-400/40 bg-rose-400/10 text-rose-600 dark:text-rose-300")}>{t(TARGETS[report.target_type])}</span>
    {#if report.reason && report.target_type !== "replay"}
      <span class={cn(chip, "text-foreground")}>{reasonName(report.target_type, report.reason)}</span>
    {/if}
    {@render byline(t("staff.reportedBy"), report.reporter)}
    <span class="text-muted-foreground" title={fullDate(report.created_at)}>{relativeTime(report.created_at)}</span>
    {#if canVisibility || canDelete}
      <div class="ml-auto flex items-center gap-0.5">
        {#if canVisibility}
          <button type="button" aria-label={t("generic.visibility")} title={t("generic.visibility")} onclick={() => (visibilityOpen = true)} class={cn(iconButton, "hover:text-foreground")}>
            <RiEyeLine class="size-4" />
          </button>
        {/if}
        {#if canDelete}
          <button type="button" aria-label={t("generic.delete")} title={t("generic.delete")} onclick={askDelete} class={cn(iconButton, "hover:text-rose-500")}>
            <RiDeleteBinLine class="size-4" />
          </button>
        {/if}
      </div>
    {/if}
  </div>

  {#if report.chart}
    <a
      href={staffChartPath(report.chart.id)}
      class="bg-muted/40 hover:bg-muted/70 flex items-center gap-3 rounded-xl p-2 transition-colors"
    >
      <CoverArt id={report.chart.id} title={report.chart.title} src={coverUrl(report.chart)} rounded="rounded-lg" class="size-10 shrink-0" />
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-semibold"><FormattedText text={report.chart.title} /></p>
        <p class="text-muted-foreground truncate text-xs"><FormattedText text={report.chart.chart_design} /></p>
      </div>
      {#if report.chart.deleted_at}
        <span class={cn(chip, "border-rose-400/40 bg-rose-400/10 py-px text-[10px] text-rose-600 dark:text-rose-300")}>{t("staff.deleted")}</span>
      {/if}
      <RiMusic2Line class="text-muted-foreground size-4 shrink-0" />
    </a>
  {/if}

  {#if report.target_type === "comment"}
    {#if report.comment}
      <div class="bg-muted/40 space-y-1 rounded-xl px-3 py-2">
        <div class="flex flex-wrap items-center gap-x-2 text-xs">
          {#if report.comment.account.sonolus_id}
            <a href={staffUserPath(report.comment.account.sonolus_id)} class="link font-semibold">{report.comment.account.sonolus_username}</a>
          {:else}
            <span class="text-muted-foreground font-semibold">{t("generic.deletedAccount")}</span>
          {/if}
          <span class="text-muted-foreground" title={fullDate(report.comment.created_at)}>{relativeTime(report.comment.created_at)}</span>
          {#if report.comment.deleted_at}
            <span class={cn(chip, "border-rose-400/40 bg-rose-400/10 py-px text-[10px] text-rose-600 dark:text-rose-300")}>{t("staff.deleted")}</span>
          {/if}
        </div>
        <p class="text-sm wrap-break-word whitespace-pre-line"><FormattedText text={report.comment.content} linkify /></p>
      </div>
    {:else}
      <p class="text-muted-foreground text-sm">{t("staff.commentGone")}</p>
    {/if}
  {:else if report.target_type === "replay"}
    {#if report.record}
      {@const record = report.record}
      <div class="bg-muted/40 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-3 py-2 text-sm">
        {#if record.account.sonolus_id}
          <a href={staffUserPath(record.account.sonolus_id)} class="link font-semibold">{record.account.sonolus_username}</a>
        {:else}
          <span class="text-muted-foreground font-semibold">{record.display_name || t("generic.deletedAccount")}</span>
        {/if}
        <GradeLabel grade={record.grade} class="text-xs" />
        <span class="tabular-nums">{grouped(record.arcade_score)}</span>
        <span class="text-muted-foreground tabular-nums">{formatAccuracy(record.accuracy_score)} · ×{record.speed.toFixed(1)}</span>
        <span class="text-muted-foreground text-xs" title={fullDate(record.created_at)}>{relativeTime(record.created_at)}</span>
        {#if record.replay_data_hash}
          <a href={`/replays/${replayName(record.chart_id, record.id)}`} class="link ml-auto inline-flex items-center gap-1 text-xs font-semibold">
            <RiPlayFill class="size-3.5" />
            {t("replay.watchReplay")}
          </a>
        {/if}
      </div>
    {:else}
      <p class="text-muted-foreground text-sm">{t("staff.replayGone")}</p>
    {/if}
  {/if}

  {#if report.explanation}
    <div class="space-y-0.5">
      <p class="text-muted-foreground text-xs font-medium">{t("report.explanation")}</p>
      <p class="text-sm wrap-break-word whitespace-pre-line">{report.explanation}</p>
    </div>
  {/if}

  {#if report.status === "open"}
    <div class="space-y-2 border-t pt-3">
      <label class="block space-y-1">
        <span class="flex items-baseline justify-between gap-2">
          <span class="text-xs font-medium">{t("generic.note")} <span class="text-muted-foreground font-normal">{t("generic.optional")}</span></span>
          <CharCount value={note} max={noteLimit} />
        </span>
        <textarea
          bind:value={note}
          rows={2}
          maxlength={noteLimit}
          disabled={busy}
          class="bg-background focus-visible:ring-ring/50 w-full rounded-xl border px-3 py-2 text-sm outline-none focus-visible:ring-2"
        ></textarea>
      </label>
      <div class="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" disabled={busy} class="rounded-full" onclick={() => close("resolved")}>
          <RiCheckLine class="size-4" />
          {t("staff.resolve")}
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={busy} class="rounded-full" onclick={() => close("dismissed")}>
          <RiCloseLine class="size-4" />
          {t("staff.dismiss")}
        </Button>
        <p aria-live="polite" class="min-w-0 flex-1 truncate text-sm text-rose-600 dark:text-rose-400" title={error ?? ""}>{error ?? ""}</p>
      </div>
    </div>
  {:else}
    <div class="space-y-1 border-t pt-3 text-xs">
      <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span
          class={cn(
            chip,
            report.status === "resolved"
              ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
              : "text-muted-foreground",
          )}
        >
          {t(`staff.reportStatus.${report.status}`)}
        </span>
        {@render byline(t("generic.by"), report.resolver)}
        {#if report.resolved_at}
          <span class="text-muted-foreground" title={fullDate(report.resolved_at)}>{relativeTime(report.resolved_at)}</span>
        {/if}
      </div>
      {#if report.note}
        <p class="text-sm wrap-break-word whitespace-pre-line">{report.note}</p>
      {/if}
    </div>
  {/if}
</li>

{#if chart && canDelete}
  <DeleteChartDialog bind:open={chartDeleteOpen} {chart} ondeleted={onchanged} />
{/if}
{#if chart && canVisibility}
  <VisibilityDialog bind:open={visibilityOpen} {chart} onsaved={onchanged} />
{/if}
{#if (comment || record) && canDelete}
  <ConfirmDialog
    bind:open={confirmOpen}
    title={comment ? t("levelDetail.deleteCommentTitle") : t("staff.deleteRecordTitle")}
    confirmLabel={t("generic.delete")}
    danger
    onconfirm={removeTarget}
  />
{/if}
