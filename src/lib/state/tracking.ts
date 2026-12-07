import { browser } from "$app/environment";
import { untrack } from "svelte";
import { reportActivity, type ActivityEvent, type HistorySearch } from "$lib/data/index.js";
import { addChart, addSearch } from "./browse-history.js";
import { session, storedSessionKey } from "./session.svelte";

// What the site learns interests from. A signed-in visitor's activity goes out in batches every half a
// minute and whenever the page is hidden; a logged-out browser only keeps a history for its next login.
// The api decides what counts (how long is long enough, which tags are official).
const FLUSH_MS = 30_000;
const BATCH = 50;

let queue: ActivityEvent[] = [];
// the session the queue was gathered under; once another one is stored (another tab logged in) it's dropped
let queueKey: string | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

// the session this tab's pages belong to: the one it signed in with, or the stored one while that loads
const viewKey = (): string | null => untrack(() => (session.loading ? storedSessionKey() : session.sessionKey));

function flush(keepalive = false): void {
  if (timer) clearTimeout(timer);
  timer = null;
  const key = storedSessionKey();
  if (key && key === queueKey) while (queue.length) void reportActivity(key, queue.splice(0, BATCH), keepalive);
  queue = [];
}

// timed events of one chart add up until they're sent, so a song played in parts counts as one listen
function queueEvent(event: ActivityEvent): void {
  const key = browser ? viewKey() : null;
  if (!key || key !== storedSessionKey()) return;
  if (key !== queueKey) {
    queue = [];
    queueKey = key;
  }
  const same =
    event.type === "preview" || event.type === "dwell"
      ? queue.find((e) => e.type === event.type && "chart_id" in e && e.chart_id === event.chart_id)
      : undefined;
  if (same && "seconds" in same && "seconds" in event) same.seconds += event.seconds;
  else queue.push(event);
  timer ??= setTimeout(() => flush(), FLUSH_MS);
}

const watches = new Set<Stopwatch>();

// time spent on a chart page or listening to a chart, counted only while it runs; time on a page stops
// while the tab is hidden, listening goes on
export class Stopwatch {
  private since: number | null = null;
  // time counted under one session isn't handed to the next one
  private key: string | null = null;
  private hiddenWhileRunning = false;

  constructor(
    private readonly type: "preview" | "dwell",
    readonly chartId: string,
  ) {
    watches.add(this);
    // a page opened in a background tab starts counting once it's shown
    if (type === "dwell" && document.visibilityState === "hidden") this.hiddenWhileRunning = true;
  }

  start(): void {
    if (this.since !== null) return;
    this.since = performance.now();
    this.key = viewKey();
  }

  stop(): void {
    if (this.since === null) return;
    const seconds = (performance.now() - this.since) / 1000;
    this.since = null;
    if (viewKey() === this.key) queueEvent({ type: this.type, chart_id: this.chartId, seconds });
  }

  end(): void {
    this.stop();
    watches.delete(this);
  }

  hide(): void {
    if (this.since === null) return;
    this.stop();
    if (this.type === "dwell") this.hiddenWhileRunning = true;
    else this.start();
  }

  show(): void {
    if (!this.hiddenWhileRunning) return;
    this.hiddenWhileRunning = false;
    this.start();
  }
}

if (browser) {
  const hidden = () => {
    for (const watch of watches) watch.hide();
    flush(true);
  };
  addEventListener("pagehide", hidden);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hidden();
    else for (const watch of watches) watch.show();
  });
}

export function chartOpened(chartId: string): void {
  if (browser && !storedSessionKey()) addChart(chartId);
}

export function openedInSonolus(chartId: string): void {
  queueEvent({ type: "open_in_sonolus", chart_id: chartId });
}

export function tagPicked(tag: string): void {
  queueEvent({ type: "tag_click", tag });
}

export function searched(search: HistorySearch): void {
  if (browser && !storedSessionKey() && Object.keys(search).length) addSearch(search);
}
