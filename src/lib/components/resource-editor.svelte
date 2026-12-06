<script lang="ts">
  import { Icon } from "@sonolus/core";
  import { goto } from "$app/navigation";
  import { onDestroy } from "svelte";
  import { navigating, page } from "$app/state";
  import { i18n, t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { cn } from "$lib/utils.js";
  import {
    createOfficialResource,
    deleteResource,
    fetchOfficialResources,
    fetchResource,
    canonicalResourceText,
    localizedResourceText,
    normalizeResourceLocale,
    resourceFailure,
    saveResource,
    slotLabel,
    staffResourceHref,
    RESOURCE_KIND_LABELS,
    RESOURCE_SLOTS,
    RESOURCE_TRANSLATION_LOCALES,
    type Resource,
    type ResourceChanges,
    type ResourceKind,
    type ResourceTag,
  } from "$lib/data/index.js";
  import { RiArrowLeftLine, RiStackLine } from "$lib/icons.js";
  import Button from "./button.svelte";
  import ConfirmDialog from "./confirm-dialog.svelte";
  import FileSlot from "./file-slot.svelte";
  import ResourceLocalizedInput from "./resource-localized-input.svelte";
  import Seo from "./seo.svelte";
  import StaffSection from "./staff-section.svelte";

  let { kind, name, expectedId }: { kind: ResourceKind; name?: string; expectedId?: string } = $props();

  const TEXT_FIELDS = ["title", "subtitle", "description", "author"] as const;
  const DEFAULT_FIELDS = ["skin", "effect", "particle", "background"] as const;
  const BUILTIN_BACKGROUND = "PLEASE-SELECT";
  const NAME_PATTERN = "[A-Za-z0-9_\\-]{1,64}";
  const iconListId = $props.id();
  const localeListId = `${iconListId}-locales`;
  const iconNames = Object.values(Icon).sort();
  const LOCALE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const inputClass =
    "bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";

  const canEdit = $derived(session.can("resources.official"));
  const limits = $derived(page.data.limits);
  const backHref = $derived(kind === "engine" ? "/staff/resources" : `/staff/resources?tab=${kind}`);
  const slots = $derived(RESOURCE_SLOTS[kind]);

  let resource = $state<Resource | null>(null);
  let catalog = $state<Resource[] | null>(null);
  let loading = $state(true);
  let itemName = $state("");
  let values = $state({ title: "", subtitle: "", description: "", author: "" });
  // original is the stored title of a loaded tag, so only a new or edited title needs English
  let tags = $state<(ResourceTag & { key: number; original?: string })[]>([]);
  let nextTagKey = 0;
  let defaults = $state({ skin: "", effect: "", particle: "", background: BUILTIN_BACKGROUND });
  let isDefault = $state(false);
  let localizedSkins = $state<{ locale: string; skin: string }[]>([]);
  let files = $state<Record<string, File | null>>({});
  let busy = $state(false);
  let showDelete = $state(false);
  let deleteTarget = $state<Resource | null>(null);
  let message = $state<{ ok: boolean; text: string } | null>(null);
  let recovery = $state<{ href: string; label: string } | null>(null);
  let active = true;
  onDestroy(() => { active = false; });
  const stillEditing = () => active && !navigating.to;
  function checkCatalog(text: string, ok = false) {
    message = { ok, text };
    recovery = { href: backHref, label: "resources.checkCatalog" };
  }

  function defaultValue(found: Resource, field: typeof DEFAULT_FIELDS[number]): string {
    const value = found.settings[field];
    return typeof value === "string" ? value : field === "background" ? BUILTIN_BACKGROUND : "";
  }

  function use(found: Resource) {
    resource = found;
    itemName = found.name;
    values = { title: found.title, subtitle: found.subtitle, description: found.description, author: found.author };
    tags = found.tags.map((tag) => ({ ...tag, key: nextTagKey++, original: canonicalResourceText(tag.title) }));
    for (const field of DEFAULT_FIELDS) defaults[field] = defaultValue(found, field);
    isDefault = found.settings.is_default === true;
    const locales = found.settings.skin_locales;
    localizedSkins = locales && typeof locales === "object"
      ? Object.entries(locales).map(([locale, skin]) => ({ locale, skin: String(skin) }))
      : [];
    files = {};
  }

  async function load() {
    if (!name) return;
    loading = true;
    const [found, all] = await Promise.all([
      fetchResource(fetch, kind, name, expectedId),
      kind === "engine" ? fetchOfficialResources(fetch) : Promise.resolve(null),
    ]);
    if (found?.official) use(found);
    catalog = all;
    loading = false;
  }

  $effect(() => {
    if (canEdit && name) void load();
  });

  const initialLocales = $derived(Object.entries(resource?.settings.skin_locales ?? {}).sort());
  const localeCodes = $derived(localizedSkins.map(({ locale }) => normalizeResourceLocale(locale)));
  const localeEntries = $derived(localizedSkins.map(({ locale, skin }, index) => [
    initialLocales.some(([key]) => key === locale) ? locale : localeCodes[index],
    skin,
  ] as const).sort());
  const localesChanged = $derived(JSON.stringify(localeEntries) !== JSON.stringify(initialLocales));
  const duplicateLocale = $derived(localesChanged && new Set(localeCodes).size !== localeCodes.length);
  const invalidLocale = $derived(localesChanged && localizedSkins.some(({ locale }, index) =>
    !initialLocales.some(([key]) => key === locale) && (localeCodes[index].length > 35 || !LOCALE_PATTERN.test(localeCodes[index])),
  ));
  const normalizedTags = $derived(tags.map(({ title, icon }) => ({ title: title.trim(), icon: icon.trim() })));
  const invalidTags = $derived(normalizedTags.some(({ title, icon }) => !title && !icon));
  // compared as Sonolus reads them, so reordering translations or adding and removing an empty one isn't a change
  const comparableTags = (list: ResourceTag[]) =>
    JSON.stringify(list.map(({ title, icon }) => ({ title: canonicalResourceText(title), icon })));
  // only a tag title that was written or edited needs English, not every title once any tag changes
  const tagTitleEdited = (tag: (typeof tags)[number]) => tag.original !== canonicalResourceText(tag.title.trim());
  const changes = $derived.by(() => {
    const out: ResourceChanges = {};
    if (!resource || itemName !== resource.name) out.name = itemName;
    for (const field of TEXT_FIELDS) {
      if (!resource || canonicalResourceText(values[field].trim()) !== canonicalResourceText(resource[field])) out[field] = values[field];
    }
    if (!resource || comparableTags(normalizedTags) !== comparableTags(resource.tags)) out.tags = normalizedTags;
    if (kind === "engine" && resource && catalog) {
      const settings: Record<string, unknown> = {};
      for (const field of DEFAULT_FIELDS) {
        if (defaults[field] !== defaultValue(resource, field)) settings[field] = defaults[field];
      }
      if (localesChanged) {
        const before = new Map(initialLocales);
        const edited = new Map(localeEntries);
        const localeChanges = new Map<string, string | null>();
        for (const [locale, skin] of edited) if (before.get(locale) !== skin) localeChanges.set(locale, skin);
        for (const locale of before.keys()) if (!edited.has(locale)) localeChanges.set(locale, null);
        out.skin_locale_changes = Object.fromEntries(localeChanges);
      }
      if (isDefault !== (resource.settings.is_default === true)) settings.is_default = isDefault;
      if (Object.keys(settings).length) out.settings = settings;
    }
    return out;
  });

  const picked = $derived(slots.flatMap((slot) => {
    const file = files[slot.name];
    return file ? [{ slot, file }] : [];
  }));
  const hasUpgradeFiles = $derived(slots.every((slot) => slot.optional || slot.name === "thumbnail" || files[slot.name]));
  const ready = $derived(name ? Object.keys(changes).length > 0 || picked.length > 0 : slots.every((slot) => slot.optional || files[slot.name]));

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const key = session.sessionKey;
    if (!key || busy || recovery || !ready || duplicateLocale || invalidLocale || invalidTags) return;
    busy = true;
    message = null;
    const current = resource;
    if (!current) {
      if (kind === "engine" || name) {
        busy = false;
        return;
      }
      const result = await createOfficialResource(key, kind, changes, picked);
      busy = false;
      if (!stillEditing()) return;
      if (result.ok) {
        if (result.data) {
          await goto(staffResourceHref(kind, result.data.name, result.data.id), { replaceState: true });
        } else checkCatalog(t("generic.saved"), true);
      } else if ("uncertain" in result) checkCatalog(t("resources.createUnconfirmed"));
      else message = { ok: false, text: resourceFailure(result, kind) };
      return;
    }

    const result = await saveResource(key, kind, current.name, current.id, changes, picked);
    busy = false;
    if (!active) return;
    if (!result.ok) {
      if ("uncertain" in result) {
        recovery = {
          href: staffResourceHref(kind, result.resource?.name ?? current.name, current.id),
          label: "resources.reload",
        };
        message = { ok: false, text: t("resources.saveUnconfirmed") };
      } else {
        message = { ok: false, text: resourceFailure(result, kind) };
      }
      return;
    }
    if (!result.data) {
      recovery = {
        href: staffResourceHref(kind, current.name, current.id),
        label: "resources.reload",
      };
      files = {};
      message = { ok: true, text: t("resources.savedReload") };
      return;
    }
    use(result.data);
    message = { ok: true, text: t("generic.saved") };
    if (stillEditing() && name !== result.data.name) {
      await goto(staffResourceHref(kind, result.data.name, result.data.id), { replaceState: true, noScroll: true });
    }
  }

  async function remove(): Promise<string | null> {
    const key = session.sessionKey;
    const target = deleteTarget;
    if (!key || busy || recovery || !target?.id || kind === "engine") return t("generic.error");
    busy = true;
    const result = await deleteResource(key, kind, target.name, target.id);
    busy = false;
    if (!result.ok) {
      if (!("uncertain" in result)) return resourceFailure(result, kind);
      if (active) checkCatalog(t("resources.deleteUnconfirmed"));
      return null;
    }
    if (stillEditing()) await goto(backHref, { replaceState: true });
    return null;
  }
</script>

{#snippet resourceOptions(field: typeof DEFAULT_FIELDS[number], selected: string)}
  <option value="" disabled>{t("resources.choose")}</option>
  {#if field === "background"}
    <option value={BUILTIN_BACKGROUND}>{t("resources.builtinBackground")}</option>
  {/if}
  {@const available = catalog?.filter((candidate) => candidate.kind === field) ?? []}
  {#if selected && selected !== BUILTIN_BACKGROUND && !available.some((candidate) => candidate.name === selected)}
    <option value={selected}>{selected}</option>
  {/if}
  {#each available as candidate (candidate.name)}
    <option value={candidate.name}>{localizedResourceText(candidate.title, i18n.lang)} · {candidate.name}</option>
  {/each}
{/snippet}

<Seo title={resource ? localizedResourceText(resource.title, i18n.lang) : t("staff.officialResources")} metaTitle="Official Resources" />

{#if canEdit}
  <a href={backHref} class="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium">
    <RiArrowLeftLine class="size-4" />
    {t("staff.officialResources")}
  </a>

  {#if name && loading && !resource}
    <div class="flex justify-center py-16" aria-label={t("generic.loading")}>
      <span class="loading loading-spinner text-muted-foreground size-8"></span>
    </div>
  {:else if name && !resource}
    <div class="text-muted-foreground flex flex-col items-center gap-3 rounded-2xl border border-dashed py-10 text-center text-sm">
      <p>{t(expectedId ? "resources.identityUnavailable" : "generic.error")}</p>
      <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={load}>{t("generic.tryAgain")}</Button>
    </div>
  {:else}
    <form onsubmit={save} class="space-y-4">
      <fieldset disabled={busy || !!recovery} class="min-w-0 space-y-4">
        <StaffSection
          title={resource ? localizedResourceText(resource.title, i18n.lang) : t("resources.add")}
          icon={RiStackLine}
          hint={t(RESOURCE_KIND_LABELS[kind])}
        >
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="space-y-1.5 sm:col-span-2">
              <span class="block text-sm font-medium">{t("resources.name")}</span>
              <input type="text" bind:value={itemName} required maxlength="64" pattern={NAME_PATTERN} class={inputClass} />
            </label>
            {#each TEXT_FIELDS as field (field)}
              <ResourceLocalizedInput
                bind:value={values[field]}
                label={t(`generic.${field}`)}
                limit={limits.text[`resource_${field}`]}
                multiline={field === "description"}
                required={field === "title"}
                requireEnglish={changes[field] !== undefined}
                class={field === "description" ? "sm:col-span-2" : undefined}
              />
            {/each}
          </div>
        </StaffSection>

        {#if kind === "engine"}
          <StaffSection title={t("resources.engineDefaults")}>
            {#if catalog}
              <label class="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" class="checkbox checkbox-sm" bind:checked={isDefault} disabled={resource?.outdated && !hasUpgradeFiles} />
                {t("resources.defaultEngine")}
              </label>
              <div class="grid gap-4 sm:grid-cols-2">
                {#each DEFAULT_FIELDS as field (field)}
                  <label class="space-y-1.5">
                    <span class="block text-sm font-medium">{t(`resources.${field}`)}</span>
                    <select required bind:value={defaults[field]} class={inputClass}>
                      {@render resourceOptions(field, defaults[field])}
                    </select>
                  </label>
                {/each}
              </div>
              <fieldset class="space-y-2">
                <legend class="text-sm font-medium">{t("resources.localizedSkins")}</legend>
                <datalist id={localeListId}>
                  {#each RESOURCE_TRANSLATION_LOCALES as locale (locale)}<option value={locale}></option>{/each}
                </datalist>
                {#each localizedSkins as row, index (index)}
                  <div class="grid items-end gap-2 sm:grid-cols-[8rem_1fr_auto]">
                    <label class="space-y-1.5">
                      <span class="block text-xs">{t("resources.locale")}</span>
                      <input type="text" bind:value={row.locale} placeholder="en" list={localeListId} class={inputClass} />
                    </label>
                    <label class="space-y-1.5">
                      <span class="block text-xs">{t("resources.localeSkin")}</span>
                      <select required bind:value={row.skin} class={inputClass}>
                        {@render resourceOptions("skin", row.skin)}
                      </select>
                    </label>
                    <Button variant="ghost" size="sm" onclick={() => localizedSkins.splice(index, 1)}>{t("resources.removeLocale")}</Button>
                  </div>
                {/each}
                {#if duplicateLocale}<p class="text-sm text-rose-600">{t("resources.duplicateLocale")}</p>{/if}
                {#if invalidLocale}<p class="text-sm text-rose-600">{t("resources.invalidLocale")}</p>{/if}
                <Button variant="outline" size="sm" class="rounded-full" onclick={() => localizedSkins.push({ locale: "", skin: "" })}>
                  {t("resources.addLocale")}
                </Button>
              </fieldset>
            {:else}
              <p class="text-muted-foreground text-sm">{t("generic.error")}</p>
              <Button variant="outline" size="sm" class="rounded-full" onclick={async () => (catalog = await fetchOfficialResources(fetch))}>
                {t("generic.tryAgain")}
              </Button>
            {/if}
          </StaffSection>
        {/if}

        <StaffSection title={t("generic.tags")}>
          {#if tags.length}
            <datalist id={iconListId}>
              {#each iconNames as name (name)}
                <option value={name}></option>
              {/each}
            </datalist>
          {/if}
          {#each tags as tag, index (tag.key)}
            <div class="grid items-start gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
              <ResourceLocalizedInput bind:value={tag.title} label={t("resources.tagTitle")} limit={limits.text.resource_title}
                requireEnglish={tagTitleEdited(tag)} />
              <label class="space-y-1.5">
                <span class="block text-sm font-medium">{t("resources.tagIcon")}</span>
                <input type="text" bind:value={tag.icon} list={iconListId} maxlength="100" class={inputClass} />
              </label>
              <Button variant="ghost" size="sm" class="justify-self-start sm:mt-6" onclick={() => tags.splice(index, 1)}>
                {t("resources.removeTag")}
              </Button>
            </div>
          {/each}
          {#if invalidTags}<p class="text-sm text-rose-600">{t("resources.invalidTag")}</p>{/if}
          <Button variant="outline" size="sm" class="rounded-full" disabled={tags.length >= 20} onclick={() => tags.push({ title: "", icon: "", key: nextTagKey++ })}>
            {t("generic.addTag")}
          </Button>
        </StaffSection>

        <StaffSection title={t("generic.files")}>
          {#if resource?.outdated}
            <p class="text-muted-foreground mb-3 text-sm">{t("resources.upgradeFiles")}</p>
          {/if}
          <div class="grid gap-4 sm:grid-cols-2">
            {#each slots as slot (slot.name)}
              {@const stored = slot.name === "thumbnail" ? resource?.thumbnail : resource?.files[slot.name]}
              <FileSlot
                kind={slot.kind}
                label={t(slotLabel(slot))}
                limit={limits.files.resource}
                bind:file={() => files[slot.name] ?? null, (file) => (files[slot.name] = file)}
                stored={stored ? { src: slot.kind === "resourceImage" ? stored : null, label: t("resources.currentFile") } : null}
                emptyLabel={t("resources.noFile")}
                optional={slot.optional}
              />
            {/each}
          </div>
        </StaffSection>
      </fieldset>

      <div class="flex flex-wrap items-center justify-end gap-3">
        {#if resource && kind !== "engine"}
          <Button variant="destructive" class="mr-auto rounded-full" disabled={busy || !!recovery} onclick={() => { deleteTarget = resource; showDelete = true; }}>
            {t("generic.delete")}
          </Button>
        {/if}
        {#if message}
          <p aria-live="polite" class={cn("text-sm", message.ok ? "text-muted-foreground" : "text-rose-600 dark:text-rose-400")}>{message.text}</p>
        {/if}
        {#if recovery}
          <Button href={recovery.href} data-sveltekit-reload class="rounded-full">{t(recovery.label)}</Button>
        {:else}
          <Button type="submit" disabled={!ready || busy || duplicateLocale || invalidLocale || invalidTags} class="rounded-full">
            {t(name ? "generic.save" : "resources.add")}
          </Button>
        {/if}
      </div>
    </form>

    {#if resource && kind !== "engine"}
      <ConfirmDialog
        bind:open={showDelete}
        title={t("generic.delete")}
        body={t("resources.deleteConfirm", [localizedResourceText(deleteTarget?.title ?? resource.title, i18n.lang)])}
        confirmLabel={t("generic.delete")}
        onconfirm={remove}
        danger
      />
    {/if}
  {/if}
{/if}
