<script lang="ts">
  import { hasMessage, t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { fetchSettings, updateSettings } from "$lib/data/index.js";
  import { formFailure } from "$lib/data/uploads.js";

  // the notifications people may turn off, the api lists them and the whole set is saved at once
  const REPORTS = ["report_sent", "report_dismissed", "report_resolved"];

  let settings = $state<Record<string, boolean> | null>(null);
  let failed = $state(false);
  let busy = $state(false);
  let error = $state<string | null>(null);

  const accountId = $derived(session.user?.sonolus_id ?? null);
  $effect(() => {
    void accountId;
    const key = session.sessionKey;
    settings = null;
    failed = false;
    busy = false;
    error = null;
    if (!key) return;
    fetchSettings(fetch, key).then((loaded) => {
      if (key !== session.sessionKey) return;
      settings = loaded?.notifications ?? null;
      failed = !loaded;
    });
  });

  const reports = $derived(settings ? REPORTS.filter((template) => template in settings!) : []);

  async function toggle(template: string, on: boolean) {
    const key = session.sessionKey;
    if (!key || !settings || busy) return;
    const before = settings;
    settings = { ...settings, [template]: on };
    busy = true;
    error = null;
    const res = await updateSettings(key, { notifications: settings });
    // another account came in meanwhile, its settings aren't this save's to roll back
    if (key !== session.sessionKey) return;
    busy = false;
    if (!res.ok) {
      settings = before;
      error = formFailure(res);
    }
  }
</script>

{#if failed}
  <section class="p-6"><p class="text-muted-foreground text-sm">{t("generic.error")}</p></section>
{:else if !settings}
  <section class="grid place-items-center p-10"><span class="loading loading-spinner loading-md text-primary"></span></section>
{:else if reports.length}
  <section class="space-y-4 p-6">
    <div class="space-y-1">
      <h2 class="text-base font-semibold">{t("settings.notificationReports")}</h2>
      <p class="text-muted-foreground text-sm">{t("settings.notificationReportsHint")}</p>
    </div>
    <div class="space-y-2.5">
      {#each reports as template (template)}
        <label class="flex items-center gap-2.5">
          <input
            type="checkbox"
            class="checkbox checkbox-sm checkbox-primary"
            checked={settings[template]}
            disabled={busy}
            onchange={(e) => toggle(template, e.currentTarget.checked)}
          />
          <span class="text-sm">{hasMessage(`settings.notificationTemplates.${template}`) ? t(`settings.notificationTemplates.${template}`) : template}</span>
        </label>
      {/each}
    </div>
    {#if error}<p role="alert" class="text-sm text-rose-500">{error}</p>{/if}
  </section>
{/if}
