<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { onMount } from "svelte";
  import Seo from "$lib/components/seo.svelte";
  import Pager from "$lib/components/pager.svelte";
  import StaffSection from "$lib/components/staff-section.svelte";
  import StaffReportCard from "$lib/components/staff-report-card.svelte";
  import StaffTabs from "$lib/components/staff-tabs.svelte";
  import { PagedList } from "$lib/state/paged-list.svelte.js";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { DEFAULT_LIMITS, fetchLimits } from "$lib/data/limits.js";
  import { fetchReports, REPORT_STATUSES, REPORT_TARGETS, type Report, type ReportStatus, type ReportTarget } from "$lib/data/index.js";
  import { RiFlagLine } from "$lib/icons.js";

  // reports from users split by what they're about, needs report.manage, the tab and status live in the url
  const PER_PAGE = 20;
  const canManage = $derived(session.can("report.manage"));
  const key = () => session.sessionKey ?? "";

  const startStatus = REPORT_STATUSES.find((s) => s === page.url.searchParams.get("status")) ?? "open";
  const startTarget = REPORT_TARGETS.find((s) => s === page.url.searchParams.get("target")) ?? "chart";
  let status = $state<ReportStatus>(startStatus);
  let target = $state<ReportTarget>(startTarget);

  const reports = new PagedList<Report>((index) => fetchReports(fetch, key(), status, target, index));

  let noteLimit = $state(DEFAULT_LIMITS.text.report_note);
  onMount(() => {
    fetchLimits().then((l) => (noteLimit = l.text.report_note));
  });

  let filtersFor = `${startStatus}:${startTarget}`;
  $effect.pre(() => {
    const sig = `${status}:${target}`;
    if (sig === filtersFor) return;
    filtersFor = sig;
    reports.page = 1;
    const q = new URLSearchParams();
    if (target !== "chart") q.set("target", target);
    if (status !== "open") q.set("status", status);
    const qs = q.toString();
    replaceState(qs ? `${page.url.pathname}?${qs}` : page.url.pathname, page.state);
  });
  $effect(() => {
    void status;
    void target;
    void reports.page;
    if (canManage && session.sessionKey) reports.fetch();
  });

  const STATUS_KEYS: Record<ReportStatus, string> = {
    open: "staff.reportStatus.open",
    resolved: "staff.reportStatus.resolved",
    dismissed: "staff.reportStatus.dismissed",
  };
  const TAB_KEYS: Record<ReportTarget, string> = {
    chart: "generic.charts",
    comment: "generic.comments",
    replay: "generic.replays",
  };
  const targetTabs = $derived(REPORT_TARGETS.map((value) => ({ value, label: t(TAB_KEYS[value]) })));
  const pill = "inline-flex h-8 items-center rounded-full border px-3 text-xs font-semibold transition-colors";
  const pillState = (on: boolean) => (on ? "border-primary/50 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground");
</script>

<Seo title={t("staff.reports")} metaTitle="Reports" />

{#if canManage}
  <StaffSection
    title={t("staff.reports")}
    icon={RiFlagLine}
    hint={t("staff.reportsHint")}
    list={{
      loading: reports.loading,
      failed: reports.failed,
      empty: !reports.items.length,
      emptyText: t("staff.noReports"),
      retry: reports.fetch,
    }}
  >
    {#snippet actions()}
      <div class="flex flex-wrap gap-1.5" role="group" aria-label={t("staff.reportStatusLabel")}>
        {#each REPORT_STATUSES as value (value)}
          <button type="button" aria-pressed={status === value} onclick={() => (status = value)} class={cn(pill, pillState(status === value))}>
            {t(STATUS_KEYS[value])}
          </button>
        {/each}
      </div>
    {/snippet}
    {#snippet tabs()}
      <StaffTabs bind:value={target} tabs={targetTabs} label={t("staff.reports")} />
    {/snippet}
    <ul class="space-y-2.5">
      {#each reports.items as report (report.id)}
        <StaffReportCard {report} {noteLimit} onchanged={reports.fetch} />
      {/each}
    </ul>
    <Pager count={reports.pageCount * PER_PAGE} perPage={PER_PAGE} bind:page={reports.page} />
  </StaffSection>
{/if}
