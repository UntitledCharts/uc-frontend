<script lang="ts">
  import { hasMessage, t } from "$lib/i18n.svelte.js";
  import { badgePopover } from "$lib/state/badge-popover.svelte.js";

  const WIDTH = 256;
  const GAP = 8;
  const uid = $props.id();
  let panel = $state<HTMLDivElement | null>(null);

  const badge = $derived(badgePopover.badge);
  const name = $derived(badge && hasMessage(badge.name_key) ? t(badge.name_key) : (badge?.badge ?? ""));
  const description = $derived(badge && hasMessage(badge.description_key) ? t(badge.description_key) : null);

  // under the badge, kept inside the viewport, above it when there's no room below
  const position = $derived.by(() => {
    const rect = badgePopover.anchor;
    if (!rect || typeof window === "undefined") return "";
    const left = Math.min(Math.max(rect.left + rect.width / 2 - WIDTH / 2, 16), window.innerWidth - WIDTH - 16);
    const below = rect.bottom + GAP + 140 < window.innerHeight;
    return below
      ? `left:${left}px;top:${rect.bottom + GAP}px`
      : `left:${left}px;bottom:${window.innerHeight - rect.top + GAP}px`;
  });

  $effect(() => {
    if (!badge) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (panel?.contains(target) || badgePopover.trigger?.contains(target)) return;
      badgePopover.close();
    }
    // focus goes back to the badge, and tab carries on from there
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" && !(e.key === "Tab" && panel?.contains(document.activeElement))) return;
      badgePopover.trigger?.focus();
      badgePopover.close();
    }
    const close = () => badgePopover.close();
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    panel?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  });
</script>

{#if badge}
  <div
    bind:this={panel}
    role="dialog"
    tabindex="-1"
    aria-labelledby={`${uid}-name`}
    style={`width:${WIDTH}px;${position}`}
    class="bg-popover text-popover-foreground ring-foreground/10 fixed z-[60] space-y-2 rounded-2xl p-3.5 shadow-xl ring-1 outline-none"
  >
    <div class="flex items-center gap-3">
      <img src={badge.image} alt="" width="128" height="128" class="size-10 shrink-0" />
      <h2 id={`${uid}-name`} class="font-heading text-base leading-tight font-semibold">{name}</h2>
    </div>
    {#if description}<p class="text-muted-foreground text-sm leading-snug">{description}</p>{/if}
  </div>
{/if}
