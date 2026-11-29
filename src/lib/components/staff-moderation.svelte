<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { goto, invalidateAll } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { banAccount, deleteAccount, staffFailure, unbanAccount } from "$lib/data/staff.js";
  import type { Account, Result } from "$lib/data/index.js";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import SaveBar from "./save-bar.svelte";

  // ban state staged until saved and confirmed, deleting right away is its own action
  let { account, locked }: { account: Account; locked: boolean } = $props();

  const canBan = $derived(session.can("account.ban"));
  // account.delete only schedules a deletion with a ban, account.hard_delete deletes at once
  const canSchedule = $derived(session.can("account.delete"));
  const canHardDelete = $derived(session.can("account.hard_delete"));
  const key = () => session.sessionKey ?? "";

  let banned = $state(false);
  let deleteContent = $state(false);
  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);
  let banOpen = $state(false);
  let unbanOpen = $state(false);
  let deleteOpen = $state(false);

  $effect(() => {
    banned = account.banned;
    deleteContent = account.pending_deletion;
  });

  // a pending deletion only starts with a ban and only ends with an unban
  const newBan = $derived(banned && !account.banned);
  const dirty = $derived(banned !== account.banned);

  function reset() {
    banned = account.banned;
    deleteContent = account.pending_deletion;
    message = null;
  }

  function confirmSave() {
    if (newBan) banOpen = true;
    else unbanOpen = true;
  }

  async function apply(action: () => Promise<Result>): Promise<string | null> {
    busy = true;
    const res = await action();
    busy = false;
    if (!res.ok) return staffFailure(res);
    message = { ok: true, text: t("generic.saved") };
    await invalidateAll();
    return null;
  }

  async function removeAccount(): Promise<string | null> {
    const res = await deleteAccount(key(), account.sonolus_id);
    if (!res.ok) return staffFailure(res);
    goto("/staff/users");
    return null;
  }
</script>

<div class="space-y-3">
  {#if canBan}
    <label class={cn("flex items-start gap-3 text-sm leading-snug", locked ? "opacity-70" : "cursor-pointer")}>
      <input
        type="checkbox"
        bind:checked={banned}
        disabled={locked || busy}
        onchange={() => (message = null)}
        class="checkbox checkbox-sm checkbox-primary mt-px shrink-0 rounded-[4px]"
      />
      <span>{t("staff.banned")}</span>
    </label>
    {#if canSchedule}
      <label class={cn("flex items-start gap-3 pl-7 text-sm leading-snug", newBan && !locked ? "cursor-pointer" : "opacity-70")}>
        <input
          type="checkbox"
          bind:checked={deleteContent}
          disabled={!newBan || locked || busy}
          class="checkbox checkbox-sm checkbox-primary mt-px shrink-0 rounded-[4px]"
        />
        <span>{t("staff.banDelete")}</span>
      </label>
    {/if}
  {/if}
  {#if canHardDelete}
    <button
      type="button"
      disabled={locked}
      onclick={() => (deleteOpen = true)}
      class="inline-flex h-8 items-center rounded-full border border-rose-500/40 px-3 text-xs font-semibold text-rose-500 transition-colors hover:bg-rose-500/10 disabled:opacity-50"
    >
      {t("staff.hardDelete")}
    </button>
  {/if}
</div>
{#if canBan}
  <SaveBar {dirty} {busy} {message} onsave={confirmSave} onreset={reset} />
{/if}

<ConfirmDialog
  bind:open={banOpen}
  title={t("staff.banTitle", [account.sonolus_username])}
  body={t("staff.banBody")}
  confirmLabel={t("staff.ban")}
  danger
  onconfirm={() => apply(() => banAccount(key(), account.sonolus_id, canSchedule && deleteContent))}
/>

<ConfirmDialog
  bind:open={unbanOpen}
  title={t("staff.unbanTitle", [account.sonolus_username])}
  body={t("staff.unbanBody")}
  confirmLabel={t("staff.unban")}
  onconfirm={() => apply(() => unbanAccount(key(), account.sonolus_id))}
/>

<ConfirmDialog
  bind:open={deleteOpen}
  title={t("staff.hardDeleteTitle", [account.sonolus_username])}
  body={t("staff.hardDeleteBody")}
  confirmLabel={t("staff.hardDeleteConfirm")}
  danger
  requireText={account.sonolus_username}
  onconfirm={removeAccount}
/>
