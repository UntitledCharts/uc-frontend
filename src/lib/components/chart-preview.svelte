<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { onMount, untrack } from "svelte";
  import { Stopwatch } from "$lib/state/tracking.js";
  import { claimPlayback, holdsPlayback, releasePlayback } from "$lib/state/now-playing.js";
  import { cn } from "$lib/utils.js";
  import Sheet from "./sheet.svelte";
  import PreviewResourcesDialog from "./preview-resources-dialog.svelte";
  import TapIndicatorsDialog from "./tap-indicators-dialog.svelte";
  import EngineSettingsDialog from "./engine-settings-dialog.svelte";
  import {
    ChartPreview,
    DEFAULT_TAP_INDICATORS,
    PREVIEW_START,
    readTapIndicators,
    saveTapIndicators,
    type ChartPreviewProps,
    type EngineState,
    type ReplayFiles,
  } from "$lib/chart-preview";
  import type { TapIndicators } from "@untitledcharts/sonolus-next-rush-preview";
  import { i18n } from "$lib/i18n.svelte.js";
  import {
    defaultSelection,
    fetchOfficialResources,
    previewResources,
    isSavedSkin,
    readSelection,
    checkSkinFiles,
    saveSelection,
    type PreviewSelection,
    type Resource,
  } from "$lib/data/index.js";
  import {
    RiPlayFill,
    RiPauseFill,
    RiRestartLine,
    RiVolumeUpLine,
    RiVolumeMuteLine,
    RiFullscreenLine,
    RiFullscreenExitLine,
    RiSubtractLine,
    RiAddLine,
    RiErrorWarningLine,
    RiSettings3Line,
    RiArrowRightSLine,
  } from "$lib/icons.js";

  const SETTINGS_KEY = "unch:preview-settings-v3";
  const ENGINE_SETTINGS_KEY = "unch:engine-settings-v1";
  const EFFECT_OPTIONS = ["#NOTE_EFFECT", "#LANE_EFFECT", "#SLOT_EFFECT"];

  // with chartId, watching it play counts as a preview of that chart
  let {
    chartId,
    chartUrl,
    audioUrl,
    bgUrl = null,
    replay = null,
    time = $bindable(PREVIEW_START),
  }: {
    chartId?: string;
    chartUrl: string;
    audioUrl: string;
    bgUrl?: string | null;
    replay?: (ReplayFiles & { engine: string }) | null;
    time?: number;
  } = $props();

  type Preview = { seekTo: (seconds: number, play?: boolean) => void };

  let stage = $state<HTMLDivElement>();
  let preview = $state<Preview>();
  let attempt = $state(0);
  let status = $state<NonNullable<ChartPreviewProps["status"]>>("idle");
  let playing = $state(false);
  let duration = $state(0);

  $effect(() => {
    if (!chartId || !playing || status !== "ready") return;
    const watch = new Stopwatch("preview", chartId);
    watch.start();
    return () => watch.end();
  });
  let isFullscreen = $state(false);
  // fallback "fullscreen" for browsers that can't fullscreen a div (iPhone Safari)
  let pseudoFullscreen = $state(false);
  let portrait = $state(false);
  const fullscreen = $derived(isFullscreen || pseudoFullscreen);
  // a phone-sized inline player is too short for the settings panel, so it opens as a bottom sheet instead
  let stageHeight = $state(0);
  const settingsInSheet = $derived(!fullscreen && stageHeight > 0 && stageHeight < 320);
  let settingsOpen = $state(false);
  let progress = $state(0);
  // until the first play, the player shows nothing but its play icon
  let started = $state(false);
  // the title and controls stay out of the picture until the mouse moves over it or it's tapped
  let active = $state(false);
  let keyboardFocus = $state(false);
  let bar = $state<HTMLDivElement>();
  let overBar = false;
  let lastPointer = "";
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const chrome = $derived(active || keyboardFocus || settingsOpen);

  const DEFAULTS = {
    noteSpeed: 10.5,
    showEffects: true,
  };
  let noteSpeed = $state(DEFAULTS.noteSpeed);
  let showEffects = $state(DEFAULTS.showEffects);
  let muted = $state(false);
  let tapIndicators = $state<TapIndicators>({ ...DEFAULT_TAP_INDICATORS });
  let tapIndicatorsOpen = $state(false);
  // engine options picked in the engine settings, kept for every preview and replay
  let engineSettings = $state<Record<string, number>>({});
  let engine = $state<EngineState | null>(null);
  let engineSettingsOpen = $state(false);
  let settingsLoaded = false;

  // the official engines, skins, effects and particles Sonolus offers, the choice is kept in a cookie
  let resourceList = $state<Resource[] | null>(null);
  let resourcesFailed = $state(false);
  let selection = $state<PreviewSelection | null>(null);
  let resourcesOpen = $state(false);
  // default skins found missing on a retry, passed over for the rest of the visit
  let unavailableSkins = $state<ReadonlySet<string>>(new Set());
  const defaults = $derived(resourceList ? defaultSelection(resourceList, i18n.lang, unavailableSkins) : null);
  // a replay plays on the engine it was recorded with, and with the options it was recorded with
  const resources = $derived.by(() => {
    if (!resourceList || !selection) return null;
    if (!replay) return previewResources(resourceList, selection);
    const files = previewResources(resourceList, { ...selection, engine: replay.engine });
    return files && { ...files, options: {} };
  });
  // nothing to play with, shown as a failed load once play is pressed
  const resourcesMissing = $derived(resourcesFailed || (resourceList !== null && resources === null));
  const shownStatus = $derived(resourcesMissing && started ? "error" : status);
  const playLabel = $derived(replay ? t("replay.watchReplay") : t("preview.playPreview"));

  async function loadResources() {
    resourcesFailed = false;
    const list = await fetchOfficialResources(fetch);
    if (!list) {
      resourcesFailed = true;
      return;
    }
    resourceList = list;
    // skins already found unavailable stay passed over when the catalog is loaded again
    selection = readSelection(list, i18n.lang, unavailableSkins);
    // a saved skin is a choice only when it isn't the default, as older cookies saved every kind
    pickedSkin = isSavedSkin(list, selection?.skin ?? "") && selection?.skin !== defaultSelection(list, i18n.lang, unavailableSkins)?.skin;
  }

  // the skin the picker opened with, so a skin replaced while it was open isn't put back as if chosen
  let pickerSkin: string | null = null;
  $effect.pre(() => {
    if (resourcesOpen) pickerSkin = untrack(() => selection?.skin ?? null);
  });

  function applyResources(next: PreviewSelection) {
    if (selection && next.skin === pickerSkin) next = { ...next, skin: selection.skin };
    // A skin is chosen when the picker changes it to one other than the default; resetting it to the default is no
    // choice. Applied along with another change, it keeps whatever it was, so a skin kept only because it couldn't be
    // replaced yet is neither chosen nor saved.
    if (!selection || next.skin !== selection.skin) pickedSkin = next.skin !== defaults?.skin;
    else if (next.skin === defaults?.skin) pickedSkin = false;
    selection = next;
    saveSelection(next, defaults, pickedSkin);
  }

  // the engine draws the background with WebGL, which needs the pixels, and the CDN sends no CORS headers
  const engineBgUrl = $derived(bgUrl ? `/api/image-proxy?url=${encodeURIComponent(bgUrl)}` : null);

  // first press: the preview loads and plays as soon as it's ready
  // whether the viewer wants it playing: set by pressing play, cleared by pausing. playing itself also turns off
  // when a load fails, so it can't tell a failed play from a pause.
  let wantsPlay = false;
  function start() {
    wantsPlay = true;
    playing = true;
    reveal();
  }

  function reveal() {
    active = true;
    clearTimeout(idleTimer);
    if (playing) idleTimer = setTimeout(() => (active = overBar), 2500);
  }

  function conceal() {
    clearTimeout(idleTimer);
    active = false;
  }

  // mouse: clicking the picture plays and pauses. touch: tapping it shows or hides the controls
  function tapPicture() {
    if (lastPointer === "touch" || lastPointer === "pen") {
      if (active) conceal();
      else reveal();
      return;
    }
    toggle();
    reveal();
  }

  // paused, the controls stay up until the mouse leaves; playing, they fade after a moment
  $effect(() => {
    if (playing) {
      if (untrack(() => active)) reveal();
    } else {
      clearTimeout(idleTimer);
    }
  });

  // When a load fails, the default skin's files are checked. If they are missing, or keep failing while other files
  // load, the next default skin takes over, chosen as the first choice was, and plays at once if nothing else has
  // started playing since and it was meant to be playing. A skin chosen in the resource picker or saved from it stays.
  // The replacement isn't saved.
  let pickedSkin = false;
  const skinFailures = new Map<string, number>();
  // a load that works ends a run of failures, so two unrelated passing errors don't add up to an exclusion
  $effect(() => {
    if (status === "ready") untrack(() => selection && skinFailures.delete(selection.skin));
  });
  $effect(() => {
    if (status !== "error") return;
    const failed = attempt;
    untrack(() => void replaceFailingSkin(failed, wantsPlay));
  });

  async function replaceFailingSkin(failed: number, wanted: boolean) {
    const list = resourceList;
    const current = selection;
    const files = resources;
    if (!list || !current || !files || pickedSkin || current.skin !== defaults?.skin) return;
    const skin = list.find((resource) => resource.kind === "skin" && resource.name === current.skin);
    if (!skin) return;
    const check = await checkSkinFiles(skin, files.configuration);
    // a retry, another pick or a new page since then makes this check stale
    if (attempt !== failed || selection !== current || status !== "error") return;
    if (check === "failing") {
      const count = (skinFailures.get(skin.name) ?? 0) + 1;
      skinFailures.set(skin.name, count);
      if (count < 2) return;
    } else if (check !== "missing") return;
    unavailableSkins = new Set([...unavailableSkins, skin.name]);
    // paused, or with something else playing now, the replacement waits for Try again rather than loading in the
    // background or starting playback the viewer didn't ask for
    if (wanted && holdsPlayback(player) && useNextSkin()) retry();
  }

  // the next default skin in place of one found unavailable, unless every candidate is
  function useNextSkin(): boolean {
    const current = selection;
    const next = resourceList && defaultSelection(resourceList, i18n.lang, unavailableSkins)?.skin;
    if (!current || pickedSkin || !next || unavailableSkins.has(next) || !unavailableSkins.has(current.skin)) return false;
    selection = { ...current, skin: next };
    return true;
  }

  // With every candidate found unavailable, Try again starts over from the first default skin, since what failed
  // may load now. Only Try again does this, so it never repeats on its own.
  function startSkinsOver() {
    const current = selection;
    if (!current || pickedSkin || !unavailableSkins.has(current.skin)) return;
    unavailableSkins = new Set();
    skinFailures.clear();
    const first = resourceList && defaultSelection(resourceList, i18n.lang)?.skin;
    if (first && first !== current.skin) selection = { ...current, skin: first };
  }

  function retry() {
    if (resourcesMissing) void loadResources();
    else if (!useNextSkin()) startSkinsOver();
    playing = false;
    status = "idle";
    attempt += 1;
    start();
  }

  function toggle() {
    if (status !== "ready") return;
    playing = !playing;
    wantsPlay = playing;
  }

  // both start playback, so they count as asking for it like play
  function restart() {
    wantsPlay = true;
    preview?.seekTo(PREVIEW_START, true);
  }

  function seek(e: Event) {
    wantsPlay = true;
    preview?.seekTo(Number.parseFloat((e.target as HTMLInputElement).value), true);
  }

  function nudgeSpeed(delta: number) {
    noteSpeed = Math.min(12, Math.max(1, Math.round((noteSpeed + delta) * 10) / 10));
  }

  function resetSettings() {
    noteSpeed = DEFAULTS.noteSpeed;
    showEffects = DEFAULTS.showEffects;
    engineSettings = {};
  }

  // scroll speed has its own control, the rest are kept by name
  function applyEngineSettings(changes: Record<string, number>) {
    const { "#NOTE_SPEED": speed, ...rest } = changes;
    if (speed !== undefined) noteSpeed = Math.min(12, Math.max(1, speed));
    engineSettings = { ...engineSettings, ...rest };
  }

  // the hit effects toggle takes the effect options back from the engine settings
  function clearEffectSettings() {
    engineSettings = Object.fromEntries(Object.entries(engineSettings).filter(([name]) => !EFFECT_OPTIONS.includes(name)));
  }

  // the preview takes over from any song bar or card that was playing, and vice versa
  const player = {
    stop: () => {
      playing = false;
      wantsPlay = false;
    },
  };
  $effect(() => {
    if (!playing) return;
    started = true;
    claimPlayback(player);
  });

  // the page underneath shouldn't scroll while the fallback fullscreen covers it
  $effect(() => {
    if (!pseudoFullscreen) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  });

  $effect(() => {
    const snapshot = { noteSpeed, showEffects };
    if (!settingsLoaded) return;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(snapshot));
    } catch {
      void 0;
    }
  });

  $effect(() => {
    const snapshot = $state.snapshot(tapIndicators);
    if (settingsLoaded) saveTapIndicators(snapshot);
  });

  $effect(() => {
    const snapshot = $state.snapshot(engineSettings);
    if (!settingsLoaded) return;
    try {
      localStorage.setItem(ENGINE_SETTINGS_KEY, JSON.stringify(snapshot));
    } catch {
      void 0;
    }
  });

  onMount(() => {
    void loadResources();
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
      if (saved) {
        noteSpeed = saved.noteSpeed ?? noteSpeed;
        showEffects = saved.showEffects ?? showEffects;
      }
    } catch {
      void 0;
    }
    tapIndicators = readTapIndicators();
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(ENGINE_SETTINGS_KEY) ?? "null");
      if (saved && typeof saved === "object") {
        engineSettings = Object.fromEntries(
          Object.entries(saved).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1])),
        );
      }
    } catch {
      void 0;
    }
    settingsLoaded = true;

    const onFs = () => {
      isFullscreen = document.fullscreenElement === stage;
      if (!isFullscreen) orientation()?.unlock?.();
    };
    document.addEventListener("fullscreenchange", onFs);

    const portraitQuery = matchMedia("(orientation: portrait)");
    const onOrientation = () => (portrait = portraitQuery.matches);
    onOrientation();
    portraitQuery.addEventListener("change", onOrientation);

    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      portraitQuery.removeEventListener("change", onOrientation);
      releasePlayback(player);
      clearTimeout(idleTimer);
    };
  });

  type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void };
  const orientation = () => (typeof screen === "undefined" ? undefined : (screen.orientation as LockableOrientation | undefined));

  async function enterFullscreen() {
    if (!stage) return;
    const request =
      stage.requestFullscreen ?? (stage as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }).webkitRequestFullscreen;
    if (request) {
      try {
        await request.call(stage);
        // phones: play the chart sideways while fullscreen. Android honours this; iOS ignores it.
        await orientation()?.lock?.("landscape").catch(() => {});
        return;
      } catch {
        // fall through to the fallback below
      }
    }
    // iPhone Safari can only fullscreen <video>, so fill the viewport ourselves (rotated if held upright)
    pseudoFullscreen = true;
  }

  function exitFullscreen() {
    if (pseudoFullscreen) {
      pseudoFullscreen = false;
      return;
    }
    orientation()?.unlock?.();
    if (document.fullscreenElement) void document.exitFullscreen();
  }

  function toggleFullscreen() {
    if (isFullscreen || pseudoFullscreen) exitFullscreen();
    else void enterFullscreen();
  }

  function onKey(e: KeyboardEvent) {
    reveal();
    if (e.key === "Escape" && settingsOpen) {
      settingsOpen = false;
      return;
    }
    if (e.key === "Escape" && pseudoFullscreen) {
      pseudoFullscreen = false;
      return;
    }
    if (e.key === " " || e.key === "k") {
      e.preventDefault();
      toggle();
    }
  }

  function fmt(s: number) {
    const whole = s < 0 ? Math.ceil(-s) : Math.floor(s);
    return `${s < 0 ? "-" : ""}${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  }
</script>

{#snippet settingsBody()}
  <div class="flex items-center justify-between pb-1">
    <h3 class="text-sm font-semibold">{t("preview.previewSettings")}</h3>
    <button type="button" onclick={resetSettings} class="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-white/60 hover:bg-white/10 hover:text-white">
      <RiRestartLine class="size-3.5" />
      {t("generic.reset")}
    </button>
  </div>

  <div class="space-y-2 border-t border-white/10 pt-3">
    <div class="flex items-baseline justify-between">
      <span class="text-sm">{t("preview.scrollSpeed")}</span>
      <span class="font-heading text-sm font-semibold tabular-nums">{noteSpeed.toFixed(1)}</span>
    </div>
    <div class="flex items-center gap-2">
      <button type="button" onclick={() => nudgeSpeed(-0.1)} aria-label={t("preview.slower")} class="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
        <RiSubtractLine class="size-3.5" />
      </button>
      <input type="range" min="1" max="12" step="0.1" bind:value={noteSpeed} aria-label={t("preview.scrollSpeed")} class="range range-primary range-xs min-w-0 flex-1" />
      <button type="button" onclick={() => nudgeSpeed(0.1)} aria-label={t("preview.faster")} class="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
        <RiAddLine class="size-3.5" />
      </button>
    </div>
  </div>

  <label class="flex cursor-pointer items-center justify-between gap-3 border-t border-white/10 pt-3">
    <span class="text-sm">{t("preview.hitEffects")}</span>
    <input type="checkbox" bind:checked={showEffects} onchange={clearEffectSettings} class="toggle toggle-primary toggle-sm" />
  </label>

  <button
    type="button"
    onclick={() => (resourcesOpen = true)}
    disabled={!resourceList || !selection}
    class="flex w-full items-center justify-between gap-3 border-t border-white/10 pt-3 text-left disabled:opacity-50"
  >
    <span class="text-sm">{t("preview.resources")}</span>
    <RiArrowRightSLine class="size-4 text-white/60" />
  </button>

  <button
    type="button"
    onclick={() => (engineSettingsOpen = true)}
    disabled={!engine}
    class="flex w-full items-center justify-between gap-3 border-t border-white/10 pt-3 text-left disabled:opacity-50"
  >
    <span class="text-sm">{t("generic.engineSettings")}</span>
    <RiArrowRightSLine class="size-4 text-white/60" />
  </button>

  {#if replay}
    <button
      type="button"
      onclick={() => (tapIndicatorsOpen = true)}
      class="flex w-full items-center justify-between gap-3 border-t border-white/10 pt-3 text-left"
    >
      <span class="text-sm">{t("tapIndicators.title")}</span>
      <span class="flex items-center gap-1 text-xs text-white/60">
        {tapIndicators.enabled ? t("generic.on") : t("generic.off")}
        <RiArrowRightSLine class="size-4" />
      </span>
    </button>
  {/if}
{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  bind:this={stage}
  bind:clientHeight={stageHeight}
  tabindex="0"
  role="region"
  aria-label={replay ? t("replay.replay") : t("preview.chartPreview")}
  onkeydown={onKey}
  onpointerdown={(e) => (lastPointer = e.pointerType)}
  onpointermove={(e) => {
    if (e.pointerType !== "mouse") return;
    overBar = !!bar?.contains(e.target as Node);
    reveal();
  }}
  onpointerleave={(e) => {
    if (e.pointerType !== "mouse") return;
    overBar = false;
    conceal();
  }}
  class={cn(
    "focus-visible:ring-ring/60 overflow-hidden bg-slate-950 outline-none focus-visible:ring-2",
    fullscreen ? "rounded-none border-0" : "relative aspect-video w-full rounded-3xl border",
    pseudoFullscreen && "fixed z-[100]",
    pseudoFullscreen && !portrait && "inset-0",
  )}
  style={pseudoFullscreen && portrait
    ? "top: 0; left: 100vw; width: 100dvh; height: 100vw; transform: rotate(90deg); transform-origin: top left;"
    : undefined}
>
  {#if bgUrl && status !== "ready"}
    <div class="absolute inset-0 bg-cover bg-center" style={`background-image:url(${bgUrl})`}></div>
    <div class="absolute inset-0 bg-slate-950/55"></div>
  {/if}

  <div class="absolute inset-0">
    {#key attempt}
      <ChartPreview
        bind:this={preview}
        {chartUrl}
        audioUrl={audioUrl || null}
        bgUrl={engineBgUrl}
        {replay}
        {tapIndicators}
        {resources}
        bind:time
        bind:playing
        bind:status
        bind:duration
        bind:progress
        {noteSpeed}
        {showEffects}
        {engineSettings}
        {muted}
        lazy
        onError={(message) => console.error("Chart preview failed:", message)}
        onEngine={(value) => (engine = value)}
      />
    {/key}
  </div>

  {#if started}
    <div
      class={cn(
        "pointer-events-none absolute inset-x-0 top-0 z-10 bg-linear-to-b from-slate-950/70 to-transparent px-4 pt-3 pb-8 transition-opacity duration-300",
        !chrome && status === "ready" && "opacity-0",
      )}
    >
      <h2 class="text-sm font-semibold text-white">{replay ? t("replay.replay") : t("preview.preview")}</h2>
    </div>
  {/if}

  {#if shownStatus === "idle"}
    <button
      type="button"
      onclick={start}
      aria-label={playLabel}
      class="absolute inset-0 grid place-items-center bg-slate-950/40 text-white"
    >
      <RiPlayFill class="block size-16 drop-shadow-[0_4px_16px_rgb(0_0_0/0.6)]" />
    </button>
  {:else if shownStatus === "loading"}
    <div class="absolute inset-0 grid place-items-center bg-slate-950/50 px-8 text-white" role="status">
      <div class="w-full max-w-xs space-y-2 text-center">
        <p class="text-sm font-medium">{t("generic.loading")}</p>
        <div
          class="h-1.5 w-full overflow-hidden rounded-full bg-white/20"
          role="progressbar"
          aria-label={t("generic.loading")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div class="h-full rounded-full bg-white transition-[width] duration-200" style={`width:${Math.round(progress * 100)}%`}></div>
        </div>
      </div>
    </div>
  {:else if shownStatus === "too-large"}
    <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/70 px-6 text-center text-white">
      <RiErrorWarningLine class="block size-8 text-amber-300" />
      <p class="text-sm">{t("preview.tooLarge")}</p>
    </div>
  {:else if shownStatus === "error"}
    <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/70 px-6 text-center text-white">
      <RiErrorWarningLine class="block size-8 text-rose-300" />
      <p class="text-sm">{replay ? t("replay.loadFailed") : t("preview.loadFailed")}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onclick={retry}
          class="rounded-lg bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/25"
        >
          {t("generic.tryAgain")}
        </button>
        <!-- a saved pick that stopped working can be changed from here -->
        {#if resourceList && selection}
          <button
            type="button"
            onclick={() => (resourcesOpen = true)}
            class="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/20"
          >
            {t("preview.resources")}
          </button>
        {/if}
      </div>
    </div>
  {:else}
    {#if !settingsOpen}
      <button
        type="button"
        onclick={tapPicture}
        aria-label={playing ? t("generic.pause") : playLabel}
        class={cn("absolute inset-0 cursor-pointer", playing && !chrome && "cursor-none")}
      ></button>
    {/if}

    {#if !playing && chrome && !(settingsOpen && !settingsInSheet)}
      <div class="pointer-events-none absolute inset-0 bg-slate-950/20"></div>
      <button
        type="button"
        onclick={() => {
          toggle();
          reveal();
        }}
        aria-label={playLabel}
        class="group absolute top-1/2 left-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white"
      >
        <RiPlayFill class="block size-16 drop-shadow-[0_4px_16px_rgb(0_0_0/0.6)] transition-transform group-hover:scale-110" />
      </button>
    {/if}

    {#if settingsOpen && !settingsInSheet}
      <button
        type="button"
        aria-label={t("preview.closeSettings")}
        onclick={() => (settingsOpen = false)}
        class="absolute inset-0 cursor-default"
      ></button>
      <div
        role="dialog"
        aria-label={t("preview.previewSettings")}
        class="absolute right-2 bottom-14 z-20 max-h-[calc(100%-4.5rem)] w-72 max-w-[calc(100%-1rem)] space-y-3 overflow-y-auto overscroll-contain rounded-2xl bg-slate-900/95 p-4 text-white shadow-2xl ring-1 ring-white/10"
      >
        {@render settingsBody()}
      </div>
    {/if}

    <div
      class={cn(
        "absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-linear-to-t from-slate-950/90 to-transparent px-2.5 pt-8 pb-2 text-white transition-opacity duration-300 sm:gap-2",
        !started && "hidden",
        !chrome && "pointer-events-none opacity-0",
      )}
      bind:this={bar}
      onfocusin={(e) => (keyboardFocus = (e.target as HTMLElement).matches(":focus-visible"))}
      onfocusout={() => (keyboardFocus = false)}
    >
      <button
        type="button"
        onclick={toggle}
        aria-label={playing ? t("generic.pause") : t("generic.play")}
        class="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/15"
      >
        {#if playing}
          <RiPauseFill class="block size-5" />
        {:else}
          <RiPlayFill class="block size-5" />
        {/if}
      </button>
      <button
        type="button"
        onclick={restart}
        aria-label={t("preview.restart")}
        class="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/15"
      >
        <RiRestartLine class="block size-4.5" />
      </button>
      <span class="shrink-0 text-xs text-white/85 tabular-nums">{fmt(time)}</span>
      <input
        type="range"
        min={PREVIEW_START}
        max={duration || 1}
        step="0.01"
        value={time}
        oninput={seek}
        aria-label={t("preview.seek")}
        class="range range-primary range-xs mx-1 min-w-0 flex-1"
      />
      <span class="shrink-0 text-xs text-white/60 tabular-nums">{fmt(duration)}</span>
      <button
        type="button"
        onclick={() => (muted = !muted)}
        aria-label={muted ? t("preview.unmute") : t("preview.mute")}
        aria-pressed={muted}
        class="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/15"
      >
        {#if muted}
          <RiVolumeMuteLine class="block size-4.5" />
        {:else}
          <RiVolumeUpLine class="block size-4.5" />
        {/if}
      </button>
      <button
        type="button"
        onclick={() => (settingsOpen = !settingsOpen)}
        aria-label={t("generic.settings")}
        aria-expanded={settingsOpen}
        class={cn(
          "grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/15",
          settingsOpen && "bg-white/15",
        )}
      >
        <RiSettings3Line class={cn("block size-4.5 transition-transform", settingsOpen && "rotate-45")} />
      </button>
      <button
        type="button"
        onclick={toggleFullscreen}
        aria-label={fullscreen ? t("preview.exitFullscreen") : t("preview.fullscreen")}
        class="grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/15"
      >
        {#if fullscreen}
          <RiFullscreenExitLine class="block size-4.5" />
        {:else}
          <RiFullscreenLine class="block size-4.5" />
        {/if}
      </button>
    </div>
  {/if}
</div>

{#if settingsInSheet}
  <Sheet bind:open={settingsOpen}>
    <div class="m-3 space-y-3 rounded-2xl bg-slate-900 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-white">
      {@render settingsBody()}
    </div>
  </Sheet>
{/if}

{#if resourceList && selection && defaults}
  <PreviewResourcesDialog bind:open={resourcesOpen} resources={resourceList} {selection} {defaults} onapply={applyResources} />
{/if}

{#if replay}
  <TapIndicatorsDialog bind:open={tapIndicatorsOpen} bind:settings={tapIndicators} />
{/if}

{#if engine}
  <EngineSettingsDialog bind:open={engineSettingsOpen} {engine} onapply={applyEngineSettings} onreset={resetSettings} />
{/if}
