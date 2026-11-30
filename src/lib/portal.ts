// Moves an element to the end of <body> while it's mounted, so menus aren't clipped or covered by
// the boxes they're opened from (overflow, stacking contexts, backdrop filters). Inside a modal dialog
// it goes to the end of the dialog instead: the page under one can't be seen or clicked.
export function portal(node: HTMLElement) {
  (node.parentElement?.closest("dialog") ?? document.body).appendChild(node);
  return {
    destroy() {
      node.remove();
    },
  };
}

// maxHeight is what the list may grow to on its side, less than asked for on a short screen
export type Anchor = { top: number; left: number; width: number; up: boolean; maxHeight: number };

// where a list opened from `trigger` goes: under it, or above it when it would run off the bottom
// (or above first when `preferUp` and it fits), at least `minWidth` wide and kept inside the screen
export function anchorTo(trigger: HTMLElement, minWidth: number, maxHeight: number, preferUp = false): Anchor {
  const r = trigger.getBoundingClientRect();
  const width = Math.min(Math.max(r.width, minWidth), window.innerWidth - 16);
  const below = window.innerHeight - r.bottom;
  const up = preferUp ? r.top >= maxHeight || r.top > below : below < maxHeight + 8 && r.top > below;
  const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
  const room = Math.max(0, (up ? r.top : below) - 12);
  return { top: up ? r.top - 4 : r.bottom + 4, left, width, up, maxHeight: Math.min(maxHeight, room) };
}

// a list moved to the end of <body> is out of the tab order: focus goes into it as it opens, the arrows
// move it, and Escape or Tab close the list and hand focus back to the trigger
export function menuFocus(node: HTMLElement, options: { trigger: () => HTMLElement | undefined; close: () => void }) {
  const items = () => [...node.querySelectorAll<HTMLElement>('[role="option"]')];
  // only the list scrolls to the focused option, the page under it stays put
  const reveal = (item: HTMLElement | undefined) => {
    if (!item) return;
    item.focus({ preventScroll: true });
    const list = node.getBoundingClientRect();
    const box = item.getBoundingClientRect();
    if (box.top < list.top) node.scrollTop -= list.top - box.top;
    else if (box.bottom > list.bottom) node.scrollTop += box.bottom - list.bottom;
  };
  reveal(node.querySelector<HTMLElement>('[aria-selected="true"]') ?? items()[0]);
  const onKey = (e: KeyboardEvent) => {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step) {
      e.preventDefault();
      reveal(list[(index + step + list.length) % list.length]);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      reveal(list[e.key === "Home" ? 0 : list.length - 1]);
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      options.close();
      options.trigger()?.focus();
    }
  };
  node.addEventListener("keydown", onKey);
  return {
    destroy() {
      node.removeEventListener("keydown", onKey);
    },
  };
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
