<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import Select from "./select.svelte";
  import { cn } from "$lib/utils.js";
  import { DEFAULT_TAP_INDICATORS, TAP_INDICATOR_CHOICES } from "$lib/chart-preview";
  import type { TapIndicators } from "@untitledcharts/sonolus-next-rush-preview";

  // how a replay draws the player's touches, every change shows on the player right away
  let { open = $bindable(false), settings = $bindable() }: { open?: boolean; settings: TapIndicators } = $props();

  const uid = $props.id();

  const label = {
    skin: (value: TapIndicators["skin"]) => t(`tapIndicators.skins.${value}`),
    motion: (value: TapIndicators["motion"]) => t(`tapIndicators.motions.${value}`),
    trailStyle: (value: TapIndicators["trailStyle"]) =>
      value === "fade" ? t("tapIndicators.fade") : value === "off" ? t("generic.off") : t(`tapIndicators.trailStyles.${value}`),
    release: (value: TapIndicators["release"]) =>
      value === "none" ? t("generic.none") : value === "fade" ? t("tapIndicators.fade") : t(`tapIndicators.releases.${value}`),
  };
  const skins = $derived(TAP_INDICATOR_CHOICES.skin.map((value) => ({ value, label: label.skin(value) })));
  const motions = $derived(TAP_INDICATOR_CHOICES.motion.map((value) => ({ value, label: label.motion(value) })));
  const trailStyles = $derived(TAP_INDICATOR_CHOICES.trailStyle.map((value) => ({ value, label: label.trailStyle(value) })));
  const releases = $derived(TAP_INDICATOR_CHOICES.release.map((value) => ({ value, label: label.release(value) })));
</script>

<Modal bind:open class="max-w-sm" labelledby={`${uid}-title`}>
  {#if open}
    <h2 id={`${uid}-title`} class="text-lg font-semibold">{t("tapIndicators.title")}</h2>
    <label class="mt-4 flex cursor-pointer items-center justify-between gap-3">
      <span class="text-sm font-medium">{t("tapIndicators.show")}</span>
      <input type="checkbox" bind:checked={settings.enabled} class="toggle toggle-primary toggle-sm" />
    </label>

    <div inert={!settings.enabled} class={cn("mt-4 space-y-4 border-t pt-4 transition-opacity", !settings.enabled && "opacity-50")}>
      <div class="flex items-center justify-between gap-3">
        <span class="text-sm">{t("generic.style")}</span>
        <Select bind:value={settings.skin} options={skins} ariaLabel={t("generic.style")} class="w-40" />
      </div>

      <label class="block space-y-1.5">
        <span class="flex items-baseline justify-between gap-3">
          <span class="text-sm">{t("generic.size")}</span>
          <span class="text-muted-foreground text-xs tabular-nums">{settings.size.toFixed(2)}×</span>
        </span>
        <input type="range" min="0.5" max="2" step="0.05" bind:value={settings.size} class="range range-primary range-xs w-full" />
      </label>

      <label class="block space-y-1.5">
        <span class="flex items-baseline justify-between gap-3">
          <span class="text-sm">{t("generic.opacity")}</span>
          <span class="text-muted-foreground text-xs tabular-nums">{Math.round(settings.opacity * 100)}%</span>
        </span>
        <input type="range" min="0.1" max="1" step="0.05" bind:value={settings.opacity} class="range range-primary range-xs w-full" />
      </label>

      <div class="grid grid-cols-2 gap-3">
        {#each ["color", "outline"] as const as key (key)}
          <label class="flex items-center justify-between gap-2">
            <span class="text-sm">{t(`generic.${key}`)}</span>
            <input type="color" bind:value={settings[key]} class="h-8 w-12 cursor-pointer rounded-lg border bg-transparent p-0.5" />
          </label>
        {/each}
      </div>

      <div class="flex items-center justify-between gap-3">
        <span class="text-sm">{t("tapIndicators.movement")}</span>
        <Select bind:value={settings.motion} options={motions} ariaLabel={t("tapIndicators.movement")} class="w-40" />
      </div>

      <label class="block space-y-1.5">
        <span class="flex items-baseline justify-between gap-3">
          <span class="text-sm">{t("tapIndicators.trailLength")}</span>
          <span class="text-muted-foreground text-xs tabular-nums">
            {settings.trail ? `${settings.trail.toFixed(2)} s` : t("tapIndicators.lastStep")}
          </span>
        </span>
        <input type="range" min="0" max="0.6" step="0.01" bind:value={settings.trail} class="range range-primary range-xs w-full" />
      </label>

      <div class="flex items-center justify-between gap-3">
        <span class="text-sm">{t("tapIndicators.trailStyle")}</span>
        <Select bind:value={settings.trailStyle} options={trailStyles} ariaLabel={t("tapIndicators.trailStyle")} class="w-40" />
      </div>

      <div class="flex items-center justify-between gap-3">
        <span class="text-sm">{t("tapIndicators.releaseEffect")}</span>
        <Select bind:value={settings.release} options={releases} ariaLabel={t("tapIndicators.releaseEffect")} class="w-40" />
      </div>
    </div>

    <div class="mt-5 flex items-center justify-between gap-2">
      <Button type="button" variant="ghost" size="sm" class="rounded-full" onclick={() => (settings = { ...DEFAULT_TAP_INDICATORS })}>
        {t("generic.reset")}
      </Button>
      <Button type="button" size="sm" class="rounded-full" onclick={() => (open = false)}>{t("generic.close")}</Button>
    </div>
  {/if}
</Modal>
