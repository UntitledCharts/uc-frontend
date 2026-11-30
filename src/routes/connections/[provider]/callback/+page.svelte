<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { goto } from "$app/navigation";
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import SiteHeader from "$lib/components/site-header.svelte";
  import SiteFooter from "$lib/components/site-footer.svelte";
  import { session } from "$lib/state/session.svelte";
  import {
    connectionFailure,
    finishLink,
    finishSignIn,
    PROVIDER_NAMES,
    startConnection,
    takeIntent,
    type ConnectionIntent,
  } from "$lib/data/index.js";

  // finishes a discord or google login or link, then goes back to where it started
  let { data } = $props();

  const SETTINGS = "/dashboard/settings?tab=connections";
  const name = $derived(PROVIDER_NAMES[data.provider]);

  let intent = $state<ConnectionIntent | null>(null);
  let error = $state<string | null>(null);
  let retrying = $state(false);
  let started = false;

  async function finish(): Promise<string | null> {
    // without a remembered intent, a signed in visitor was linking
    const key = session.sessionKey;
    const found: ConnectionIntent = takeIntent(data.provider) ?? {
      provider: data.provider,
      mode: key ? "link" : "sign_in",
      next: key ? SETTINGS : "/",
    };
    intent = found;
    if (data.cancelled || !data.code || !data.state) return t("connections.cancelled", [name]);
    if (found.mode === "link") {
      if (!key) return t("connections.needsLogin");
      const res = await finishLink(key, data.provider, data.code, data.state);
      if (!res.ok) return connectionFailure(res, data.provider);
    } else {
      const res = await finishSignIn(data.provider, data.code, data.state);
      if (!res.ok) return connectionFailure(res, data.provider);
      await session.signIn(res.value.session, Date.parse(res.value.expires_at));
      // the session is stored, but unless its account loaded the next page shows signed out, or still
      // shows an account signed in before
      if (!session.isLoggedIn || session.sessionKey !== res.value.session) return t("generic.error");
    }
    goto(found.next, { replaceState: true });
    return null;
  }

  // linking needs the stored session loaded first
  $effect(() => {
    if (session.loading || started) return;
    started = true;
    finish().then((failure) => (error = failure));
  });

  async function retry() {
    if (!intent || retrying) return;
    retrying = true;
    const failure = await startConnection(intent, session.sessionKey);
    if (!failure) return;
    retrying = false;
    error = connectionFailure(failure, data.provider);
  }

  const back = $derived(intent?.mode === "link" ? SETTINGS : (intent?.next ?? "/"));
</script>

<Seo title={t("settings.connections")} metaTitle="Connections" />

<SiteHeader />

<main class="mx-auto flex min-h-[55vh] max-w-sm flex-col items-center justify-center px-4 py-20">
  <div class="bg-card ring-border/70 w-full space-y-4 rounded-2xl border p-6 text-center ring-1">
    {#if error}
      <h1 class="font-heading text-xl font-semibold tracking-tight">{t("connections.failedTitle")}</h1>
      <p role="alert" class="text-muted-foreground text-sm">{error}</p>
      <div class="flex flex-col gap-2">
        {#if intent && (intent.mode === "sign_in" || session.isLoggedIn)}
          <Button type="button" disabled={retrying} class="w-full rounded-full" onclick={retry}>{t("generic.tryAgain")}</Button>
        {/if}
        <Button href={back} variant="outline" class="w-full rounded-full">{t("generic.back")}</Button>
      </div>
    {:else}
      <span class="loading loading-spinner text-primary mx-auto block size-8"></span>
      <p class="text-sm font-medium">
        {intent?.mode === "link" ? t("connections.linking", [name]) : t("connections.signingIn", [name])}
      </p>
    {/if}
  </div>
</main>

<SiteFooter />
