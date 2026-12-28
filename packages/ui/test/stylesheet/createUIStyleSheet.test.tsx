import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import type { ViewStyle } from "react-native";
import { Pressable, StyleSheet, Text, View } from "react-native-web";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UIPressableStyleProp, UIStyleSheetOptions } from "../../src/stylesheet";
import { UI_PROPERTIES, createMQHelpers, createUIStyleSheet } from "../../src/stylesheet";
import { installMatchMedia } from "./matchMedia";

function fresh(options: UIStyleSheetOptions = {}) {
  return createUIStyleSheet(StyleSheet, { name: "TestSheet", ...options });
}

const themes = { day: { ink: "black", gap: 8 }, night: { ink: "white", gap: 8 }, midnight: { ink: "blue", gap: 4 } };

function themed(options: { defaultTheme?: "day" | "night" | "midnight" | "device"; followDevice?: boolean } = {}) {
  const { defaultTheme = "day", followDevice = false } = options;

  return createUIStyleSheet(StyleSheet, {
    name: "TestSheet",
    themes,
    defaultTheme,
    ...(followDevice ? { deviceTheme: { light: "day", dark: "night" } } : {}),
  });
}

let screenSize: ReturnType<typeof installMatchMedia>;

beforeEach(() => {
  screenSize = installMatchMedia({ width: 400, dark: false });
});

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-ui-theme");
});

describe("media", () => {
  it("returns the CSS media query itself", () => {
    const sheet = fresh();

    expect(sheet.media({ minWidth: 640 })).toBe("@media (min-width: 640px)");
    expect(sheet.media({ orientation: "landscape", maxHeight: 500 })).toBe(
      "@media (max-height: 500px) and (orientation: landscape)",
    );
    expect(sheet.media({ colorScheme: "dark", reducedMotion: true })).toBe(
      "@media (prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)",
    );
    expect(() => sheet.media({})).toThrow("A media condition needs at least one feature.");
  });

  it("has MQ shortcuts that make the same keys", () => {
    const sheet = fresh();
    const MQ = createMQHelpers(sheet);

    expect(MQ.minWidth(640)).toBe(sheet.media({ minWidth: 640 }));
    expect(MQ.maxWidth(379)).toBe("@media (max-width: 379px)");
    expect(MQ.minHeight(600)).toBe("@media (min-height: 600px)");
    expect(MQ.maxHeight(500)).toBe("@media (max-height: 500px)");
    expect(MQ({ minWidth: 900, minHeight: 600 })).toBe("@media (min-width: 900px) and (min-height: 600px)");
  });
});

describe("what create refuses", () => {
  it("a key media did not make", () => {
    const sheet = fresh();

    expect(() => sheet.create({ belt: { paddingTop: { default: 8, "@media (min-width: 1px)": 16 } } })).toThrow(
      'TestSheet.create: belt.paddingTop has the key "@media (min-width: 1px)", which TestSheet.media did not make.',
    );
  });

  it("media keys with no default", () => {
    const sheet = fresh();
    const wide = sheet.media({ minWidth: 900 });

    expect(() =>
      // @ts-expect-error -- the type requires a default too
      sheet.create({ hero: { flexDirection: { [wide]: "row" } } }),
    ).toThrow("TestSheet.create: hero.flexDirection is an object without a default.");
  });

  it("a property that cannot take a conditional value", () => {
    const sheet = fresh();
    const dark = sheet.media({ colorScheme: "dark" });

    expect(() =>
      // @ts-expect-error -- react-native-web assembles shadows from several properties
      sheet.create({ card: { shadowOpacity: { default: 0, [dark]: 1 } } }),
    ).toThrow("TestSheet.create: card.shadowOpacity cannot take a conditional value.");
  });

  it("a value that has no CSS form", () => {
    const sheet = fresh();
    const wide = sheet.media({ minWidth: 900 });

    expect(() =>
      sheet.create({ card: { boxShadow: { default: "none", [wide]: [{ offsetX: 1, offsetY: 1 }] } } }),
    ).toThrow("card.boxShadow has a conditional value that is not a string or a number");
  });

  it("pointerEvents values react-native-web gives to the element's children", () => {
    const sheet = fresh();
    const wide = sheet.media({ minWidth: 900 });

    expect(() => sheet.create({ card: { pointerEvents: { default: "auto", [wide]: "box-none" } } })).toThrow(
      "card.pointerEvents cannot be box-none in a conditional value.",
    );
  });

  it("in its types, a misspelt property and a value of the wrong type", () => {
    const sheet = fresh();
    const dark = sheet.media({ colorScheme: "dark" });

    // @ts-expect-error -- paddin is not a property
    sheet.create({ box: { paddin: 1, margin: 2 } });
    // @ts-expect-error -- every branch has the property's type
    sheet.create({ box: { fontSize: { default: 14, [dark]: "big" }, padding: 1 } });
  });

  it("two values whose variable names collide", () => {
    const sheet = fresh();
    const wide = sheet.media({ minWidth: 900 });
    const [first, second] = COLLIDING;

    sheet.create({ a: { fontFamily: { default: first, [wide]: "x" } } });

    expect(() => sheet.create({ b: { fontFamily: { default: second, [wide]: "x" } } })).toThrow(
      "b.fontFamily and another value share the CSS variable name",
    );
  });

  it("in a browser in development, a value missing from the generated file", () => {
    const sheet = fresh({ generated: [] });
    const wide = sheet.media({ minWidth: 900 });

    expect(() => sheet.create({ list: { gap: { default: 1, [wide]: 2 } } })).toThrow(
      "TestSheet.create: list.gap is not in the generated CSS file. Regenerate it.",
    );
  });
});

const COLLIDING = ["fxrjqqj", "fxl63qj"] as const;

describe("css", () => {
  it("sets each variable again in the order its conditions were written", () => {
    const sheet = fresh({ prefix: "x" });
    const MQ = createMQHelpers(sheet);

    sheet.create({ box: { paddingTop: { default: 8, [MQ.minWidth(1000)]: 24, [MQ.minWidth(700)]: 16 } } });

    const [variable] = sheet.variableNames();

    expect(variable).toMatch(/^--x-\w+$/);
    expect(sheet.css()).toBe(
      `:root {\n  ${variable}: 8px;\n}\n@media (min-width: 1000px) {\n  :root {\n    ${variable}: 24px;\n  }\n}\n@media (min-width: 700px) {\n  :root {\n    ${variable}: 16px;\n  }\n}\n`,
    );
  });

  it("uses one variable for one value, whichever properties use it", () => {
    const sheet = fresh();
    const ink = { default: "black", [sheet.media({ colorScheme: "dark" })]: "white" };

    sheet.create({ text: { color: ink }, box: { backgroundColor: ink, borderColor: ink } });

    expect(sheet.variableNames()).toHaveLength(1);
  });

  it("takes the same condition written in two orders as one", () => {
    const sheet = fresh();

    sheet.create({ a: { gap: { default: 1, [sheet.media({ minWidth: 1, maxWidth: 2 })]: 2 } } });
    sheet.create({ b: { gap: { default: 1, [sheet.media({ maxWidth: 2, minWidth: 1 })]: 2 } } });

    expect(sheet.variableNames()).toHaveLength(1);
  });

  it("writes the font stacks react-native-web would", () => {
    const sheet = fresh();
    const wide = sheet.media({ minWidth: 900 });

    sheet.create({ text: { fontFamily: { default: "Inter, System", [wide]: "monospace" } } });

    expect(sheet.css()).toContain(': Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",');
    expect(sheet.css()).toContain(": monospace,monospace;");
  });

  it("keeps a unitless number apart from the same number in pixels", () => {
    const sheet = fresh();
    const value = { default: 1, [sheet.media({ minWidth: 10 })]: 2 };

    sheet.create({ box: { flexGrow: value, paddingTop: value } });

    expect(sheet.variableNames()).toHaveLength(2);
  });

  it("asks the device alone about colorScheme, whatever the theme", () => {
    const sheet = themed();

    sheet.create({ box: { color: { default: "black", [sheet.media({ colorScheme: "dark" })]: "white" } } });

    expect(sheet.css()).toContain("@media (prefers-color-scheme: dark) {\n  :root {");
    expect(sheet.css()).not.toContain("data-ui-theme");
  });

  it("writes one rule for each theme and nothing for the device without a deviceTheme", () => {
    const sheet = themed();

    sheet.create({ box: { color: sheet.tokens.ink } });

    const [ink] = sheet.variableNames();

    expect(sheet.css()).toBe(
      `:root {\n  ${ink}: black;\n}\n:root:where([data-ui-theme="night"]) {\n  ${ink}: white;\n}\n:root:where([data-ui-theme="midnight"]) {\n  ${ink}: blue;\n}\n`,
    );
  });

  it("follows the device only when the page asks, if locked to a theme", () => {
    const sheet = themed({ followDevice: true });

    sheet.create({ box: { color: sheet.tokens.ink } });

    expect(sheet.css()).toContain('@media (prefers-color-scheme: dark) {\n  :root:where([data-ui-theme="device"]) {');
    expect(sheet.css()).not.toContain(":not(");
  });

  it("follows the device on a page with no theme attribute, if that is the default", () => {
    const sheet = themed({ defaultTheme: "device", followDevice: true });

    sheet.create({ box: { color: sheet.tokens.ink } });

    expect(sheet.css()).toContain(
      '@media (prefers-color-scheme: dark) {\n  :root:where(:not([data-ui-theme="day"]):not([data-ui-theme="night"]):not([data-ui-theme="midnight"])) {',
    );
  });

  it("is empty when nothing is conditional", () => {
    expect(fresh().css()).toBe("");
  });

  it("reaches CSS as a variable from every property in UI_PROPERTIES", () => {
    for (const property of UI_PROPERTIES) {
      const sheet = fresh({ prefix: `p${property}` });
      const wide = sheet.media({ minWidth: 900 });
      const styles = sheet.create({ box: { [property]: { default: "a", [wide]: "b" } } as ViewStyle });
      const { container, unmount } = render(<View style={styles.box} />);
      const [variable = "none"] = sheet.variableNames();
      const element = container.firstElementChild;
      const used = [...document.styleSheets]
        .flatMap((styleSheet) => [...styleSheet.cssRules])
        .some((rule) => rule.cssText.includes(variable));
      const inline = element?.getAttribute("style")?.includes(variable) ?? false;

      expect(used || inline, property).toBe(true);
      unmount();
    }
  });
});

describe("the hooks on the web", () => {
  it("useStyle takes a created style, an array of them or a style function without annotations", () => {
    const sheet = fresh();
    const styles = sheet.create({ box: { gap: { default: 1, [sheet.media({ minWidth: 9 })]: 2 } }, text: { color: "red" } });

    function Probe() {
      return (
        <Pressable style={sheet.useStyle(({ pressed }) => [styles.box, pressed && styles.box])}>
          <View style={sheet.useStyle(styles.box)} />
          <View style={sheet.useStyle([styles.box, false, { margin: 1 }])} />
          <Text style={sheet.useStyle(styles.text)}>text</Text>
        </Pressable>
      );
    }

    expect(() => render(<Probe />)).not.toThrow();
  });

  it("read a conditional value as a plain one and follow the window", () => {
    const sheet = fresh();
    const size = { default: 8, [sheet.media({ minWidth: 700 })]: 16 };

    function Probe() {
      return <p>{`${sheet.useValue(size)} ${sheet.useMedia({ minWidth: 700 })}`}</p>;
    }

    render(<Probe />);
    expect(screen.getByText("8 false")).toBeTruthy();

    act(() => screenSize.change({ width: 800 }));
    expect(screen.getByText("16 true")).toBeTruthy();
  });

  it("follow the device through deviceTheme, and the theme the app sets over it", () => {
    const sheet = themed({ defaultTheme: "device", followDevice: true });

    function Probe() {
      return <p>{`${sheet.useTheme()} ${sheet.useValue(sheet.tokens.ink)} ${sheet.useMedia({ colorScheme: "dark" })}`}</p>;
    }

    render(<Probe />);
    expect(screen.getByText("day black false")).toBeTruthy();

    act(() => screenSize.change({ dark: true }));
    expect(screen.getByText("night white true")).toBeTruthy();

    act(() => sheet.setTheme("midnight"));
    expect(document.documentElement.getAttribute("data-ui-theme")).toBe("midnight");
    expect(screen.getByText("midnight blue true")).toBeTruthy();

    act(() => sheet.setTheme("device"));
    expect(screen.getByText("night white true")).toBeTruthy();
  });

  it("read a theme already on the page before the first render, and ignore one that does not exist", () => {
    const sheet = themed();
    const seen: string[] = [];

    function Probe() {
      seen.push(sheet.useTheme());

      return null;
    }

    document.documentElement.setAttribute("data-ui-theme", "night");
    render(<Probe />);
    document.documentElement.setAttribute("data-ui-theme", "retired");
    render(<Probe />);
    expect(seen).toEqual(["night", "day"]);
  });

  it("answer on the server with the default theme, or with the device's light one", () => {
    function Probe({ sheet }: { sheet: ReturnType<typeof themed> }) {
      return <p>{`${sheet.useValue(sheet.tokens.ink)} ${sheet.useMedia({ minWidth: 1 })} ${sheet.useTheme()}`}</p>;
    }

    expect(renderToString(<Probe sheet={themed({ defaultTheme: "device", followDevice: true })} />)).toBe("<p>black false day</p>");
    expect(renderToString(<Probe sheet={themed({ defaultTheme: "night" })} />)).toBe("<p>white false night</p>");
  });

  it("re-render only when their own answer changes, and never for a style", () => {
    const sheet = themed();
    const wide = sheet.media({ minWidth: 700 });
    const styles = sheet.create({ box: { color: sheet.tokens.ink, padding: { default: 8, [wide]: 16 } } });
    const renders = { style: 0, styleFunction: 0, ink: 0, wide: 0 };

    function Style() {
      renders.style += 1;

      return <View style={sheet.useStyle(styles.box)} />;
    }

    function StyleFunction() {
      renders.styleFunction += 1;

      return <Pressable style={sheet.useStyle(({ pressed }) => pressed && styles.box)} />;
    }

    function Ink() {
      renders.ink += 1;

      return <p>{sheet.useValue(sheet.tokens.ink)}</p>;
    }

    function Wide() {
      renders.wide += 1;

      return <p>{String(sheet.useMedia(wide))}</p>;
    }

    render(
      <>
        <Style />
        <StyleFunction />
        <Ink />
        <Wide />
      </>,
    );
    const before = { ...renders };
    const since = () => Object.entries(renders).map(([name, count]) => count - before[name as keyof typeof before]);

    act(() => screenSize.change({ width: 699 }));
    expect(since()).toEqual([0, 0, 0, 0]);

    act(() => screenSize.change({ width: 700 }));
    expect(since()).toEqual([0, 0, 0, 1]);

    act(() => sheet.setTheme("night"));
    expect(since()).toEqual([0, 0, 1, 1]);
  });

  it("useStyle passes a created style through and refuses one that skipped create", () => {
    const sheet = fresh();
    const wide = sheet.media({ minWidth: 700 });
    const styles = sheet.create({ box: { gap: { default: 1, [wide]: 2 } } });

    function Probe({ style }: { style: UIPressableStyleProp }) {
      return <Pressable style={sheet.useStyle(style)} />;
    }

    expect(() => render(<Probe style={styles.box} />)).not.toThrow();
    expect(() => render(<Probe style={({ pressed }) => pressed && styles.box} />)).not.toThrow();

    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<Probe style={{ gap: { default: 1, [wide]: 2 } }} />)).toThrow(
      "TestSheet.useStyle: gap has a conditional value that did not go through TestSheet.create.",
    );
    expect(() => render(<Probe style={() => ({ gap: { default: 1, [wide]: 2 } })} />)).toThrow("did not go through");
    quiet.mockRestore();
  });
});

describe("themes", () => {
  it("leave a token plain when every theme gives it the same value", () => {
    const sheet = createUIStyleSheet(StyleSheet, {
      themes: { day: { gap: 8 }, night: { gap: 8 } },
      defaultTheme: "day",
    });

    expect(sheet.create({ box: { gap: sheet.tokens.gap } }).box.gap).toBe(8);
    expect(sheet.css()).toBe("");
  });

  it("take tokens of any kind a style does", () => {
    const sheet = createUIStyleSheet(StyleSheet, {
      themes: {
        roomy: { gutter: 24, column: "50%", weight: "400", layer: 1, shadow: "0 2px 8px #0003" },
        compact: { gutter: 8, column: "100%", weight: "700", layer: 2, shadow: "none" },
      },
      defaultTheme: "roomy",
    });
    const { gutter, column, weight, layer, shadow } = sheet.tokens;

    sheet.create({ box: { padding: gutter, width: column, zIndex: layer, boxShadow: shadow }, title: { fontWeight: weight } });

    const [roomy = "", compact = ""] = sheet.css().split(':root:where([data-ui-theme="compact"])');
    const values = (css: string) => [...css.matchAll(/: (.+);/g)].map(([, value]) => value).sort();

    expect(values(roomy)).toEqual(["0 2px 8px #0003", "1", "24px", "400", "50%"]);
    expect(values(compact)).toEqual(["100%", "2", "700", "8px", "none"]);
  });

  it("can be named in a single style, with other conditions", () => {
    const sheet = themed();
    const MQ = createMQHelpers(sheet);

    sheet.create({ box: { gap: { default: 1, [MQ({ theme: "night", minWidth: 700 })]: 2 } } });

    expect(sheet.css()).toContain('@media (min-width: 700px) {\n  :root:where([data-ui-theme="night"]) {');
  });

  it("refuse a missing token, an unknown name and a device mapping that is not there", () => {
    const make = (options: object) => () => createUIStyleSheet(StyleSheet, { name: "TestSheet", ...options });

    expect(make({ themes: { day: { ink: "a" }, night: {} }, defaultTheme: "day" })).toThrow("the theme night has no token ink");
    expect(make({ themes: { device: {} }, defaultTheme: "device" })).toThrow('cannot have a theme called "device"');
    expect(make({ themes, defaultTheme: "device" })).toThrow("needs a defaultTheme");
    expect(make({ themes })).toThrow("needs a defaultTheme");
    expect(make({ themes, defaultTheme: "day", deviceTheme: { light: "day", dark: "dusk" } })).toThrow('names "dusk"');
    expect(make({ defaultTheme: "day" })).toThrow("no themes");

    const sheet = themed();

    expect(() => sheet.setTheme("device")).toThrow("needs a deviceTheme");
    // @ts-expect-error not a theme
    expect(() => sheet.setTheme("dusk")).toThrow('"dusk" is not one of its themes');
    // @ts-expect-error not a theme
    expect(() => sheet.media({ theme: "dusk" })).toThrow('"dusk" is not one of its themes');
  });

  it("are checked by the types", () => {
    const missing = () =>
      createUIStyleSheet(StyleSheet, {
        // @ts-expect-error night has no ink
        themes: { day: { ink: "a", page: "b" }, night: { page: "c" } },
        defaultTheme: "day",
      });

    expect(missing).toThrow("the theme night has no token ink");

    const unknown = () =>
      createUIStyleSheet(StyleSheet, {
        themes,
        defaultTheme: "day",
        // @ts-expect-error dusk is not a theme
        deviceTheme: { light: "day", dark: "dusk" },
      });

    expect(unknown).toThrow('names "dusk"');
  });
});
