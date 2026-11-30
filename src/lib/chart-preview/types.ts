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

export type ChartPreviewProps = {
  chartUrl: string;
  audioUrl?: string | null;
  bgUrl?: string | null;
  // null until they're known, the preview waits for them
  resources: PreviewResources | null;
  time?: number;
  playing?: boolean;
  status?: "idle" | "loading" | "ready" | "error" | "too-large";
  duration?: number;
  progress?: number;
  noteSpeed?: number;
  showEffects?: boolean;
  muted?: boolean;
  lazy?: boolean;
  class?: string;
  onReady?: () => void;
  onError?: (message: string) => void;
};
