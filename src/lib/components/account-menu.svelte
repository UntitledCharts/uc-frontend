<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { invalidateAll } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { accountAction, type AccountAction } from "$lib/data/staff.js";
  import { blockAccount, socialFailure, unblockAccount, type Account, type ProfileViewer } from "$lib/data/index.js";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import OptionsMenu, { menuRow } from "./options-menu.svelte";
  import { RiForbidLine, RiShieldUserLine, RiShieldStarLine, RiUserForbidLine } from "$lib/icons.js";

  // A profile's options (⋯): blocking for anyone signed in, and account moderation for admins. Neither
  // shows on the viewer's own page. The API checks again on every action, since each one is sent with the
  // viewer's own session. Every action asks once before it runs.
  let {
    account,
    viewer = $bindable(),
    class: className,
  }: { account: Account; viewer: ProfileViewer | null; class?: string } = $props();

  const admin = $derived(session.user?.role === "Admin" && session.user.handle !== account.sonolus_handle);
  const canBlock = $derived(!!viewer && !!session.user && session.user.sonolus_id !== account.sonolus_id);

  type Item = { action: AccountAction; key: string; danger?: boolean; icon: typeof RiForbidLine };
  const actions = $derived<Item[]>([
    account.banned ? { action: "unban", key: "staff.unban", icon: RiForbidLine } : { action: "ban", key: "staff.ban", danger: true, icon: RiForbidLine },
    account.mod ? { action: "unmod", key: "staff.unmod", icon: RiShieldUserLine } : { action: "makeMod", key: "staff.makeMod", icon: RiShieldUserLine },
    account.admin ? { action: "unadmin", key: "staff.unadmin", danger: true, icon: RiShieldStarLine } : { action: "makeAdmin", key: "staff.makeAdmin", icon: RiShieldStarLine },
  ]);

  let pending = $state<Item | null>(null);
  let confirmOpen = $state(false);
  let blockOpen = $state(false);
  let blocking = $state(false);
  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);

  async function confirm() {
    const key = session.sessionKey;
    if (!key || !pending || !admin) return;
    busy = true;
    const res = await accountAction(key, account.sonolus_id, pending.action);
    busy = false;
    confirmOpen = false;
    message = res.ok ? { ok: true, text: t("generic.saved") } : { ok: false, text: res.error };
    if (res.ok) await invalidateAll();
  }

  // one block or unblock at a time, and its answer only counts while the same account and session are shown
  async function block(): Promise<string | null> {
    const key = session.sessionKey;
    const id = account.sonolus_id;
    if (!key || !viewer || blocking) return null;
    blocking = true;
    const res = await blockAccount(key, id);
    blocking = false;
    if (account.sonolus_id !== id || session.sessionKey !== key) return null;
    if (!res.ok) return socialFailure(res);
    viewer = { following: false, notify: false, blocked: true };
    return null;
  }

  async function unblock() {
    const key = session.sessionKey;
    const id = account.sonolus_id;
    if (!key || !viewer || blocking) return;
    message = null;
    blocking = true;
    const res = await unblockAccount(key, id);
    blocking = false;
    if (account.sonolus_id !== id || session.sessionKey !== key || !viewer) return;
    if (res.ok) viewer = { ...viewer, blocked: false };
    else message = { ok: false, text: socialFailure(res) };
  }
</script>

{#if admin || canBlock}
  <OptionsMenu label={t("social.accountOptions")} class={cn("hover:bg-muted size-11 rounded-xl border", className)}>
    {#snippet items({ big, close })}
      {#if canBlock && viewer}
        <button
          type="button"
          role="menuitem"
          disabled={blocking}
          onclick={() => {
            close();
            message = null;
            if (viewer?.blocked) void unblock();
            else blockOpen = true;
          }}
          class={menuRow(big, !viewer.blocked)}
        >
          <RiUserForbidLine class="size-4 shrink-0" />{viewer.blocked ? t("social.unblock") : t("social.block")}
        </button>
      {/if}
      {#if admin}
        <p class="text-muted-foreground px-3 pt-1 pb-1 text-xs font-medium">{t("staff.title")}</p>
        {#each actions as a (a.action)}
          <button
            type="button"
            role="menuitem"
            onclick={() => {
              close();
              message = null;
              pending = a;
              confirmOpen = true;
            }}
            class={menuRow(big, a.danger)}
          >
            <a.icon class="size-4 shrink-0" />{t(a.key)}
          </button>
        {/each}
      {/if}
    {/snippet}
  </OptionsMenu>
{/if}

{#if admin}
  <Modal bind:open={confirmOpen}>
    <div role="alertdialog" aria-labelledby="account-confirm-title" class="space-y-4 p-1">
      <h2 id="account-confirm-title" class="text-lg font-semibold">
        {pending ? t("staff.confirm", [t(pending.key), account.sonolus_username]) : ""}
      </h2>
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" type="button" class="rounded-full" onclick={() => (confirmOpen = false)}>{t("generic.cancel")}</Button>
        <Button
          type="button"
          disabled={busy}
          onclick={confirm}
          class={cn("rounded-full", pending?.danger && "border-rose-600 bg-rose-600 text-white hover:bg-rose-700")}
        >
          {pending ? t(pending.key) : ""}
        </Button>
      </div>
    </div>
  </Modal>
{/if}

<ConfirmDialog
  bind:open={blockOpen}
  title={t("social.blockTitle", [account.sonolus_username])}
  body={t("social.blockBody")}
  confirmLabel={t("social.block")}
  danger
  onconfirm={block}
/>

{#if message}
  <p class={cn("w-full text-xs sm:w-auto", message.ok ? "text-emerald-500" : "text-rose-500")} role="status">{message.text}</p>
{/if}
