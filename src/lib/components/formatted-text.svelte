<script lang="ts">
  import { emojis, emojiSrc } from "$lib/data/index.js";
  import { SITE_URL } from "$lib/config.js";
  import { originOf, splitLinks } from "$lib/links.js";
  import { externalLink } from "$lib/state/external-link.svelte.js";

  let {
    text = "",
    linkify = false,
    class: className,
  }: { text?: string | null; linkify?: boolean; class?: string } = $props();

  const keys = Object.keys(emojis).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(:(?:${keys.join("|")}):)`, "g");
  const siteOrigin = originOf(SITE_URL);

  type Part =
    | { kind: "text"; value: string }
    | { kind: "emoji"; name: string; src: string }
    | { kind: "link"; value: string; href: string; external: boolean };

  const emojify = (value: string): Part[] =>
    value
      .split(pattern)
      .filter((p) => p !== "")
      .map((p): Part => {
        const m = p.match(/^:([^:]+):$/);
        const src = m ? emojiSrc(m[1]) : null;
        return m && src ? { kind: "emoji", name: m[1], src } : { kind: "text", value: p };
      });

  // links first, so an emoji code inside a url stays part of it
  const parts = $derived.by<Part[]>(() => {
    if (!text) return [];
    if (!linkify) return emojify(text);
    return splitLinks(text).flatMap((p): Part[] =>
      p.kind === "link" ? [{ kind: "link", value: p.value, href: p.href, external: p.origin !== siteOrigin }] : emojify(p.value),
    );
  });

  // a plain click on an outside link asks first; middle and modified clicks still open it straight away
  function confirmLeave(event: MouseEvent, href: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    externalLink.confirm(href);
  }
</script>

<span class={className}>
  {#each parts as part, i (i)}
    {#if part.kind === "emoji"}
      <img
        src={part.src}
        alt={`:${part.name}:`}
        title={`:${part.name}:`}
        class="mx-[0.1em] inline-block size-[1.8em] object-contain align-[-0.5em]"
        loading="lazy"
        decoding="async"
      />
    {:else if part.kind === "link"}
      <a
        href={part.href}
        target={part.external ? "_blank" : undefined}
        rel="noopener noreferrer nofollow ugc"
        onclick={part.external ? (event) => confirmLeave(event, part.href) : undefined}
        class="font-medium break-all text-sky-600 hover:text-sky-500 dark:text-sky-400 dark:hover:text-sky-300"
        >{part.value}</a
      >
    {:else}{part.value}{/if}
  {/each}
</span>
