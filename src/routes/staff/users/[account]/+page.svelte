<script lang="ts">
  import { t, i18n } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import Pager from "$lib/components/pager.svelte";
  import FormattedText from "$lib/components/formatted-text.svelte";
  import AccountBadges from "$lib/components/account-badges.svelte";
  import StaffModeration from "$lib/components/staff-moderation.svelte";
  import StaffPermissionsEditor from "$lib/components/staff-permissions-editor.svelte";
  import StaffBadgesEditor from "$lib/components/staff-badges-editor.svelte";
  import StaffSection from "$lib/components/staff-section.svelte";
  import StaffChartRow from "$lib/components/staff-chart-row.svelte";
  import StaffCommentRow from "$lib/components/staff-comment-row.svelte";
  import StaffRecordRow from "$lib/components/staff-record-row.svelte";
  import StaffActionList from "$lib/components/staff-action-list.svelte";
  import NotificationForm from "$lib/components/notification-form.svelte";
  import { session } from "$lib/state/session.svelte";
  import { PagedList } from "$lib/state/paged-list.svelte.js";
  import {
    bannerUrl,
    compact,
    fetchAccountComments,
    fetchAccountRecords,
    fetchCharts,
    profileUrl,
    userPath,
    type AccountComment,
    type AccountRecord,
    type Chart,
  } from "$lib/data/index.js";
  import {
    RiChat3Line,
    RiFileList3Line,
    RiAwardLine,
    RiForbidLine,
    RiKey2Line,
    RiMusic2Line,
    RiSendPlaneLine,
    RiTrophyLine,
  } from "$lib/icons.js";

  // one account as staff see it, every section behind its own permission and none acting on yourself
  let { data } = $props();
  const account = $derived(data.account);
  const stats = $derived(data.stats);
  const self = $derived(session.user?.sonolus_id === account.sonolus_id);
  const key = () => session.sessionKey ?? "";
  // account actions need strictly more staff permissions than the account holds, so equals and yourself are locked
  const mine = $derived(session.user?.permissions ?? []);
  const locked = $derived(
    !account.permissions.every((p) => mine.includes(p)) || !mine.some((p) => !account.permissions.includes(p)),
  );

  const canBan = $derived(session.can("account.ban"));
  const canHardDelete = $derived(session.can("account.hard_delete"));
  const canManage = $derived(session.can("staff.manage"));
  const canBadges = $derived(session.can("badge.manage"));
  const canLog = $derived(session.can("staff.log"));
  const canNotify = $derived(session.can("notification.send"));
  const canComments = $derived(session.can("comment.delete"));
  const canRecords = $derived(session.can("leaderboard.delete"));
  const canHidden = $derived(session.can("chart.view_hidden"));

  // their charts, unlisted and private ones too with chart.view_hidden
  const charts = new PagedList<Chart>((page) =>
    fetchCharts(
      fetch,
      { status: canHidden ? "ALL" : "PUBLIC", owner_handle: account.sonolus_handle, sort_by: "created_at", sort_order: "desc", page },
      key(),
    ),
  );
  const comments = new PagedList<AccountComment>((page) => fetchAccountComments(fetch, account.sonolus_id, page, key()));
  const records = new PagedList<AccountRecord>((page) => fetchAccountRecords(fetch, account.sonolus_id, page, key()));

  // another account opens on the first page of everything
  let shownId = "";
  $effect.pre(() => {
    if (account.sonolus_id === shownId) return;
    shownId = account.sonolus_id;
    charts.page = 1;
    comments.page = 1;
    records.page = 1;
  });

  $effect(() => {
    void account.sonolus_id;
    void charts.page;
    charts.fetch();
  });
  $effect(() => {
    void account.sonolus_id;
    void comments.page;
    if (canComments) comments.fetch();
  });
  $effect(() => {
    void account.sonolus_id;
    void records.page;
    if (canRecords) records.fetch();
  });

  let actionsBy = $state(false);
  const actionFilters = $derived(
    actionsBy ? { actor_id: account.sonolus_id } : { target_type: "account", target_id: account.sonolus_id },
  );

  const joined = $derived(
    account.created_at ? new Date(account.created_at).toLocaleDateString(i18n.locale, { dateStyle: "medium" }) : null,
  );
  const statItems = $derived(
    stats
      ? [
          { key: "userProfile.chartsPublished", value: stats.chartsPublished },
          { key: "userProfile.likesReceived", value: stats.likesReceived },
          { key: "userProfile.commentsReceived", value: stats.commentsReceived },
          { key: "userProfile.chartsLiked", value: stats.likedCharts },
          { key: "userProfile.commentsMade", value: stats.commentsWritten },
        ]
      : [],
  );

  const toggle = "rounded-md px-2.5 py-1 text-xs font-medium transition-colors";
  const chip = "rounded-full border border-rose-400/40 bg-rose-400/10 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300";
</script>

<Seo title={account.sonolus_username} metaTitle="Staff user" />

{#snippet moderationCards()}
  {#if canBan || canHardDelete}
    <StaffSection
      title={t("staff.moderation")}
      icon={RiForbidLine}
      hint={self ? t("staff.selfTarget") : locked ? t("staff.outranked") : undefined}
      class={canNotify ? undefined : "flex-1"}
    >
      <StaffModeration {account} {locked} />
    </StaffSection>
  {/if}
  {#if canNotify}
    <StaffSection title={t("staff.sendNotification")} icon={RiSendPlaneLine} class="flex-1">
      <!-- a draft belongs to the account it was written for -->
      {#key account.sonolus_id}
        <NotificationForm accountId={account.sonolus_id} />
      {/key}
    </StaffSection>
  {/if}
{/snippet}

{#snippet manageCards()}
  {#if canManage}
    <StaffSection
      title={t("staff.permissions")}
      icon={RiKey2Line}
      hint={self ? t("staff.selfTarget") : locked ? t("staff.outranked") : t("staff.permissionsHint")}
      class={canBadges ? undefined : "flex-1"}
    >
      <StaffPermissionsEditor accountId={account.sonolus_id} {locked} />
    </StaffSection>
  {/if}
  {#if canBadges}
    <StaffSection title={t("staff.badges")} icon={RiAwardLine} hint={self ? t("staff.selfTarget") : locked ? t("staff.outranked") : undefined} class="flex-1">
      <StaffBadgesEditor {account} {locked} />
    </StaffSection>
  {/if}
{/snippet}

<div class="space-y-6">
  <section class="bg-card overflow-hidden rounded-3xl border">
    {#if bannerUrl(account)}
      <div class="h-24 bg-cover bg-center sm:h-32" style={`background-image:url(${bannerUrl(account)})`}></div>
    {:else}
      <div class="from-primary/25 to-card h-24 bg-linear-to-br sm:h-32"></div>
    {/if}
    <div class="relative -mt-10 flex flex-col gap-3 px-4 pb-4 sm:flex-row sm:items-end sm:px-5">
      <img src={profileUrl(account)} alt="" class="ring-card size-20 shrink-0 rounded-full object-cover ring-4" />
      <div class="min-w-0 flex-1 space-y-1">
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="font-heading truncate text-xl font-bold tracking-tight">{account.sonolus_username}</h2>
          <AccountBadges badges={account.badges} class="size-5" />
        </div>
        <p class="text-muted-foreground text-sm tabular-nums">
          #{account.sonolus_handle}{#if joined}
            · {t("staff.joined", [joined])}{/if}
        </p>
        {#if account.banned || account.pending_deletion}
          <div class="flex flex-wrap gap-1.5">
            {#if account.banned}<span class={chip}>{t("staff.banned")}</span>{/if}
            {#if account.pending_deletion}<span class={chip}>{t("staff.pendingDeletion")}</span>{/if}
          </div>
        {/if}
      </div>
      <Button href={userPath(account.sonolus_handle)} size="sm" variant="outline" class="shrink-0 self-start rounded-full sm:self-end">
        {t("generic.viewProfile")}
      </Button>
    </div>
    {#if account.description}
      <p class="text-foreground/85 px-4 pb-4 text-sm wrap-break-word whitespace-pre-line sm:px-5"><FormattedText text={account.description} /></p>
    {/if}
    {#if statItems.length}
      <dl class="bg-border grid grid-cols-2 gap-px border-t sm:grid-cols-5">
        {#each statItems as item (item.key)}
          <div class="bg-card px-4 py-2.5">
            <dt class="text-muted-foreground text-xs">{t(item.key)}</dt>
            <dd class="font-heading text-lg font-bold tabular-nums">{compact(item.value)}</dd>
          </div>
        {/each}
      </dl>
    {/if}
  </section>

  {#if (canBan || canHardDelete || canNotify) && (canManage || canBadges)}
    <!-- two columns whose last cards stretch, so both end on the same line -->
    <div class="grid gap-6 lg:grid-cols-2">
      <div class="flex flex-col gap-6">{@render moderationCards()}</div>
      <div class="flex flex-col gap-6">{@render manageCards()}</div>
    </div>
  {:else if canBan || canHardDelete || canNotify}
    <div class="grid gap-6 lg:grid-cols-2">{@render moderationCards()}</div>
  {:else if canManage || canBadges}
    <div class="grid gap-6 lg:grid-cols-2">{@render manageCards()}</div>
  {/if}

  <StaffSection
    title={t("generic.charts")}
    icon={RiMusic2Line}
    hint={canHidden ? t("staff.allChartsHint") : undefined}
    list={{ loading: charts.loading, failed: charts.failed, empty: !charts.items.length, emptyText: t("staff.noCharts"), retry: charts.fetch }}
  >
    <div class="space-y-2.5">
      {#each charts.items as chart (chart.id)}
        <StaffChartRow {chart} />
      {/each}
    </div>
    <Pager count={charts.pageCount * 10} perPage={10} bind:page={charts.page} />
  </StaffSection>

  {#if canComments || canRecords}
    <div class="grid gap-6 lg:grid-cols-2">
      {#if canComments}
        <StaffSection
          title={t("generic.comments")}
          icon={RiChat3Line}
          list={{ loading: comments.loading, failed: comments.failed, empty: !comments.items.length, emptyText: t("staff.noComments"), retry: comments.fetch }}
        >
          <ul class="space-y-1.5">
            {#each comments.items as item (item.comment.id)}
              <StaffCommentRow comment={item.comment} chart={item.chart} ondeleted={comments.fetch} />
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
          <ul class="space-y-1.5">
            {#each records.items as item (item.record.id)}
              <StaffRecordRow record={item.record} chart={item.chart} ondeleted={records.fetch} />
            {/each}
          </ul>
          <Pager count={records.pageCount * 10} perPage={10} bind:page={records.page} />
        </StaffSection>
      {/if}
    </div>
  {/if}

  {#if canLog}
    <StaffSection title={t("staff.staffActions")} icon={RiFileList3Line}>
      {#snippet actions()}
        <div role="group" aria-label={t("staff.staffActions")} class="bg-muted/50 inline-flex items-center rounded-lg border p-0.5">
          {#each [{ by: false, key: "staff.aboutAccount" }, { by: true, key: "staff.byAccount" }] as option (option.key)}
            <button
              type="button"
              aria-pressed={actionsBy === option.by}
              onclick={() => (actionsBy = option.by)}
              class={cn(toggle, actionsBy === option.by ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {t(option.key)}
            </button>
          {/each}
        </div>
      {/snippet}
      <StaffActionList filters={actionFilters} />
    </StaffSection>
  {/if}
</div>
