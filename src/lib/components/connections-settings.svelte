<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { page } from "$app/state";
  import Button from "./button.svelte";
  import { session } from "$lib/state/session.svelte";
  import {
    connectionFailure,
    fetchConnections,
    fullDate,
    PROVIDER_NAMES,
    relativeTime,
    startConnection,
    unlinkProvider,
    type ConnectionInfo,
    type Provider,
  } from "$lib/data/index.js";
  import { RiDiscordFill, RiGoogleFill, RiLinkM, RiLinkUnlink } from "$lib/icons.js";

  // the enabled providers and whether each is linked, a turned off one doesn't show even when linked
  const ICONS = { discord: RiDiscordFill, google: RiGoogleFill };
  const enabled = $derived((page.data.providers ?? []) as Provider[]);

  let linked = $state<ConnectionInfo[] | null>(null);
  let failed = $state(false);
  let error = $state<string | null>(null);
  let busy = $state<Provider | null>(null);
  let loadedKey = "";

  async function load(key: string) {
    failed = false;
    const list = await fetchConnections(fetch, key);
    if (key !== session.sessionKey) return;
    linked = list;
    failed = !list;
  }

  // the session key isn't reactive, the account is, and another account starts from nothing
  const accountId = $derived(session.user?.sonolus_id ?? null);
  $effect(() => {
    void accountId;
    const key = session.sessionKey;
    if (!enabled.length || !key || key === loadedKey) return;
    loadedKey = key;
    linked = null;
    failed = false;
    error = null;
    load(key);
  });

  async function link(provider: Provider) {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = provider;
    error = null;
    const failure = await startConnection({ provider, mode: "link", next: "/dashboard/settings?tab=connections" }, key);
    if (!failure) return;
    busy = null;
    error = connectionFailure(failure, provider);
  }

  async function unlink(provider: Provider) {
    const key = session.sessionKey;
    if (!key || busy) return;
    busy = provider;
    error = null;
    const res = await unlinkProvider(key, provider);
    if (res.ok) await load(key);
    else error = connectionFailure(res, provider);
    busy = null;
  }
</script>

{#if enabled.length}
  <section class="space-y-4 p-6">
    <div class="space-y-1">
      <h2 class="text-base font-semibold">{t("settings.connections")}</h2>
      <p class="text-muted-foreground text-sm">{t("settings.connectionsHint")}</p>
    </div>

    {#if error}
      <p class="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-300">{error}</p>
    {/if}

    {#if linked === null && failed}
      <div class="text-muted-foreground flex flex-col items-center gap-3 py-6 text-center text-sm">
        <p>{t("generic.error")}</p>
        <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={() => session.sessionKey && load(session.sessionKey)}>
          {t("generic.tryAgain")}
        </Button>
      </div>
    {:else if linked === null}
      <div class="grid place-items-center py-6">
        <span class="loading loading-spinner loading-md text-primary"></span>
      </div>
    {:else}
      <ul class="space-y-2">
        {#each enabled as provider (provider)}
          {@const Icon = ICONS[provider]}
          {@const connection = linked.find((c) => c.provider === provider)}
          <li class="ring-border/70 flex items-center gap-3 rounded-xl border p-3 ring-1">
            <Icon class="size-6 shrink-0" />
            <div class="min-w-0 flex-1">
              <p class="font-semibold">{PROVIDER_NAMES[provider]}</p>
              {#if connection}
                <p class="text-muted-foreground truncate text-xs">
                  {#if connection.display_name}<span class="text-foreground font-medium">{connection.display_name}</span> · {/if}
                  <span title={fullDate(connection.linked_at)}>{t("settings.linkedAt", [relativeTime(connection.linked_at)])}</span>
                </p>
              {:else}
                <p class="text-muted-foreground text-xs">{t("settings.notLinked")}</p>
              {/if}
            </div>
            {#if connection}
              <Button type="button" size="sm" variant="outline" disabled={busy !== null} class="shrink-0 rounded-full" onclick={() => unlink(provider)}>
                <RiLinkUnlink class="size-4" />
                {t("settings.unlink")}
              </Button>
            {:else}
              <Button type="button" size="sm" disabled={busy !== null} class="shrink-0 rounded-full" onclick={() => link(provider)}>
                <RiLinkM class="size-4" />
                {t("settings.link")}
              </Button>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}
