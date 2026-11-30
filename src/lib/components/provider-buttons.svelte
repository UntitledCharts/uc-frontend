<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { page } from "$app/state";
  import { cn } from "$lib/utils.js";
  import Button from "./button.svelte";
  import { connectionFailure, PROVIDER_NAMES, safePath, startConnection, type Provider } from "$lib/data/index.js";
  import { RiDiscordFill, RiGoogleFill } from "$lib/icons.js";

  // logging in with discord or google, which only works for accounts that linked it first
  let { onstart, class: className }: { onstart?: () => void; class?: string } = $props();

  const ICONS = { discord: RiDiscordFill, google: RiGoogleFill };
  const providers = $derived((page.data.providers ?? []) as Provider[]);

  // the login page passes on where it came from, anywhere else comes back to itself
  const next = $derived(
    page.url.pathname === "/login"
      ? safePath(page.url.searchParams.get("next"), "/dashboard")
      : `${page.url.pathname}${page.url.search}${page.url.hash}`,
  );

  let busy = $state(false);
  let error = $state<string | null>(null);

  async function start(provider: Provider) {
    if (busy) return;
    busy = true;
    error = null;
    const failure = await startConnection({ provider, mode: "sign_in", next }, null);
    if (!failure) {
      onstart?.();
      return;
    }
    busy = false;
    error = connectionFailure(failure, provider);
  }
</script>

{#if providers.length}
  <!-- set apart from the sonolus login above -->
  <div class={cn("space-y-3", className)}>
    <div class="text-muted-foreground flex items-center gap-3 text-xs" role="separator">
      <span class="bg-border h-px flex-1"></span>
      {t("login.or")}
      <span class="bg-border h-px flex-1"></span>
    </div>
    <div class="space-y-2">
      {#each providers as provider (provider)}
        {@const Icon = ICONS[provider]}
        <Button type="button" variant="outline" disabled={busy} class="h-11 w-full rounded-full" onclick={() => start(provider)}>
          <Icon class="size-4" />
          {t("login.logInWith", [PROVIDER_NAMES[provider]])}
        </Button>
      {/each}
    </div>
    {#if error}<p role="alert" class="text-sm text-rose-500">{error}</p>{/if}
  </div>
{/if}
