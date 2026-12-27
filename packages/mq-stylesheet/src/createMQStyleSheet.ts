import { useMemo, useSyncExternalStore } from "react";
import type { ImageStyle, PressableStateCallbackType, StyleProp, StyleSheet, TextStyle, ViewStyle } from "react-native";

import type { MQCondition, MQMediaQuery } from "./condition";
import { mediaQueryFor } from "./condition";
import type { Variable } from "./css";
import { cssFor, cssValue, hash } from "./css";
import { createEnvironment, isWeb } from "./environment";
import type { MQProperty } from "./properties";
import { MQ_PROPERTIES } from "./properties";
import type { MQCompleteThemes, MQDeviceTheme, MQThemeName, MQThemes, MQThemeTokens } from "./themes";
import { choicesOf, DEVICE, setUpThemes, themeFor } from "./themes";

export type MQConditional<T> = {
  readonly default: T;
  readonly [query: MQMediaQuery]: T;
};

export type MQStyle<S> = {
  [P in keyof S]: P extends MQProperty ? S[P] | MQConditional<NonNullable<S[P]>> : S[P];
};

export type MQStyleProp<S> = StyleProp<MQStyle<S>>;

export type MQPressableStyleProp =
  | MQStyleProp<ViewStyle>
  | ((state: PressableStateCallbackType) => MQStyleProp<ViewStyle>);

export type MQNamedStyles = Record<string, MQStyle<ViewStyle> | MQStyle<TextStyle> | MQStyle<ImageStyle>>;

export type MQStyleSheetOptions<Themes extends MQThemes = MQThemes> = {
  readonly name?: string;
  readonly prefix?: string;
  readonly generated?: readonly string[];
  readonly themes?: Themes & MQCompleteThemes<Themes>;
  readonly defaultTheme?: NoInfer<MQThemeName<Themes>> | typeof DEVICE;
  readonly deviceTheme?: MQDeviceTheme<NoInfer<MQThemeName<Themes>>>;
};

export type MQStyleSheet<Themes extends MQThemes = MQThemes> = {
  readonly create: <T extends MQNamedStyles>(styles: T & MQNamedStyles) => T;
  readonly media: (condition: MQCondition<MQThemeName<Themes>>) => MQMediaQuery;
  readonly useStyle: {
    (style: MQStyleProp<ViewStyle>): StyleProp<ViewStyle>;
    (style: MQStyleProp<TextStyle>): StyleProp<TextStyle>;
    (style: MQStyleProp<ImageStyle>): StyleProp<ImageStyle>;
    (style: MQPressableStyleProp): StyleProp<ViewStyle> | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>);
  };
  readonly useValue: <T>(value: MQConditional<T>) => T;
  readonly useMedia: (condition: MQCondition<MQThemeName<Themes>> | MQMediaQuery) => boolean;
  readonly theme: { readonly [K in keyof MQThemeTokens<Themes>]: MQConditional<MQThemeTokens<Themes>[K]> };
  readonly useTheme: () => MQThemeName<Themes>;
  readonly setTheme: (choice: MQThemeName<Themes> | typeof DEVICE) => void;
  readonly themeAttribute: string;
  readonly css: () => string;
  readonly variableNames: () => string[];
  readonly flatten: typeof StyleSheet.flatten;
  readonly absoluteFill: typeof StyleSheet.absoluteFill;
  readonly hairlineWidth: number;
};

type PlainObject = Readonly<Record<string, unknown>>;
type Holds = (query: string) => boolean;

const ALLOWED = new Set<string>(MQ_PROPERTIES);

function isPlainObject(value: unknown): value is PlainObject {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function isConditional(value: unknown): value is PlainObject {
  return isPlainObject(value) && "default" in value;
}

function queriesOf(value: PlainObject): string[] {
  return Object.keys(value).filter((key) => key !== "default");
}

function conditionalsIn(style: unknown): [string, PlainObject][] {
  if (Array.isArray(style)) {
    return style.flatMap(conditionalsIn);
  }

  return isPlainObject(style)
    ? Object.entries(style).filter((entry): entry is [string, PlainObject] => isConditional(entry[1]))
    : [];
}

function pick(value: PlainObject, holds: Holds): unknown {
  return queriesOf(value).reduce((found, query) => (holds(query) ? value[query] : found), value.default);
}

function resolve(style: unknown, holds: Holds): unknown {
  if (Array.isArray(style)) {
    return style.map((part) => resolve(part, holds));
  }

  // Animated styles break when copied, so a style with nothing to resolve is passed on as it is.
  if (!isPlainObject(style) || conditionalsIn(style).length === 0) {
    return style;
  }

  return Object.fromEntries(
    Object.entries(style).map(([property, value]) => [property, isConditional(value) ? pick(value, holds) : value]),
  );
}

export function createMQStyleSheet<const Themes extends MQThemes = {}>(
  styleSheet: typeof StyleSheet,
  options: MQStyleSheetOptions<Themes> = {},
): MQStyleSheet<Themes> {
  const { name = "MQStyleSheet", prefix = "mq" } = options;
  const themeValues: MQThemes = options.themes ?? {};
  const themes = setUpThemes(name, themeValues, options.defaultTheme, options.deviceTheme);
  const generated = options.generated === undefined ? null : new Set(options.generated);
  const themeAttribute = `data-${prefix}-theme`;
  const conditions = new Map<string, MQCondition>();
  const variables = new Map<string, Variable>();
  const environment = createEnvironment({ attribute: themeAttribute, themes });

  function media(condition: MQCondition): MQMediaQuery {
    if (condition.theme !== undefined && !(themes?.names.includes(condition.theme) ?? false)) {
      throw new Error(`${name}.media: ${JSON.stringify(condition.theme)} is not one of its themes.`);
    }

    const query = mediaQueryFor(condition);

    if (!conditions.has(query)) {
      conditions.set(query, { ...condition });
    }

    return query;
  }

  function conditionFor(query: string, where: string): MQCondition {
    const condition = conditions.get(query);

    if (condition === undefined) {
      throw new Error(
        `${where} has the key ${JSON.stringify(query)}, which ${name}.media did not make. Make every key with ${name}.media, or with helpers made from it by createMQHelpers.`,
      );
    }

    return condition;
  }

  function check(where: string, property: string, value: unknown) {
    if (!isPlainObject(value)) {
      return;
    }

    if (!isConditional(value)) {
      if (Object.keys(value).some((key) => key.startsWith("@media")) || (isWeb && ALLOWED.has(property))) {
        throw new Error(
          `${where} is an object without a default. A conditional value needs a default, used when no media query matches.`,
        );
      }

      return;
    }

    if (!ALLOWED.has(property)) {
      throw new Error(
        `${where} cannot take a conditional value. Only the properties in MQ_PROPERTIES can, because only they reach CSS unchanged.`,
      );
    }

    queriesOf(value).forEach((query) => conditionFor(query, where));
  }

  function toCss(where: string, property: string, value: unknown): string {
    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`${where} has a conditional value that is not a string or a number, so it cannot be written as CSS.`);
    }

    if (property === "pointerEvents" && String(value).startsWith("box-")) {
      throw new Error(
        `${where} cannot be ${value} in a conditional value. On the web it needs rules on the element's children, which a CSS variable cannot set.`,
      );
    }

    return cssValue(property, value);
  }

  function declare(where: string, property: string, value: PlainObject): unknown {
    const queries = queriesOf(value);

    if (queries.length === 0) {
      return value.default;
    }

    const variable: Variable = {
      base: toCss(where, property, value.default),
      cases: queries.map((query) => ({
        condition: conditionFor(query, where),
        value: toCss(where, property, value[query]),
      })),
    };
    const written = JSON.stringify([variable.base, queries.map((query, index) => [query, variable.cases[index]?.value])]);
    const variableName = `--${prefix}-${hash(written)}`;
    const existing = variables.get(variableName);

    if (existing !== undefined && JSON.stringify(existing) !== JSON.stringify(variable)) {
      throw new Error(
        `${where} and another value share the CSS variable name ${variableName}. Change either value slightly, for example by writing a colour in another form.`,
      );
    }

    variables.set(variableName, variable);

    if (
      generated !== null &&
      !generated.has(variableName) &&
      process.env.NODE_ENV !== "production" &&
      typeof document !== "undefined"
    ) {
      throw new Error(`${where} is not in the generated CSS file. Regenerate it.`);
    }

    return `var(${variableName})`;
  }

  function create<T extends MQNamedStyles>(styles: T): T {
    const prepared = Object.entries(styles).map(([key, style]) => {
      const properties = Object.entries(style).map(([property, value]: [string, unknown]) => {
        const where = `${name}.create: ${key}.${property}`;

        check(where, property, value);

        return [property, isWeb && isConditional(value) ? declare(where, property, value) : value];
      });

      return [key, Object.fromEntries(properties)];
    });

    return styleSheet.create(Object.fromEntries(prepared)) as T;
  }

  function useTruths(queries: readonly string[]): string {
    const read = (holds: (condition: MQCondition) => boolean) =>
      queries.map((query) => (holds(conditionFor(query, name)) ? "1" : "0")).join("");

    return useSyncExternalStore(
      environment.subscribe,
      () => read(environment.holds),
      () => read(environment.holdsOnServer),
    );
  }

  function useStyleOnPhones(style: unknown): unknown {
    // A style function runs later, inside Pressable, so it follows every condition the sheet knows.
    const queries =
      typeof style === "function"
        ? [...conditions.keys()]
        : [...new Set(conditionalsIn(style).flatMap(([, value]) => queriesOf(value)))];
    const truths = useTruths(queries);

    return useMemo(() => {
      const holds: Holds = (query) => truths[queries.indexOf(query)] === "1";

      return typeof style === "function"
        ? (state: unknown) => resolve(style(state), holds)
        : resolve(style, holds);
    }, [style, truths]);
  }

  function refuseUncreated(style: unknown): unknown {
    const [found] = conditionalsIn(style);

    if (found !== undefined) {
      throw new Error(`${name}.useStyle: ${found[0]} has a conditional value that did not go through ${name}.create.`);
    }

    return style;
  }

  function useStyleOnWeb(style: unknown): unknown {
    if (process.env.NODE_ENV === "production") {
      return style;
    }

    return typeof style === "function" ? (state: unknown) => refuseUncreated(style(state)) : refuseUncreated(style);
  }

  function useValue<T>(value: MQConditional<T>): T {
    const queries = queriesOf(value);
    const truths = useTruths(queries);

    return pick(value, (query) => truths[queries.indexOf(query)] === "1") as T;
  }

  function useMedia(condition: MQCondition | MQMediaQuery): boolean {
    const asked = typeof condition === "string" ? conditionFor(condition, `${name}.useMedia`) : condition;

    return useSyncExternalStore(
      environment.subscribe,
      () => environment.holds(asked),
      () => environment.holdsOnServer(asked),
    );
  }

  function useTheme(): string {
    const theme = useSyncExternalStore(environment.subscribe, environment.theme, environment.themeOnServer);

    if (theme === null) {
      throw new Error(`${name}.useTheme: ${name} has no themes.`);
    }

    return theme;
  }

  function setTheme(choice: string) {
    if (themes === null || !choicesOf(themes).includes(choice)) {
      throw new Error(
        choice === DEVICE
          ? `${name}.setTheme: following the device needs a deviceTheme.`
          : `${name}.setTheme: ${JSON.stringify(choice)} is not one of its themes.`,
      );
    }

    environment.setTheme(choice);
  }

  function themeTokens(): Record<string, MQConditional<string | number>> {
    if (themes === null) {
      return {};
    }

    const base = themeFor(themes, themes.initial, "light");
    const others = themes.names.filter((other) => other !== base);

    return Object.fromEntries(
      Object.entries(themeValues[base] ?? {}).map(([token, value]) => [
        token,
        Object.fromEntries([
          ["default", value],
          ...others.flatMap((other) => {
            const inOther = themeValues[other]?.[token];

            return inOther === value ? [] : [[media({ theme: other }), inOther]];
          }),
        ]),
      ]),
    );
  }

  return {
    create,
    media,
    useStyle: (isWeb ? useStyleOnWeb : useStyleOnPhones) as MQStyleSheet["useStyle"],
    useValue,
    useMedia,
    theme: themeTokens() as MQStyleSheet<Themes>["theme"],
    useTheme: useTheme as MQStyleSheet<Themes>["useTheme"],
    setTheme,
    themeAttribute,
    css: () => cssFor(variables, { attribute: themeAttribute, themes }),
    variableNames: () => [...variables.keys()].sort(),
    flatten: styleSheet.flatten,
    absoluteFill: styleSheet.absoluteFill,
    hairlineWidth: styleSheet.hairlineWidth,
  };
}
