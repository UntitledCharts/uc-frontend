<script lang="ts">
	import { ModeWatcher } from "mode-watcher";
	import MobileNav from "$lib/components/mobile-nav.svelte";
	import LoginModal from "$lib/components/login-modal.svelte";
	import SessionExpiredNotice from "$lib/components/session-expired-notice.svelte";
	import AuthorCard from "$lib/components/author-card.svelte";
	import BadgePopover from "$lib/components/badge-popover.svelte";
	import ExternalLinkDialog from "$lib/components/external-link-dialog.svelte";
	import { onMount, untrack } from "svelte";
	import { session } from "$lib/state/session.svelte";
	import { restoreAccent } from "$lib/state/accent.js";
	import { loadPrefs } from "$lib/state/preferences.svelte.js";
	import { useMessages } from "$lib/i18n.svelte.js";
	import { useSiteAssets } from "$lib/state/site-assets.svelte.js";
	import { useOfficialTags } from "$lib/state/official-tags.svelte.js";
	import { afterNavigate, beforeNavigate } from "$app/navigation";
	import { setPendingNavigation } from "$lib/load-failure.js";
	import { dev } from "$app/environment";
	import { ADSENSE_SRC, adScript, adsReady, watchForVisitor } from "$lib/state/ads.svelte.js";
	import { ADS_ENABLED } from "$lib/config.js";
	import { fontCss } from "$lib/fonts.js";

	let { children, data } = $props();

	beforeNavigate(({ to, willUnload }) => setPendingNavigation(!willUnload && to?.url ? to.url.href : null));
	afterNavigate(() => setPendingNavigation(null));
	import "../app.css";

	$effect.pre(() => {
		useMessages(data.lang, data.messages);
		useSiteAssets(data.defaultBanner);
		useOfficialTags(data.officialTags);
	});
	untrack(() => {
		useMessages(data.lang, data.messages);
		useSiteAssets(data.defaultBanner);
		useOfficialTags(data.officialTags);
	});

	// the ad script waits for the session, so mods and admins never load it
	$effect(() => {
		if (dev || !ADS_ENABLED || !adsReady() || document.querySelector(`script[src="${ADSENSE_SRC}"]`)) return;
		const script = document.createElement("script");
		script.async = true;
		script.src = ADSENSE_SRC;
		script.crossOrigin = "anonymous";
		script.onerror = () => (adScript.failed = true);
		document.head.append(script);
	});

	onMount(() => {
		restoreAccent();
		loadPrefs();
		session.init();
		if (!dev && ADS_ENABLED) return watchForVisitor();
	});

	// notifications that came in meanwhile show up once the tab is looked at again
	$effect(() => {
		const refresh = () => {
			if (document.visibilityState === "visible") session.refreshUnread();
		};
		const timer = setInterval(refresh, 120_000);
		document.addEventListener("visibilitychange", refresh);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", refresh);
		};
	});
</script>

<svelte:head>
	<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
	<link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
	{@html `<style id="site-fonts">${fontCss()}</style>`}
</svelte:head>

<ModeWatcher defaultMode="dark" />

<!-- every page's footer is its last child, so it sits at the bottom of short pages -->
<div class="flex min-h-svh flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] *:w-full md:pb-0">
	{@render children()}
</div>

<MobileNav />

<LoginModal />

<SessionExpiredNotice />

<AuthorCard />

<BadgePopover />

<ExternalLinkDialog />
