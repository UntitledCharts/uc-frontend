<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import Button from "./button.svelte";
  import CoverArt from "./cover-art.svelte";
  import Sheet from "./sheet.svelte";
  import UnreadBadge from "./unread-badge.svelte";
  import NotificationBell from "./notification-bell.svelte";
  import { holdScroll } from "$lib/portal.js";
  import { page } from "$app/state";
  import { session } from "$lib/state/session.svelte";
  import { loginPath, userPath } from "$lib/data/index.js";
  import {
    RiDashboardLine,
    RiLoginBoxLine,
    RiNotification3Line,
    RiSettings3Line,
    RiLogoutBoxRLine,
    RiArrowDownSLine,
    RiUser3Line,
    RiShieldCheckLine,
  } from "$lib/icons.js";

  const user = $derived(session.user);

  const menuItems = $derived([
    ...(user ? [{ label: t("nav.myProfile"), href: userPath(user.handle), icon: RiUser3Line }] : []),
    { label: t("generic.dashboard"), href: "/dashboard", icon: RiDashboardLine },
    { label: t("generic.notifications"), href: "/notifications", icon: RiNotification3Line, unread: session.unread },
    { label: t("generic.settings"), href: "/dashboard/settings", icon: RiSettings3Line },
    ...(session.isStaff ? [{ label: t("nav.staffDashboard"), href: "/staff", icon: RiShieldCheckLine }] : []),
  ]);

  let open = $state(false);
  let sheetOpen = $state(false);
  let root = $state<HTMLDetailsElement>();

  function close() {
    open = false;
    sheetOpen = false;
  }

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

{#snippet menuList()}
  {#each menuItems as item (item.href)}
    {@const Icon = item.icon}
    <li>
      <a href={item.href} onclick={close} class="gap-2.5">
        <Icon class="size-4 shrink-0" />
        {item.label}
        <UnreadBadge count={item.unread ?? 0} class="ml-auto" />
      </a>
    </li>
  {/each}
  <li><hr class="border-border/60 my-1" /></li>
  <li>
    <button
      type="button"
      onclick={() => {
        session.logout();
        close();
      }}
      class="gap-2.5 text-rose-500 dark:text-rose-400"
    >
      <RiLogoutBoxRLine class="size-4 shrink-0" />
      {t("nav.logout")}
    </button>
  </li>
{/snippet}

{#if session.loading}
  <div class="bg-muted size-8 animate-pulse rounded-full md:size-9"></div>
{:else if session.isLoggedIn && user}
  <!-- another account gets its own bell, not the last one's list -->
  {#key user.sonolus_id}
    <NotificationBell />
  {/key}
  <details bind:this={root} bind:open class="dropdown dropdown-end hidden md:block">
    <summary
      aria-label={t("nav.profileMenu")}
      class={cn(
        "focus-visible:ring-ring/50 relative flex h-9 cursor-pointer list-none items-center gap-2 overflow-hidden rounded-full border pr-2.5 pl-1 outline-none transition-colors select-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden",
        !user.banner && "hover:bg-accent/60",
      )}
      style={user.banner
        ? `background-image:url(${user.banner});background-size:cover;background-position:center`
        : undefined}
    >
      {#if user.banner}
        <span class="pointer-events-none absolute inset-0 bg-black/45"></span>
      {/if}
      <span class="relative z-10 shrink-0">
        <CoverArt id={user.username} title={user.username} src={user.avatar} rounded="rounded-full" class="size-7" />
      </span>
      <span
        class={cn(
          "relative z-10 hidden text-sm font-semibold lg:inline",
          user.banner && "text-white drop-shadow",
        )}>{user.username}</span
      >
      <RiArrowDownSLine
        class={cn(
          "relative z-10 size-4 transition-transform",
          open && "rotate-180",
          user.banner ? "text-white/80" : "text-muted-foreground",
        )}
      />
    </summary>
    <ul
      use:holdScroll
      class="bg-popover dropdown-content menu ring-foreground/10 z-50 mt-2 w-60 rounded-xl p-1.5 shadow-lg ring-1"
    >
      <li>
        <a href={`/users/${user.handle}`} onclick={close} class="!py-2">
          <CoverArt
            id={user.username}
            title={user.username}
            src={user.avatar}
            rounded="rounded-full"
            class="size-9 shrink-0"
          />
          <div class="min-w-0">
            <p class="text-foreground truncate text-sm font-semibold">{user.username}</p>
            <p class="text-muted-foreground text-xs">{t("generic.viewProfile")}</p>
          </div>
        </a>
      </li>
      {@render menuList()}
    </ul>
  </details>

  <button
    type="button"
    onclick={() => (sheetOpen = true)}
    aria-label={t("nav.openProfileMenu")}
    class="flex items-center md:hidden"
  >
    <CoverArt
      id={user.username}
      title={user.username}
      src={user.avatar}
      rounded="rounded-full"
      class="size-8"
    />
  </button>
  <Sheet bind:open={sheetOpen}>
    <a
      href={`/users/${user.handle}`}
      onclick={close}
      class="hover:bg-muted/60 mx-2 mt-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors"
    >
      <CoverArt
        id={user.username}
        title={user.username}
        src={user.avatar}
        rounded="rounded-full"
        class="size-11 shrink-0"
      />
      <div class="min-w-0">
        <p class="font-semibold">{user.username}</p>
        <p class="text-muted-foreground text-sm">{t("generic.viewProfile")}</p>
      </div>
    </a>
    <ul class="menu w-full gap-0.5 px-2 pb-[calc(1rem+env(safe-area-inset-bottom))] text-base">
      {@render menuList()}
    </ul>
  </Sheet>
{:else}
  <Button size="sm" class="rounded-full" href={loginPath(page.url)}>
    <RiLoginBoxLine class="size-4" />
    {t("generic.logIn")}
  </Button>
{/if}
