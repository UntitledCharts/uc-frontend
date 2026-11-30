<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Button from "./button.svelte";
  import ProviderButtons from "./provider-buttons.svelte";
  import { session } from "$lib/state/session.svelte";

  let dialog = $state<HTMLDialogElement>();

  $effect(() => {
    const d = dialog;
    if (!d) return;
    const show = session.pending;
    if (show && !d.open) d.showModal();
    else if (!show && d.open) d.close();
  });

  function onClose() {
    if (session.pending) session.cancelLogin();
  }
</script>

<dialog bind:this={dialog} class="modal" onclose={onClose}>
  <div class="modal-box bg-popover text-popover-foreground max-w-sm rounded-2xl border text-center">
    <img src="https://sonolus.com/logo.png" alt="Sonolus" width="1775" height="360" class="mx-auto mb-4 h-8 w-auto" />
    <div class="mb-3 flex justify-center">
      <span class="loading loading-spinner text-primary size-8"></span>
    </div>
    <h2 class="text-lg font-semibold tracking-tight">{t("login.waitingForConfirmation")}</h2>
    <p class="text-muted-foreground mt-1 text-sm">
      {t("login.approveOnSonolus")}
    </p>
    {#if session.popupBlocked}
      <Button onclick={() => session.openLoginWindow()} class="mt-5 w-full rounded-full">{t("login.openLoginAgain")}</Button>
    {/if}
    <Button variant="outline" onclick={() => session.cancelLogin()} class="mt-5 w-full rounded-full">
      {t("generic.cancel")}
    </Button>
    <!-- leaving for discord or google drops the sonolus login that's waiting -->
    <ProviderButtons onstart={() => session.cancelLogin()} class="mt-5" />
  </div>
  <form method="dialog" class="modal-backdrop">
    <button aria-label={t("login.cancelLogin")}>{t("generic.cancel")}</button>
  </form>
</dialog>
