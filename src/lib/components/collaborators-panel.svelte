<script lang="ts">
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import {
    CHART_PERMISSIONS,
    fetchCollaborators,
    fetchProfile,
    findAccount,
    inviteCollaborator,
    relativeTime,
    removeCollaborator,
    setCollaboratorPermissions,
    socialFailure,
    userPath,
    type AccountSummary,
    type ChartPermission,
    type Collaborator,
    type CollaboratorInvite,
  } from "$lib/data/index.js";
  import Button from "./button.svelte";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";
  import Modal from "./modal.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import PermissionPicker from "./permission-picker.svelte";
  import { RiUserAddLine, RiEditLine, RiDeleteBinLine, RiCloseLine } from "$lib/icons.js";

  // A chart's collaborators and pending invites, for its owner and collaborators who manage the others.
  // Managers give only what they hold themselves and never manage, and leave other managers alone.
  let {
    chartId,
    isOwner,
    permissions,
    collaborators = $bindable([]),
  }: { chartId: string; isOwner: boolean; permissions: readonly string[]; collaborators?: Collaborator[] } = $props();

  const grantable = $derived<ChartPermission[]>(
    isOwner ? [...CHART_PERMISSIONS] : CHART_PERMISSIONS.filter((p) => p !== "manage" && permissions.includes(p)),
  );
  const canChange = (c: { permissions: readonly string[] }) =>
    isOwner || (!c.permissions.includes("manage") && c.permissions.every((p) => grantable.includes(p as ChartPermission)));
  const canRemove = (c: { permissions: readonly string[] }) => isOwner || !c.permissions.includes("manage");
  const names = (granted: readonly string[]) => new Intl.ListFormat(i18n.locale).format(granted.map((p) => t(`social.permissions.${p}`)));

  let invites = $state<CollaboratorInvite[]>([]);
  let loaded = $state(false);
  let failed = $state(false);
  // an invite names only the invited account's id, its name comes from the profile
  let invitees = $state<Record<string, AccountSummary>>({});
  const invitee = (id: string): AccountSummary => invitees[id] ?? { id, handle: 0, username: t("generic.deletedAccount") };

  async function resolve(ids: string[]) {
    const missing = ids.filter((id) => !(id in invitees));
    const profiles = await Promise.all(missing.map((id) => fetchProfile(fetch, id)));
    const found = Object.fromEntries(
      profiles.flatMap((profile) =>
        profile ? [[profile.account.sonolus_id, { id: profile.account.sonolus_id, handle: profile.account.sonolus_handle, username: profile.account.sonolus_username }]] : [],
      ),
    );
    invitees = { ...invitees, ...found };
  }

  // only the newest load lands, so an older one can't bring back a removed collaborator
  let loads = 0;
  async function load() {
    const key = session.sessionKey;
    if (!key) return;
    const mine = ++loads;
    const list = await fetchCollaborators(fetch, key, chartId);
    if (mine !== loads) return;
    failed = !list;
    if (list) {
      await resolve(list.invites.map((item) => item.account_id));
      if (mine !== loads) return;
      collaborators = list.collaborators;
      invites = list.invites;
    }
    loaded = true;
  }
  $effect(() => {
    if (session.sessionKey) void load();
  });

  let handle = $state("");
  let granted = $state<ChartPermission[]>(["read"]);
  let inviting = $state(false);
  let inviteError = $state<string | null>(null);
  async function invite(e: SubmitEvent) {
    e.preventDefault();
    const key = session.sessionKey;
    const wanted = handle.trim().replace(/^#/, "");
    if (!key || !wanted || inviting) return;
    inviting = true;
    inviteError = null;
    const account = await findAccount(fetch, wanted);
    const res = account ? await inviteCollaborator(key, chartId, account.sonolus_id, granted) : null;
    inviting = false;
    if (!res) inviteError = t("social.errors.accountNotFound");
    else if (!res.ok) inviteError = socialFailure(res);
    else {
      handle = "";
      granted = ["read"];
      await load();
    }
  }

  let editing = $state<Collaborator | null>(null);
  let editOpen = $state(false);
  let editPermissions = $state<ChartPermission[]>([]);
  let saving = $state(false);
  let editError = $state<string | null>(null);
  function openEdit(c: Collaborator) {
    editing = c;
    editPermissions = [...c.permissions];
    editError = null;
    editOpen = true;
  }
  async function saveEdit() {
    const key = session.sessionKey;
    const target = editing;
    if (!key || !target || saving) return;
    saving = true;
    editError = null;
    const res = await setCollaboratorPermissions(key, chartId, target.account.id, editPermissions);
    saving = false;
    if (!res.ok) {
      editError = socialFailure(res);
      return;
    }
    editOpen = false;
    await load();
  }

  // a collaborator to remove or an invite to cancel, both by account
  let removing = $state<{ id: string; name: string; invite: boolean } | null>(null);
  let removeOpen = $state(false);
  async function remove(): Promise<string | null> {
    const key = session.sessionKey;
    if (!key || !removing) return null;
    const res = await removeCollaborator(key, chartId, removing.id);
    if (!res.ok) return socialFailure(res);
    await load();
    return null;
  }
</script>

{#snippet person(account: { id: string; handle: number; username: string }, detail: string)}
  <a href={account.handle ? userPath(account.handle) : undefined} class="flex min-w-0 flex-1 items-center gap-3">
    <CoverArt id={account.id} title={account.username} rounded="rounded-full" class="size-9 shrink-0 text-sm" />
    <span class="min-w-0">
      <span class="flex items-baseline gap-1.5">
        <span class="truncate text-sm font-semibold"><FormattedText text={account.username} /></span>
        <span class="text-muted-foreground shrink-0 text-xs tabular-nums">#{account.handle}</span>
      </span>
      <span class="text-muted-foreground line-clamp-2 text-xs">{detail}</span>
    </span>
  </a>
{/snippet}

<section class="bg-card space-y-5 rounded-2xl border p-5">
  <div class="space-y-0.5">
    <h2 class="text-base font-semibold">{t("social.collaboratorsTitle")}</h2>
    <p class="text-muted-foreground text-sm">{t("social.collaboratorsHint")}</p>
  </div>

  {#if !loaded}
    <div class="grid place-items-center py-6"><span class="loading loading-spinner loading-md text-muted-foreground"></span></div>
  {:else if failed}
    <p class="text-muted-foreground text-sm">{t("generic.error")}</p>
  {:else}
    <ul class="divide-border/60 divide-y">
      {#each collaborators as c (c.account.id)}
        {@const self = c.account.id === session.user?.sonolus_id}
        <li class="flex items-center gap-2 py-2.5">
          {@render person(c.account, names(c.permissions))}
          {#if !self && canChange(c)}
            <Button type="button" size="sm" variant="ghost" onclick={() => openEdit(c)} class="shrink-0 rounded-full" aria-label={t("social.editPermissions")} title={t("social.editPermissions")}>
              <RiEditLine class="size-4" />
            </Button>
          {/if}
          {#if !self && canRemove(c)}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onclick={() => {
                removing = { id: c.account.id, name: c.account.username, invite: false };
                removeOpen = true;
              }}
              class="shrink-0 rounded-full text-rose-500 hover:bg-rose-500/10"
              aria-label={t("social.removeCollaborator")}
              title={t("social.removeCollaborator")}
            >
              <RiDeleteBinLine class="size-4" />
            </Button>
          {/if}
        </li>
      {:else}
        <li class="text-muted-foreground py-4 text-center text-sm">{t("social.noCollaborators")}</li>
      {/each}
    </ul>

    {#if invites.length}
      <div class="space-y-2">
        <h3 class="text-sm font-semibold">{t("social.pendingInvites")}</h3>
        <ul class="divide-border/60 divide-y">
          {#each invites as invite (invite.id)}
            {@const account = invitee(invite.account_id)}
            <li class="flex items-center gap-2 py-2.5">
              {@render person(account, `${names(invite.permissions)} · ${t("social.inviteExpires", [relativeTime(invite.expires_at)])}`)}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onclick={() => {
                  removing = { id: invite.account_id, name: account.username, invite: true };
                  removeOpen = true;
                }}
                class="shrink-0 rounded-full"
              >
                <RiCloseLine class="size-4" />{t("social.cancelInvite")}
              </Button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    <form onsubmit={invite} class="space-y-3 border-t pt-4">
      <h3 class="text-sm font-semibold">{t("social.inviteTitle")}</h3>
      <label class="block space-y-1.5">
        <span class="text-muted-foreground text-xs">{t("social.inviteHandle")}</span>
        <input
          bind:value={handle}
          inputmode="numeric"
          placeholder="#1234"
          class="bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2 sm:w-60"
        />
      </label>
      <PermissionPicker bind:value={granted} {grantable} disabled={inviting} />
      {#if inviteError}<p role="alert" class="text-sm text-rose-500">{inviteError}</p>{/if}
      <Button type="submit" size="sm" disabled={inviting || !handle.trim()} class="rounded-full">
        <RiUserAddLine class="size-4" />{t("social.sendInvite")}
      </Button>
    </form>
  {/if}
</section>

<Modal bind:open={editOpen} labelledby="collaborator-edit-title">
  <div class="space-y-4 p-1">
    <h2 id="collaborator-edit-title" class="text-lg font-semibold">{t("social.permissionsFor", [editing?.account.username ?? ""])}</h2>
    <PermissionPicker bind:value={editPermissions} {grantable} disabled={saving} />
    {#if editError}<p role="alert" class="text-sm text-rose-500">{editError}</p>{/if}
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="outline" type="button" class="rounded-full" onclick={() => (editOpen = false)}>{t("generic.cancel")}</Button>
      <Button type="button" disabled={saving} onclick={saveEdit} class="rounded-full">{t("generic.saveChanges")}</Button>
    </div>
  </div>
</Modal>

<ConfirmDialog
  bind:open={removeOpen}
  title={removing?.invite ? t("social.cancelInviteTitle", [removing.name]) : t("social.removeTitle", [removing?.name ?? ""])}
  confirmLabel={removing?.invite ? t("social.cancelInvite") : t("social.removeCollaborator")}
  danger
  onconfirm={remove}
/>
