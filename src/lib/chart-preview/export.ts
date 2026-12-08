const KEY = "unch:video-export-v1";

// the renderer's video sizes and frame rates, copied since the renderer only loads on play
export const EXPORT_HEIGHTS = [480, 720, 1080, 1440, 2160] as const;
export const EXPORT_FRAME_RATES = [60, 30] as const;

export type ExportQuality = { height: (typeof EXPORT_HEIGHTS)[number]; fps: (typeof EXPORT_FRAME_RATES)[number] };

export const DEFAULT_EXPORT_QUALITY: ExportQuality = { height: 1080, fps: 60 };

// the size and frame rate of the last export, where the renderer still offers them
export function readExportQuality(): ExportQuality {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") {
      const { height, fps } = saved as Record<string, unknown>;
      return {
        height: EXPORT_HEIGHTS.find((value) => value === height) ?? DEFAULT_EXPORT_QUALITY.height,
        fps: EXPORT_FRAME_RATES.find((value) => value === fps) ?? DEFAULT_EXPORT_QUALITY.fps,
      };
    }
  } catch {
    void 0;
  }
  return { ...DEFAULT_EXPORT_QUALITY };
}

export function saveExportQuality(quality: ExportQuality): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(quality));
  } catch {
    void 0;
  }
}

// without emoji codes or the characters file systems refuse
export function videoFileName(name: string): string {
  const clean = name
    .replace(/:[a-zA-Z0-9_]+:/g, "")
    .replace(/[\\/:*?"<>|]|\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .trim();
  return `${clean || "chart"}.mp4`;
}
