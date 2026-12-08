<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import Select from "./select.svelte";
  import { EXPORT_FRAME_RATES, EXPORT_HEIGHTS, type ExportQuality } from "$lib/chart-preview";

  // the size and frame rate of a video of the whole preview, the player shows its progress
  let {
    open = $bindable(false),
    quality = $bindable(),
    onexport,
  }: { open?: boolean; quality: ExportQuality; onexport: () => void } = $props();

  const uid = $props.id();
  const heights = EXPORT_HEIGHTS.map((height) => ({ value: String(height), label: height === 2160 ? "2160p (4K)" : `${height}p` }));
  const rates = $derived(EXPORT_FRAME_RATES.map((fps) => ({ value: String(fps), label: t("videoExport.fps", [fps]) })));

  function start() {
    open = false;
    onexport();
  }
</script>

<Modal bind:open class="max-w-sm" labelledby={`${uid}-title`} describedby={`${uid}-hint`}>
  {#if open}
    <h2 id={`${uid}-title`} class="text-lg font-semibold">{t("videoExport.title")}</h2>
    <p id={`${uid}-hint`} class="text-muted-foreground mt-1 text-sm">{t("videoExport.hint")}</p>

    <div class="mt-4 space-y-3 border-t pt-4">
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm">{t("videoExport.resolution")}</span>
        <Select
          bind:value={
            () => String(quality.height),
            (value) => (quality = { ...quality, height: EXPORT_HEIGHTS.find((height) => String(height) === value) ?? quality.height })
          }
          options={heights}
          ariaLabel={t("videoExport.resolution")}
          class="w-40"
        />
      </div>
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm">{t("videoExport.frameRate")}</span>
        <Select
          bind:value={
            () => String(quality.fps),
            (value) => (quality = { ...quality, fps: EXPORT_FRAME_RATES.find((fps) => String(fps) === value) ?? quality.fps })
          }
          options={rates}
          ariaLabel={t("videoExport.frameRate")}
          class="w-40"
        />
      </div>
    </div>

    <div class="mt-5 flex items-center justify-end gap-2">
      <Button type="button" variant="ghost" size="sm" class="rounded-full" onclick={() => (open = false)}>{t("generic.cancel")}</Button>
      <Button type="button" size="sm" class="rounded-full" onclick={start}>{t("videoExport.start")}</Button>
    </div>
  {/if}
</Modal>
