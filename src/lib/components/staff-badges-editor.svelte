<script lang="ts">
  import { hasMessage, t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { invalidateAll } from "$app/navigation";
  import { session } from "$lib/state/session.svelte";
  import { removeBadge, setBadge, staffFailure } from "$lib/data/staff.js";
  import { fetchBadgeCatalog, type Account, type BadgeInfo } from "$lib/data/index.js";
  import SaveBar from "./save-bar.svelte";

  // badges an account holds, only grantable ones can change and those are staged until saved
  let { account, locked }: { account: Account; locked: boolean } = $props();

  let catalog = $state<BadgeInfo[]>([]);
  let draft = $state<string[]>([]);
  let busy = $state(false);
  let message = $state<{ ok: boolean; text: string } | null>(null);
  const key = () => session.sessionKey ?? "";

  const grantable = $derived(catalog.filter((badge) => badge.kind === "grantable"));
  const fixed = $derived(account.badges.filter((held) => !grantable.some((badge) => badge.badge === held.badge)));
  const saved = $derived(grantable.filter((badge) => account.badges.some((held) => held.badge === badge.badge)).map((badge) => badge.badge));
  const dirty = $derived(draft.length !== saved.length || draft.some((badge) => !saved.includes(badge)));
  const label = (nameKey: string, fallback: string) => (hasMessage(nameKey) ? t(nameKey) : fallback);

  $effect(() => {
    fetchBadgeCatalog(fetch).then((list) => (catalog = list));
  });
  $effect(() => {
    draft = [...saved];
  });

  function toggle(badge: string) {
    message = null;
    draft = draft.includes(badge) ? draft.filter((b) => b !== badge) : [...draft, badge];
  }

  function reset() {
    draft = [...saved];
    message = null;
  }

  async function save() {
    // fixed before the first request, so a refresh while saving can't drop staged changes
    const id = account.sonolus_id;
    const changes = grantable
      .map((badge) => ({ badge: badge.badge, want: draft.includes(badge.badge) }))
      .filter((change) => change.want !== saved.includes(change.badge));
    busy = true;
    message = null;
    for (const { badge, want } of changes) {
      const res = want ? await setBadge(key(), id, badge, 1) : await removeBadge(key(), id, badge);
      if (!res.ok) {
        message = { ok: false, text: staffFailure(res) };
        break;
      }
    }
    if (!message) message = { ok: true, text: t("generic.saved") };
    busy = false;
    await invalidateAll();
  }
</script>

<div class="space-y-3">
  {#if fixed.length}
    <ul class="flex flex-wrap gap-2">
      {#each fixed as badge (badge.badge)}
        <li class="bg-muted/50 inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm">
          <img src={badge.image} alt="" class="size-5" />
          {label(badge.name_key, badge.badge)}
        </li>
      {/each}
    </ul>
  {/if}
  {#if grantable.length}
    <ul class="flex flex-wrap gap-2">
      {#each grantable as badge (badge.badge)}
        <li>
          <label class={cn("flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm", locked || busy ? "opacity-70" : "hover:bg-muted/40 cursor-pointer")}>
            <input
              type="checkbox"
              checked={draft.includes(badge.badge)}
              disabled={locked || busy}
              onchange={() => toggle(badge.badge)}
              class="checkbox checkbox-sm checkbox-primary shrink-0 rounded-[4px]"
            />
            {#if badge.image}<img src={badge.image} alt="" class="size-5" />{/if}
            {label(badge.name_key, badge.badge)}
          </label>
        </li>
      {/each}
    </ul>
  {/if}
  {#if !fixed.length && !grantable.length}
    <p class="text-muted-foreground text-sm">{t("staff.noBadges")}</p>
  {/if}
</div>
<SaveBar {dirty} {busy} {message} onsave={save} onreset={reset} />
