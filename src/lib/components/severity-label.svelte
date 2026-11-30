<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import { cn } from "$lib/utils.js";
  import type { Severity } from "$lib/data/index.js";
  import { RiAlertLine, RiErrorWarningLine, RiInformationLine, RiNotification3Line } from "$lib/icons.js";

  // a notification's severity as a small coloured word, so a critical one stands out without alarming
  let { severity, class: className }: { severity: Severity; class?: string } = $props();

  const LOOKS = {
    critical: { icon: RiErrorWarningLine, tone: "text-rose-600 dark:text-rose-400" },
    important: { icon: RiAlertLine, tone: "text-amber-600 dark:text-amber-400" },
    moderate: { icon: RiNotification3Line, tone: "text-sky-600 dark:text-sky-400" },
    informational: { icon: RiInformationLine, tone: "text-muted-foreground" },
  } as const;
  const look = $derived(LOOKS[severity]);
</script>

<span class={cn("inline-flex items-center gap-1 font-medium", look.tone, className)}>
  <look.icon class="size-3.5" />
  {t(`notifications.severity.${severity}`)}
</span>
