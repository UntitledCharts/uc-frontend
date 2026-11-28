<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { PreviewSource, WatchPreview } from "@untitledcharts/sonolus-next-rush-preview";
  import type { ChartPreviewProps } from "./types";

  let {
    chartUrl,
    audioUrl = null,
    bgUrl = null,
    time = $bindable(0),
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

  type Loaded = {
    sources: Omit<PreviewSource, "runtime" | "wasm">;
    wasm: string;
    create: typeof WatchPreview.create;
    worker: () => Worker;
  };

  const rebuildDelay = 250;

  let canvas = $state<HTMLCanvasElement>();
  let player: WatchPreview | undefined;
  let loaded: Promise<Loaded> | undefined;
  let generation = 0;
  let reportedTime = 0;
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

  const load = async (): Promise<Loaded> => {
    const [{ WatchPreview }, { default: wasm }, { default: PreviewWorker }, { engineResources }] = await Promise.all([
      import("@untitledcharts/sonolus-next-rush-preview"),
      import("@untitledcharts/sonolus-next-rush-preview/wasm?url"),
      import("@untitledcharts/sonolus-next-rush-preview/worker?worker"),
      import("./resources"),
    ]);
    const { skin, particle, effect } = engineResources;
    const [watch, configuration, rom, level, bgm, background, skinData, skinTexture, particleData, particleTexture, effectData, effectAudio] =
      await Promise.all([
        bytes(engineResources.watch),
        bytes(engineResources.configuration),
        bytes(engineResources.rom),
        bytes(chartUrl),
        audioUrl ? bytes(audioUrl) : undefined,
        bgUrl ? image(bgUrl).catch(() => undefined) : undefined,
        bytes(skin.data),
        image(skin.texture),
        bytes(particle.data),
        image(particle.texture),
        bytes(effect.data),
        bytes(effect.audio),
      ]);
    return {
      sources: {
        watch,
        configuration,
        rom,
        level,
        bgm,
        background,
        skin: { data: skinData, texture: skinTexture },
        particle: { data: particleData, texture: particleTexture },
        effect: { data: effectData, audio: effectAudio },
      },
      wasm,
      create: (canvas, source, options) => WatchPreview.create(canvas, source, options),
      worker: () => new PreviewWorker(),
    };
  };

  const engineOptions = () => {
    const effects = showEffects ? 1 : 0;
    return {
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

  const attach = (next: WatchPreview) => {
    next.addEventListener("timeupdate", () => {
      reportedTime = next.currentTime;
      time = next.currentTime;
    });
    next.addEventListener("play", () => {
      reportedPlaying = true;
      playing = true;
    });
    next.addEventListener("pause", () => {
      reportedPlaying = false;
      playing = false;
    });
    next.addEventListener("error", (event) => fail((event as CustomEvent).detail));
  };

  const build = async (at: number, resume?: boolean) => {
    if (!canvas || !loaded) return;
    const current = ++generation;
    try {
      const { sources, wasm, create, worker } = await loaded;
      if (current !== generation) return;
      player?.dispose();
      player = undefined;
      status = "loading";
      progress = 0;
      const next = await create(
        canvas,
        { ...sources, wasm, runtime: { options: engineOptions() } },
        {
          worker: worker(),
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
      attach(next);
      next.muted = muted;
      duration = next.duration;
      if (at > 0) next.seek(at);
      status = "ready";
      if (!readyOnce) {
        readyOnce = true;
        onReady?.();
      }
      if (resume ?? untrack(() => playing)) await next.play();
    } catch (error) {
      if (current === generation) fail(error);
    }
  };

  const activate = () => {
    if (status !== "idle") return;
    status = "loading";
    loaded = load();
    void build(untrack(() => time));
  };

  export const seekTo = (seconds: number, play = false) => {
    const target = Math.max(0, seconds);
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
    engineOptions();
    if (untrack(() => status) !== "ready") return;
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      const at = player?.currentTime ?? time;
      void build(at, !(player?.paused ?? true));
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
