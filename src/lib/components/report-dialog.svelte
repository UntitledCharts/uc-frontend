<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { onMount } from "svelte";
  import { session } from "$lib/state/session.svelte";
  import { DEFAULT_LIMITS, fetchLimits } from "$lib/data/limits.js";
  import { reasonName, reportFailure, reportReasons, sendReport, type ReportSubject } from "$lib/data/index.js";
  import Modal from "./modal.svelte";
  import Button from "./button.svelte";
  import { RiCheckLine, RiFlagLine } from "$lib/icons.js";
  import CharCount from "./char-count.svelte";

  // reporting a chart or comment takes a reason, a replay only an explanation
  let { open = $bindable(false), subject }: { open?: boolean; subject: ReportSubject | null } = $props();

  const uid = $props.id();
  const TITLES = { chart: "report.chartTitle", comment: "report.commentTitle", replay: "report.replayTitle" } as const;
  const inputClass =
    "bg-background focus-visible:ring-ring/50 w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-2";

  let reasons = $state<string[] | null>(null);
  let failed = $state(false);
  let reason = $state("");
  let explanation = $state("");
  let busy = $state(false);
  let error = $state<string | null>(null);
  let sent = $state(false);
  let limit = $state(DEFAULT_LIMITS.text.report_explanation);

  const replay = $derived(subject?.kind === "replay");

  onMount(() => {
    fetchLimits().then((l) => (limit = l.text.report_explanation));
  });

  async function load(kind: "chart" | "comment") {
    failed = false;
    reasons = null;
    const list = await reportReasons();
    failed = !list;
    reasons = list ? list[kind] : null;
  }

  // every opening starts a fresh form, and ignores what an earlier opening's submission returns
  let opening = 0;
  $effect(() => {
    if (!open || !subject) return;
    opening++;
    const kind = subject.kind;
    reason = "";
    explanation = "";
    error = null;
    sent = false;
    busy = false;
    if (kind !== "replay") load(kind);
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const key = session.sessionKey;
    if (!key || !subject || busy) return;
    const text = explanation.trim();
    if (replay && !text) {
      error = t("generic.required", [t("report.explanation")]);
      return;
    }
    busy = true;
    error = null;
    const mine = opening;
    const res = await sendReport(key, subject, replay ? null : reason, text || null);
    if (mine !== opening) return;
    busy = false;
    if (res.ok) sent = true;
    else error = reportFailure(res);
  }
</script>

<Modal bind:open labelledby={`${uid}-title`}>
  {#if subject}
    {#if sent}
      <div class="space-y-4 p-1 text-center">
        <span class="mx-auto grid size-12 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <RiCheckLine class="size-6" />
        </span>
        <div class="space-y-1.5">
          <h2 id={`${uid}-title`} class="text-lg font-semibold">{t("report.sentTitle")}</h2>
          <p class="text-muted-foreground text-sm">{t("report.sentBody")}</p>
        </div>
        <Button type="button" class="w-full rounded-full" onclick={() => (open = false)}>{t("generic.close")}</Button>
      </div>
    {:else}
      <form onsubmit={submit} class="space-y-4 p-1">
        <div class="space-y-1.5">
          <h2 id={`${uid}-title`} class="inline-flex items-center gap-2 text-lg font-semibold">
            <RiFlagLine class="size-5 text-rose-500" />
            {t(TITLES[subject.kind])}
          </h2>
          <p class="text-muted-foreground text-sm">{replay ? t("report.replayHint") : t("report.hint")}</p>
        </div>

        {#if subject.kind !== "replay"}
          <fieldset class="space-y-2">
            <legend class="mb-2 text-sm font-medium">{t("report.reason")}</legend>
            {#if failed}
              <div class="text-muted-foreground flex items-center justify-between gap-3 rounded-xl border border-dashed px-3 py-2.5 text-sm">
                <p>{t("generic.error")}</p>
                <Button type="button" size="sm" variant="outline" class="rounded-full" onclick={() => load(subject.kind === "comment" ? "comment" : "chart")}>
                  {t("generic.tryAgain")}
                </Button>
              </div>
            {:else if reasons === null}
              <p class="text-muted-foreground text-sm">{t("generic.loading")}</p>
            {:else}
              <div class="grid gap-1.5 sm:grid-cols-2">
                {#each reasons as id (id)}
                  <label
                    class="has-checked:border-primary/50 has-checked:bg-primary/10 hover:bg-muted/50 flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors"
                  >
                    <input type="radio" name={`${uid}-reason`} value={id} bind:group={reason} required class="accent-primary size-4 shrink-0" />
                    {reasonName(subject.kind, id)}
                  </label>
                {/each}
              </div>
            {/if}
          </fieldset>
        {/if}

        <label class="block space-y-1.5">
          <span class="flex items-baseline justify-between gap-2">
            <span class="text-sm font-medium">
              {t("report.explanation")}
              {#if !replay}<span class="text-muted-foreground font-normal">{t("generic.optional")}</span>{/if}
            </span>
            <CharCount value={explanation} max={limit} />
          </span>
          <textarea bind:value={explanation} rows={4} maxlength={limit} required={replay} class={inputClass}></textarea>
        </label>

        {#if error}<p role="alert" class="text-sm text-rose-500">{error}</p>{/if}

        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" type="button" class="rounded-full" onclick={() => (open = false)}>{t("generic.cancel")}</Button>
          <Button type="submit" disabled={busy || (!replay && !reasons)} class="rounded-full">
            <RiFlagLine class="size-4" />
            {busy ? t("generic.sending") : t("report.send")}
          </Button>
        </div>
      </form>
    {/if}
  {/if}
</Modal>
