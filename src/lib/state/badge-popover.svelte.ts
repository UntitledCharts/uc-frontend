import type { AccountBadge } from "$lib/data/types.js";

// one badge card for the whole site, opened by clicking a badge and placed under it
class BadgePopover {
  badge = $state<AccountBadge | null>(null);
  anchor = $state<DOMRect | null>(null);
  trigger: HTMLElement | null = null;

  toggle(badge: AccountBadge, el: HTMLElement) {
    if (this.trigger === el && this.badge) return this.close();
    this.badge = badge;
    this.anchor = el.getBoundingClientRect();
    this.trigger = el;
  }

  close() {
    this.badge = null;
    this.anchor = null;
    this.trigger = null;
  }
}

export const badgePopover = new BadgePopover();
