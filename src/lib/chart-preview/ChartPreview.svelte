<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { PreviewSource, WatchPreview } from "@untitledcharts/sonolus-next-rush-preview";
  import { PREVIEW_START, type ChartPreviewProps, type PreviewResources } from "./types";
  import { DEFAULT_TAP_INDICATORS } from "./tap-indicators";

  let {
    chartUrl,
    audioUrl = null,
    bgUrl = null,
    replay = null,
    tapIndicators = DEFAULT_TAP_INDICATORS,
    resources,
    time = $bindable(PREVIEW_START),
    playing = $bindable(false),
    status = $bindable("idle"),
    duration = $bindable(0),
    progress = $bindable(0),
    noteSpeed = 10.5,
    showEffects = true,
    muted = false,
    lazy = false,
    class: className = "",
    onReady,
    onError,
  }: ChartPreviewProps = $props();

  type Package = { wasm: string; create: typeof WatchPreview.create; worker: () => Worker };
  type ChartFiles = Pick<PreviewSource, "level" | "bgm" | "background" | "replay">;
  type EngineFiles = Pick<PreviewSource, "watch" | "configuration" | "rom" | "skin" | "particle" | "effect">;

  const rebuildDelay = 250;

  let canvas = $state<HTMLCanvasElement>();
  let player: WatchPreview | undefined;
  let pkg: Promise<Package> | undefined;
  let chartFiles: Promise<ChartFiles> | undefined;
  let engineFiles: Promise<EngineFiles> | undefined;
  // the resources engineFiles were loaded from, a change reloads them and rebuilds the player
  let engineFor: PreviewResources | undefined;
  let generation = 0;
  let reportedTime = PREVIEW_START;
  let reportedPlaying = false;
  let readyOnce = false;
  let rebuildTimer: ReturnType<typeof setTimeout> | undefined;

  const bytes = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`);
    return new Uint8Array(await response.arrayBuffer());
  };

  const image = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`);
    return response.blob();
  };

  const loadPackage = async (): Promise<Package> => {
    const [{ WatchPreview }, { default: wasm }, { default: PreviewWorker }] = await Promise.all([
      import("@untitledcharts/sonolus-next-rush-preview"),
      import("@untitledcharts/sonolus-next-rush-preview/wasm?url"),
      import("@untitledcharts/sonolus-next-rush-preview/worker?worker"),
    ]);
    return {
      wasm,
      create: (canvas, source, options) => WatchPreview.create(canvas, source, options),
      worker: () => new PreviewWorker(),
    };
  };

  const loadChart = async (): Promise<ChartFiles> => {
    const [level, bgm, background, replayData, replayConfiguration] = await Promise.all([
      bytes(chartUrl),
      audioUrl ? bytes(audioUrl) : undefined,
      bgUrl ? image(bgUrl).catch(() => undefined) : undefined,
      replay ? bytes(replay.data) : undefined,
      replay ? bytes(replay.configuration) : undefined,
    ]);
    return { level, bgm, background, replay: replayData && { data: replayData, configuration: replayConfiguration } };
  };

  const loadEngine = async (files: PreviewResources): Promise<EngineFiles> => {
    const [watch, configuration, rom, skinData, skinTexture, particleData, particleTexture, effectData, effectAudio] = await Promise.all([
      bytes(files.watch),
      bytes(files.configuration),
      files.rom ? bytes(files.rom) : undefined,
      bytes(files.skin.data),
      image(files.skin.texture),
      bytes(files.particle.data),
      image(files.particle.texture),
      bytes(files.effect.data),
      bytes(files.effect.audio),
    ]);
    return {
      watch,
      configuration,
      rom,
      skin: { data: skinData, texture: skinTexture },
      particle: { data: particleData, texture: particleTexture },
      effect: { data: effectData, audio: effectAudio },
    };
  };

  const useResources = (files: PreviewResources) => {
    engineFor = files;
    engineFiles = loadEngine(files);
  };

  const engineOptions = () => {
    const effects = showEffects ? 1 : 0;
    return {
      ...untrack(() => resources?.options),
      "#NOTE_SPEED": Math.min(12, Math.max(1, noteSpeed)),
      "Auto Judgment Display": 0,
      "#NOTE_EFFECT": effects,
      "#LANE_EFFECT": effects,
      "#SLOT_EFFECT": effects,
    };
  };

  const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

  const exceedsLimits = (text: string) => /limit exceeded|exceeds its decoded size limit/.test(text);

  const fail = (error: unknown) => {
    player?.dispose();
    player = undefined;
    playing = false;
    reportedPlaying = false;
    const text = message(error);
    status = exceedsLimits(text) ? "too-large" : "error";
    onError?.(text);
  };

  // a player that's been replaced says nothing, so its pause on disposal leaves `playing` as the wish to play
  const attach = (next: WatchPreview) => {
    next.addEventListener("timeupdate", () => {
      if (next !== player) return;
      reportedTime = next.currentTime;
      time = next.currentTime;
    });
    next.addEventListener("play", () => {
      if (next !== player) return;
      reportedPlaying = true;
      playing = true;
    });
    next.addEventListener("pause", () => {
      if (next !== player) return;
      reportedPlaying = false;
      playing = false;
    });
    next.addEventListener("error", (event) => {
      if (next === player) fail((event as CustomEvent).detail);
    });
  };

  const build = async (at: number) => {
    if (!canvas || !pkg || !chartFiles || !engineFiles) return;
    const loading = Promise.all([pkg, chartFiles, engineFiles]);
    const current = ++generation;
    try {
      const [{ wasm, create, worker }, chart, engine] = await loading;
      if (current !== generation) return;
      // the old player kept going while the files loaded
      const position = player?.currentTime ?? at;
      const old = player;
      player = undefined;
      old?.dispose();
      status = "loading";
      progress = 0;
      const next = await create(
        canvas,
        { ...chart, ...engine, wasm, runtime: { options: engineOptions() } },
        {
          worker: worker(),
          tapIndicators: $state.snapshot(untrack(() => tapIndicators)),
          onProgress: (value) => {
            if (current === generation) progress = value;
          },
        },
      );
      if (current !== generation) {
        next.dispose();
        return;
      }
      player = next;
      // it starts paused, the old one's state went with it
      reportedPlaying = false;
      attach(next);
      next.muted = muted;
      duration = next.duration;
      if (position > PREVIEW_START) next.seek(position);
      status = "ready";
      if (!readyOnce) {
        readyOnce = true;
        onReady?.();
      }
      // whatever wants it playing now, after the wait, not before it
      if (untrack(() => playing)) await next.play();
    } catch (error) {
      if (current !== generation) return;
      fail(error);
    }
  };

  // waits for the resources, the effects that call this run again once they arrive
  const activate = () => {
    const files = resources;
    if (status !== "idle" || !files) return;
    status = "loading";
    pkg ??= loadPackage();
    chartFiles = loadChart();
    useResources(files);
    void build(untrack(() => time));
  };

  export const seekTo = (seconds: number, play = false) => {
    const target = Math.max(PREVIEW_START, seconds);
    reportedTime = target;
    time = target;
    if (status === "idle") {
      if (play) playing = true;
      activate();
      return;
    }
    player?.seek(target);
    if (play) playing = true;
  };

  $effect(() => {
    if (canvas && !lazy) activate();
  });

  $effect(() => {
    const wanted = playing;
    if (wanted && status === "idle") {
      activate();
      return;
    }
    if (!player || wanted === reportedPlaying) return;
    reportedPlaying = wanted;
    if (wanted) player.play().catch(fail);
    else player.pause();
  });

  $effect(() => {
    const target = time;
    if (!player || Math.abs(target - reportedTime) < 1e-6) return;
    reportedTime = target;
    player.seek(target);
  });

  $effect(() => {
    const value = muted;
    if (player) player.muted = value;
  });

  $effect(() => {
    const settings = $state.snapshot(tapIndicators);
    player?.setTapIndicators(settings).catch((error) => onError?.(message(error)));
  });

  $effect(() => {
    const files = resources;
    if (!files || files === engineFor || untrack(() => status) === "idle") return;
    useResources(files);
    clearTimeout(rebuildTimer);
    void build(player?.currentTime ?? untrack(() => time));
  });

  $effect(() => {
    engineOptions();
    if (untrack(() => status) !== "ready") return;
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      const at = player?.currentTime ?? time;
      void build(at);
    }, rebuildDelay);
  });

  onMount(() => () => {
    clearTimeout(rebuildTimer);
    generation += 1;
    player?.dispose();
    player = undefined;
  });
</script>

<div class="chart-preview {className}">
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .chart-preview {
    position: relative;
    width: 100%;
    height: 100%;
  }

  canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
