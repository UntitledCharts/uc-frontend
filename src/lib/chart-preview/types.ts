import type { EngineOption, MvSource, TapIndicators } from "@untitledcharts/sonolus-next-rush-preview";

// urls of the engine and the skin, particle and sound effect it plays with
export type PreviewResources = {
  watch: string;
  configuration: string;
  rom: string | null;
  skin: { data: string; texture: string };
  particle: { data: string; texture: string };
  effect: { data: string; audio: string };
  // option defaults the engine's settings move, the preview's own options still win
  options: Record<string, number>;
};

// the renderer starts two seconds before the chart
export const PREVIEW_START = -2;

// the loaded engine's options as they stand, with the renderer's localization for their text
export type EngineState = {
  options: readonly EngineOption[];
  categories: readonly { name: string; title: string }[];
  values: Record<string, number>;
  available: Record<string, boolean>;
  translate: (text: string, language: string, fallback?: string) => string;
};

// urls of a recorded play's ReplayData and ReplayConfiguration
export type ReplayFiles = { data: string; configuration: string };

export type ChartPreviewProps = {
  chartUrl: string;
  audioUrl?: string | null;
  bgUrl?: string | null;
  // plays the recording back instead of autoplay, on the engine it was recorded with
  replay?: ReplayFiles | null;
  // how a replay's recorded touches are drawn, changes apply without reloading
  tapIndicators?: TapIndicators;
  // a music video in place of the background, one that can't load leaves the background
  mv?: MvSource | null;
  // null until they're known, the preview waits for them
  resources: PreviewResources | null;
  time?: number;
  playing?: boolean;
  status?: "idle" | "loading" | "ready" | "error" | "too-large";
  duration?: number;
  progress?: number;
  // whether this browser can export the preview as a video, known once the player has loaded
  exportable?: boolean;
  noteSpeed?: number;
  showEffects?: boolean;
  // option values picked by name, applied over everything else except a replay's speed
  engineSettings?: Record<string, number>;
  muted?: boolean;
  // 0 to 100, for the music and sound effects alike
  volume?: number;
  lazy?: boolean;
  class?: string;
  onReady?: () => void;
  onError?: (message: string) => void;
  // null until an engine has loaded
  onEngine?: (engine: EngineState | null) => void;
};
