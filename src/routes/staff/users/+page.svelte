<script lang="ts">
  import { t } from "$lib/i18n.svelte.js";
  import Seo from "$lib/components/seo.svelte";
  import StaffLookup from "$lib/components/staff-lookup.svelte";
  import { accountRefIn, staffUserPath } from "$lib/data/index.js";

  const path = (text: string) => {
    const ref = accountRefIn(text);
    return ref ? staffUserPath(ref) : null;
  };
</script>

<Seo title={t("generic.users")} metaTitle="Staff users" />

<StaffLookup
  title={t("staff.openUser")}
  hint={t("staff.openUserHint")}
  placeholder={t("staff.accountPlaceholder")}
  invalid={t("staff.invalidAccount")}
  {path}
/>
