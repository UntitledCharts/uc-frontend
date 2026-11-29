<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { page } from "$app/state";
  import { cn } from "$lib/utils.js";
  import { session } from "$lib/state/session.svelte";
  import {
    RiHome5Line,
    RiHome5Fill,
    RiCompass3Line,
    RiCompass3Fill,
    RiUpload2Line,
    RiDashboardLine,
    RiDashboardFill,
    RiNotification3Line,
    RiNotification3Fill,
    RiShieldCheckLine,
  } from "$lib/icons.js";

  const path = $derived(page.url.pathname);
  const isHome = $derived(path === "/");
  const isBrowse = $derived(path.startsWith("/browse"));
  const isDashboard = $derived(path === "/dashboard");
  const isNotifications = $derived(path.startsWith("/dashboard/notifications"));
  const isStaff = $derived(path.startsWith("/staff"));

  const tab = "flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors";
</script>

<nav
  aria-label={t("nav.primary")}
  class="bg-card/90 supports-backdrop-filter:bg-card/75 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
>
  <div class={cn("mx-auto grid h-16", session.isStaff ? "max-w-lg grid-cols-6" : session.isLoggedIn ? "max-w-md grid-cols-5" : "max-w-md grid-cols-2")}>
    <a href="/" aria-current={isHome ? "page" : undefined} class={cn(tab, isHome ? "text-primary" : "text-muted-foreground")}>
      {#if isHome}<RiHome5Fill class="size-6" />{:else}<RiHome5Line class="size-6" />{/if}
      {t("generic.home")}
    </a>

    <a href="/browse" aria-current={isBrowse ? "page" : undefined} class={cn(tab, isBrowse ? "text-primary" : "text-muted-foreground")}>
      {#if isBrowse}<RiCompass3Fill class="size-6" />{:else}<RiCompass3Line class="size-6" />{/if}
      {t("generic.browse")}
    </a>

    <!-- upload, dashboard and notifications need an account; signed-out visitors log in from the header -->
    {#if session.isLoggedIn}
      <a href="/dashboard/upload" aria-label={t("generic.upload")} class="flex flex-col items-center justify-center">
        <span
          class="bg-primary text-primary-foreground! -mt-5 grid size-13 place-items-center rounded-full shadow-lg shadow-primary/30 ring-4 ring-background transition-transform active:scale-95"
        >
          <RiUpload2Line class="size-6" />
        </span>
        <span class="text-muted-foreground -mt-0.5 text-[10px] font-medium">{t("generic.upload")}</span>
      </a>

      <a href="/dashboard" aria-current={isDashboard ? "page" : undefined} class={cn(tab, isDashboard ? "text-primary" : "text-muted-foreground")}>
        {#if isDashboard}<RiDashboardFill class="size-6" />{:else}<RiDashboardLine class="size-6" />{/if}
        {t("generic.dashboard")}
      </a>

      <a
        href="/dashboard/notifications"
        aria-current={isNotifications ? "page" : undefined}
        class={cn(tab, isNotifications ? "text-primary" : "text-muted-foreground")}
      >
        {#if isNotifications}<RiNotification3Fill class="size-6" />{:else}<RiNotification3Line class="size-6" />{/if}
        {t("generic.notifications")}
      </a>
    {/if}

    {#if session.isStaff}
      <a href="/staff" aria-current={isStaff ? "page" : undefined} class={cn(tab, isStaff ? "text-primary" : "text-muted-foreground")}>
        <RiShieldCheckLine class="size-6" />
        {t("nav.staff")}
      </a>
    {/if}
  </div>
</nav>
