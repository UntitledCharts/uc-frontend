import { error } from "@sveltejs/kit";
import { fetchChart, fetchChartReports, fetchRevisions } from "$lib/data/index.js";
import { storedSessionKey } from "$lib/state/session.svelte";
import type { PageLoad } from "./$types";

// missing or hidden charts are the site's 404, revisions stay null without chart.review and reports without report.manage
export const load: PageLoad = async ({ params, fetch, parent }) => {
  const { permissions } = await parent();
  const key = storedSessionKey();
  if (!key) error(404);
  const [chart, revisions, reports] = await Promise.all([
    fetchChart(fetch, params.id, key, true),
    permissions.includes("chart.review") ? fetchRevisions(fetch, params.id, key) : Promise.resolve(null),
    permissions.includes("report.manage") ? fetchChartReports(fetch, params.id, key) : Promise.resolve(null),
  ]);
  if (!chart) error(404);
  return { chart, revisions, reports };
};
