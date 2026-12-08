<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { ExportVideoOptions, MvSource, PreviewSource, WatchPreview } from "@untitledcharts/sonolus-next-rush-preview";
  import { PREVIEW_START, type ChartPreviewProps, type EngineState, type PreviewResources } from "./types";
  import { DEFAULT_TAP_INDICATORS } from "./tap-indicators";
  import { parseSonolusJson, recordedOptions } from "$lib/data/index.js";

  let {
    chartUrl,
    audioUrl = null,
    bgUrl = null,
    replay = null,
    tapIndicators = DEFAULT_TAP_INDICATORS,
    mv = null,
    resources,
    time = $bindable(PREVIEW_START),
    playing = $bindable(false),
    status = $bindable("idle"),
    duration = $bindable(0),
    progress = $bindable(0),
    exportable = $bindable(false),
    noteSpeed = 10.5,
    showEffects = true,
    engineSettings = {},
    muted = false,
    volume = 100,
    lazy = false,
    class: className = "",
    onReady,
    onError,
    onEngine,
  }: ChartPreviewProps = $props();

  type Package = {
    wasm: string;
    create: typeof WatchPreview.create;
    worker: () => Worker;
    translate: EngineState["translate"];
    exportSupported: () => boolean;
  };
  type ChartFiles = Pick<PreviewSource, "level" | "bgm" | "background"> & {
    replay?: { data: Uint8Array<ArrayBuffer>; configuration?: Uint8Array<ArrayBuffer> };
  };
  type EngineFiles = Pick<PreviewSource, "watch" | "rom" | "skin" | "particle" | "effect"> & { configuration: Uint8Array<ArrayBuffer> };

  const optionsDelay = 250;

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
  // the options the current player was built or last updated with
  let applied: Record<string, number> = {};
  let updating = Promise.resolve();
  let translate: EngineState["translate"] | undefined;
  // what the replay was recorded with, the viewer's own picks go over it
  let recorded: Record<string, number> = {};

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
    const [{ WatchPreview, translateEngineText, exportSupported }, { default: wasm }, { default: PreviewWorker }] = await Promise.all([
      import("@untitledcharts/sonolus-next-rush-preview"),
      import("@untitledcharts/sonolus-next-rush-preview/wasm?url"),
      import("@untitledcharts/sonolus-next-rush-preview/worker?worker"),
    ]);
    return {
      wasm,
      create: (canvas, source, options) => WatchPreview.create(canvas, source, options),
      worker: () => new PreviewWorker(),
      translate: translateEngineText,
      exportSupported,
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

  const replayOptions = async (configuration: Uint8Array<ArrayBuffer>, engineConfiguration: Uint8Array<ArrayBuffer>) => {
    const [record, config] = await Promise.all([parseSonolusJson(configuration), parseSonolusJson(engineConfiguration)]);
    const options: unknown[] = Array.isArray((config as { options?: unknown } | null)?.options) ? (config as { options: unknown[] }).options : [];
    const names = options.flatMap((option) => {
      const name = (option as { name?: unknown } | null)?.name;
      return typeof name === "string" ? [name] : [];
    });
    return Object.fromEntries([...recordedOptions(record, names)].filter(([name]) => names.includes(name)));
  };

  // a replay keeps the speed it was recorded at
  const engineOptions = (): Record<string, number> => {
    const effects = showEffects ? 1 : 0;
    const picked = Object.entries(engineSettings).filter(([name]) => !(replay && name === "#SPEED"));
    return {
      ...untrack(() => resources?.options),
      ...recorded,
      "#NOTE_SPEED": Math.min(12, Math.max(1, noteSpeed)),
      "Auto Judgment Display": 0,
      "#NOTE_EFFECT": effects,
      "#LANE_EFFECT": effects,
      "#SLOT_EFFECT": effects,
      ...Object.fromEntries(picked),
    };
  };

  const report = (next: WatchPreview) => {
    if (next !== player || !translate) return;
    duration = next.duration;
    onEngine?.({
      options: next.engineOptions,
      categories: next.optionCategories,
      values: next.getOptions(),
      available: Object.fromEntries(next.engineOptions.map((option) => [option.name, next.isOptionAvailable(option.name)])),
      translate,
    });
  };

  // changed values apply in place, a dropped one has to go back to what the engine or replay would pick
  const update = async (options: Record<string, number>) => {
    const current = player;
    if (!current) return;
    if (Object.keys(applied).some((name) => !Object.hasOwn(options, name))) {
      void build(current.currentTime);
      return;
    }
    const known = new Set(current.engineOptions.map((option) => option.name));
    const changes = Object.entries(options).filter(([name, value]) => known.has(name) && applied[name] !== value);
    applied = options;
    if (!changes.length) return;
    try {
      await current.setOptions(Object.fromEntries(changes));
    } catch (error) {
      if (current === player) onError?.(message(error));
    }
  };

  const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

  const setVolume = (target: WatchPreview, level: number) => {
    target.bgmVolume = level / 100;
    target.sfxVolume = level / 100;
  };

  // set apart from the build, so a video that can't load doesn't take the preview down with it
  const showMv = (target: WatchPreview, source: MvSource | null) => {
    if (!source && !target.hasMv) return;
    target.setMv(source).catch((error) => {
      if (target === player) onError?.(message(error));
    });
  };

  const exceedsLimits = (text: string) => /limit exceeded|exceeds its decoded size limit/.test(text);

  const fail = (error: unknown) => {
    player?.dispose();
    player = undefined;
    onEngine?.(null);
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
    next.addEventListener("optionschange", () => report(next));
  };

  const build = async (at: number) => {
    if (!canvas || !pkg || !chartFiles || !engineFiles) return;
    const loading = Promise.all([pkg, chartFiles, engineFiles]);
    const current = ++generation;
    try {
      const [{ wasm, create, worker, translate: text, exportSupported }, chart, engine] = await loading;
      if (current !== generation) return;
      translate = text;
      exportable = exportSupported();
      // the old player kept going while the files loaded
      const position = player?.currentTime ?? at;
      const old = player;
      player = undefined;
      old?.dispose();
      status = "loading";
      progress = 0;
      const configuration = chart.replay?.configuration;
      recorded = configuration ? await replayOptions(configuration, engine.configuration).catch(() => ({})) : {};
      if (current !== generation) return;
      const options = engineOptions();
      const next = await create(
        canvas,
        { ...chart, ...engine, wasm, runtime: { options } },
        {
          worker: worker(),
          // the options given are the recorded ones with the viewer's picks over them, a replay locked to its own would drop the picks
          overrideReplayOptions: true,
          rememberReplayOverride: false,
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
      applied = options;
      // it starts paused, the old one's state went with it
      reportedPlaying = false;
      attach(next);
      next.muted = muted;
      setVolume(next, volume);
      report(next);
      showMv(next, untrack(() => mv));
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

  // the whole chart into an MP4, playback pauses until it's done
  export const exportVideo = (options: ExportVideoOptions) => {
    if (!player || status !== "ready") return Promise.reject(new Error("The preview isn't ready"));
    return player.exportVideo(options);
  };

  // frames drawn per second over the last second of playback, 0 while paused
  export const frameRate = () => player?.frameRate ?? 0;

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
    const level = volume;
    if (player) setVolume(player, level);
  });

  $effect(() => {
    const source = mv;
    if (player) showMv(player, source);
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
    const options = engineOptions();
    if (untrack(() => status) !== "ready") return;
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      updating = updating.then(() => update(options));
    }, optionsDelay);
  });

  onMount(() => () => {
    clearTimeout(rebuildTimer);
    generation += 1;
    player?.dispose();
    player = undefined;
    onEngine?.(null);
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
