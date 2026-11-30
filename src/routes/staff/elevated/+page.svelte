<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import Seo from "$lib/components/seo.svelte";
  import AccountBadges from "$lib/components/account-badges.svelte";
  import StaffSection from "$lib/components/staff-section.svelte";
  import { session } from "$lib/state/session.svelte";
  import { fetchElevatedAccounts, profileUrl, staffUserPath, type ElevatedAccount } from "$lib/data/index.js";
  import { RiArrowRightSLine, RiShieldUserLine } from "$lib/icons.js";

  // every account with a staff permission or role, needs staff.manage
  let accounts = $state<ElevatedAccount[]>([]);
  let loading = $state(true);
  let failed = $state(false);

  async function load() {
    const key = session.sessionKey;
    if (!key) return;
    loading = true;
    const list = await fetchElevatedAccounts(fetch, key);
    failed = !list;
    accounts = list ?? [];
    loading = false;
  }

  $effect(() => {
    if (session.can("staff.manage")) load();
  });

  // roles first, then the single permissions
  const ordered = (permissions: string[]) =>
    [...permissions].sort((a, b) => Number(!a.startsWith("role.")) - Number(!b.startsWith("role.")) || a.localeCompare(b));
</script>

<Seo title={t("staff.elevated")} metaTitle="Elevated users" />

{#if session.can("staff.manage")}
  <StaffSection
    title={t("staff.elevated")}
    icon={RiShieldUserLine}
    hint={t("staff.elevatedHint")}
    list={{ loading, failed, empty: !accounts.length, emptyText: t("staff.noElevated"), retry: load }}
  >
    <ul class="grid gap-2.5 md:grid-cols-2">
      {#each accounts as item (item.account.sonolus_id)}
        <li class="min-w-0">
          <a
            href={staffUserPath(item.account.sonolus_id)}
            class="bg-card hover:bg-muted/50 group flex h-full items-start gap-3 rounded-2xl border p-3 transition-colors"
          >
            <img src={profileUrl(item.account)} alt="" class="size-11 shrink-0 rounded-full object-cover" />
            <div class="min-w-0 flex-1 space-y-1.5">
              <div class="flex min-w-0 items-center gap-1.5">
                <span class="truncate font-semibold">{item.account.sonolus_username}</span>
                <AccountBadges badges={item.account.badges} class="size-4" />
                <span class="text-muted-foreground shrink-0 text-xs tabular-nums">#{item.account.sonolus_handle}</span>
              </div>
              <div class="flex flex-wrap gap-1">
                {#each ordered(item.permissions) as permission (permission)}
                  <code
                    class={cn(
                      "rounded-md px-1.5 py-0.5 font-mono text-[11px]",
                      permission.startsWith("role.") ? "bg-primary/10 text-primary font-semibold" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {permission}
                  </code>
                {/each}
              </div>
            </div>
            <RiArrowRightSLine class="text-muted-foreground mt-3 size-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </a>
        </li>
      {/each}
    </ul>
  </StaffSection>
{/if}
