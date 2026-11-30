<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import Select from "$lib/components/select.svelte";
  import StaffActionList from "$lib/components/staff-action-list.svelte";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import {
    accountRefIn,
    chartIdIn,
    fetchAccountByHandle,
    STAFF_ACTIONS,
    STAFF_TARGETS,
    STAFF_TARGET_LABELS,
    type StaffActionFilters,
  } from "$lib/data/index.js";

  // the whole staff log, filters kept in the url
  const FIELDS = ["actor_id", "action", "target_type", "target_id", "since", "until"] as const;

  function fromUrl(): StaffActionFilters {
    const filters: StaffActionFilters = {};
    for (const field of FIELDS) {
      const value = page.url.searchParams.get(field);
      if (value) filters[field] = value;
    }
    return filters;
  }

  const start = fromUrl();
  let applied = $state<StaffActionFilters>(start);
  // datetime-local inputs take local time without a zone, the api takes iso times
  const toLocal = (iso?: string) => {
    if (!iso) return "";
    const at = new Date(iso);
    return Number.isNaN(at.getTime()) ? "" : new Date(at.getTime() - at.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  let actor = $state(start.actor_id ?? "");
  let action = $state(start.action ?? "");
  let targetType = $state(start.target_type ?? "");
  let targetId = $state(start.target_id ?? "");
  let since = $state(toLocal(start.since));
  let until = $state(toLocal(start.until));
  let error = $state<string | null>(null);
  let busy = $state(false);
  // bumped by clear so an actor lookup that finishes after it is dropped
  let generation = 0;

  const actionOptions = $derived([
    { value: "", label: t("generic.any") },
    ...STAFF_ACTIONS.map((value) => ({ value, label: t(`staff.actions.${value}`) })),
  ]);
  const targetOptions = $derived([
    { value: "", label: t("generic.any") },
    ...STAFF_TARGETS.map((value) => ({ value, label: t(STAFF_TARGET_LABELS[value]) })),
  ]);

  async function apply(e: SubmitEvent) {
    e.preventDefault();
    error = null;
    const next: StaffActionFilters = {};
    if (actor.trim()) {
      const ref = accountRefIn(actor);
      const mine = generation;
      busy = true;
      const profile = ref ? await fetchAccountByHandle(fetch, ref) : null;
      if (mine !== generation) return;
      busy = false;
      if (!profile) {
        error = t("staff.notFound");
        return;
      }
      next.actor_id = profile.account.sonolus_id;
      actor = next.actor_id;
    }
    if (action) next.action = action;
    if (targetType) next.target_type = targetType;
    if (targetId.trim()) next.target_id = chartIdIn(targetId) ?? accountRefIn(targetId) ?? targetId.trim();
    if (since) next.since = new Date(since).toISOString();
    if (until) next.until = new Date(until).toISOString();
    applied = next;
    const q = new URLSearchParams();
    for (const field of FIELDS) {
      const value = next[field];
      if (value) q.set(field, value);
    }
    const qs = q.toString();
    replaceState(qs ? `${page.url.pathname}?${qs}` : page.url.pathname, page.state);
  }

  function clear() {
    generation++;
    busy = false;
    actor = "";
    action = "";
    targetType = "";
    targetId = "";
    since = "";
    until = "";
    error = null;
    applied = {};
    replaceState(page.url.pathname, page.state);
  }

  const inputClass =
    "bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";
</script>

<Seo title={t("staff.log")} metaTitle="Staff log" />

{#if session.can("staff.log")}
  <section class="space-y-5">
    <div class="space-y-0.5">
      <h2 class="text-lg font-semibold tracking-tight">{t("staff.log")}</h2>
      <p class="text-muted-foreground text-sm">{t("staff.logHint")}</p>
    </div>

    <form onsubmit={apply} class="bg-card/60 space-y-3 rounded-2xl border p-3 sm:p-4">
      <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <label class="space-y-1">
          <span class="text-muted-foreground text-xs">{t("staff.actor")}</span>
          <input bind:value={actor} type="text" autocomplete="off" placeholder={t("staff.accountPlaceholder")} class={inputClass} />
        </label>
        <div class="space-y-1">
          <span class="text-muted-foreground block text-xs">{t("staff.action")}</span>
          <Select bind:value={action} options={actionOptions} ariaLabel={t("staff.action")} class="w-full" />
        </div>
        <div class="space-y-1">
          <span class="text-muted-foreground block text-xs">{t("staff.targetType")}</span>
          <Select bind:value={targetType} options={targetOptions} ariaLabel={t("staff.targetType")} class="w-full" />
        </div>
        <label class="space-y-1">
          <span class="text-muted-foreground text-xs">{t("staff.targetId")}</span>
          <input bind:value={targetId} type="text" autocomplete="off" class={inputClass} />
        </label>
        <label class="space-y-1">
          <span class="text-muted-foreground text-xs">{t("staff.since")}</span>
          <input bind:value={since} type="datetime-local" class={inputClass} />
        </label>
        <label class="space-y-1">
          <span class="text-muted-foreground text-xs">{t("staff.until")}</span>
          <input bind:value={until} type="datetime-local" class={inputClass} />
        </label>
      </div>
      <div class="flex flex-wrap items-center justify-end gap-2">
        {#if error}<p class="mr-auto text-sm text-rose-600 dark:text-rose-400">{error}</p>{/if}
        <Button type="button" variant="outline" class="rounded-full" onclick={clear}>{t("generic.clear")}</Button>
        <Button type="submit" disabled={busy} class="rounded-full">{t("generic.apply")}</Button>
      </div>
    </form>

    <StaffActionList filters={applied} />
  </section>
{/if}
