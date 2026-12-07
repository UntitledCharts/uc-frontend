<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { session } from "$lib/state/session.svelte";
  import { fetchProfile, profileUrl, userPath, type Account, type AccountSummary, type ProfileViewer } from "$lib/data/index.js";
  import CoverArt from "./cover-art.svelte";
  import FormattedText from "./formatted-text.svelte";
  import FollowButton from "./follow-button.svelte";

  // whoever made the chart, the owner first and then the collaborators it credits, each with a Follow button
  let { owner, credited }: { owner: AccountSummary; credited: AccountSummary[] } = $props();

  type Row = { summary: AccountSummary; account: Account | null; viewer: ProfileViewer | null };
  let rows = $state<Row[]>([]);

  $effect(() => {
    const people = [owner, ...credited.filter((c) => c.id !== owner.id)];
    const key = session.loading ? undefined : session.sessionKey;
    rows = people.map((summary) => ({ summary, account: null, viewer: null }));
    if (key === undefined) return;
    let alive = true;
    Promise.all(people.map((p) => fetchProfile(fetch, p.id, key))).then((profiles) => {
      if (!alive) return;
      rows = people.map((summary, i) => ({ summary, account: profiles[i]?.account ?? null, viewer: profiles[i]?.viewer ?? null }));
    });
    return () => {
      alive = false;
    };
  });
</script>

<ul class="space-y-2">
  {#each rows as row, i (row.summary.id)}
    <li class="flex items-center gap-3">
      <a href={userPath(row.summary.handle)} class="flex min-w-0 flex-1 items-center gap-2.5">
        <CoverArt
          id={row.summary.id}
          title={row.summary.username}
          src={row.account ? profileUrl(row.account) : null}
          rounded="rounded-full"
          class="size-9 shrink-0 text-sm"
        />
        <span class="min-w-0">
          <span class="link block truncate text-sm font-semibold"><FormattedText text={row.summary.username} /></span>
          <span class="text-muted-foreground block text-xs">
            {i === 0 ? t("social.owner") : t("social.collaborator")} · <span class="tabular-nums">#{row.summary.handle}</span>
          </span>
        </span>
      </a>
      <FollowButton accountId={row.summary.id} bind:viewer={rows[i].viewer} size="sm" />
    </li>
  {/each}
</ul>
