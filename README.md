# Devtime UI

UI pieces for React Native, React Native for Web and Expo: a stylesheet and text, with more to follow.

```sh
npm install @devtime-ltd/ui
```

## Stylesheet

A React Native `StyleSheet` whose values can change with the screen's width and height, orientation, light or dark setting and reduced motion, or with a theme.

On the web each changing value is a CSS variable, so a server-rendered page is right before any JavaScript runs. On phones the same styles are resolved in JavaScript.

### Use

```ts
// styles.ts
import { createMQHelpers, createUIStyleSheet } from "@devtime-ltd/ui/stylesheet";
import { StyleSheet } from "react-native";

import { generated } from "./generated/uiGenerated";

export const AppStyleSheet = createUIStyleSheet(StyleSheet, { generated });
export const MQ = createMQHelpers(AppStyleSheet);
```

A value that changes is an object with a `default` and one key for each condition. The last condition that holds wins.

```ts
const styles = AppStyleSheet.create({
  belt: {
    padding: { default: 16, [MQ.minWidth(640)]: 24, [MQ.minWidth(1024)]: 32 },
    flexDirection: { default: "column", [MQ({ minWidth: 900, orientation: "landscape" })]: "row" },
  },
});
```

Call `create` at module level. Your own components pass their styles through `useStyle`, which resolves them on phones and returns them unchanged on the web:

```tsx
function Box({ style, ...props }: Omit<ViewProps, "style"> & { style?: UIStyleProp<ViewStyle> }) {
  return <View {...props} style={AppStyleSheet.useStyle(style)} />;
}
```

For values that are not styles there are three hooks: `useValue(conditional)`, `useMedia(condition)` and `useTheme()`.

### Themes

A theme is a named set of tokens. A token is any string or number a style takes, such as a colour or a size, and every theme has the same tokens.

```ts
import { createUIStyleSheet } from "@devtime-ltd/ui/stylesheet";

export const AppStyleSheet = createUIStyleSheet(StyleSheet, {
  generated,
  themes: {
    day: { page: "#fff", ink: "#111" },
    night: { page: "#111", ink: "#eee" },
  },
  defaultTheme: "device",
  deviceTheme: { light: "day", dark: "night" },
});

const styles = AppStyleSheet.create({
  page: { backgroundColor: AppStyleSheet.tokens.page },
});

AppStyleSheet.setTheme("night");
AppStyleSheet.setTheme("device");
```

A token holds its value for every theme, so outside `create` it is not a colour you can pass straight to a prop. In a component, `useValue` gives the current one:

```tsx
const page = AppStyleSheet.useValue(AppStyleSheet.tokens.page);

return <Icon color={page} />;
```

`deviceTheme` is optional. Without it the app stays on `defaultTheme` until `setTheme` is called.

### The CSS file

On the web the styles need a CSS file. A build script runs the modules that call `create`, then writes the CSS, which each page links, and a manifest, which is passed back as `generated`. With Vite:

```js
import { findStyleSheetModules, generateStyleSheetFiles } from "@devtime-ltd/ui/stylesheet/generate";

await generateStyleSheetFiles({
  modules: findStyleSheetModules({ roots: ["src"], marker: "AppStyleSheet.create" }),
  load: (module) => server.ssrLoadModule(module),
  sheet: async () => (await server.ssrLoadModule("/src/styles.ts")).AppStyleSheet,
  css: "src/generated/ui.css",
  manifest: "src/generated/uiGenerated.ts",
});
```

Full scripts for Vite and Expo are in [`examples`](examples).

## Text

Text styles are defined once, as variants, and each text names the one it wants. Their values can follow the screen or the theme, like any other style.

```ts
// styles.ts
import { createUIText } from "@devtime-ltd/ui/text";
import { Text } from "react-native";

export const text = createUIText(AppStyleSheet, Text, {
  fonts: {
    Inter: { "400": "Inter_400Regular", "400 italic": "Inter_400Regular_Italic", "700": "Inter_700Bold" },
  },
  colors: { dim: "#777" },
  defaultVariant: "body",
  variants: {
    body: { fontSize: 16, lineHeight: 24, fontWeight: "400", color: AppStyleSheet.tokens.ink },
    heading: { fontSize: { default: 24, [MQ.minWidth(640)]: 32 }, lineHeight: 40, fontWeight: "700" },
  },
});

export const UIText = text.Text;
```

```tsx
<UIText variant="heading" headingLevel={1}>Your week</UIText>
<UIText>Due <UIText weight="700">today</UIText></UIText>
<UIText color="dim" style={styles.centred}>Saved</UIText>
```

- `weight`, `italic` and `color` change one thing about a variant. They pass down to nested text, as the variant does. Everything else goes in `style`.
- A variant with no `color` has the default variant's, or that of the text around it.
- `headingLevel` makes a heading for screen readers, and an `h1` to `h6` on the web. It does not change the look.
- `fonts` names the loaded font for each weight, as `useFonts` from Expo needs. Leave it out when the fonts are embedded as one family with weights.

Text inside a `View` does not follow the text settings around it unless it is in `text.Defaults`:

```tsx
<text.Defaults variant="heading" style={{ textAlign: "center" }}>
  <Card />
</text.Defaults>
```

`text.wrap` gives another component the same props. Call it at module level:

```tsx
export const UITextInput = text.wrap(TextInput);
export const UIAnimatedText = text.wrap(Animated.Text, { inherit: true });
export const UIChip = text.wrap(Chip, { styleProp: "labelStyle" });
```

A wrapped component ignores the text around it unless it has `inherit`.

Keep `createUIText` in the same file as the stylesheet, so that the CSS script finds its styles.

## Licence

MIT
