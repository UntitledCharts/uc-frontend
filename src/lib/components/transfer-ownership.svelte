<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import {
    cancelTransfer,
    fetchTransfer,
    offerTransfer,
    relativeTime,
    socialFailure,
    type Collaborator,
    type OwnershipOffer,
  } from "$lib/data/index.js";
  import Button from "./button.svelte";
  import Select from "./select.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import { RiExchangeLine, RiCloseLine } from "$lib/icons.js";

  // the owner offers the chart to one of its collaborators, who has a week to accept; one offer at a time
  let { chartId, collaborators }: { chartId: string; collaborators: Collaborator[] } = $props();

  let offer = $state<OwnershipOffer | null>(null);
  let loaded = $state(false);
  let failed = $state(false);
  let picked = $state("");
  let error = $state<string | null>(null);
  let busy = $state(false);
  let confirmOpen = $state(false);

  $effect(() => {
    const key = session.sessionKey;
    if (!key) return;
    fetchTransfer(fetch, key, chartId).then((current) => {
      offer = current ?? null;
      failed = current === undefined;
      loaded = true;
    });
  });

  const options = $derived([
    { value: "", label: t("social.transferPick") },
    ...collaborators.map((c) => ({ value: c.account.id, label: `${c.account.username}#${c.account.handle}` })),
  ]);
  const offeredTo = $derived(collaborators.find((c) => c.account.id === offer?.account_id)?.account ?? null);
  const pickedName = $derived(options.find((o) => o.value === picked && picked)?.label ?? "");

  async function send(): Promise<string | null> {
    const key = session.sessionKey;
    if (!key || !picked) return null;
    const res = await offerTransfer(key, chartId, picked);
    if (!res.ok) return socialFailure(res);
    offer = res.offer;
    picked = "";
    return null;
  }

  async function cancel() {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = true;
    error = null;
    const res = await cancelTransfer(key, chartId);
    busy = false;
    if (res.ok || res.code === "error.ownership.offer_not_found") offer = null;
    else error = socialFailure(res);
  }
</script>

<section class="bg-card space-y-4 rounded-2xl border p-5">
  <div class="space-y-0.5">
    <h2 class="text-base font-semibold">{t("social.transferTitle")}</h2>
    <p class="text-muted-foreground text-sm">{t("social.transferHint")}</p>
  </div>
  {#if !loaded}
    <div class="grid place-items-center py-4"><span class="loading loading-spinner loading-sm text-muted-foreground"></span></div>
  {:else if failed}
    <p class="text-muted-foreground text-sm">{t("generic.error")}</p>
  {:else if offer}
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p class="text-sm">
        {t("social.transferPending", [offeredTo ? `${offeredTo.username}#${offeredTo.handle}` : t("generic.deletedAccount")])}
        <span class="text-muted-foreground block text-xs">{t("social.offerExpires", [relativeTime(offer.expires_at)])}</span>
      </p>
      <Button type="button" size="sm" variant="outline" disabled={busy} onclick={cancel} class="shrink-0 rounded-full">
        <RiCloseLine class="size-4" />{t("social.cancelTransfer")}
      </Button>
    </div>
  {:else if collaborators.length}
    <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Select bind:value={picked} {options} ariaLabel={t("social.transferPick")} class="min-w-0 sm:w-64" />
      <Button type="button" size="sm" variant="outline" disabled={!picked} onclick={() => (confirmOpen = true)} class="shrink-0 rounded-full">
        <RiExchangeLine class="size-4" />{t("social.transferSend")}
      </Button>
    </div>
  {:else}
    <p class="text-muted-foreground text-sm">{t("social.transferNoCollaborators")}</p>
  {/if}
  {#if error}<p role="alert" class="text-sm text-rose-500">{error}</p>{/if}
</section>

<ConfirmDialog
  bind:open={confirmOpen}
  title={t("social.transferConfirmTitle", [pickedName])}
  confirmLabel={t("social.transferSend")}
  danger
  onconfirm={send}
/>
