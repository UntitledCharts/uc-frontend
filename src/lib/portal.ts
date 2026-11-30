// Moves an element to the end of <body> while it's mounted, so menus aren't clipped or covered by
// the boxes they're opened from (overflow, stacking contexts, backdrop filters).
export function portal(node: HTMLElement) {
  document.body.appendChild(node);
  return {
    destroy() {
      node.remove();
    },
  };
}

export type Anchor = { top: number; left: number; width: number; up: boolean };

// where a list opened from `trigger` goes: under it, or above it when it would run off the bottom
// (or above first when `preferUp` and it fits), at least `minWidth` wide and kept inside the screen
export function anchorTo(trigger: HTMLElement, minWidth: number, maxHeight: number, preferUp = false): Anchor {
  const r = trigger.getBoundingClientRect();
  const width = Math.min(Math.max(r.width, minWidth), window.innerWidth - 16);
  const below = window.innerHeight - r.bottom;
  const up = preferUp ? r.top >= maxHeight || r.top > below : below < maxHeight + 8 && r.top > below;
  const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
  return { top: up ? r.top - 4 : r.bottom + 4, left, width, up };
}

// keeps the page from scrolling under a floating list: the wheel only scrolls something inside it that
// still has room to go that way
export function holdScroll(node: HTMLElement) {
  const onWheel = (e: WheelEvent) => {
    for (let el = e.target as HTMLElement | null; el; el = el === node ? null : el.parentElement) {
      const scrollable = el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY !== "visible";
      const room = e.deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      if (scrollable && room) return;
    }
    e.preventDefault();
  };
  node.addEventListener("wheel", onWheel, { passive: false });
  return {
    destroy() {
      node.removeEventListener("wheel", onWheel);
    },
  };
}

// closes a floating list on a click outside it and its trigger, on Escape, and on scrolling or
// resizing anything but the list itself; returns the cleanup
export function dismissible(inside: () => (Node | undefined)[], close: () => void): () => void {
  const within = (target: EventTarget | null) => inside().some((node) => node?.contains(target as Node));
  const onDown = (e: PointerEvent) => {
    if (!within(e.target)) close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  };
  const onScroll = (e: Event) => {
    if (!within(e.target)) close();
  };
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("keydown", onKey);
  document.addEventListener("scroll", onScroll, true);
  window.addEventListener("resize", close);
  return () => {
    document.removeEventListener("pointerdown", onDown, true);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("resize", close);
  };
}
