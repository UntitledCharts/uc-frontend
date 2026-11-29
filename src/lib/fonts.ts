import data from "./fonts.json";

// the site fonts (fonts.json, edited by hand, names included). a font is chosen per language group
// and applies to all text in its languages, so han takes each language's regional form
export type FontGroup = keyof typeof data.groups;
export type FontId = keyof typeof data.fonts;
export type FontChoices = Partial<Record<FontGroup, FontId>>;

// names: what a picker calls the font in each group, official: its own family name there,
// stacks: its css stack per group, a group without one can't pick the font
type FontEntry = {
  names: Partial<Record<FontGroup, string>>;
  official: Partial<Record<FontGroup, string>>;
  stacks: Partial<Record<FontGroup, string[]>>;
};

const GROUPS = data.groups as Record<FontGroup, { langs: string[]; sample: string }>;
const FONTS = data.fonts as Record<FontId, FontEntry>;
const FONT_GROUPS = Object.keys(GROUPS) as FontGroup[];
const DEFAULT_FONT = data.default as FontId;

const GENERIC = /^(-apple-system|BlinkMacSystemFont|system-ui|ui-[a-z-]+|sans-serif|serif|monospace|cursive|fantasy)$/;
const family = (name: string): string => (GENERIC.test(name) ? name : `"${name}"`);

const fontStack = (id: FontId, group: FontGroup): string =>
  (FONTS[id].stacks[group] ?? FONTS[DEFAULT_FONT].stacks[group] ?? []).map(family).join(", ");

// one rule per group from the choices, a group without one (or with a font it can't use) gets the
// default. the theme's font utilities read --font-site, and an element with its own lang applies it
export function fontCss(chosen: FontChoices = {}): string {
  const stack = (g: FontGroup) => {
    const pick = chosen[g];
    return fontStack(pick && FONTS[pick].stacks[g] ? pick : DEFAULT_FONT, g);
  };
  const rules = FONT_GROUPS.map((g) => `${GROUPS[g].langs.map((l) => `:lang(${l})`).join(", ")} { --font-site: ${stack(g)}; }`);
  return [
    "@layer base {",
    `:root { --font-site: ${stack("en")}; }`,
    ...rules,
    "[lang] { font-family: var(--font-site); }",
    "}",
  ].join("\n");
}
