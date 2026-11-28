export type ChartPreviewProps = {
  chartUrl: string;
  audioUrl?: string | null;
  bgUrl?: string | null;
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
