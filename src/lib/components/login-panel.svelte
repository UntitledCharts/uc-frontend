<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Button from "./button.svelte";
  import ProviderButtons from "./provider-buttons.svelte";
  import SonolusLogo from "./sonolus-logo.svelte";
  import { session } from "$lib/state/session.svelte";
</script>

<main class="mx-auto flex min-h-[65vh] max-w-md flex-col items-center justify-center px-4 py-24">
  <div class="bg-card ring-border/70 w-full space-y-6 rounded-3xl border px-6 py-8 text-center ring-1 sm:px-8 sm:py-10">
    <h1 class="font-heading text-2xl font-semibold tracking-tight">{t("login.pageTitle")}</h1>
    <Button onclick={() => session.login()} disabled={session.pending} class="h-11 w-full rounded-full">
      <SonolusLogo />
      {t("login.logInWithSonolus")}
    </Button>
    <ProviderButtons />
  </div>
</main>
