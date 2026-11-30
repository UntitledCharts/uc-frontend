<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { page } from "$app/state";
  import { session } from "$lib/state/session.svelte";
  import {
    fetchNotifications,
    fullDate,
    levelPath,
    markNotificationsRead,
    relativeTime,
    renderNotification,
    type UserNotification,
  } from "$lib/data/index.js";
  import RichTextView from "./rich-text.svelte";
  import SeverityLabel from "./severity-label.svelte";
  import UnreadBadge from "./unread-badge.svelte";
  import { holdScroll } from "$lib/portal.js";
  import { RiNotification3Fill, RiNotification3Line } from "$lib/icons.js";

  // the newest notifications under the header bell, opening it marks the ones it shows read
  const RECENT = 8;
  const onNotifications = $derived(page.url.pathname.startsWith("/notifications"));

  let open = $state(false);
  let root = $state<HTMLDetailsElement>();
  let items = $state<UserNotification[]>([]);
  let loading = $state(false);
  let loaded = $state(false);

  async function loadRecent() {
    const key = session.sessionKey;
    if (!key || loading) return;
    loading = true;
    const result = await fetchNotifications(fetch, key, 0, RECENT, { kind: null, severity: null, unread: false });
    if (result) {
      items = result.data;
      loaded = true;
    }
    loading = false;
  }

  // what the open bell shows is read, rows kept from an earlier opening included
  $effect(() => {
    const shown = items;
    const key = session.sessionKey;
    if (!open || !key || !shown.length) return;
    markNotificationsRead(key, shown).then((res) => {
      if (res.ok && key === session.sessionKey) void session.refreshUnread();
    });
  });

  $effect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (root && !root.contains(e.target as Node)) open = false;
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") open = false;
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  });
</script>

{#snippet row(item: UserNotification, shown: ReturnType<typeof renderNotification>)}
  <div class="flex items-start gap-2.5 px-3 py-2.5">
    <span class={cn("mt-2 size-2 shrink-0 rounded-full", item.is_read ? "bg-transparent" : "bg-primary")} aria-hidden="true"></span>
    <div class="min-w-0 flex-1">
      <p class="text-sm leading-snug wrap-break-word"><RichTextView parts={shown.title} /></p>
      {#if shown.body}
        <p class="text-muted-foreground mt-0.5 line-clamp-2 text-xs wrap-break-word"><RichTextView parts={shown.body} /></p>
      {/if}
      <p class="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px]">
        <SeverityLabel severity={item.severity} />
        <span aria-hidden="true">·</span>
        <time datetime={item.created_at} title={fullDate(item.created_at)}>{relativeTime(item.created_at)}</time>
      </p>
    </div>
  </div>
{/snippet}

<!-- mobile has its own notifications tab in the bottom nav -->
<details bind:this={root} bind:open ontoggle={(e) => e.currentTarget.open && loadRecent()} class="dropdown dropdown-end hidden md:block">
  <summary
    aria-label={t("generic.notifications")}
    class={cn(
      "focus-visible:ring-ring/50 hover:bg-muted relative grid size-9 cursor-pointer list-none place-items-center rounded-full outline-none transition-colors select-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden",
      onNotifications || open ? "text-foreground" : "text-muted-foreground hover:text-foreground",
    )}
  >
    {#if onNotifications || open}
      <RiNotification3Fill class="size-5" />
    {:else}
      <RiNotification3Line class="size-5" />
    {/if}
    <UnreadBadge count={session.unread} class="ring-card absolute top-0.5 right-0.5 ring-2" />
  </summary>
  <!-- solid, since the header's own blur leaves nothing behind it to blur -->
  <div
    use:holdScroll
    class="bg-popover dropdown-content ring-foreground/10 z-50 mt-2 w-80 overflow-hidden rounded-xl shadow-lg ring-1"
  >
    <p class="px-3 py-2 text-sm font-semibold">{t("generic.notifications")}</p>
    <div class="bg-border h-px"></div>
    {#if loading && !loaded}
      <div class="flex items-center justify-center py-10">
        <span class="loading loading-spinner loading-sm text-muted-foreground"></span>
      </div>
    {:else if !items.length}
      <p class="text-muted-foreground px-3 py-10 text-center text-sm">{t("notifications.emptyTitle")}</p>
    {:else}
      <div class="divide-border max-h-96 divide-y overflow-y-auto overscroll-contain">
        {#each items as item (item.id)}
          {@const shown = renderNotification(item)}
          {#if shown.chartId}
            <a
              href={levelPath(shown.chartId)}
              onclick={() => (open = false)}
              class={cn("hover:bg-muted/60 block transition-colors", !item.is_read && "bg-primary/5")}
            >
              {@render row(item, shown)}
            </a>
          {:else}
            <div class={cn(!item.is_read && "bg-primary/5")}>{@render row(item, shown)}</div>
          {/if}
        {/each}
      </div>
    {/if}
    <div class="bg-border h-px"></div>
    <a
      href="/notifications"
      onclick={() => (open = false)}
      class="text-primary hover:bg-muted/60 block px-3 py-2.5 text-center text-sm font-medium transition-colors"
    >
      {t("notifications.viewAll")}
    </a>
  </div>
</details>
