<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { session } from "$lib/state/session.svelte";
  import { sendNotification, staffFailure } from "$lib/data/staff.js";
  import { DEFAULT_LIMITS } from "$lib/data/limits.js";
  import Button from "./button.svelte";
  import Select from "./select.svelte";
  import { SEVERITIES, type Severity } from "$lib/data/index.js";
  import { RiSendPlaneLine } from "$lib/icons.js";
  import CharCount from "./char-count.svelte";

  // a staff notification to one account, needs notification.send
  let { accountId }: { accountId: string } = $props();

  let title = $state("");
  let content = $state("");
  let severity = $state<Severity>("moderate");
  const severities = $derived(SEVERITIES.map((value) => ({ value, label: t(`notifications.severity.${value}`) })));
  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);

  const inputClass =
    "bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";

  async function send(e: SubmitEvent) {
    e.preventDefault();
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = true;
    message = null;
    const res = await sendNotification(key, { account_id: accountId, title: title.trim(), content: content.trim() || null, severity });
    busy = false;
    if (!res.ok) {
      message = { ok: false, text: staffFailure(res) };
      return;
    }
    message = { ok: true, text: t("staff.notificationSent") };
    title = "";
    content = "";
    severity = "moderate";
  }
</script>

<form onsubmit={send} class="space-y-3">
  <label class="block space-y-1.5">
    <span class="flex items-baseline justify-between gap-2"><span class="text-sm font-medium">{t("generic.title")}</span><CharCount value={title} max={DEFAULT_LIMITS.text.notification_title} /></span>
    <input bind:value={title} type="text" required maxlength={DEFAULT_LIMITS.text.notification_title} class={inputClass} />
  </label>
  <label class="block space-y-1.5">
    <span class="flex items-baseline justify-between gap-2">
      <span class="text-sm font-medium">{t("staff.notificationContent")} <span class="text-muted-foreground font-normal">{t("generic.optional")}</span></span>
      <CharCount value={content} max={DEFAULT_LIMITS.text.notification_content} />
    </span>
    <textarea
      bind:value={content}
      rows={4}
      maxlength={DEFAULT_LIMITS.text.notification_content}
      class="bg-background focus-visible:ring-ring/50 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
    ></textarea>
  </label>
  <div class="space-y-1.5">
    <span class="block text-sm font-medium">{t("notifications.severityLabel")}</span>
    <Select bind:value={severity} options={severities} ariaLabel={t("notifications.severityLabel")} class="w-full" />
    <p class="text-muted-foreground text-xs">{t("staff.severityHint")}</p>
  </div>
  <div class="flex flex-wrap items-center justify-end gap-3">
    {#if message}
      <p role="status" class={cn("text-sm", message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
        {message.text}
      </p>
    {/if}
    <Button type="submit" disabled={busy || !title.trim()} class="rounded-full">
      <RiSendPlaneLine class="size-4" />
      {t("generic.send")}
    </Button>
  </div>
</form>
