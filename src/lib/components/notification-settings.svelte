<script lang="ts">
  import { hasMessage, t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { fetchSettings, updateSettings, type AccountSettings } from "$lib/data/index.js";
  import { formFailure } from "$lib/data/uploads.js";

  // the notifications people may turn off, grouped; the api lists them and the whole set is saved at once
  const GROUPS: { key: string; templates: string[] }[] = [
    { key: "comments", templates: ["chart_comment", "comment_reply"] },
    { key: "social", templates: ["new_follower", "followed_published", "followed_scheduled"] },
    { key: "collaborations", templates: ["collaboration_accepted", "collaboration_permissions", "collaboration_removed"] },
    { key: "reports", templates: ["report_sent", "report_dismissed", "report_resolved"] },
  ];

  let settings = $state<AccountSettings | null>(null);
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
      settings = loaded;
      failed = !loaded;
    });
  });

  const groups = $derived(
    settings ? GROUPS.map((group) => ({ ...group, templates: group.templates.filter((template) => template in settings!.notifications) })) : [],
  );

  async function save(changes: Partial<AccountSettings>) {
    const key = session.sessionKey;
    if (!key || !settings || busy) return;
    const before = settings;
    settings = { ...settings, ...changes };
    busy = true;
    error = null;
    const res = await updateSettings(key, changes);
    // another account came in meanwhile, its settings aren't this save's to roll back
    if (key !== session.sessionKey) return;
    busy = false;
    if (!res.ok) {
      settings = before;
      error = formFailure(res);
    }
  }

  const toggle = (template: string, on: boolean) => settings && save({ notifications: { ...settings.notifications, [template]: on } });
  const label = (template: string) =>
    hasMessage(`settings.notificationTemplates.${template}`) ? t(`settings.notificationTemplates.${template}`) : template;
</script>

{#snippet checkbox(checked: boolean, text: string, onchange: (on: boolean) => void)}
  <label class="flex items-center gap-2.5">
    <input
      type="checkbox"
      class="checkbox checkbox-sm checkbox-primary"
      {checked}
      disabled={busy}
      onchange={(e) => onchange(e.currentTarget.checked)}
    />
    <span class="text-sm">{text}</span>
  </label>
{/snippet}

{#if failed}
  <section class="p-6"><p class="text-muted-foreground text-sm">{t("generic.error")}</p></section>
{:else if !settings}
  <section class="grid place-items-center p-10"><span class="loading loading-spinner loading-md text-primary"></span></section>
{:else}
  {#each groups as group, i (group.key)}
    {#if i}<div class="bg-border h-px"></div>{/if}
    <section class="space-y-4 p-6">
      <div class="space-y-1">
        <h2 class="text-base font-semibold">{t(`settings.notificationGroups.${group.key}.title`)}</h2>
        <p class="text-muted-foreground text-sm">{t(`settings.notificationGroups.${group.key}.hint`)}</p>
      </div>
      <div class="space-y-2.5">
        {#if group.key === "collaborations"}
          {@render checkbox(settings.collaboration_invites, t("settings.collaborationInvites"), (on) => save({ collaboration_invites: on }))}
        {/if}
        {#each group.templates as template (template)}
          {@render checkbox(settings.notifications[template], label(template), (on) => toggle(template, on))}
        {/each}
      </div>
    </section>
  {/each}
  {#if error}<p role="alert" class="px-6 pb-6 text-sm text-rose-500">{error}</p>{/if}
{/if}
