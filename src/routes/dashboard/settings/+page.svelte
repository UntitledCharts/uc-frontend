<script lang="ts">
  import Seo from "$lib/components/seo.svelte";
  import { t } from "$lib/i18n.svelte.js";
  import { onMount } from "svelte";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import LanguageSelect from "$lib/components/language-select.svelte";
  import CharCount from "$lib/components/char-count.svelte";
  import Button from "$lib/components/button.svelte";
  import CoverArt from "$lib/components/cover-art.svelte";
  import Modal from "$lib/components/modal.svelte";
  import ImageCropper from "$lib/components/image-cropper.svelte";
  import UploadDialog from "$lib/components/upload-dialog.svelte";
  import EmojiTextarea from "$lib/components/emoji-textarea.svelte";
  import LevelBadge from "$lib/components/level-badge.svelte";
  import AuthorizedApps from "$lib/components/authorized-apps.svelte";
  import ConnectionsSettings from "$lib/components/connections-settings.svelte";
  import NotificationSettings from "$lib/components/notification-settings.svelte";
  import BlockedAccounts from "$lib/components/blocked-accounts.svelte";
  import { prefs, setPref, loadPrefs, type DashboardCardStyle } from "$lib/state/preferences.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import {
    uploadProfileImage,
    uploadBanner,
    removeProfileImage,
    removeBanner,
    updateAccount,
    DEFAULT_AVATAR,
    loginPath,
    type Provider,
  } from "$lib/data/index.js";
  import { formatBytes, formFailure } from "$lib/data/uploads.js";
  import { cn } from "$lib/utils.js";
  import { setMode, userPrefersMode } from "mode-watcher";
  import { accents, setAccent, resetAccent, storedAccentName } from "$lib/state/accent.js";
  import { siteAssets } from "$lib/state/site-assets.svelte.js";
  import { RiImageEditLine, RiDeleteBinLine, RiCheckLine, RiHeart3Fill, RiLoginBoxLine } from "$lib/icons.js";

  // one card with the sections in tabs down the side, the open tab lives in the url; logged out only appearance shows
  type Tab = "profile" | "appearance" | "notifications" | "blocked" | "connections" | "apps";
  const tabs = $derived.by(() => {
    const list: { value: Tab; label: string }[] = [];
    if (session.isLoggedIn) list.push({ value: "profile", label: t("settings.profile") });
    list.push({ value: "appearance", label: t("settings.appearance") });
    if (session.isLoggedIn) {
      list.push({ value: "notifications", label: t("generic.notifications") });
      list.push({ value: "blocked", label: t("settings.blocked") });
      if (((page.data.providers ?? []) as Provider[]).length) list.push({ value: "connections", label: t("settings.connections") });
      list.push({ value: "apps", label: t("oauth.authorizedApps") });
    }
    return list;
  });
  let picked = $state<Tab | null>((page.url.searchParams.get("tab") as Tab | null) ?? null);
  // a link to the settings page reuses this one, so the tab follows the url too
  $effect.pre(() => {
    picked = (page.url.searchParams.get("tab") as Tab | null) ?? null;
  });
  const tab = $derived<Tab>(tabs.find((item) => item.value === picked)?.value ?? tabs[0].value);
  function openTab(value: Tab) {
    picked = value;
    replaceState(value === tabs[0].value ? page.url.pathname : `${page.url.pathname}?tab=${value}`, page.state);
  }

  const cardStyles: { value: DashboardCardStyle; label: string }[] = [
    { value: "simple", get label() { return t("settings.cardSimple"); } },
    { value: "background", get label() { return t("settings.background"); } },
    { value: "cover", get label() { return t("settings.cardJacketOnly"); } },
  ];
  let prefsMounted = $state(false);
  onMount(() => {
    loadPrefs();
    prefsMounted = true;
  });
  const chooseCards = (value: string) => setPref("dashboardCards", value as DashboardCardStyle);
  const chooseMode = (value: string) => setMode(value as (typeof modes)[number]["value"]);

  const user = $derived(session.user);

  const modes = [
    { value: "light", get label() { return t("settings.themeLight"); } },
    { value: "dark", get label() { return t("settings.themeDark"); } },
    { value: "system", get label() { return t("settings.themeSystem"); } },
  ] as const;

  let activeAccent = $state("Violet");
  let themeMounted = $state(false);
  $effect(() => {
    themeMounted = true;
    activeAccent = storedAccentName();
  });

  function applyAccent(a: { name: string; color: string }) {
    activeAccent = a.name;
    setAccent(a.name);
  }
  function clearAccent() {
    activeAccent = "Violet";
    resetAccent();
  }

  let description = $state("");
  let descInit = false;
  $effect(() => {
    if (!descInit && user) {
      description = user.description ?? "";
      descInit = true;
    }
  });

  let pfpFile = $state<File | null>(null);
  let bannerFile = $state<File | null>(null);
  let pfpPreview = $state<string | null>(null);
  let bannerPreview = $state<string | null>(null);

  let pickerOpen = $state(false);
  let cropOpen = $state(false);
  let cropType = $state<"pfp" | "banner">("pfp");
  let cropImage = $state<string | null>(null);
  let cropError = $state<string | null>(null);

  const limits = $derived(page.data.limits);
  const cropLimit = $derived(cropType === "pfp" ? limits.files.avatar : limits.files.banner);

  let saving = $state(false);
  let justSaved = $state(false);
  let errorMsg = $state<string | null>(null);

  function openPicker(type: "pfp" | "banner") {
    cropType = type;
    pickerOpen = true;
  }

  function startCrop(file: File) {
    if (cropImage) URL.revokeObjectURL(cropImage);
    cropImage = URL.createObjectURL(file);
    cropError = null;
    cropOpen = true;
  }

  function onCropApply(file: File) {
    if (file.size > cropLimit) {
      cropError = t("settings.cropTooLarge", [formatBytes(cropLimit)]);
      return;
    }
    if (cropType === "pfp") {
      if (pfpPreview) URL.revokeObjectURL(pfpPreview);
      pfpFile = file;
      pfpPreview = URL.createObjectURL(file);
    } else {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
      bannerFile = file;
      bannerPreview = URL.createObjectURL(file);
    }
    cropOpen = false;
  }

  // what's saved on the account; a picked image that isn't saved yet is only discarded
  const hasAvatar = $derived(!!user?.avatar && user.avatar !== DEFAULT_AVATAR);
  const hasBanner = $derived(!!user?.banner && user.banner !== siteAssets.banner);

  let removeOpen = $state(false);
  let removeType = $state<"pfp" | "banner">("pfp");
  let removing = $state(false);
  let removeError = $state<string | null>(null);

  function discard(type: "pfp" | "banner") {
    if (type === "pfp") {
      if (pfpPreview) URL.revokeObjectURL(pfpPreview);
      pfpFile = null;
      pfpPreview = null;
    } else {
      if (bannerPreview) URL.revokeObjectURL(bannerPreview);
      bannerFile = null;
      bannerPreview = null;
    }
  }

  function askRemove(type: "pfp" | "banner") {
    if (!(type === "pfp" ? hasAvatar : hasBanner)) return discard(type);
    removeType = type;
    removeError = null;
    removeOpen = true;
  }

  async function confirmRemove() {
    const key = session.sessionKey;
    if (!key) return;
    removing = true;
    removeError = null;
    const res = await (removeType === "pfp" ? removeProfileImage(key) : removeBanner(key));
    removing = false;
    if (!res.ok) {
      removeError = t("settings.removeFailed");
      return;
    }
    discard(removeType);
    removeOpen = false;
    await session.init();
  }

  async function save() {
    const key = session.sessionKey;
    if (!key || !user) {
      errorMsg = t("error.unauthorizedBody");
      return;
    }
    saving = true;
    errorMsg = null;
    let failure: string | null = null;
    if (pfpFile) {
      const res = await uploadProfileImage(key, pfpFile);
      if (res.ok) pfpFile = null;
      else failure ??= formFailure(res, { kind: "avatar" });
    }
    if (bannerFile) {
      const res = await uploadBanner(key, bannerFile);
      if (res.ok) bannerFile = null;
      else failure ??= formFailure(res, { kind: "banner" });
    }
    const res = await updateAccount(key, { description: description.trim() });
    if (!res.ok) failure ??= formFailure(res);
    saving = false;
    session.init();
    if (failure) {
      errorMsg = failure;
    } else {
      justSaved = true;
      setTimeout(() => (justSaved = false), 1800);
    }
  }

  const bannerSrc = $derived(bannerPreview ?? user?.banner ?? null);
  const pfpSrc = $derived(pfpPreview ?? user?.avatar ?? null);
  const dirty = $derived(!!pfpFile || !!bannerFile || (user ? description.trim() !== (user.description ?? "") : false));
</script>

<Seo title={t("generic.settings")} metaTitle="Settings" />

{#snippet heading(title: string, hint?: string)}
  <div class="space-y-1">
    <h2 class="text-base font-semibold">{title}</h2>
    {#if hint}<p class="text-muted-foreground text-sm">{hint}</p>{/if}
  </div>
{/snippet}

{#snippet segmented(options: readonly { value: string; label: string }[], active: (value: string) => boolean, choose: (value: string) => void, label: string)}
  <div class="bg-muted/50 inline-flex items-center rounded-xl border p-1" role="radiogroup" aria-label={label}>
    {#each options as option (option.value)}
      <button
        type="button"
        role="radio"
        aria-checked={active(option.value)}
        onclick={() => choose(option.value)}
        class={cn(
          "rounded-lg px-4 py-1.5 text-sm font-medium transition-colors",
          active(option.value) ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
        )}
      >
        {option.label}
      </button>
    {/each}
  </div>
{/snippet}

<main class="mx-auto flex max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-8">
  <section class="bg-card flex min-h-[28rem] flex-col overflow-hidden rounded-3xl border">
    <header class="p-5 sm:p-6">
      <h1 class="font-heading text-2xl font-bold tracking-tight">{t("generic.settings")}</h1>
    </header>

    <div class="flex flex-1 flex-col border-t md:flex-row">
      <div
        role="tablist"
        aria-label={t("generic.settings")}
        aria-orientation="vertical"
        class="flex shrink-0 gap-1 overflow-x-auto p-3 [scrollbar-width:none] md:w-56 md:flex-col md:overflow-visible md:p-4 [&::-webkit-scrollbar]:hidden"
      >
        {#each tabs as item (item.value)}
          <button
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onclick={() => openTab(item.value)}
            class={cn(
              "shrink-0 rounded-md px-2.5 py-1.5 text-left text-sm whitespace-nowrap transition-colors md:w-full",
              tab === item.value ? "bg-accent text-accent-foreground font-medium" : "hover:bg-muted",
            )}
          >
            {item.label}
          </button>
        {/each}
      </div>

      <div class="bg-border h-px w-full shrink-0 md:h-auto md:w-px"></div>

      <div class="divide-border min-w-0 flex-1 divide-y">
        {#if session.loading}
          <div class="grid place-items-center p-10"><span class="loading loading-spinner loading-md text-primary"></span></div>
        {:else if tab === "profile"}
          <section id="profile" class="space-y-4 p-6">
            {@render heading(t("settings.profile"))}
            <div class="ring-border/70 overflow-hidden rounded-2xl border ring-1">
              <div class="relative">
                {#if bannerSrc}
                  <div class="h-28 bg-cover bg-center sm:h-36" style={`background-image:url(${bannerSrc})`}></div>
                {:else}
                  <div class="from-primary/25 to-card h-28 bg-linear-to-br sm:h-36"></div>
                {/if}
                <div class="absolute top-3 right-3 flex flex-wrap justify-end gap-2">
                  {#if hasBanner || bannerFile}
                    <button
                      type="button"
                      onclick={() => askRemove("banner")}
                      class="bg-background/70 hover:bg-background inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium text-rose-600 shadow-sm backdrop-blur transition-colors dark:text-rose-400"
                    >
                      <RiDeleteBinLine class="size-4" />
                      <span class="sr-only sm:not-sr-only">{t("settings.removeBackground")}</span>
                    </button>
                  {/if}
                  <button
                    type="button"
                    onclick={() => openPicker("banner")}
                    class="bg-background/70 hover:bg-background inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur transition-colors"
                  >
                    <RiImageEditLine class="size-4" /> {t("settings.changeBackground")}
                  </button>
                </div>
              </div>
              <div class="px-4 pb-4">
                <div class="-mt-10 flex items-end gap-3">
                  <div class="relative w-fit">
                    <CoverArt id={user?.username ?? "guest"} title={user?.username ?? "?"} src={pfpSrc} rounded="rounded-2xl" class="size-20" />
                    <button
                      type="button"
                      onclick={() => openPicker("pfp")}
                      aria-label={t("settings.changeProfilePicture")}
                      class="bg-primary text-primary-foreground absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full shadow-md transition-transform hover:scale-105"
                    >
                      <RiImageEditLine class="size-4" />
                    </button>
                  </div>
                  {#if hasAvatar || pfpFile}
                    <button
                      type="button"
                      onclick={() => askRemove("pfp")}
                      class="hover:bg-muted mb-0.5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium text-rose-600 transition-colors dark:text-rose-400"
                    >
                      <RiDeleteBinLine class="size-4" /> {t("settings.removeProfilePicture")}
                    </button>
                  {/if}
                </div>
                <div class="mt-3 min-w-0">
                  <p class="font-heading truncate text-lg font-bold tracking-tight">{user?.username ?? ""}</p>
                  <p class="text-muted-foreground text-sm">#{user?.handle ?? ""} · {user?.role ?? ""}</p>
                </div>
              </div>
            </div>

            <label class="block space-y-1.5">
              <span class="flex items-baseline justify-between gap-2">
                <span class="text-sm font-medium">{t("generic.description")}</span>
                <CharCount value={description} max={limits.text.account_description} />
              </span>
              <EmojiTextarea
                bind:value={description}
                rows={4}
                maxlength={limits.text.account_description}
                placeholder={t("settings.bioPlaceholder")}
                class="bg-background focus-visible:ring-ring/50 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2"
              />
            </label>

            <div class="flex items-center justify-end gap-3">
              {#if errorMsg}<span class="text-sm font-medium text-rose-500">{errorMsg}</span>{/if}
              <Button
                onclick={save}
                disabled={saving || (!dirty && !justSaved)}
                class={cn("rounded-full transition-colors", justSaved && "!border-emerald-500 !bg-emerald-500 !text-white")}
              >
                {saving ? t("generic.saving") : justSaved ? t("generic.saved") : t("generic.saveChanges")}
              </Button>
            </div>
          </section>
        {:else if tab === "appearance"}
          {#if !session.isLoggedIn}
            <section class="flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
              <p class="text-muted-foreground text-sm">{t("settings.accountSignedOut")}</p>
              <Button size="sm" href={loginPath(page.url)} class="shrink-0 rounded-full">
                <RiLoginBoxLine class="size-4" />
                {t("generic.logIn")}
              </Button>
            </section>
          {/if}
          <section class="space-y-4 p-6">
            {@render heading(t("settings.theme"))}
            {@render segmented(modes, (value) => themeMounted && userPrefersMode.current === value, chooseMode, t("settings.theme"))}
          </section>
          <section class="space-y-4 p-6">
            {@render heading(t("settings.accent"), t("settings.accentHint"))}
            <div class="flex flex-wrap items-center gap-3">
              {#each accents as a (a.name)}
                <button
                  type="button"
                  onclick={() => applyAccent(a)}
                  aria-label={a.name}
                  aria-pressed={activeAccent === a.name}
                  class={cn(
                    "ring-offset-card grid size-9 place-items-center rounded-full ring-2 ring-offset-2 transition-transform hover:scale-105",
                    activeAccent === a.name ? "ring-foreground/60" : "ring-transparent",
                  )}
                  style="background-color: {a.color}"
                >
                  {#if activeAccent === a.name}
                    <span style="color: {a.fg}"><RiCheckLine class="size-4" /></span>
                  {/if}
                </button>
              {/each}
              <button type="button" onclick={clearAccent} class="text-muted-foreground hover:text-foreground text-sm underline underline-offset-2">
                {t("generic.reset")}
              </button>
            </div>
            <div class="border-border/60 flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-4">
              <Button size="sm" class="rounded-full">{t("settings.primaryButton")}</Button>
              <LevelBadge level={32} />
              <span class="text-primary inline-flex items-center gap-1 text-sm font-medium">
                <RiHeart3Fill class="size-4" />
                {t("settings.accentLink")}
              </span>
            </div>
          </section>
          <section class="space-y-4 p-6">
            {@render heading(t("settings.dashboardCards"), t("settings.dashboardCardsHint"))}
            {@render segmented(cardStyles, (value) => prefsMounted && prefs.dashboardCards === value, chooseCards, t("settings.dashboardCards"))}
          </section>
          <section class="space-y-4 p-6">
            {@render heading(t("generic.language"), t("settings.languageHint"))}
            <LanguageSelect class="w-full sm:w-72" />
          </section>
        {:else if tab === "notifications"}
          <NotificationSettings />
        {:else if tab === "blocked"}
          <BlockedAccounts />
        {:else if tab === "connections"}
          <ConnectionsSettings />
        {:else if tab === "apps"}
          <AuthorizedApps />
        {/if}
      </div>
    </div>
  </section>
</main>

<UploadDialog
  bind:open={pickerOpen}
  kind={cropType === "pfp" ? "avatar" : "banner"}
  label={cropType === "pfp" ? t("settings.profilePicture") : t("settings.background")}
  limit={cropType === "pfp" ? limits.files.avatar : limits.files.banner}
  paste
  confirmLabel={t("generic.next")}
  onconfirm={startCrop}
/>

<Modal bind:open={cropOpen}>
  <div class="p-1">
    <h2 class="mb-3 text-base font-semibold">
      {cropType === "pfp" ? t("settings.profilePicture") : t("settings.background")}
    </h2>

    {#if cropImage}
      {#key cropImage}
        <ImageCropper
          image={cropImage}
          aspect={cropType === "pfp" ? 1 : 3}
          round={false}
          onapply={onCropApply}
          oncancel={() => (cropOpen = false)}
        />
      {/key}
    {/if}
    {#if cropError}<p role="alert" class="mt-3 text-sm text-rose-500">{cropError}</p>{/if}
  </div>
</Modal>

<Modal bind:open={removeOpen}>
  <div role="alertdialog" aria-labelledby="remove-image-title" aria-describedby="remove-image-body" class="space-y-4 p-1">
    <div class="flex gap-3">
      <span class="grid size-10 shrink-0 place-items-center rounded-full bg-rose-500/15 text-rose-500">
        <RiDeleteBinLine class="size-5" />
      </span>
      <div class="space-y-1.5">
        <h2 id="remove-image-title" class="text-lg font-semibold">
          {removeType === "pfp" ? t("settings.removeProfilePictureTitle") : t("settings.removeBackgroundTitle")}
        </h2>
        <p id="remove-image-body" class="text-muted-foreground text-sm">{t("settings.removeImageBody")}</p>
      </div>
    </div>
    {#if removeError}<p role="alert" class="text-sm text-rose-500">{removeError}</p>{/if}
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="outline" type="button" class="rounded-full" onclick={() => (removeOpen = false)}>
        {t("generic.cancel")}
      </Button>
      <Button
        type="button"
        disabled={removing}
        onclick={confirmRemove}
        class="rounded-full border-rose-600 bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40"
      >
        <RiDeleteBinLine class="size-4" />
        {removing ? t("generic.removing") : t("generic.remove")}
      </Button>
    </div>
  </div>
</Modal>
