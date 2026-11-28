<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import { RiExternalLinkLine } from "$lib/icons.js";
  import { externalLink } from "$lib/state/external-link.svelte.js";

  function proceed() {
    window.open(externalLink.url, "_blank", "noopener,noreferrer");
    externalLink.open = false;
  }
</script>

<Modal bind:open={externalLink.open}>
  <div role="alertdialog" aria-labelledby="external-link-title" aria-describedby="external-link-body external-link-url" class="space-y-4 p-1">
    <div class="space-y-1.5">
      <h2 id="external-link-title" class="text-lg font-semibold">{t("externalLink.title")}</h2>
      <p id="external-link-body" class="text-muted-foreground text-sm">{t("externalLink.body")}</p>
    </div>
    <p id="external-link-url" class="bg-muted/40 rounded-xl border px-3 py-2 text-sm break-all">{externalLink.url}</p>
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="outline" type="button" class="rounded-full" onclick={() => (externalLink.open = false)}>{t("generic.cancel")}</Button>
      <Button type="button" class="rounded-full" onclick={proceed}>
        <RiExternalLinkLine class="size-4" />
        {t("externalLink.open")}
      </Button>
    </div>
  </div>
</Modal>
