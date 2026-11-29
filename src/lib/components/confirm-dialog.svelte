<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import type { Snippet } from "svelte";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import TypeToConfirm from "./type-to-confirm.svelte";

  // asks before a staff action, requireText locks it until typed, onconfirm returns an error or null
  let {
    open = $bindable(false),
    title,
    body,
    confirmLabel,
    danger = false,
    requireText,
    onconfirm,
    children,
  }: {
    open?: boolean;
    title: string;
    body?: string;
    confirmLabel: string;
    danger?: boolean;
    requireText?: string;
    onconfirm: () => Promise<string | null>;
    children?: Snippet;
  } = $props();

  const uid = $props.id();
  let typed = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);
  const locked = $derived(!!requireText && typed.trim().toLowerCase() !== requireText.trim().toLowerCase());

  $effect(() => {
    if (!open) return;
    typed = "";
    error = null;
  });

  async function confirm() {
    if (busy || locked) return;
    busy = true;
    error = await onconfirm();
    busy = false;
    if (!error) open = false;
  }
</script>

<Modal bind:open labelledby={`${uid}-title`}>
  <div role="alertdialog" aria-labelledby={`${uid}-title`} class="space-y-4 p-1">
    <div class="space-y-1.5">
      <h2 id={`${uid}-title`} class="text-lg font-semibold">{title}</h2>
      {#if body}<p class="text-muted-foreground text-sm">{body}</p>{/if}
    </div>
    {@render children?.()}
    {#if requireText}
      <TypeToConfirm template={t("staff.typeToConfirm")} name={requireText} bind:value={typed} />
    {/if}
    {#if error}<p role="alert" class="text-sm text-rose-600 dark:text-rose-400">{error}</p>{/if}
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button variant="outline" type="button" class="rounded-full" onclick={() => (open = false)}>{t("generic.cancel")}</Button>
      <Button
        type="button"
        disabled={busy || locked}
        onclick={confirm}
        class={cn("rounded-full", danger && "border-rose-600 bg-rose-600 text-white hover:bg-rose-700")}
      >
        {confirmLabel}
      </Button>
    </div>
  </div>
</Modal>
