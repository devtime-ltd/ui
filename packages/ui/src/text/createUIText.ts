import type { ComponentPropsWithRef, ComponentType, ReactNode } from "react";
import { createContext, createElement, forwardRef, useContext, useMemo } from "react";
import type { ColorValue, StyleProp, TextStyle } from "react-native";

import type { UIConditional, UIStyle, UIStyleProp, UIStyleSheet } from "../stylesheet/createUIStyleSheet";
import { isWeb } from "../stylesheet/environment";
import type { UIFonts, UIFontWeight } from "./fonts";
import { facesOf, nearestFace, WEIGHTS } from "./fonts";

type FontProperty = "fontFamily" | "fontWeight" | "fontStyle";
type Spacing = "letterSpacing" | "textAlign" | "textTransform" | "fontVariant";
type Decoration = "textDecorationLine" | "textDecorationStyle" | "textDecorationColor";

/** The text properties a UITextDefaults style can set. */
export type UITextDefaultsStyle = UIStyleProp<Pick<TextStyle, Spacing | Decoration>>;

/** A text style without the font's family, weight or italic, which the variant and the props choose. */
export type UITextStyleProp = UIStyleProp<Omit<TextStyle, FontProperty> & { [P in FontProperty]?: never }>;

export type UITextVariant<Family extends string = string, Weight extends string = UIFontWeight> = {
  readonly fontSize: number | UIConditional<number>;
  readonly lineHeight: number | UIConditional<number>;
  readonly fontWeight: Weight | UIConditional<Weight>;
  readonly fontFamily?: Family;
  readonly fontStyle?: "normal" | "italic";
  readonly color?: ColorValue | UIConditional<ColorValue>;
} & UIStyle<Pick<TextStyle, Spacing | Decoration>>;

type FamilyOf<Fonts> = Extract<keyof Fonts, string>;
type WeightOf<Fonts> = Fonts[keyof Fonts] extends infer Files
  ? Files extends unknown
    ? Extract<keyof Files, UIFontWeight>
    : never
  : never;

export type UITextOptions<
  Fonts extends UIFonts = UIFonts,
  Variants extends Record<string, UITextVariant> = Record<string, UITextVariant>,
  Colors = Record<string, ColorValue | UIConditional<ColorValue>>,
> = {
  readonly fonts?: Fonts;
  readonly colors?: Colors & Readonly<Record<string, ColorValue | UIConditional<ColorValue>>>;
  readonly variants: Variants & Readonly<Record<string, UITextVariant<FamilyOf<Fonts>, WeightOf<Fonts>>>>;
  readonly defaultVariant: NoInfer<Extract<keyof Variants, string>>;
};

export type UITextSettings<Variant extends string = string, Weight extends string = string, Color extends string = string> = {
  readonly variant?: Variant | undefined;
  readonly weight?: Weight | undefined;
  readonly italic?: boolean | undefined;
  readonly color?: Color | undefined;
};

type TextStyleKey<Props> = Extract<
  { [K in keyof Props]-?: TextStyle extends Props[K] ? K : never }[keyof Props],
  string
>;
type List<Style> = Style | readonly List<Style>[];
// An animated component's own style type also takes animated values, so it is kept alongside ours.
type WrappedStyle<Style> = [Style] extends [StyleProp<TextStyle>] ? UITextStyleProp : List<UITextStyleProp | Style>;
type OmitFromEach<Props, Key> = Props extends unknown ? Omit<Props, Key & keyof Props> : never;

type WithSettings<Props, StyleKey extends string, Settings> = OmitFromEach<Props, StyleKey> &
  Settings & { readonly [K in StyleKey]?: WrappedStyle<K extends keyof Props ? Props[K] : never> };

type Wrapped<Props, StyleKey extends string, Settings> = [keyof Props & keyof Settings] extends [never]
  ? (props: WithSettings<Props, StyleKey, Settings>) => ReactNode
  : { readonly error: "The component already has a prop with this name"; readonly prop: keyof Props & keyof Settings };

type Component = ComponentType<any>;

export type UITextWrapOptions<Variant extends string = string, StyleKey extends string = string> = {
  readonly styleProp?: StyleKey;
  readonly inherit?: boolean;
  readonly defaultVariant?: Variant;
};

export type UITextKit<TextComponent extends Component, Variant extends string, Weight extends string, Color extends string> = {
  readonly Text: (
    props: WithSettings<ComponentPropsWithRef<TextComponent>, "style", UITextSettings<Variant, Weight, Color>> & {
      readonly headingLevel?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
    },
  ) => ReactNode;
  readonly Defaults: (
    props: UITextSettings<Variant, Weight, Color> & {
      readonly style?: UITextDefaultsStyle;
      readonly children?: ReactNode;
    },
  ) => ReactNode;
  readonly wrap: <
    T extends Component,
    StyleKey extends TextStyleKey<ComponentPropsWithRef<T>> = "style" & TextStyleKey<ComponentPropsWithRef<T>>,
  >(
    component: T,
    options?: UITextWrapOptions<Variant, StyleKey>,
  ) => Wrapped<ComponentPropsWithRef<T>, StyleKey, UITextSettings<Variant, Weight, Color>>;
};

type Styles = Readonly<Record<string, object>>;
type Inherited = {
  readonly settings: Omit<UITextSettings, "color">;
  readonly ink: object | undefined;
  readonly passed: unknown;
  /** Directly inside a text, where the platform already passes the text's style down. */
  readonly inText: boolean;
};

const PLAIN = {
  letterSpacing: 0,
  textTransform: "none",
  textDecorationLine: "none",
  fontVariant: isWeb ? "normal" : [],
} as const;

function mapValue<From, To>(value: From | UIConditional<From>, change: (from: From) => To): To | UIConditional<To> {
  if (typeof value !== "object" || value === null) {
    return change(value as From);
  }

  const changed = Object.entries(value).map(([key, each]) => [key, change(each as From)] as const);
  const [first] = changed;

  return first !== undefined && changed.every(([, each]) => each === first[1])
    ? first[1]
    : (Object.fromEntries(changed) as UIConditional<To>);
}

function merge(outer: Inherited | null, own: UITextSettings): Omit<UITextSettings, "color"> {
  if (outer === null || own.variant !== undefined) {
    return own;
  }

  return {
    variant: outer.settings.variant,
    weight: own.weight ?? outer.settings.weight,
    italic: own.italic ?? outer.settings.italic,
  };
}

function headingProps({ headingLevel, ...props }: Record<string, unknown>): Record<string, unknown> {
  if (headingLevel === undefined) {
    return props;
  }

  return isWeb
    ? { ...props, role: "heading", "aria-level": headingLevel }
    : { ...props, accessibilityRole: "header" };
}

export function createUIText<
  TextComponent extends Component,
  const Variants extends Record<string, UITextVariant>,
  const Fonts extends UIFonts = UIFonts,
  const Colors = {},
>(
  sheet: Pick<UIStyleSheet, "create" | "useStyle">,
  Text: TextComponent,
  options: UITextOptions<Fonts, Variants, Colors>,
): UITextKit<TextComponent, Extract<keyof Variants, string>, WeightOf<Fonts>, Extract<keyof Colors, string>> {
  const fonts: UIFonts | undefined = options.fonts;
  const variants: Readonly<Record<string, UITextVariant>> = options.variants;
  const colors: Readonly<Record<string, unknown>> = options.colors ?? {};
  const variantNames = Object.keys(variants);
  const families = fonts === undefined ? [] : Object.keys(fonts);
  const createStyles = (entries: readonly (readonly [string, object])[]): Styles =>
    sheet.create(Object.fromEntries(entries)) as Styles;

  function checkVariant(variant: string) {
    if (!(variant in variants)) {
      throw new Error(`createUIText: ${JSON.stringify(variant)} is not one of its variants.`);
    }
  }

  function familyOf(name: string): string | undefined {
    const family = variants[name]?.fontFamily ?? families[0];

    if (fonts !== undefined && (family === undefined || !(family in fonts))) {
      throw new Error(`createUIText: the variant ${name} has the font family ${family}, which is not in fonts.`);
    }

    return family;
  }

  function fontStyle(family: string | undefined, weight: UIFontWeight | UIConditional<UIFontWeight>, italic: boolean) {
    if (fonts === undefined || family === undefined) {
      return { fontWeight: weight, fontStyle: italic ? "italic" : "normal", ...(family === undefined ? {} : { fontFamily: family }) };
    }

    const faces = facesOf(fonts, family);

    // Each file is a family of its own, so a weight or a slope left on would be faked on top of it.
    return {
      fontFamily: mapValue(weight, (each) => nearestFace(faces, each, italic)?.file),
      fontWeight: "normal",
      fontStyle: italic && !faces.some((face) => face.italic) ? "italic" : "normal",
    };
  }

  checkVariant(options.defaultVariant);

  for (const [name, { fontWeight }] of Object.entries(variants)) {
    const family = familyOf(name);

    for (const weight of typeof fontWeight === "object" ? Object.values(fontWeight) : [fontWeight]) {
      if (fonts !== undefined && !facesOf(fonts, family ?? "").some((face) => face.weight === weight)) {
        throw new Error(`createUIText: the variant ${name} has the weight ${weight}, which ${family} has no font for.`);
      }
    }
  }

  const used = new Set(Object.values(variants).flatMap((variant) => Object.keys(variant)));
  const { plain } = createStyles([
    ["plain", Object.fromEntries(Object.entries(PLAIN).filter(([property]) => used.has(property)))],
  ]);
  const looks = createStyles(
    Object.entries(variants).map(([name, { fontFamily, fontWeight, fontStyle: slope, color, ...look }]) => [name, look]),
  );
  const inks = createStyles(
    Object.entries(variants).flatMap(([name, { color }]) => (color === undefined ? [] : [[name, { color }] as const])),
  );
  const namedInks = createStyles(Object.entries(colors).map(([name, color]) => [name, { color }]));
  const ownFonts = createStyles(
    variantNames.flatMap((name) =>
      [false, true].map(
        (italic) => [`${name} ${italic}`, fontStyle(familyOf(name), variants[name]?.fontWeight ?? "400", italic)] as const,
      ),
    ),
  );
  const chosenFonts = createStyles(
    [...new Set(variantNames.map(familyOf))].flatMap((family) =>
      WEIGHTS.flatMap((weight) =>
        [false, true].map((italic) => [`${family} ${weight} ${italic}`, fontStyle(family, weight, italic)] as const),
      ),
    ),
  );
  const warned = new Set<string>();

  function warnIfMissing(family: string | undefined, weight: string | undefined, italic: boolean) {
    if (fonts === undefined || family === undefined || (weight === undefined && !italic)) {
      return;
    }

    const wanted = `${weight ?? ""}${italic ? " italic" : ""}`.trim();
    const found = facesOf(fonts, family).some(
      (face) => face.italic === italic && (weight === undefined || face.weight === weight),
    );

    if (!found && !warned.has(`${family} ${wanted}`)) {
      warned.add(`${family} ${wanted}`);
      console.warn(`UIText: ${family} has no font for ${wanted}, so the nearest one is shown.`);
    }
  }

  function fontFor(variant: string, { weight, italic = variants[variant]?.fontStyle === "italic" }: UITextSettings) {
    const family = familyOf(variant);

    if (process.env.NODE_ENV !== "production") {
      warnIfMissing(family, weight, italic);
    }

    return weight === undefined ? ownFonts[`${variant} ${italic}`] : chosenFonts[`${family} ${weight} ${italic}`];
  }

  const InheritedContext = createContext<Inherited | null>(null);

  function inkFor(own: UITextSettings, variant: string): object | undefined {
    return own.color === undefined ? (own.variant === undefined ? undefined : inks[variant]) : namedInks[own.color];
  }

  function make(
    component: Component,
    { styleProp = "style", inherit = false, defaultVariant = options.defaultVariant }: UITextWrapOptions,
    displayName: string,
    prepare: (props: Record<string, unknown>) => Record<string, unknown> = (props) => props,
  ): Component {
    checkVariant(defaultVariant);

    const Wrapped = forwardRef<unknown, Record<string, unknown>>((props, ref) => {
      const { variant: ownVariant, weight, italic, color, ...rest } = prepare(props) as UITextSettings & Record<string, unknown>;
      const context = useContext(InheritedContext);
      const outer = inherit ? context : null;
      const own = { variant: ownVariant, weight, italic, color };
      const settings = merge(outer, own);
      const variant = settings.variant ?? defaultVariant;
      const ownInk = inkFor(own, variant);
      const ink = ownInk ?? outer?.ink ?? inks[variant] ?? inks[options.defaultVariant];
      const passed = outer?.passed;
      const inText = outer?.inText ?? false;
      const changesFont = weight !== undefined || italic !== undefined;
      const style = sheet.useStyle([
        inText && ownVariant === undefined
          ? [changesFont && fontFor(variant, settings), ownInk]
          : [
              inText && plain,
              ownVariant === undefined ? [looks[variant], passed] : [passed, looks[variant]],
              fontFor(variant, settings),
              inText ? ownInk : ink,
            ],
        rest[styleProp],
      ] as UIStyleProp<TextStyle>);
      const inherited = useMemo<Inherited>(
        () => ({ settings: { variant, weight: settings.weight, italic: settings.italic }, ink, passed, inText: true }),
        [variant, settings.weight, settings.italic, ink, passed],
      );
      const element = createElement(component, { ...rest, [styleProp]: style, ref });

      return inherit ? createElement(InheritedContext.Provider, { value: inherited }, element) : element;
    });

    Wrapped.displayName = displayName;

    return Wrapped as unknown as Component;
  }

  function wrap(component: Component, wrapOptions: UITextWrapOptions = {}): Component {
    return make(component, wrapOptions, `UIText(${component.displayName ?? component.name ?? "Component"})`);
  }

  function UITextDefaults({ children, style, ...own }: UITextSettings & { style?: unknown; children?: ReactNode }) {
    const outer = useContext(InheritedContext);
    const { variant, weight, italic } = merge(outer, own);
    const ink = inkFor(own, variant ?? options.defaultVariant) ?? outer?.ink;
    const outerPassed = outer?.passed;
    const inherited = useMemo<Inherited>(
      () => ({
        settings: { variant, weight, italic },
        ink,
        passed: outerPassed === undefined ? style : [outerPassed, style],
        inText: false,
      }),
      [variant, weight, italic, ink, outerPassed, style],
    );

    return createElement(InheritedContext.Provider, { value: inherited }, children);
  }

  return { Text: make(Text, { inherit: true }, "UIText", headingProps), Defaults: UITextDefaults, wrap } as never;
}
