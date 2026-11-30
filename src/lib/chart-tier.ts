import { t } from "$lib/i18n.svelte.js";
import { isSpotlight, type Chart } from "$lib/data/index.js";
import { RiAwardFill, RiStarFill } from "$lib/icons.js";

type Tiered = Pick<Chart, "chart_tier">;

// a Spotlight Chart gets its own badge instead of the staff pick one
export const tierIcon = (chart: Tiered): typeof RiStarFill => (isSpotlight(chart) ? RiAwardFill : RiStarFill);

// short is the label of the compact chart cards
export const tierLabel = (chart: Tiered, short = false): string =>
  t(isSpotlight(chart) ? "generic.spotlight" : short ? "generic.staff" : "generic.staffPick");
