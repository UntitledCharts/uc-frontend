<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import CharCount from "$lib/components/char-count.svelte";
  import FileSlot from "$lib/components/file-slot.svelte";
  import StaffSection from "$lib/components/staff-section.svelte";
  import { page } from "$app/state";
  import { session } from "$lib/state/session.svelte";
  import { DEFAULT_LIMITS, fetchLimits } from "$lib/data/limits.js";
  import { cn } from "$lib/utils.js";
  import {
    editResource,
    fetchResource,
    replaceResourceFiles,
    resourceFailure,
    RESOURCE_KIND_LABELS,
    RESOURCE_KINDS,
    RESOURCE_SLOTS,
    type Resource,
    type ResourceChanges,
    type ResourceKind,
    type Result,
  } from "$lib/data/index.js";
  import { RiArrowLeftLine, RiStackLine } from "$lib/icons.js";

  // an official resource's texts and files, files left alone stay as they are and none can be taken away
  const canEdit = $derived(session.can("resources.official"));
  const TEXT_FIELDS = ["title", "subtitle", "description", "author"] as const;
  type TextField = (typeof TEXT_FIELDS)[number];
  const isKind = (value: string): value is ResourceKind => (RESOURCE_KINDS as readonly string[]).includes(value);

  const kind = $derived(page.params.kind ?? "");
  const name = $derived(page.params.name ?? "");
  const backHref = $derived(kind === RESOURCE_KINDS[0] ? "/staff/resources" : `/staff/resources?tab=${kind}`);

  let limits = $state(DEFAULT_LIMITS);
  $effect(() => {
    fetchLimits(fetch).then((found) => (limits = found));
  });
  const maxLengths = $derived<Record<TextField, number>>({
    title: limits.text.resource_title,
    subtitle: limits.text.resource_subtitle,
    description: limits.text.resource_description,
    author: limits.text.resource_author,
  });

  let resource = $state<Resource | null>(null);
  let loading = $state(true);
  let failed = $state(false);
  let values = $state<Record<TextField, string>>({ title: "", subtitle: "", description: "", author: "" });
  let files = $state<Record<string, File | null>>({});
  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);

  function use(found: Resource, keepFiles = false) {
    resource = found;
    values = { title: found.title, subtitle: found.subtitle, description: found.description, author: found.author };
    if (!keepFiles) files = Object.fromEntries(RESOURCE_SLOTS[found.kind].map((slot) => [slot.name, null]));
  }

  async function load() {
    loading = true;
    failed = false;
    const found = isKind(kind) ? await fetchResource(fetch, kind, name) : null;
    loading = false;
    if (found?.official) use(found);
    else failed = true;
  }
  $effect(() => {
    if (canEdit) load();
  });

  const changes = $derived.by(() => {
    const out: ResourceChanges = {};
    if (!resource) return out;
    for (const field of TEXT_FIELDS) if (values[field].trim() !== resource[field]) out[field] = values[field];
    return out;
  });
  const picked = $derived(
    resource ? RESOURCE_SLOTS[resource.kind].flatMap((slot) => (files[slot.name] ? [{ slot, file: files[slot.name] as File }] : [])) : [],
  );
  const dirty = $derived(Object.keys(changes).length > 0 || picked.length > 0);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const key = session.sessionKey;
    const current = resource;
    if (!key || !current || busy || !dirty) return;
    busy = true;
    message = null;
    let res: Result = { ok: true };
    let textsSaved = false;
    if (Object.keys(changes).length) {
      res = await editResource(key, current.kind, current.name, changes);
      textsSaved = res.ok;
    }
    if (res.ok && picked.length) res = await replaceResourceFiles(key, current.kind, current.name, picked);
    // saved texts start again from what's stored, texts that failed stay to be fixed
    const fresh = await fetchResource(fetch, current.kind, current.name);
    busy = false;
    if (fresh && (res.ok || textsSaved)) use(fresh, !res.ok);
    else if (fresh) resource = fresh;
    message = res.ok ? { ok: true, text: t("generic.saved") } : { ok: false, text: resourceFailure(res, current.kind) };
  }

  const inputClass =
    "bg-background focus-visible:ring-ring/50 h-10 w-full rounded-xl border px-3 text-sm outline-none focus-visible:ring-2";
</script>

<Seo title={resource?.title ?? t("staff.officialResources")} metaTitle="Official Resources" />

{#if canEdit}
  <a href={backHref} class="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium">
    <RiArrowLeftLine class="size-4" />
    {t("staff.officialResources")}
  </a>

  {#if loading && !resource}
    <div class="flex justify-center py-16">
      <span class="loading loading-spinner text-muted-foreground size-8"></span>
    </div>
  {:else if failed || !resource}
    <div class="text-muted-foreground flex flex-col items-center gap-3 rounded-2xl border border-dashed py-10 text-center text-sm">
      <p>{t("generic.error")}</p>
      <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={load}>{t("generic.tryAgain")}</Button>
    </div>
  {:else}
    {@const current = resource}
    <form onsubmit={save} class="space-y-4">
      <!-- nothing changes under a save that's still going -->
      <fieldset disabled={busy} class="min-w-0 space-y-4">
        <StaffSection title={current.title} icon={RiStackLine} hint={`${t(RESOURCE_KIND_LABELS[current.kind])} · ${current.name}`}>
          <div class="grid gap-4 sm:grid-cols-2">
            {#each TEXT_FIELDS as field (field)}
              <label class={cn("space-y-1.5", field === "description" && "sm:col-span-2")}>
                <span class="flex items-baseline justify-between gap-2">
                  <span class="text-sm font-medium">{t(`generic.${field}`)}</span>
                  <CharCount value={values[field]} max={maxLengths[field]} />
                </span>
                {#if field === "description"}
                  <textarea
                    bind:value={values[field]}
                    maxlength={maxLengths[field]}
                    rows="4"
                    class="bg-background focus-visible:ring-ring/50 w-full rounded-xl border px-3 py-2 text-sm outline-none focus-visible:ring-2"
                  ></textarea>
                {:else}
                  <input type="text" bind:value={values[field]} required={field === "title"} maxlength={maxLengths[field]} class={inputClass} />
                {/if}
              </label>
            {/each}
          </div>
        </StaffSection>

        <StaffSection title={t("generic.files")}>
          <div class="grid gap-4 sm:grid-cols-2">
            {#each RESOURCE_SLOTS[current.kind] as slot (slot.name)}
              {@const stored = current.files[slot.name]}
              <FileSlot
                kind={slot.kind}
                label={t(`resources.slots.${slot.name}`)}
                limit={limits.files.resource}
                bind:file={files[slot.name]}
                stored={stored ? { src: slot.kind === "resourceImage" ? stored : null, label: t("resources.currentFile") } : null}
                emptyLabel={t("resources.noFile")}
                optional={slot.optional}
              />
            {/each}
          </div>
        </StaffSection>
      </fieldset>

      <div class="flex flex-wrap items-center justify-end gap-3">
        {#if message}
          <p class={cn("text-sm", message.ok ? "text-muted-foreground" : "text-rose-600 dark:text-rose-400")}>{message.text}</p>
        {/if}
        <Button type="submit" disabled={!dirty || busy} class="rounded-full">{t("generic.save")}</Button>
      </div>
    </form>
  {/if}
{/if}
