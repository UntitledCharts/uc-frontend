<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Seo from "$lib/components/seo.svelte";
  import StaffLookup from "$lib/components/staff-lookup.svelte";
  import { chartIdIn, staffChartPath } from "$lib/data/index.js";

  const path = (text: string) => {
    const id = chartIdIn(text);
    return id ? staffChartPath(id) : null;
  };
</script>

<Seo title={t("generic.charts")} metaTitle="Staff charts" />

<StaffLookup
  title={t("staff.openChart")}
  hint={t("staff.openChartHint")}
  placeholder={t("staff.chartIdPlaceholder")}
  invalid={t("staff.invalidChartId")}
  {path}
/>
