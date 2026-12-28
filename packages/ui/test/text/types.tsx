import { useRef } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { Animated, StyleSheet, Text, TextInput } from "react-native";

import type { UIStyleProp } from "../../src/stylesheet";
import { createMQHelpers, createUIStyleSheet } from "../../src/stylesheet";
import { createUIText } from "../../src/text";

const sheet = createUIStyleSheet(StyleSheet, { themes: { day: { ink: "#111", dim: "#777" } }, defaultTheme: "day" });
const MQ = createMQHelpers(sheet);
const text = createUIText(sheet, Text, {
  fonts: { Inter: { "400": "a", "400 italic": "b", "700": "c" }, Mono: { "500": "d" } },
  colors: { ink: sheet.tokens.ink, dim: "#777" },
  defaultVariant: "body",
  variants: {
    body: { fontSize: 16, lineHeight: 24, fontWeight: "400", color: sheet.tokens.ink },
    heading: { fontSize: { default: 24, [MQ.minWidth(640)]: 32 }, lineHeight: 30, fontWeight: { default: "400", [MQ.minWidth(640)]: "700" } },
    code: { fontFamily: "Mono", fontSize: 13, lineHeight: 20, fontWeight: "500" },
  },
});

function Chip(_: { label: string; labelStyle?: StyleProp<TextStyle>; count?: number }) {
  return null;
}

function Tinted(_: { color?: number; style?: StyleProp<TextStyle> }) {
  return null;
}

const UIText = text.Text;
const UITextInput = text.wrap(TextInput);
const UIAnimatedText = text.wrap(Animated.Text, { inherit: true, defaultVariant: "heading" });
const UIChip = text.wrap(Chip, { styleProp: "labelStyle" });
const styles = sheet.create({ centred: { textAlign: "center" }, wide: { marginTop: { default: 1, [MQ.minWidth(640)]: 2 } } });

export function Accepted() {
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const opacity = useRef(new Animated.Value(1)).current;

  return (
    <>
      <UIText variant="heading" weight="500" italic color="dim" headingLevel={1} numberOfLines={1} style={[styles.centred, styles.wide]}>
        Text
      </UIText>
      <UITextInput ref={input} variant="body" placeholder="Name" onChangeText={(value) => value.trim()} style={styles.wide} />
      <UIAnimatedText style={[styles.wide, { opacity }]}>Text</UIAnimatedText>
      <UIChip label="New" variant="code" labelStyle={{ textAlign: "left" }} />
      <text.Defaults variant="code" style={{ textAlign: "center" }} />
    </>
  );
}

export function Refused({ bold, plain }: { bold: { fontWeight: "700"; margin: number }; plain: UIStyleProp<TextStyle> }) {
  return (
    <>
      {/* @ts-expect-error -- not one of the variants */}
      <UIText variant="title" />
      {/* @ts-expect-error -- no family has this weight */}
      <UIText weight="900" />
      {/* @ts-expect-error -- not one of the colours */}
      <UITextInput color="page" />
      {/* @ts-expect-error -- the component's own props keep their types */}
      <UITextInput placeholder={4} />
      {/* @ts-expect-error -- the weight has a prop */}
      <UIText style={{ fontWeight: "700" }} />
      {/* @ts-expect-error -- also when the style comes from elsewhere */}
      <UIText style={bold} />
      {/* @ts-expect-error -- a style that may hold a font */}
      <UIText style={plain} />
      {/* @ts-expect-error -- a required prop is still required */}
      <UIChip />
      {/* @ts-expect-error -- margins do not pass down */}
      <text.Defaults style={{ margin: 1 }} />
      {/* @ts-expect-error -- headings have six levels */}
      <UIText headingLevel={7} />
    </>
  );
}

export function RefusedSetups() {
  // @ts-expect-error -- count is not a text style
  text.wrap(Chip, { styleProp: "count" });
  // @ts-expect-error -- without styleProp, the component needs a style prop
  const NoStyle = <>{text.wrap(Chip)({ label: "New", style: {} })}</>;
  const UITinted = text.wrap(Tinted);
  // @ts-expect-error -- Tinted has a color prop already
  const Clash = <UITinted />;

  return [NoStyle, Clash];
}

const base = { fontSize: 1, lineHeight: 1, fontWeight: "400" } as const;

export function RefusedVariants() {
  // @ts-expect-error -- a variant needs a line height
  createUIText(sheet, Text, { defaultVariant: "a", variants: { a: { fontSize: 1, fontWeight: "400" } } });
  // @ts-expect-error -- a variant has no margins
  createUIText(sheet, Text, { defaultVariant: "a", variants: { a: { fontSize: 1, lineHeight: 1, fontWeight: "400", margin: 1 } } });
  // @ts-expect-error -- not one of the variants
  createUIText(sheet, Text, { defaultVariant: "b", variants: { a: base } });
  // @ts-expect-error -- not in fonts
  createUIText(sheet, Text, { fonts: { Inter: { "400": "a" } }, defaultVariant: "a", variants: { a: { ...base, fontFamily: "Mono" } } });
  // @ts-expect-error -- no font has this weight
  createUIText(sheet, Text, { fonts: { Inter: { "700": "a" } }, defaultVariant: "a", variants: { a: base } });
}
