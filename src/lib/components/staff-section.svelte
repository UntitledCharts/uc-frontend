<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import type { Component, Snippet } from "svelte";
  import Button from "./button.svelte";
  import { cn } from "$lib/utils.js";

  // a staff page card, list sections get their loading, failed and empty states here, tabs stay above them
  let {
    title,
    icon: Icon,
    hint,
    list,
    actions,
    tabs,
    children,
    class: className,
  }: {
    title: string;
    icon?: Component<{ class?: string }>;
    hint?: string;
    list?: { loading: boolean; failed: boolean; empty: boolean; emptyText: string; retry: () => void };
    actions?: Snippet;
    tabs?: Snippet;
    children: Snippet;
    class?: string;
  } = $props();
</script>

<section class={cn("bg-card min-w-0 space-y-4 rounded-3xl border p-4 sm:p-5", className)}>
  <div class="flex flex-wrap items-start justify-between gap-2">
    <div class="min-w-0 space-y-0.5">
      <h2 class="inline-flex items-center gap-2 text-base font-semibold">
        {#if Icon}<Icon class="text-primary size-5" />{/if}
        {title}
      </h2>
      {#if hint}<p class="text-muted-foreground text-sm">{hint}</p>{/if}
    </div>
    {@render actions?.()}
  </div>
  {@render tabs?.()}
  {#if list?.loading}
    <div class="space-y-1.5">
      {#each Array(3) as _, i (i)}
        <div class="bg-muted/40 h-12 animate-pulse rounded-xl motion-reduce:animate-none"></div>
      {/each}
    </div>
  {:else if list?.failed}
    <div class="text-muted-foreground flex flex-col items-center gap-3 py-6 text-center text-sm">
      <p>{t("generic.error")}</p>
      <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={list.retry}>{t("generic.tryAgain")}</Button>
    </div>
  {:else if list?.empty}
    <p class="text-muted-foreground py-6 text-center text-sm">{list.emptyText}</p>
  {:else}
    {@render children()}
  {/if}
</section>
