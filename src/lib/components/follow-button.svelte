<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { page } from "$app/state";
  import { session } from "$lib/state/session.svelte";
  import { followAccount, loginPath, setFollowBell, socialFailure, unfollowAccount, type ProfileViewer, type Result } from "$lib/data/index.js";
  import {
    RiNotification3Fill,
    RiNotificationOffLine,
    RiUserAddLine,
    RiUserFollowLine,
    RiUserUnfollowLine,
  } from "$lib/icons.js";

  // Follow, or Following with the bell for new charts next to it; logged out it leads to the login page.
  // Nothing shows on the viewer's own account or before their follow state is known.
  let {
    accountId,
    viewer = $bindable(),
    size = "default",
    class: className,
  }: {
    accountId: string;
    viewer: ProfileViewer | null;
    size?: "default" | "sm";
    class?: string;
  } = $props();

  // the optimistic viewer of the request in flight; a newer viewer (another account, a reload) takes over
  let pending = $state<ProfileViewer | null>(null);
  const busy = $derived(pending !== null && pending === viewer);
  let error = $state<string | null>(null);

  $effect(() => {
    void accountId;
    error = null;
  });

  const own = $derived(session.user?.sonolus_id === accountId);
  const height = $derived(size === "sm" ? "h-8 px-3 text-xs" : "h-11 px-4 text-sm");
  const square = $derived(size === "sm" ? "size-8" : "size-11");

  async function run(action: (key: string) => Promise<Result>, next: ProfileViewer) {
    const key = session.sessionKey;
    if (!key || !viewer || busy) return;
    const before = viewer;
    viewer = next;
    const mine = viewer;
    pending = mine;
    error = null;
    const res = await action(key);
    if (pending === mine) pending = null;
    if (!res.ok && viewer === mine) {
      // unfollowed somewhere else since this page loaded
      viewer = res.code === "error.follow.not_following" ? { ...before, following: false, notify: false } : before;
      error = socialFailure(res);
    }
  }

  const follow = () => run((key) => followAccount(key, accountId), { following: true, notify: true, blocked: false });
  const unfollow = () => run((key) => unfollowAccount(key, accountId), { ...viewer!, following: false, notify: false });
  const bell = () => {
    const notify = !viewer!.notify;
    return run((key) => setFollowBell(key, accountId, notify), { ...viewer!, notify });
  };
</script>

{#if !own && !session.loading}
  {#if !session.isLoggedIn}
    <a
      href={loginPath(page.url)}
      class={cn("bg-primary text-primary-foreground! inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl font-semibold transition-opacity hover:opacity-90", height, className)}
    >
      <RiUserAddLine class="size-4" />{t("social.follow")}
    </a>
  {:else if viewer && !viewer.blocked}
    <div class={cn("flex shrink-0 flex-col items-end gap-1", className)}>
      <div class="flex gap-1.5">
        {#if viewer.following}
          <button
            type="button"
            disabled={busy}
            onclick={unfollow}
            class={cn("group hover:bg-muted inline-flex items-center justify-center gap-1.5 rounded-xl border font-semibold transition-colors disabled:opacity-60", height)}
          >
            <RiUserFollowLine class="size-4 group-hover:hidden" />
            <RiUserUnfollowLine class="hidden size-4 group-hover:block" />
            <span class="group-hover:hidden">{t("social.following")}</span>
            <span class="hidden group-hover:inline">{t("social.unfollow")}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onclick={bell}
            aria-pressed={viewer.notify}
            aria-label={viewer.notify ? t("social.bellOn") : t("social.bellOff")}
            title={viewer.notify ? t("social.bellOn") : t("social.bellOff")}
            class={cn("hover:bg-muted grid shrink-0 place-items-center rounded-xl border transition-colors disabled:opacity-60", square, viewer.notify && "text-primary")}
          >
            {#if viewer.notify}<RiNotification3Fill class="size-4" />{:else}<RiNotificationOffLine class="size-4" />{/if}
          </button>
        {:else}
          <button
            type="button"
            disabled={busy}
            onclick={follow}
            class={cn("bg-primary text-primary-foreground inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-opacity hover:opacity-90 disabled:opacity-60", height)}
          >
            <RiUserAddLine class="size-4" />{t("social.follow")}
          </button>
        {/if}
      </div>
      {#if error}<p role="alert" class="text-xs text-rose-500">{error}</p>{/if}
    </div>
  {/if}
{/if}
