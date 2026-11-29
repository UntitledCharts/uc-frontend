<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import Button from "./button.svelte";

  // save and reset for staged changes, the result shows in the same row so nothing moves
  let {
    dirty,
    busy,
    message,
    onsave,
    onreset,
    submit = false,
  }: {
    dirty: boolean;
    busy: boolean;
    message: { ok: boolean; text: string } | null;
    onsave?: () => void;
    onreset: () => void;
    submit?: boolean;
  } = $props();
</script>

<div class="flex items-center justify-end gap-2 border-t pt-3">
  <p
    aria-live="polite"
    title={message?.text}
    class={cn("min-w-0 flex-1 truncate text-sm", message?.ok ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}
  >
    {message?.text ?? ""}
  </p>
  <Button type="button" variant="outline" size="sm" disabled={!dirty || busy} onclick={onreset} class="shrink-0 rounded-full">
    {t("generic.reset")}
  </Button>
  <Button type={submit ? "submit" : "button"} size="sm" disabled={!dirty || busy} onclick={submit ? undefined : onsave} class="shrink-0 rounded-full">
    {busy ? t("generic.saving") : t("generic.save")}
  </Button>
</div>
