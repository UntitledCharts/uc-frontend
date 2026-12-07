<script lang="ts">
  import Seo from "$lib/components/seo.svelte";
  import Button from "$lib/components/button.svelte";
  import Pager from "$lib/components/pager.svelte";
  import Select from "$lib/components/select.svelte";
  import SiteHeader from "$lib/components/site-header.svelte";
  import SiteFooter from "$lib/components/site-footer.svelte";
  import LoginPanel from "$lib/components/login-panel.svelte";
  import FormattedText from "$lib/components/formatted-text.svelte";
  import RichTextView from "$lib/components/rich-text.svelte";
  import SeverityLabel from "$lib/components/severity-label.svelte";
  import ConfirmDialog from "$lib/components/confirm-dialog.svelte";
  import AnswerButtons from "$lib/components/answer-buttons.svelte";
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import { page } from "$app/state";
  import { untrack } from "svelte";
  import { session } from "$lib/state/session.svelte";
  import { PagedList } from "$lib/state/paged-list.svelte.js";
  import { PendingAnswers } from "$lib/state/pending-answers.svelte.js";
  import {
    deleteNotification,
    fetchNotifications,
    fetchUnreadNotifications,
    fullDate,
    markNotificationsRead,
    NOTIFICATION_KINDS,
    relativeTime,
    renderNotification,
    SEVERITIES,
    type NotificationFilter,
    type NotificationKind,
    type Severity,
    type UserNotification,
  } from "$lib/data/index.js";
  import { RiCheckLine, RiDeleteBinLine, RiNotification3Line } from "$lib/icons.js";

  // notifications newest first, by kind, severity and unread from the url; a page marks the ones it shows read
  const PER_PAGE = ["10", "20", "50", "100"] as const;
  type PerPage = (typeof PER_PAGE)[number];
  const perPageOptions = PER_PAGE.map((value) => ({ value, label: value }));
  const START_PER_PAGE: PerPage = "50";
  let perPage = $state<PerPage>(START_PER_PAGE);
  const key = () => session.sessionKey ?? "";

  const KIND_TABS: { kind: NotificationKind | null; key: string }[] = [
    { kind: null, key: "generic.all" },
    { kind: "charts", key: "generic.charts" },
    { kind: "comments", key: "notifications.kinds.comments" },
    { kind: "social", key: "notifications.kinds.social" },
    { kind: "account", key: "generic.account" },
    { kind: "staff", key: "notifications.kinds.staff" },
  ];
  const filter = $derived.by<NotificationFilter>(() => ({
    kind: NOTIFICATION_KINDS.find((k) => k === page.url.searchParams.get("kind")) ?? null,
    severity: SEVERITIES.find((s) => s === page.url.searchParams.get("severity")) ?? null,
    unread: page.url.searchParams.get("unread") === "1",
  }));
  function filterHref(kind: NotificationKind | null, severity: Severity | null, unread = filter.unread): string {
    const query = new URLSearchParams();
    if (kind) query.set("kind", kind);
    if (severity) query.set("severity", severity);
    if (unread) query.set("unread", "1");
    return query.size ? `?${query}` : page.url.pathname;
  }

  // marking them read would empty later pages of an unread list, so that one loads whole and pages here
  let unreadRows: UserNotification[] | null = null;
  // which account and filter the rows belong to, the page size only repaginates them
  const filterSig = () => `${session.user?.sonolus_id ?? ""}:${filter.kind}:${filter.severity}:${filter.unread}`;
  const list = new PagedList<UserNotification>(async (index) => {
    const shown = filter;
    const size = Number(perPage);
    const sig = filterSig();
    const sessionKey = key();
    // a load that outlived its account or filter marks nothing read and fills nothing, the newer one does
    const stale = () => filterSig() !== sig || key() !== sessionKey;
    if (!shown.unread) {
      const result = await fetchNotifications(fetch, sessionKey, index, size, shown);
      return stale() ? null : result;
    }
    let rows = unreadRows;
    if (!rows) {
      rows = await fetchUnreadNotifications(fetch, sessionKey, shown);
      if (!rows || stale()) return null;
      unreadRows = rows;
    }
    return { data: rows.slice(index * size, (index + 1) * size), pageCount: Math.max(1, Math.ceil(rows.length / size)) };
  });

  // invites and offers on screen can be answered while they're pending, which one list call tells for all;
  // new rows with one it doesn't know yet ask again
  const pending = new PendingAnswers();
  const answers = $derived(list.items.flatMap((item) => renderNotification(item).answer ?? []));
  $effect(() => {
    const sessionKey = session.sessionKey;
    const shown = answers;
    untrack(() => {
      pending.forAccount(sessionKey);
      if (sessionKey && shown.some((answer) => !pending.known(answer))) void pending.load(fetch, sessionKey);
    });
  });

  // what's on screen is read, a load that was replaced before it showed marks nothing
  $effect(() => {
    const shownItems = list.items;
    const sessionKey = session.sessionKey;
    if (!sessionKey || !shownItems.length) return;
    markNotificationsRead(sessionKey, shownItems).then((res) => {
      if (res.ok && sessionKey === session.sessionKey) void session.refreshUnread();
    });
  });

  let filterFor = filterSig();
  let sizeFor: PerPage = START_PER_PAGE;
  $effect.pre(() => {
    const sig = filterSig();
    if (sig === filterFor && perPage === sizeFor) return;
    // another filter's rows would show until the new ones come in
    if (sig !== filterFor) unreadRows = null;
    filterFor = sig;
    sizeFor = perPage;
    list.items = [];
    list.page = 1;
  });
  // the page can open before the stored session has loaded
  $effect(() => {
    void perPage;
    void filter;
    void list.page;
    if (session.isLoggedIn) list.fetch();
  });

  const tab = "shrink-0 rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors md:w-full";
  const tabState = (on: boolean) => (on ? "bg-accent text-accent-foreground font-medium" : "hover:bg-muted");
  const pill = "inline-flex h-8 items-center rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors";
  const pillState = (on: boolean) => (on ? "border-primary/50 bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground");

  let confirming = $state<UserNotification | null>(null);
  let confirmOpen = $state(false);
  async function remove(): Promise<string | null> {
    const item = confirming;
    if (!item) return null;
    const res = await deleteNotification(key(), item.id);
    if (!res.ok) return t("generic.error");
    list.items = list.items.filter((other) => other.id !== item.id);
    unreadRows = unreadRows?.filter((other) => other.id !== item.id) ?? null;
    // the last one on a later page goes back a page instead of showing nothing
    if (!list.items.length && list.page > 1) list.page -= 1;
    return null;
  }
</script>

<Seo title={t("generic.notifications")} metaTitle="Notifications" />

<SiteHeader />

{#if session.loading}
  <main class="mx-auto flex min-h-[50vh] max-w-5xl items-center justify-center px-4 py-20">
    <span class="loading loading-spinner text-muted-foreground size-8"></span>
  </main>
{:else if !session.isLoggedIn}
  <LoginPanel />
{:else}
  <main class="mx-auto flex max-w-5xl flex-col px-4 py-6 sm:px-6 sm:py-8">
    <section class="bg-card flex min-h-[28rem] flex-col overflow-hidden rounded-3xl border">
      <header class="flex items-center justify-between gap-4 p-5 sm:p-6">
        <h1 class="font-heading text-2xl font-bold tracking-tight">{t("generic.notifications")}</h1>
        <div class="text-muted-foreground flex items-center gap-2 text-sm">
          <span class="hidden sm:inline">{t("generic.perPage")}</span>
          <Select bind:value={perPage} options={perPageOptions} ariaLabel={t("generic.perPage")} compact class="w-20" />
        </div>
      </header>

      <div class="flex flex-1 flex-col border-t md:flex-row">
        <nav
          aria-label={t("notifications.kindsLabel")}
          class="flex shrink-0 gap-1 overflow-x-auto p-3 [scrollbar-width:none] md:w-56 md:flex-col md:overflow-visible md:p-4 [&::-webkit-scrollbar]:hidden"
        >
          {#each KIND_TABS as item (item.key)}
            <a
              href={filterHref(item.kind, filter.severity)}
              data-sveltekit-noscroll
              data-sveltekit-keepfocus
              aria-current={filter.kind === item.kind ? "page" : undefined}
              class={cn(tab, tabState(filter.kind === item.kind))}
            >
              {t(item.key)}
            </a>
          {/each}
        </nav>

        <div class="bg-border h-px w-full shrink-0 md:h-auto md:w-px"></div>

        <div class="flex min-w-0 flex-1 flex-col">
          <div class="flex gap-1.5 overflow-x-auto border-b p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label={t("notifications.severityLabel")}>
            {#each [null, ...SEVERITIES] as level (level)}
              <a
                href={filterHref(filter.kind, level)}
                data-sveltekit-noscroll
                data-sveltekit-keepfocus
                aria-current={filter.severity === level ? "page" : undefined}
                class={cn(pill, pillState(filter.severity === level))}
              >
                {level ? t(`notifications.severity.${level}`) : t("generic.all")}
              </a>
            {/each}
            <a
              href={filterHref(filter.kind, filter.severity, !filter.unread)}
              data-sveltekit-noscroll
              data-sveltekit-keepfocus
              role="switch"
              aria-checked={filter.unread}
              class={cn(pill, pillState(filter.unread), "ml-auto gap-1.5")}
            >
              {#if filter.unread}<RiCheckLine class="size-3.5" />{/if}
              {t("notifications.unreadOnly")}
            </a>
          </div>
          {#if list.loading && !list.items.length}
            <div class="space-y-2 p-4">
              {#each Array(6) as _, i (i)}
                <div class="bg-muted/50 h-16 animate-pulse rounded-lg motion-reduce:animate-none"></div>
              {/each}
            </div>
          {:else if list.failed}
            <div class="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-3 px-6 py-16 text-center text-sm">
              <p>{t("generic.error")}</p>
              <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={list.fetch}>{t("generic.tryAgain")}</Button>
            </div>
          {:else if !list.items.length}
            <div class="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
              <RiNotification3Line class="text-muted-foreground/50 mb-4 size-12" />
              <h2 class="text-lg font-medium">{t("notifications.emptyTitle")}</h2>
              <p class="text-muted-foreground mt-1 max-w-sm text-sm">
                {filter.kind || filter.severity || filter.unread ? t("notifications.emptyFiltered") : t("notifications.emptyBody")}
              </p>
            </div>
          {:else}
            <ul class="divide-border flex-1 divide-y">
              {#each list.items as item (item.id)}
                {@const shown = renderNotification(item)}
                <li class={cn("flex items-start gap-3 px-4 py-3", !item.is_read && "bg-primary/5")}>
                  <span class={cn("mt-2 size-2 shrink-0 rounded-full", item.is_read ? "bg-transparent" : "bg-primary")} aria-hidden="true"></span>
                  <div class="min-w-0 flex-1">
                    {#if shown.href}
                      <a href={shown.href} class="link block text-sm font-medium wrap-break-word">
                        <RichTextView parts={shown.title} />
                      </a>
                    {:else}
                      <p class="text-sm font-medium wrap-break-word"><RichTextView parts={shown.title} /></p>
                    {/if}
                    {#if shown.body}
                      <p class="text-muted-foreground mt-0.5 text-sm wrap-break-word whitespace-pre-line">
                        <RichTextView parts={shown.body} linkify={item.template === null} />
                      </p>
                    {/if}
                    {#if shown.quote}
                      <div class="bg-muted/50 mt-2 space-y-0.5 rounded-lg border px-3 py-2 text-xs">
                        <p class="text-muted-foreground font-semibold">{shown.quote.label}</p>
                        <p class="text-muted-foreground wrap-break-word whitespace-pre-line"><FormattedText text={shown.quote.text} /></p>
                      </div>
                    {/if}
                    {#if shown.answer}
                      <AnswerButtons {pending} answer={shown.answer} />
                    {/if}
                    <p class="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
                      <SeverityLabel severity={item.severity} />
                      <span aria-hidden="true">·</span>
                      <time datetime={item.created_at} title={fullDate(item.created_at)}>{relativeTime(item.created_at)}</time>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={t("notifications.delete")}
                    title={t("notifications.delete")}
                    onclick={() => {
                      confirming = item;
                      confirmOpen = true;
                    }}
                    class="text-muted-foreground hover:bg-muted grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:text-rose-500 disabled:opacity-50"
                  >
                    <RiDeleteBinLine class="size-4" />
                  </button>
                </li>
              {/each}
            </ul>
            {#if list.pageCount > 1}
              <div class="border-t p-4">
                <Pager count={list.pageCount * Number(perPage)} perPage={Number(perPage)} bind:page={list.page} />
              </div>
            {/if}
          {/if}
        </div>
      </div>
    </section>
  </main>
{/if}

<ConfirmDialog bind:open={confirmOpen} title={t("notifications.deleteTitle")} confirmLabel={t("generic.delete")} danger onconfirm={remove} />

<SiteFooter />
