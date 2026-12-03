<script lang="ts">
  import { i18n, t } from "$lib/i18n.svelte.js";
  import Button from "$lib/components/button.svelte";
  import Seo from "$lib/components/seo.svelte";
  import StaffSection from "$lib/components/staff-section.svelte";
  import StaffTabs from "$lib/components/staff-tabs.svelte";
  import { page } from "$app/state";
  import { replaceState } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import {
    defaultEngine,
    fetchManagedResources,
    localizedResourceText,
    fullDate,
    relativeTime,
    staffResourceHref,
    RESOURCE_KIND_LABELS,
    RESOURCE_KINDS,
    type Resource,
    type ResourceKind,
  } from "$lib/data/index.js";
  import { RiArrowRightSLine, RiImageLine, RiStackLine } from "$lib/icons.js";

  // the engines, sound effects, skins and particles Sonolus uses by default, needs resources.official
  const canView = $derived(session.can("resources.official"));
  const isKind = (value: string | null): value is ResourceKind => (RESOURCE_KINDS as readonly (string | null)[]).includes(value);

  const requested = page.url.searchParams.get("tab");
  const startTab: ResourceKind = isKind(requested) ? requested : RESOURCE_KINDS[0];
  let tab = $state<ResourceKind>(startTab);
  const tabList = $derived(RESOURCE_KINDS.map((kind) => ({ value: kind, label: t(RESOURCE_KIND_LABELS[kind]) })));
  let tabFor = startTab;
  $effect.pre(() => {
    if (tab === tabFor) return;
    tabFor = tab;
    replaceState(tab === RESOURCE_KINDS[0] ? page.url.pathname : `${page.url.pathname}?tab=${tab}`, page.state);
  });

  let resources = $state<Resource[]>([]);
  let loading = $state(true);
  let failed = $state(false);
  let readOnly = $state(false);
  const defaultName = $derived(defaultEngine(resources.filter((resource) => !resource.outdated))?.name);
  const shown = $derived(resources.filter((resource) => resource.kind === tab));

  async function load() {
    const key = session.sessionKey;
    if (!key) return;
    loading = true;
    failed = false;
    const result = await fetchManagedResources(fetch, key);
    loading = false;
    if (result) {
      resources = result.items;
      readOnly = result.readOnly;
    } else failed = true;
  }
  $effect(() => {
    if (canView) load();
  });
</script>

<Seo title={t("staff.officialResources")} metaTitle="Official Resources" />

{#if canView}
  <StaffSection
    title={t("staff.officialResources")}
    icon={RiStackLine}
    hint={t("staff.officialResourcesHint")}
    list={{ loading, failed, empty: !shown.length, emptyText: t("staff.officialResourcesEmpty"), retry: load }}
  >
    {#snippet actions()}
      {#if tab !== "engine" && !loading && !failed && !readOnly}
        <Button href={`/staff/resources/new?kind=${tab}`} size="sm" class="rounded-full">{t("resources.add")}</Button>
      {/if}
    {/snippet}
    {#snippet tabs()}
      <StaffTabs bind:value={tab} tabs={tabList} label={t("staff.officialResources")} />
    {/snippet}
    {#if readOnly}
      <p role="status" class="text-muted-foreground mb-3 text-sm">{t("resources.readOnlyCatalog")}</p>
    {/if}
    <ul class="grid gap-2.5 md:grid-cols-2">
      {#each shown as resource (resource.name)}
        <li>
          <a
            href={staffResourceHref(resource.kind, resource.name, resource.id)}
            class="bg-card hover:border-foreground/30 group flex items-center gap-3 rounded-2xl border p-2 pr-3 transition-colors sm:pr-4"
          >
            {#if resource.thumbnail}
              <img src={resource.thumbnail} alt="" loading="lazy" class="bg-muted size-14 shrink-0 rounded-xl object-cover" />
            {:else}
              <div class="bg-muted text-muted-foreground grid size-14 shrink-0 place-items-center rounded-xl">
                <RiImageLine class="size-5" />
              </div>
            {/if}
            <div class="min-w-0 flex-1 space-y-0.5">
              <div class="flex items-center gap-2">
                <p class="truncate text-[15px] font-bold group-hover:underline">{localizedResourceText(resource.title, i18n.lang)}</p>
                {#if resource.kind === "engine" && resource.name === defaultName}
                  <span class="bg-primary/10 text-primary shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold">{t("resources.defaultBadge")}</span>
                {/if}
                {#if resource.outdated}
                  <span class="bg-muted text-muted-foreground shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold">{t("resources.outdatedBadge")}</span>
                {/if}
              </div>
              {#if resource.subtitle}<p class="text-muted-foreground truncate text-xs">{localizedResourceText(resource.subtitle, i18n.lang)}</p>{/if}
              <p class="text-muted-foreground truncate text-xs">
                <span class="text-accent font-bold">{localizedResourceText(resource.author, i18n.lang)}</span> · <span class="font-mono">{resource.name}</span>
              </p>
              {#if resource.tags.some((tag) => tag.title)}
                <p class="text-muted-foreground truncate text-xs">
                  {resource.tags.filter((tag) => tag.title).map((tag) => localizedResourceText(tag.title, i18n.lang)).join(" · ")}
                </p>
              {/if}
            </div>
            <span class="text-muted-foreground shrink-0 text-xs" title={fullDate(resource.updated_at)}>{relativeTime(resource.updated_at)}</span>
            <RiArrowRightSLine class="text-muted-foreground size-4 shrink-0" />
          </a>
        </li>
      {/each}
    </ul>
  </StaffSection>
{/if}
