import { redirect } from "@sveltejs/kit";
import type { PageLoad } from "./$types";

// the staff dashboard opens on its first tab
export const load: PageLoad = async ({ parent }) => {
  const { permissions } = await parent();
  redirect(307, permissions.includes("chart.review") ? "/staff/queue" : "/staff/charts");
};
