# mq-stylesheet

A React Native `StyleSheet` whose values can change with the screen: its width and height, orientation, light or dark setting and reduced motion, or with a theme the app chooses.

On the web each changing value becomes a CSS variable set by media queries in a CSS file generated at build time, so server-rendered HTML is right before any JavaScript runs. On phones the same declaration is evaluated in JavaScript, and a component re-renders only when a condition its styles use changes.

```sh
npm install @devtime-ltd/mq-stylesheet
```

## Use

```ts
// styles.ts
import { createMQHelpers, createMQStyleSheet } from "@devtime-ltd/mq-stylesheet";
import { StyleSheet } from "react-native";

import { generated } from "./generated/mqGenerated";

export const AppStyleSheet = createMQStyleSheet(StyleSheet, { name: "AppStyleSheet", generated });
export const MQ = createMQHelpers(AppStyleSheet);
```

```ts
const styles = AppStyleSheet.create({
  belt: {
    paddingHorizontal: { default: 16, [MQ.minWidth(640)]: 24, [MQ.minWidth(1024)]: 32 },
    flexDirection: { default: "column", [MQ({ minWidth: 900, minHeight: 600 })]: "row" },
  },
});
```

A conditional value is a plain object with a `default` and keys made by `media` or the `MQ` helpers. Keys are tried in the order written and the last that holds wins. The shape follows the [React Native core proposal](https://github.com/react-native-community/discussions-and-proposals/pull/1010).

`create` throws, naming the style and property, when a key was not made by this sheet's `media`, when media keys have no `default`, or when the property cannot take a conditional value. `MQ_PROPERTIES` lists those that can.

Call `create` at module level. A value first created while rendering has no CSS on the web.

### On phones

React Native does not know about conditional values, so your own primitives resolve them with `useStyle`. On the web it returns the style unchanged.

```tsx
export function Box({ style, ...props }: Omit<ViewProps, "style"> & { style?: MQStyleProp<ViewStyle> }) {
  return <View {...props} style={AppStyleSheet.useStyle(style)} />;
}
```

`useStyle` also takes `Pressable`'s style function. A component that passes one re-renders when any condition the sheet knows changes.

### Values that are not styles

| Hook | Returns |
| --- | --- |
| `useValue(conditional)` | the current plain value, for an SVG colour or `placeholderTextColor` |
| `useMedia(condition)` | whether a condition holds, for choosing what to render |
| `useTheme()` | the name of the current theme |

These run in JavaScript. On phones reduced motion reads as off until the system answers, just after the first render. A server-rendered page cannot know the window, so the first render uses the default and the hook corrects it after hydration. Use a style where a style can do the job.

## Themes

A sheet can have any number of themes. Each gives a value to the same set of tokens, and `theme` holds each token as a conditional value:

```ts
export const AppStyleSheet = createMQStyleSheet(StyleSheet, {
  generated,
  themes: {
    day: { page: "#fff", ink: "#111" },
    night: { page: "#111", ink: "#eee" },
    midnight: { page: "#000", ink: "#9cf" },
  },
  defaultTheme: "day",
});

AppStyleSheet.create({ box: { backgroundColor: AppStyleSheet.theme.page } });
AppStyleSheet.setTheme("midnight");
```

A single style can name a theme too, alone or with other conditions: `[MQ({ theme: "night", minWidth: 900 })]: 2`.

### Following the device

Themes ignore the device's light or dark setting unless the sheet is given a `deviceTheme`, which says which theme stands for each:

```ts
import { deviceTheme } from "@devtime-ltd/mq-stylesheet";

createMQStyleSheet(StyleSheet, {
  themes,
  defaultTheme: "device",
  deviceTheme: deviceTheme({ light: "day", dark: "night" }),
});
```

`setTheme("device")` follows the device and `setTheme` with a theme's name overrides it. With `defaultTheme: "day"` the app stays on that theme until something calls `setTheme("device")`.

The condition `media({ colorScheme: "dark" })` always asks about the device, whatever the theme. Use it in an app without themes.

### The first paint

On the web the choice is an attribute on `<html>`, named by `AppStyleSheet.themeAttribute` (`data-mq-theme`). A page without it shows the default theme, and following the device is a media query, so both are right before any script runs. The package remembers nothing between visits: to show a saved theme without a flash, set the attribute on the server or in an inline script, as [`examples/vite/index.html`](examples/vite/index.html) does. After that use `setTheme`, which also tells the hooks. React needs `suppressHydrationWarning` on `<html>` if it renders that element.

On phones `setTheme` does not change the system's own controls: call `Appearance.setColorScheme` as well for those.

## The CSS file

The sheet knows its conditional values once the modules that call `create` have run, so a build script runs them under Node and writes two files to commit: the CSS, which each web page links, and a manifest, passed back as `generated`. In development the browser then refuses a value the CSS lacks, and `check` reports a stale file in CI.

With a bundler that loads modules one at a time, such as Vite:

```js
import { findStyleSheetModules, generateStyleSheetFiles } from "@devtime-ltd/mq-stylesheet/generate";

const stale = await generateStyleSheetFiles({
  modules: findStyleSheetModules({ roots: ["src"], marker: "AppStyleSheet.create" }),
  load: (module) => server.ssrLoadModule(module),
  sheet: async () => (await server.ssrLoadModule("/src/styles.ts")).AppStyleSheet,
  css: "src/generated/mq.css",
  manifest: "src/generated/mqGenerated.ts",
  check: process.argv.includes("--check"),
});
```

With one that writes a bundle, such as esbuild, call `createMissingFiles`, build and import the bundle, then pass its sheet to `writeStyleSheetFiles`. Full scripts for both are in [`examples/vite`](examples/vite/scripts/mq-css.mjs) and [`examples/expo`](examples/expo/scripts/mq-css.mjs).

The modules run outside the app, so a style that depends on something read at load time can come out differently there. Values are named by the CSS they produce: the same colour used by three properties, or in three files, is one variable.

## Options

`createMQStyleSheet(StyleSheet, options)`:

| Option | Default | |
| --- | --- | --- |
| `name` | `"MQStyleSheet"` | used in error messages |
| `prefix` | `"mq"` | starts each CSS variable and the theme attribute; two sheets on one page need different ones |
| `generated` | none | the manifest |
| `themes` | none | each theme's tokens |
| `defaultTheme` | required with `themes` | the theme, or `"device"`, until `setTheme` is called |
| `deviceTheme` | none | the themes for the device's light and dark settings |

## What it leaves out

- Hover and pressed states, which `Pressable` covers.
- Container queries, since a variable set on `:root` cannot follow one element.
- Variants.
- `pointerEvents` of `box-none` and `box-only` in a conditional value, which `create` refuses.
- Reading a conditional value back out of a created style on the web, where it is already a CSS variable.

## Browsers

The generated selectors use `:where()`: Chrome 88, Safari 14, Firefox 78. An older browser ignores the theme rules and shows each value's default.
