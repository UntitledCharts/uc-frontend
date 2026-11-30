<script lang="ts">
  import { page } from "$app/state";
  import { segments, t, i18n } from "$lib/i18n.svelte.js";
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import CoverArt from "$lib/components/cover-art.svelte";
  import LevelBadge from "$lib/components/level-badge.svelte";
  import FormattedText from "$lib/components/formatted-text.svelte";
  import ChartFields from "$lib/components/chart-fields.svelte";
  import StaffChartPanel from "$lib/components/staff-chart-panel.svelte";
  import StaffSpotlight from "$lib/components/staff-spotlight.svelte";
  import SaveBar from "$lib/components/save-bar.svelte";
  import StaffSection from "$lib/components/staff-section.svelte";
  import StaffCommentRow from "$lib/components/staff-comment-row.svelte";
  import StaffRecordRow from "$lib/components/staff-record-row.svelte";
  import Pager from "$lib/components/pager.svelte";
  import { PagedList } from "$lib/state/paged-list.svelte.js";
  import { cn } from "$lib/utils.js";
  import { goto, invalidateAll } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { checkLimits } from "$lib/data/limits.js";
  import { formFailure } from "$lib/data/uploads.js";
  import {
    chartFieldChanges,
    chartFields,
    chartLabels,
    coverUrl,
    editChart,
    emptyChartFields,
    fetchChartComments,
    fetchLeaderboard,
    fullDate,
    isSpotlight,
    isStaffPick,
    levelPath,
    nextInQueue,
    blankField,
    ratingProblem,
    reasonName,
    relativeTime,
    reviewChart,
    staffChartPath,
    staffUserPath,
    unreviewChart,
    markNeedsReview,
    leaderboardMeta,
    LEADERBOARD_TYPES,
    type AccountSummary,
    type Comment,
    type LeaderboardType,
    type ScoreEntry,
    type ChartReview,
    type ChartRevision,
    type ChartVisibilityChange,
    type Failure,
    type Report,
    type RevisionChange,
  } from "$lib/data/index.js";
  import {
    RiArrowRightLine,
    RiChat3Line,
    RiCheckLine,
    RiEditLine,
    RiExternalLinkLine,
    RiEyeLine,
    RiFileList3Line,
    RiFlagLine,
    RiAwardFill,
    RiStarFill,
    RiTrophyLine,
  } from "$lib/icons.js";
  import CharCount from "$lib/components/char-count.svelte";

  // one chart as staff see it, review last with its history beside it
  let { data } = $props();
  const chart = $derived(data.chart);

  const me = $derived(session.user?.sonolus_id ?? "");
  const canReview = $derived(session.can("chart.review"));
  const canEdit = $derived(session.can("chart.metadata") && !chart.deleted_at);
  const canComments = $derived(session.can("comment.delete"));
  const canRecords = $derived(session.can("leaderboard.delete"));
  const canReports = $derived(session.can("report.manage"));
  const canHistory = $derived(canReview || canReports);
  const key = () => session.sessionKey ?? "";

  const comments = new PagedList<Comment>((page) => fetchChartComments(fetch, chart.id, page, key()));
  let recordType = $state<LeaderboardType>("arcade_score_speed");
  const records = new PagedList<ScoreEntry>((page) => fetchLeaderboard(fetch, chart.id, recordType, page, 10, key()));
  let listsFor = "";
  $effect.pre(() => {
    if (chart.id === listsFor) return;
    listsFor = chart.id;
    comments.page = 1;
    records.page = 1;
  });
  $effect(() => {
    void chart.id;
    void comments.page;
    if (canComments) comments.fetch();
  });
  $effect(() => {
    void chart.id;
    void recordType;
    void records.page;
    if (canRecords) records.fetch();
  });

  const statusKeys = { PUBLIC: "generic.public", UNLISTED: "generic.unlisted", PRIVATE: "generic.private" } as const;
  const statusLabel = $derived(
    !chart
      ? ""
      : chart.scheduled_publish && chart.status !== "PUBLIC"
        ? t("dashboard.scheduledFor", [
            new Date(chart.scheduled_publish).toLocaleString(i18n.locale, { dateStyle: "medium", timeStyle: "short" }),
          ])
        : t(statusKeys[chart.status]),
  );

  // a needs_review revision says who asked instead of listing a change
  type EditChange = Exclude<RevisionChange, "needs_review">;
  const isEdit = (change: RevisionChange): change is EditChange => change !== "needs_review";
  const requester = (revision: ChartRevision) =>
    revision.requested_by?.username ?? (revision.requested_by_admin_key ? t("staff.adminKey") : t("generic.deletedAccount"));
  const changeLabels: Record<EditChange, string> = {
    rating: "generic.rating",
    difficulty: "generic.difficulty",
    tags: "generic.tags",
    title: "generic.title",
    artists: "generic.artists",
    chart: "generic.chartFile",
    audio: "generic.musicFile",
    preview: "generic.musicPreview",
    jacket: "generic.jacket",
    background: "generic.backgroundImage",
  };

  // a revision's reviews, visibility changes and the reports sent while it was current, oldest first
  type Event = { at: string } & ({ review: ChartReview } | { change: ChartVisibilityChange } | { report: Report });
  const reportRevisions = $derived.by(() => {
    const revisions = [...(data.revisions ?? [])].sort((a, b) => a.revision - b.revision);
    const owners = new Map<number, number>();
    for (const report of data.reports ?? []) {
      const at = Date.parse(report.created_at);
      const owner = revisions.filter((r) => Date.parse(r.created_at) <= at).at(-1) ?? revisions[0];
      if (owner) owners.set(report.id, owner.revision);
    }
    return owners;
  });
  const reportsIn = (revision: ChartRevision): Report[] =>
    (data.reports ?? []).filter((report) => reportRevisions.get(report.id) === revision.revision);
  const events = (revision: ChartRevision): Event[] =>
    [
      ...revision.reviews.map((review) => ({ at: review.created_at, review })),
      ...revision.visibility_changes.map((change) => ({ at: change.created_at, change })),
      ...reportsIn(revision).map((report) => ({ at: report.created_at, report })),
    ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const reportStatus = (report: Report) => t(`staff.reportStatus.${report.status}`);

  const when = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(i18n.locale, { dateStyle: "medium", timeStyle: "short" }) : "";
  const statusName = (status: ChartVisibilityChange["status"]) => (status ? t(statusKeys[status]) : "");

  function describe(change: ChartVisibilityChange): string {
    if (change.kind === "scheduled_publish") return t("staff.scheduledRelease");
    if (change.kind === "schedule") {
      if (!change.publish_at) return t("staff.scheduleCancelled");
      if (!change.previous_publish_at) return t("staff.scheduleSet", [when(change.publish_at)]);
      return t("staff.scheduleMoved", [when(change.previous_publish_at), when(change.publish_at)]);
    }
    // a status change that kept the status only changed the notice
    if (change.previous_status === change.status) return change.notice ? t("staff.noticeSet") : t("staff.noticeRemoved");
    return t("staff.visibilityChanged", [statusName(change.previous_status), statusName(change.status)]);
  }

  const limits = $derived(page.data.limits);

  type Message = { ok: boolean; text: string } | null;

  // reviews cover the current revision, never your own charts or ones you collaborate on
  const current = $derived(data.revisions?.find((r) => r.revision === chart?.revision) ?? null);
  const myReview = $derived(current?.reviews.find((r) => r.reviewer.id === me) ?? null);
  const reviewBlocked = $derived(
    !chart
      ? null
      : chart.status !== "PUBLIC"
        ? t("staff.notPublic")
        : chart.viewer.is_owner || chart.viewer.chart_permissions.length > 0
          ? t("staff.ownReview")
          : null,
  );

  let note = $state("");
  $effect(() => {
    note = myReview?.note ?? "";
  });
  let reviewBusy = $state(false);
  let reviewMessage = $state<Message>(null);
  let nextBusy = $state(false);

  async function review(action: (key: string, id: string) => Promise<{ ok: true } | Failure>) {
    const key = session.sessionKey;
    if (!key || !chart || reviewBusy) return;
    reviewBusy = true;
    reviewMessage = null;
    const res = await action(key, chart.id);
    reviewBusy = false;
    reviewMessage = res.ok ? { ok: true, text: t("generic.saved") } : { ok: false, text: formFailure(res) };
    if (res.ok) await invalidateAll();
  }

  function saveReview(e: SubmitEvent) {
    e.preventDefault();
    review((key, id) => reviewChart(key, id, note.trim() || null));
  }

  async function next() {
    const key = session.sessionKey;
    if (!key || !chart || nextBusy) return;
    nextBusy = true;
    const id = await nextInQueue(key, chart.id, me);
    nextBusy = false;
    if (id) goto(staffChartPath(id));
    else if (id === false) reviewMessage = { ok: false, text: t("generic.error") };
    else reviewMessage = { ok: true, text: t("staff.queueEmpty") };
  }

  // the details form starts over for each chart, and from the saved chart after a save
  let values = $state(emptyChartFields());
  let savedValues = $state(emptyChartFields());
  let saving = $state(false);
  let editMessage = $state<Message>(null);
  let valuesFor = "";
  $effect.pre(() => {
    if (chart && chart.id !== valuesFor) {
      valuesFor = chart.id;
      savedValues = chartFields(chart);
      values = chartFields(chart);
      reviewMessage = null;
      editMessage = null;
    }
  });
  const difficultyRequired = $derived(
    !!chart?.difficulty && (chart.status === "PUBLIC" || chart.scheduled_publish !== null),
  );

  const detailsDirty = $derived(Object.keys(chartFieldChanges(chart, values, savedValues)).length > 0);

  function resetDetails() {
    savedValues = chartFields(chart);
    values = chartFields(chart);
    editMessage = null;
  }

  async function saveDetails(e: SubmitEvent) {
    e.preventDefault();
    const key = session.sessionKey;
    if (!key || !chart || saving) return;
    const rating = values.rating;
    const problem =
      blankField(values, !!chart.description) ??
      ratingProblem(rating, false, limits.rating.decimal_places) ??
      (rating === null ? null : checkLimits(limits, { customTags: values.customTags, rating, files: {} }));
    if (problem) {
      editMessage = { ok: false, text: problem };
      return;
    }
    const changes = chartFieldChanges(chart, values, savedValues);
    if (Object.keys(changes).length === 0) {
      editMessage = { ok: true, text: t("generic.saved") };
      return;
    }
    saving = true;
    editMessage = null;
    const res = await editChart(key, chart.id, changes, {});
    if (!res.ok) {
      saving = false;
      editMessage = { ok: false, text: formFailure(res) };
      return;
    }
    editMessage = { ok: true, text: t("generic.saved") };
    await invalidateAll();
    if (data.chart) {
      savedValues = chartFields(data.chart);
      values = chartFields(data.chart);
    }
    saving = false;
  }

  const chip = "rounded-full border px-2 py-0.5 text-[11px] font-semibold";
</script>

<Seo title={chart?.title ?? t("staff.dashboard")} metaTitle="Staff dashboard" />

{#snippet eventHeader(
  account: AccountSummary | null,
  change: ChartVisibilityChange | null,
  byStaff: boolean,
  at: string,
  kind: "review" | "visibility" | "report",
)}
  <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
    {#if kind === "review"}
      <RiCheckLine class="size-3.5 text-emerald-500" />
    {:else if kind === "report"}
      <RiFlagLine class="size-3.5 text-rose-500" />
    {:else}
      <RiEyeLine class="text-primary size-3.5" />
    {/if}
    {#if account}
      <a href={staffUserPath(account.id)} class="link font-semibold">{account.username}</a>
    {:else if change?.via_admin_key}
      <span class="font-semibold">{t("staff.adminKey")}</span>
    {:else if change?.kind !== "scheduled_publish"}
      <span class="text-muted-foreground font-semibold">{t("generic.deletedAccount")}</span>
    {/if}
    {#if byStaff}
      <span class="rounded-full bg-amber-400 px-1.5 py-px text-[10px] font-bold text-amber-950">{t("generic.staff")}</span>
    {/if}
    <span class="text-muted-foreground" title={fullDate(at)}>{relativeTime(at)}</span>
  </div>
{/snippet}

{#snippet reportEvent(report: Report)}
  {@render eventHeader(report.reporter, null, false, report.created_at, "report")}
  <div class="flex flex-wrap items-center gap-1.5">
    <p class="text-sm">{t("staff.reportedEvent", [report.reason ? reasonName("chart", report.reason) : ""])}</p>
    <span
      class={cn(
        chip,
        "py-px text-[10px]",
        report.status === "open" ? "border-rose-400/40 bg-rose-400/10 text-rose-600 dark:text-rose-300" : "text-muted-foreground",
      )}
    >
      {reportStatus(report)}
    </span>
  </div>
  {#if report.explanation}
    <p class="text-sm wrap-break-word whitespace-pre-line">{report.explanation}</p>
  {/if}
  {#if report.status !== "open"}
    {@const resolver = report.resolver}
    <p class="text-muted-foreground text-xs">
      {#each segments(t("generic.by")) as part, i (i)}
        {#if part === 1}
          {#if resolver}<a href={staffUserPath(resolver.id)} class="link font-semibold">{resolver.username}</a>
          {:else}<span class="font-semibold">{t("generic.deletedAccount")}</span>{/if}
        {:else if typeof part === "string"}{part}{/if}
      {/each}
    </p>
    {#if report.note}<p class="text-sm wrap-break-word whitespace-pre-line">{report.note}</p>{/if}
  {/if}
{/snippet}

<div class={cn("grid gap-6", canHistory && "lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start")}>
  <div class="min-w-0 space-y-6">
    <section class="bg-card overflow-hidden rounded-3xl border">
      <div class="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <CoverArt id={chart.id} title={chart.title} src={coverUrl(chart)} rounded="rounded-2xl" class="size-24 shrink-0 sm:size-28" />
        <div class="min-w-0 flex-1 space-y-1.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <LevelBadge level={chart.rating} size="sm" />
            {#if isSpotlight(chart)}
              <span class={cn(chip, "inline-flex items-center gap-1 border-amber-400/40 bg-amber-400/15 text-amber-700 dark:text-amber-300")}>
                <RiAwardFill class="size-3" />
                {t("generic.spotlight")}
              </span>
            {:else if isStaffPick(chart)}
              <span class={cn(chip, "inline-flex items-center gap-1 border-amber-400/40 bg-amber-400/15 text-amber-700 dark:text-amber-300")}>
                <RiStarFill class="size-3" />
                {t("generic.staffPick")}
              </span>
            {/if}
            <span class={cn(chip, "text-muted-foreground")}>{statusLabel}</span>
            <span class={cn(chip, "text-muted-foreground tabular-nums")}>{t("staff.revisionShort", [chart.revision])}</span>
          </div>
          <h1 class="font-heading text-xl leading-tight font-bold tracking-tight text-balance sm:text-2xl">
            <FormattedText text={chart.title} />
          </h1>
          <p class="text-muted-foreground text-sm"><FormattedText text={chart.artists} /></p>
          <p class="text-muted-foreground text-sm">
            {#each segments(t("generic.by")) as part, i (i)}
              {#if part === 1}
                <a href={staffUserPath(chart.author)} class="link font-bold"><FormattedText text={chart.chart_design} /></a>
              {:else if typeof part === "string"}{part}{/if}
            {/each}
          </p>
          {#if chartLabels(chart).length}
            <div class="flex flex-wrap gap-1.5 pt-0.5">
              {#each chartLabels(chart) as label (label.key)}
                <span class="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs" title={label.title}>{label.text}</span>
              {/each}
            </div>
          {/if}
        </div>
        <Button href={levelPath(chart.id)} size="sm" variant="outline" class="shrink-0 self-start rounded-full sm:self-center">
          <RiExternalLinkLine class="size-4" />
          {t("staff.viewChartPage")}
        </Button>
      </div>
      {#if chart.notice}
        <div class="space-y-1.5 border-t px-4 py-3 sm:px-5">
          <p class="text-muted-foreground text-xs font-semibold">{t("visibility.notice")}</p>
          <pre
            class="bg-muted/60 max-h-60 overflow-y-auto rounded-lg border px-3 py-2 font-mono text-xs leading-relaxed wrap-break-word whitespace-pre-wrap">{chart.notice}</pre>
        </div>
      {/if}
    </section>

    <StaffChartPanel {chart} staffView />

    <!-- your own charts and collaborations get no nominations box, you can't nominate those -->
    {#if session.can("chart.tier") && !chart.viewer.is_owner && !chart.viewer.chart_permissions.length}
      <StaffSpotlight {chart} />
    {/if}

    {#if canEdit}
      <form onsubmit={saveDetails} class="bg-card space-y-4 rounded-3xl border p-4 sm:p-5">
        <div class="space-y-0.5">
          <h2 class="inline-flex items-center gap-2 text-base font-semibold">
            <RiEditLine class="text-primary size-5" />
            {t("generic.chartDetails")}
          </h2>
          <p class="text-muted-foreground text-sm">{t("staff.detailsHint")}</p>
        </div>
        <!-- locked until the saved chart reloads -->
        <fieldset disabled={saving} class="min-w-0">
          <ChartFields
            bind:values
            {limits}
            decimalRating
            {difficultyRequired}
            descriptionRequired={!!chart.description}
          />
        </fieldset>
        <SaveBar dirty={detailsDirty} busy={saving} message={editMessage} onreset={resetDetails} submit />
      </form>
    {/if}

    {#if canComments}
      <StaffSection
        title={t("generic.comments")}
        icon={RiChat3Line}
        list={{ loading: comments.loading, failed: comments.failed, empty: !comments.items.length, emptyText: t("staff.noComments"), retry: comments.fetch }}
      >
        <ul class="space-y-1.5">
          {#each comments.items as comment (comment.id)}
            <StaffCommentRow {comment} ondeleted={comments.fetch} />
          {/each}
        </ul>
        <Pager count={comments.pageCount * 10} perPage={10} bind:page={comments.page} />
      </StaffSection>
    {/if}

    {#if canRecords}
      <StaffSection
        title={t("staff.records")}
        icon={RiTrophyLine}
        list={{ loading: records.loading, failed: records.failed, empty: !records.items.length, emptyText: t("staff.noRecords"), retry: records.fetch }}
      >
        {#snippet actions()}
          <div class="flex max-w-full gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {#each LEADERBOARD_TYPES as type (type)}
              <button
                type="button"
                aria-pressed={recordType === type}
                onclick={() => {
                  recordType = type;
                  records.page = 1;
                }}
                class={cn(
                  "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors",
                  recordType === type ? "bg-primary text-primary-foreground border-transparent" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {leaderboardMeta[type].short}
              </button>
            {/each}
          </div>
        {/snippet}
        <ul class="space-y-1.5">
          {#each records.items as record (record.id)}
            <StaffRecordRow {record} ondeleted={records.fetch} />
          {/each}
        </ul>
        <Pager count={records.pageCount * 10} perPage={10} bind:page={records.page} />
      </StaffSection>
    {/if}

    {#if canReview}
      <section class="bg-card space-y-4 rounded-3xl border p-4 sm:p-5">
        <div class="space-y-0.5">
          <h2 class="inline-flex items-center gap-2 text-base font-semibold">
            <RiCheckLine class="size-5 text-emerald-500" />
            {t("staff.review")}
          </h2>
          <p class="text-muted-foreground text-sm">{t("staff.reviewHint", [chart.revision])}</p>
        </div>

        <form onsubmit={saveReview} class="space-y-3">
          {#if reviewBlocked}
            <p class="bg-muted/50 text-muted-foreground rounded-xl px-3 py-2 text-sm">{reviewBlocked}</p>
          {:else}
            {#if myReview}
              <p class="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                <RiCheckLine class="size-4" />
                {t("staff.reviewedByYou")}
              </p>
            {/if}
            <label class="block space-y-1.5">
              <span class="flex items-baseline justify-between gap-2">
                <span class="text-sm font-medium">{t("staff.reviewNote")} <span class="text-muted-foreground font-normal">{t("generic.optional")}</span></span>
                <CharCount value={note} max={limits.text.review_note} />
              </span>
              <textarea
                bind:value={note}
                rows={3}
                maxlength={limits.text.review_note}
                class="bg-background focus-visible:ring-ring/50 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              ></textarea>
            </label>
          {/if}
          <div class="flex flex-wrap items-center gap-2">
            {#if !reviewBlocked}
              <Button type="submit" disabled={reviewBusy} class="rounded-full">
                <RiCheckLine class="size-4" />
                {myReview ? t("staff.updateReview") : t("staff.markReviewed")}
              </Button>
              {#if myReview}
                <Button type="button" variant="outline" disabled={reviewBusy} onclick={() => review(unreviewChart)} class="rounded-full">
                  {t("staff.removeReview")}
                </Button>
              {/if}
              <!-- a revision nobody reviewed yet is in the queue already -->
              {#if current?.reviews.length}
                <Button type="button" variant="outline" disabled={reviewBusy} onclick={() => review(markNeedsReview)} class="rounded-full">
                  {t("staff.markNeedsReview")}
                </Button>
              {/if}
            {/if}
            <p
              aria-live="polite"
              title={reviewMessage?.text}
              class={cn(
                "min-w-0 flex-1 truncate text-sm",
                reviewMessage?.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400",
              )}
            >
              {reviewMessage?.text ?? ""}
            </p>
            <Button type="button" variant="outline" disabled={nextBusy} onclick={next} class="rounded-full">
              {t("staff.nextInQueue")}
              <RiArrowRightLine class="size-4" />
            </Button>
          </div>
        </form>
      </section>
    {/if}
  </div>

  {#if canHistory}
    <aside class="min-w-0 lg:sticky lg:top-24">
      <section class="bg-card space-y-4 rounded-3xl border p-4 sm:p-5 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
        <h2 class="inline-flex items-center gap-2 text-base font-semibold">
          <RiFileList3Line class="text-primary size-5" />
          {t("staff.history")}
        </h2>
        {#if canReports && !data.reports}
          <p class="text-muted-foreground text-sm">{t("generic.error")}</p>
        {/if}
        {#if !canReview}
          <!-- without chart.review there are no revisions to sort the reports into -->
          {#if data.reports?.length}
            <ul class="space-y-1.5">
              {#each data.reports as report (report.id)}
                <li class="bg-muted/40 space-y-1 rounded-xl px-3 py-2">{@render reportEvent(report)}</li>
              {/each}
            </ul>
          {:else if data.reports}
            <p class="text-muted-foreground text-sm">{t("staff.noReports")}</p>
          {/if}
        {:else if !data.revisions}
          <p class="text-muted-foreground text-sm">{t("generic.error")}</p>
        {:else}
          <ol class="space-y-4">
            {#each data.revisions as revision (revision.revision)}
              {@const edits = revision.changes.filter(isEdit)}
              <li class="space-y-2 border-b pb-4 last:border-0 last:pb-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-semibold">{t("staff.revision", [revision.revision])}</span>
                  {#if revision.revision === chart.revision}
                    <span class={cn(chip, "border-primary/30 bg-primary/10 text-primary")}>{t("staff.current")}</span>
                  {/if}
                  <span class="text-muted-foreground text-xs" title={fullDate(revision.created_at)}>{relativeTime(revision.created_at)}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  {#if revision.changes.includes("needs_review")}
                    <span class={cn(chip, "border-amber-400/40 bg-amber-400/15 text-amber-700 dark:text-amber-300")}>
                      {t("staff.markedNeedsReview", [requester(revision)])}
                    </span>
                  {/if}
                  {#if edits.length}
                    <span class="text-muted-foreground text-xs">{t("staff.changed")}</span>
                    {#each edits as change (change)}
                      <span class="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">{t(changeLabels[change])}</span>
                    {/each}
                  {:else if !revision.changes.includes("needs_review")}
                    <span class="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-xs">{t("staff.firstUpload")}</span>
                  {/if}
                </div>
                {#if events(revision).length}
                  <ul class="space-y-1.5">
                    {#each events(revision) as event, i (i)}
                      <li class="bg-muted/40 space-y-1 rounded-xl px-3 py-2">
                        {#if "review" in event}
                          {@render eventHeader(event.review.reviewer, null, false, event.at, "review")}
                          <p class="text-sm">{t("staff.reviewedEvent")}</p>
                          {#if event.review.note}
                            <p class="text-sm wrap-break-word whitespace-pre-line">{event.review.note}</p>
                          {/if}
                        {:else if "report" in event}
                          {@render reportEvent(event.report)}
                        {:else}
                          {@render eventHeader(event.change.actor, event.change, event.change.by_staff, event.at, "visibility")}
                          <p class="text-sm">{describe(event.change)}</p>
                          {#if event.change.notice}
                            <pre
                              class="bg-muted/60 max-h-60 overflow-y-auto rounded-lg border px-3 py-2 font-mono text-xs leading-relaxed wrap-break-word whitespace-pre-wrap">{event.change.notice}</pre>
                          {/if}
                        {/if}
                      </li>
                    {/each}
                  </ul>
                {/if}
                {#if !revision.reviews.length}
                  <p class="text-muted-foreground text-xs">{t("staff.noReviews")}</p>
                {/if}
              </li>
            {/each}
          </ol>
        {/if}
      </section>
    </aside>
  {/if}
</div>
