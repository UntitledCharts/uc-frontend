<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { page } from "$app/state";
  import SiteHeader from "$lib/components/site-header.svelte";
  import SiteFooter from "$lib/components/site-footer.svelte";
  import LoginPanel from "$lib/components/login-panel.svelte";
  import { session } from "$lib/state/session.svelte";
  import { STAFF_USER_PERMISSIONS } from "$lib/data/index.js";
  import {
    RiCheckLine,
    RiFileList3Line,
    RiFlagLine,
    RiMusic2Line,
    RiShieldCheckLine,
    RiShieldUserLine,
    RiAwardLine,
    RiStackLine,
    RiTeamLine,
  } from "$lib/icons.js";

  let { children } = $props();

  // each tab only shows with a permission that does something there
  const tabs = $derived(
    [
      { href: "/staff/queue", key: "staff.reviewQueue", icon: RiCheckLine, show: session.can("chart.review") },
      { href: "/staff/reports", key: "staff.reports", icon: RiFlagLine, show: session.can("report.manage") },
      { href: "/staff/spotlight", key: "generic.spotlight", icon: RiAwardLine, show: session.can("chart.tier") },
      { href: "/staff/charts", key: "generic.charts", icon: RiMusic2Line, show: true },
      { href: "/staff/resources", key: "staff.officialResources", icon: RiStackLine, show: session.can("resources.official") },
      { href: "/staff/users", key: "generic.users", icon: RiTeamLine, show: STAFF_USER_PERMISSIONS.some(session.can) },
      { href: "/staff/elevated", key: "staff.elevated", icon: RiShieldUserLine, show: session.can("staff.manage") },
      { href: "/staff/log", key: "staff.log", icon: RiFileList3Line, show: session.can("staff.log") },
    ].filter((tab) => tab.show),
  );
  const active = (href: string) => page.url.pathname.startsWith(href);
</script>

<SiteHeader />

{#if session.loading}
  <main class="mx-auto flex min-h-[50vh] max-w-5xl items-center justify-center px-4 py-20">
    <span class="loading loading-spinner text-muted-foreground size-8"></span>
  </main>
{:else if session.isStaff}
  <main class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
    <header class="space-y-4">
      <h1 class="font-heading inline-flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
        <RiShieldCheckLine class="size-7 text-amber-500" />
        {t("staff.dashboard")}
      </h1>
      <nav aria-label={t("staff.dashboard")} class="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {#each tabs as tab (tab.href)}
          <a
            href={tab.href}
            aria-current={active(tab.href) ? "page" : undefined}
            class={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
              active(tab.href)
                ? "bg-primary text-primary-foreground border-transparent"
                : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
            )}
          >
            <tab.icon class="size-4" />
            {t(tab.key)}
          </a>
        {/each}
      </nav>
    </header>
    {@render children()}
  </main>
{:else}
  <LoginPanel />
{/if}

<SiteFooter />
