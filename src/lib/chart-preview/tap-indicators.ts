import type { TapIndicators } from "@untitledcharts/sonolus-next-rush-preview";

const KEY = "unch:tap-indicators-v1";

// the renderer's own defaults (the Sonolus app's look), copied since the renderer only loads on play
export const DEFAULT_TAP_INDICATORS: TapIndicators = {
  enabled: true,
  skin: "sonolus",
  size: 1,
  opacity: 0.5,
  color: "#ffffff",
  outline: "#000000",
  motion: "recorded",
  trail: 0,
  trailStyle: "even",
  release: "none",
};

export const TAP_INDICATOR_CHOICES = {
  skin: ["sonolus", "thin", "glow", "filled", "dot", "solid"],
  motion: ["recorded", "smooth"],
  trailStyle: ["even", "taper", "fade", "taperFade", "off"],
  release: ["none", "fade", "shrink", "expand"],
} as const satisfies { [K in "skin" | "motion" | "trailStyle" | "release"]: readonly TapIndicators[K][] };

function accepts(key: keyof TapIndicators, value: unknown): boolean {
  if (typeof value !== typeof DEFAULT_TAP_INDICATORS[key]) return false;
  if (typeof value === "number") return Number.isFinite(value);
  if (key === "color" || key === "outline") return /^#[0-9a-f]{6}$/i.test(value as string);
  const choices: readonly unknown[] | undefined = (TAP_INDICATOR_CHOICES as Record<string, readonly unknown[]>)[key];
  return !choices || choices.includes(value);
}

// keeps the saved values the renderer still accepts, the rest fall back to the defaults
export function readTapIndicators(): TapIndicators {
  const settings: Record<string, unknown> = { ...DEFAULT_TAP_INDICATORS };
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") {
      for (const key of Object.keys(DEFAULT_TAP_INDICATORS) as (keyof TapIndicators)[]) {
        const value = (saved as Record<string, unknown>)[key];
        if (accepts(key, value)) settings[key] = value;
      }
    }
  } catch {
    void 0;
  }
  return settings as unknown as TapIndicators;
}

export function saveTapIndicators(settings: TapIndicators): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    void 0;
  }
}
