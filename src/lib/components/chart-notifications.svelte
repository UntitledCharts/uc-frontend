<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { fetchChartNotifications, socialFailure, updateChartNotifications } from "$lib/data/index.js";
  import Modal from "./modal.svelte";
  import { RiNotification3Line } from "$lib/icons.js";

  // which of this chart's notifications the viewer gets; only its owner and collaborators hear about
  // new comments and the collaboration itself, everyone else only about replies to their own comments
  let { chartId, member }: { chartId: string; member: boolean } = $props();

  const MEMBER = ["chart_comment", "comment_reply", "collaboration_accepted", "collaboration_permissions"];
  const OTHERS = ["comment_reply"];
  const templates = $derived(member ? MEMBER : OTHERS);

  const uid = $props.id();
  let open = $state(false);
  let settings = $state<Record<string, boolean> | null>(null);
  let failed = $state(false);
  let busy = $state(false);
  let error = $state<string | null>(null);

  $effect(() => {
    const key = session.sessionKey;
    const id = chartId;
    if (!open || !key) return;
    settings = null;
    failed = false;
    error = null;
    let alive = true;
    fetchChartNotifications(fetch, key, id).then((loaded) => {
      if (!alive) return;
      settings = loaded;
      failed = !loaded;
    });
    return () => {
      alive = false;
    };
  });

  async function toggle(template: string, on: boolean) {
    const key = session.sessionKey;
    const id = chartId;
    if (!key || !settings || busy) return;
    const before = settings;
    settings = { ...settings, [template]: on };
    busy = true;
    error = null;
    const res = await updateChartNotifications(key, id, { [template]: on });
    busy = false;
    if (!res.ok && id === chartId && key === session.sessionKey) {
      settings = before;
      error = socialFailure(res);
    }
  }
</script>

<button
  type="button"
  onclick={() => (open = true)}
  aria-label={t("generic.notifications")}
  title={t("generic.notifications")}
  class="hover:bg-muted inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors"
>
  <RiNotification3Line class="block size-4" />
  <span class="hidden sm:inline">{t("generic.notifications")}</span>
</button>

<Modal bind:open labelledby={`${uid}-title`}>
  <div class="space-y-4 p-1">
    <div class="space-y-1">
      <h2 id={`${uid}-title`} class="text-lg font-semibold">{t("social.chartNotificationsTitle")}</h2>
      <p class="text-muted-foreground text-sm">{t("social.chartNotificationsHint")}</p>
    </div>
    {#if failed}
      <p class="text-muted-foreground text-sm">{t("generic.error")}</p>
    {:else if !settings}
      <div class="grid place-items-center py-6"><span class="loading loading-spinner loading-md text-muted-foreground"></span></div>
    {:else}
      <div class="space-y-2.5">
        {#each templates as template (template)}
          <label class="flex items-center gap-2.5">
            <input
              type="checkbox"
              class="checkbox checkbox-sm checkbox-primary"
              checked={settings[template] ?? true}
              disabled={busy}
              onchange={(e) => toggle(template, e.currentTarget.checked)}
            />
            <span class="text-sm">{t(`social.chartNotifications.${template}`)}</span>
          </label>
        {/each}
      </div>
    {/if}
    {#if error}<p role="alert" class="text-sm text-rose-500">{error}</p>{/if}
  </div>
</Modal>
