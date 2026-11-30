import { i18n, t } from "$lib/i18n.svelte.js";

import type { LeaderboardType } from "./types.js";

const compactFormatters = new Map<string, Intl.NumberFormat>();

// 12.8K in English, 1.3万 in Japanese, etc.
export function compact(n: number): string {
  const locale = i18n.locale;
  let f = compactFormatters.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
    compactFormatters.set(locale, f);
  }
  return f.format(n);
}

export function grouped(n: number): string {
  return n.toLocaleString(i18n.locale);
}

export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return n === 1 ? singular : pluralForm;
}

const RELATIVE_DIVISIONS: { amount: number; unit: Intl.RelativeTimeFormatUnit }[] = [
  { amount: 60, unit: "second" },
  { amount: 60, unit: "minute" },
  { amount: 24, unit: "hour" },
  { amount: 7, unit: "day" },
  { amount: 4.34524, unit: "week" },
  { amount: 12, unit: "month" },
  { amount: Number.POSITIVE_INFINITY, unit: "year" },
];
const formatters = new Map<string, Intl.RelativeTimeFormat>();
function rtf(): Intl.RelativeTimeFormat {
  const locale = i18n.locale;
  let f = formatters.get(locale);
  if (!f) {
    f = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    formatters.set(locale, f);
  }
  return f;
}

// a public chart dates from when it first went public; an unlisted or private one from its upload
export function chartDate(chart: { status: string; published_at: string; created_at: string }): string {
  return chart.status === "PUBLIC" ? chart.published_at : chart.created_at;
}

export function fullDate(input: string | number): string {
  return new Date(input).toLocaleString(i18n.locale, { dateStyle: "long", timeStyle: "short" });
}

export function relativeTime(input: string | number, now: number = Date.now()): string {
  const then = typeof input === "number" ? input : Date.parse(input);
  if (Number.isNaN(then)) return "";
  let duration = (then - now) / 1000;
  for (const division of RELATIVE_DIVISIONS) {
    if (Math.abs(duration) < division.amount) {
      return rtf().format(Math.round(duration), division.unit);
    }
    duration /= division.amount;
  }
  return "";
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const GRADIENTS = [
  "from-fuchsia-600 via-purple-700 to-indigo-900",
  "from-rose-500 via-red-700 to-slate-900",
  "from-cyan-500 via-blue-700 to-indigo-950",
  "from-emerald-500 via-teal-700 to-slate-900",
  "from-amber-500 via-orange-700 to-rose-950",
  "from-violet-500 via-purple-800 to-slate-950",
  "from-sky-500 via-indigo-700 to-purple-950",
  "from-pink-500 via-fuchsia-700 to-indigo-950",
  "from-lime-500 via-emerald-700 to-cyan-950",
  "from-indigo-500 via-blue-700 to-slate-900",
  "from-red-500 via-rose-700 to-purple-950",
  "from-teal-400 via-cyan-700 to-blue-950",
];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function coverGradient(id: string): string {
  return GRADIENTS[hashString(id) % GRADIENTS.length];
}

export function bannerGradient(id: string): string {
  return GRADIENTS[(hashString(id) + 5) % GRADIENTS.length];
}

function lbMeta(type: LeaderboardType) {
  return {
    get label() {
      return t(`leaderboard.${type}`);
    },
    get short() {
      return t(`leaderboard.${type}`);
    },
  };
}

export const leaderboardMeta: Record<LeaderboardType, { label: string; short: string }> = {
  arcade_score_speed: lbMeta("arcade_score_speed"),
  arcade_score_no_speed: lbMeta("arcade_score_no_speed"),
  accuracy_score: lbMeta("accuracy_score"),
  rank_match: lbMeta("rank_match"),
  least_combo_breaks: lbMeta("least_combo_breaks"),
  least_misses: lbMeta("least_misses"),
  perfect: lbMeta("perfect"),
};

export const gradeMeta: Record<string, { label: string; class: string }> = {
  allPerfect: {
    label: "AP",
    class: "border-amber-400/40 bg-amber-400/15 text-amber-600 dark:text-amber-300",
  },
  fullPerfect: {
    label: "FP",
    class: "border-amber-400/40 bg-amber-400/15 text-amber-600 dark:text-amber-300",
  },
  fullCombo: {
    label: "FC",
    class: "border-emerald-400/40 bg-emerald-400/15 text-emerald-600 dark:text-emerald-300",
  },
  pass: {
    label: "Pass",
    class: "border-sky-400/30 bg-sky-400/12 text-sky-600 dark:text-sky-300",
  },
  clear: {
    label: "Clear",
    class: "border-sky-400/30 bg-sky-400/12 text-sky-600 dark:text-sky-300",
  },
};

export function gradeBadge(grade: string) {
  return (
    gradeMeta[grade] ?? {
      label: grade,
      class: "border-border bg-muted text-muted-foreground",
    }
  );
}

export type ParsedMeta = { bpm?: number; notes?: number; combo?: number };

export function parseDescriptionMeta(description: string | null): ParsedMeta {
  if (!description) return {};
  const grab = (re: RegExp) => {
    const m = description.match(re);
    if (!m) return undefined;
    const n = Number(m[1].replace(/[, ]/g, ""));
    return Number.isFinite(n) ? n : undefined;
  };
  return {
    bpm: grab(/bpm[:\s]*([\d.,]+)/i),
    notes: grab(/(?:note count|notes?)[:\s]*([\d,]+)/i),
    combo: grab(/combo(?:\s*count)?[:\s]*([\d,]+)/i),
  };
}

export function formatAccuracy(value: number): string {
  const pct = value > 1000 ? value / 10000 : value <= 1 ? value * 100 : value;
  return `${parseFloat(pct.toFixed(2))}%`;
}
