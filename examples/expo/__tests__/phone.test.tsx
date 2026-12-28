import type { UIStyleProp } from "@devtime-ltd/ui/stylesheet";
import { createMQHelpers, createUIStyleSheet } from "@devtime-ltd/ui/stylesheet";
import { act, render, screen } from "@testing-library/react-native";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { AccessibilityInfo, Appearance, Dimensions, StyleSheet, View } from "react-native";

import { App } from "../src/App";
import { AppStyleSheet, text, UIText } from "../src/sheet";

async function resizeWindow(width: number, height = 900) {
  await act(async () => {
    Dimensions.set({
      window: { width, height, scale: 2, fontScale: 1 },
      screen: { width, height, scale: 2, fontScale: 1 },
    });
  });
}

function watchDeviceScheme() {
  const listeners = new Set<(preferences: { colorScheme: "light" | "dark" }) => void>();
  let scheme: "light" | "dark" = "light";

  jest.spyOn(Appearance, "getColorScheme").mockImplementation(() => scheme);
  jest.spyOn(Appearance, "addChangeListener").mockImplementation((listener) => {
    listeners.add(listener as never);

    return { remove: () => listeners.delete(listener as never) } as never;
  });

  return (next: "light" | "dark") =>
    act(async () => {
      scheme = next;
      listeners.forEach((listener) => listener({ colorScheme: next }));
    });
}

function fresh() {
  const sheet = createUIStyleSheet(StyleSheet, { name: "TestSheet" });

  return { sheet, MQ: createMQHelpers(sheet), dark: sheet.media({ colorScheme: "dark" }) };
}

beforeEach(() => resizeWindow(400));

afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => AppStyleSheet.setTheme("day"));
});

it("resolves conditional values, the last condition that holds winning", async () => {
  const { sheet, MQ } = fresh();
  const styles = sheet.create({
    box: { paddingTop: { default: 8, [MQ.minWidth(700)]: 16, [MQ.maxHeight(500)]: 4 } },
  });

  function Box({ style }: { style: UIStyleProp<ViewStyle> }) {
    return <View style={sheet.useStyle(style)} testID="box" />;
  }

  await render(<Box style={styles.box} />);
  expect(screen.getByTestId("box")).toHaveStyle({ paddingTop: 8 });
  await resizeWindow(800);
  expect(screen.getByTestId("box")).toHaveStyle({ paddingTop: 16 });
  await resizeWindow(800, 400);
  expect(screen.getByTestId("box")).toHaveStyle({ paddingTop: 4 });
});

it("re-renders only when a condition its styles use changes", async () => {
  const deviceScheme = watchDeviceScheme();
  const { sheet, MQ, dark } = fresh();
  const styles = sheet.create({
    box: {
      paddingTop: { default: 8, [MQ.minWidth(700)]: 16 },
      backgroundColor: { default: "white", [dark]: "black" },
    },
  });
  const rendered = jest.fn();

  function Probe() {
    rendered(sheet.useStyle(styles.box));

    return null;
  }

  await render(<Probe />);
  rendered.mockClear();
  await resizeWindow(699);
  expect(rendered).not.toHaveBeenCalled();

  await resizeWindow(700);
  await deviceScheme("dark");
  expect(rendered).toHaveBeenCalledTimes(2);
  expect(rendered).toHaveBeenLastCalledWith({ paddingTop: 16, backgroundColor: "black" });
});

it("re-renders a style function when any condition of the sheet changes, and a plain style only for its own", async () => {
  const { sheet, MQ } = fresh();
  const styles = sheet.create({
    box: { paddingTop: { default: 8, [MQ.minWidth(700)]: 16 } },
    other: { paddingTop: { default: 8, [MQ.minWidth(500)]: 16 } },
  });
  const plain = jest.fn();
  const styleFunction = jest.fn();

  function Plain() {
    plain(sheet.useStyle(styles.box));

    return null;
  }

  function StyleFunction() {
    styleFunction(sheet.useStyle(({ pressed }) => pressed && styles.box));

    return null;
  }

  await render(
    <>
      <Plain />
      <StyleFunction />
    </>,
  );
  plain.mockClear();
  styleFunction.mockClear();

  await resizeWindow(499);
  expect([plain.mock.calls.length, styleFunction.mock.calls.length]).toEqual([0, 0]);

  await resizeWindow(500);
  expect([plain.mock.calls.length, styleFunction.mock.calls.length]).toEqual([0, 1]);

  await resizeWindow(700);
  expect([plain.mock.calls.length, styleFunction.mock.calls.length]).toEqual([1, 2]);
});

it("hands on a style with nothing to resolve as the same object, and keeps it inside an array", async () => {
  const { sheet, MQ } = fresh();
  const animated = { opacity: 1, viewDescriptors: {} };
  const styles = sheet.create({ box: { gap: { default: 1, [MQ.minWidth(1)]: 2 } } });
  const seen: unknown[] = [];

  function Probe() {
    seen.push(sheet.useStyle(animated), sheet.useStyle([styles.box, animated]));

    return null;
  }

  await render(<Probe />);
  expect(seen[0]).toBe(animated);
  expect(seen[1]).toEqual([{ gap: 2 }, animated]);
  expect((seen[1] as unknown[])[1]).toBe(animated);
});

it("follows the device through deviceTheme, and lets the app override it", async () => {
  const deviceScheme = watchDeviceScheme();
  const sheet = createUIStyleSheet(StyleSheet, {
    themes: { day: { ink: "black" }, night: { ink: "white" }, midnight: { ink: "blue" } },
    defaultTheme: "device",
    deviceTheme: { light: "day", dark: "night" },
  });
  const seen: string[] = [];

  function Probe() {
    seen.push(`${sheet.useTheme()} ${sheet.useValue(sheet.tokens.ink)}`);

    return null;
  }

  await render(<Probe />);
  await deviceScheme("dark");
  await act(async () => sheet.setTheme("midnight"));
  await deviceScheme("light");
  await deviceScheme("dark");
  await act(async () => sheet.setTheme("device"));
  expect(seen).toEqual(["day black", "night white", "midnight blue", "night white"]);
});

it("ignores the device's setting without a deviceTheme", async () => {
  const deviceScheme = watchDeviceScheme();
  const sheet = createUIStyleSheet(StyleSheet, {
    themes: { day: { ink: "black" }, night: { ink: "white" } },
    defaultTheme: "day",
  });
  const seen: string[] = [];

  function Probe() {
    seen.push(sheet.useTheme());

    return null;
  }

  await render(<Probe />);
  await deviceScheme("dark");
  expect(seen).toEqual(["day"]);
});

it("keeps a reduced motion change that arrives before the system's first answer", async () => {
  let answer: (reduced: boolean) => void = () => {};
  let change: (reduced: boolean) => void = () => {};

  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockReturnValue(new Promise((resolve) => (answer = resolve)));
  jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((_: string, listener: typeof change) => {
    change = listener;

    return { remove: () => {} };
  }) as never);

  const { sheet } = fresh();
  const seen: boolean[] = [];

  function Probe() {
    seen.push(sheet.useMedia({ reducedMotion: true }));

    return null;
  }

  await render(<Probe />);
  await act(async () => change(true));
  await act(async () => answer(false));
  expect(seen).toEqual([false, true]);
});

it("renders the example app, following Pressable's state and the chosen theme", async () => {
  await render(<App />);
  expect(screen.getByTestId("toggle")).toHaveStyle({ backgroundColor: "#0b5fff" });
  expect(screen.getByTestId("input").props.placeholderTextColor).toBe("#1c2430");

  await act(async () => AppStyleSheet.setTheme("night"));
  expect(screen.getByTestId("toggle")).toHaveStyle({ backgroundColor: "#7eb0ff" });
  expect(screen.getByTestId("page")).toHaveStyle({ backgroundColor: "#11151c" });
  expect(screen.getByTestId("input").props.placeholderTextColor).toBe("#e8edf5");
});

describe("text", () => {
  const FONT = { fontWeight: "normal", fontStyle: "normal" } as const;

  it("picks the font file for each weight and slope, and turns off the phone's own", async () => {
    await render(<App />);
    expect(screen.getByTestId("sentence")).toHaveStyle({ ...FONT, fontFamily: "Inter_400Regular", fontSize: 16, color: "#1c2430" });
    expect(screen.getByTestId("italic")).toHaveStyle({ ...FONT, fontFamily: "Inter_400Regular_Italic" });
    expect(screen.getByTestId("bold")).toHaveStyle({ ...FONT, fontFamily: "Inter_700Bold", color: "#0b5fff" });
    expect(screen.getByTestId("bold-italic")).toHaveStyle({ ...FONT, fontFamily: "Inter_700Bold_Italic" });
    expect(screen.getByTestId("name")).toHaveStyle({ ...FONT, fontFamily: "Inter_700Bold", fontSize: 16 });
  });

  it("follows the width and the theme", async () => {
    await render(<App />);
    expect(screen.getByTestId("heading")).toHaveStyle({ fontSize: 24, lineHeight: 30, fontFamily: "Inter_400Regular" });

    await resizeWindow(800);
    await act(async () => AppStyleSheet.setTheme("night"));
    expect(screen.getByTestId("heading")).toHaveStyle({ fontSize: 32, lineHeight: 40, fontFamily: "Inter_700Bold", color: "#e8edf5" });
    expect(screen.getByTestId("in-view")).toHaveStyle({ fontSize: 11, textAlign: "right", color: "#e8edf5" });
    expect(screen.getByTestId("animated")).toHaveStyle({ fontSize: 32, opacity: 0.5 });
  });

  it("is read out as a heading, and only where asked", async () => {
    await render(<App />);
    expect(screen.getAllByRole("header")).toEqual([screen.getByTestId("heading")]);
    expect(screen.getByTestId("heading").props["aria-level"]).toBeUndefined();
    expect(screen.getByTestId("heading").props.allowFontScaling).not.toBe(false);
  });

  it("leaves what the outer text's style sets alone when nested text names no variant", async () => {
    await render(
      <UIText style={{ fontSize: 40 }}>
        A <UIText testID="nested" weight="700">b</UIText>
      </UIText>,
    );

    const { fontSize, fontFamily } = StyleSheet.flatten(screen.getByTestId("nested").props.style);

    expect([fontSize, fontFamily]).toEqual([undefined, "Inter_700Bold"]);
  });

  it("renders again only for a condition its own variant uses", async () => {
    const rendered = jest.fn();
    const Probe = text.wrap(function Plain({ style }: { style?: StyleProp<TextStyle> }) {
      rendered(style);

      return null;
    });

    await render(<Probe variant="body" />);
    rendered.mockClear();
    await resizeWindow(800);
    expect(rendered).not.toHaveBeenCalled();
    await act(async () => AppStyleSheet.setTheme("night"));
    expect(rendered).toHaveBeenCalledTimes(1);
  });
});
