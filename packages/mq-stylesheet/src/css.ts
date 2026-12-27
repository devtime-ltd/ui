import type { MQCondition } from "./condition";
import { screenFeatures } from "./condition";
import type { ThemeSetup } from "./themes";
import { DEVICE, choicesOf } from "./themes";

export type Variable = {
  readonly base: string;
  readonly cases: readonly { readonly condition: MQCondition; readonly value: string }[];
};

export type CssOptions = {
  readonly attribute: string;
  readonly themes: ThemeSetup | null;
};

type Rule = { readonly features: readonly string[]; readonly selector: string };

const UNITLESS = new Set(["aspectRatio", "flex", "flexGrow", "flexShrink", "fontWeight", "opacity", "zIndex"]);

const SYSTEM_FONTS = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';

function fontStack(fontFamily: string): string {
  if (fontFamily === "monospace") {
    return "monospace,monospace";
  }

  return fontFamily
    .split(/,\s*/)
    .map((font) => (font === "System" ? SYSTEM_FONTS : font))
    .join(",");
}

export function cssValue(property: string, value: string | number): string {
  if (property === "fontFamily" && typeof value === "string") {
    return fontStack(value);
  }

  return typeof value === "number" && value !== 0 && !UNITLESS.has(property) ? `${value}px` : String(value);
}

export function hash(text: string): string {
  let result = 5381;

  for (let index = 0; index < text.length; index += 1) {
    result = (result * 33) ^ text.charCodeAt(index);
  }

  return (result >>> 0).toString(36);
}

function rulesFor(condition: MQCondition, { attribute, themes }: CssOptions): Rule[] {
  const features = screenFeatures(condition);
  const { theme } = condition;

  if (theme === undefined || themes === null) {
    return [{ features, selector: ":root" }];
  }

  const attributeIs = (value: string) => `[${attribute}="${value}"]`;
  // :where() adds no specificity, so the order the conditions were written in still decides.
  // The initial choice also covers a page with no attribute, or with one naming a theme that no longer exists.
  const whenChosen = (choice: string) => {
    const others = choicesOf(themes).filter((other) => other !== choice);

    if (choice !== themes.initial) {
      return `:root:where(${attributeIs(choice)})`;
    }

    return others.length === 0 ? ":root" : `:root:where(${others.map((other) => `:not(${attributeIs(other)})`).join("")})`;
  };
  const schemes = (["light", "dark"] as const).filter((scheme) => themes.device?.[scheme] === theme);

  return [
    { features, selector: whenChosen(theme) },
    ...schemes.map((scheme) => ({
      features: [...features, `(prefers-color-scheme: ${scheme})`],
      selector: whenChosen(DEVICE),
    })),
  ];
}

function block({ features, selector }: Rule, declarations: readonly string[]): string {
  if (features.length === 0) {
    return `${selector} {\n${declarations.map((line) => `  ${line}\n`).join("")}}\n`;
  }

  return `@media ${features.join(" and ")} {\n  ${selector} {\n${declarations.map((line) => `    ${line}\n`).join("")}  }\n}\n`;
}

export function cssFor(variables: ReadonlyMap<string, Variable>, options: CssOptions): string {
  const sorted = [...variables].sort(([a], [b]) => (a < b ? -1 : 1));

  if (sorted.length === 0) {
    return "";
  }

  const blocks = [
    block(
      { features: [], selector: ":root" },
      sorted.map(([name, { base }]) => `${name}: ${base};`),
    ),
  ];
  const longest = Math.max(...sorted.map(([, { cases }]) => cases.length));

  for (let index = 0; index < longest; index += 1) {
    const grouped = new Map<string, { rule: Rule; declarations: string[] }>();

    for (const [name, { cases }] of sorted) {
      const found = cases[index];

      if (found === undefined) {
        continue;
      }

      for (const rule of rulesFor(found.condition, options)) {
        const key = JSON.stringify(rule);
        const group = grouped.get(key) ?? { rule, declarations: [] };

        group.declarations.push(`${name}: ${found.value};`);
        grouped.set(key, group);
      }
    }

    blocks.push(...[...grouped.values()].map(({ rule, declarations }) => block(rule, declarations)));
  }

  return blocks.join("");
}
