import { act, cleanup, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native-web";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMQHelpers, createUIStyleSheet } from "../../src/stylesheet";
import { createUIText } from "../../src/text";
import { installMatchMedia } from "../stylesheet/matchMedia";

const base = { fontSize: 16, lineHeight: 24, fontWeight: "400" } as const;
const FONTS = {
  Inter: { "400": "Inter_400", "400 italic": "Inter_400_Italic", "700": "Inter_700", "700 italic": "Inter_700_Italic" },
  Mono: { "500": "Mono_500" },
} as const;

function setUp() {
  const sheet = createUIStyleSheet(StyleSheet, {
    name: "TestSheet",
    themes: { day: { ink: "rgb(1, 1, 1)" }, night: { ink: "rgb(9, 9, 9)" } },
    defaultTheme: "day",
  });
  const MQ = createMQHelpers(sheet);
  const text = createUIText(sheet, Text, {
    fonts: FONTS,
    colors: { ink: sheet.tokens.ink, red: "rgb(255, 0, 0)" },
    defaultVariant: "body",
    variants: {
      body: { ...base, color: "rgb(1, 2, 3)" },
      heading: { fontSize: 24, lineHeight: 30, fontWeight: { default: "400", [MQ.minWidth(640)]: "700" } },
      eyebrow: { fontSize: 11, lineHeight: 16, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase", color: "rgb(4, 5, 6)" },
      code: { fontFamily: "Mono", fontSize: 13, lineHeight: 20, fontWeight: "500" },
    },
  });

  return { sheet, text, UIText: text.Text };
}

const look = (testID: string) => {
  const { fontFamily, fontSize, fontWeight, fontStyle, color, letterSpacing, textTransform, textAlign } = getComputedStyle(
    screen.getByTestId(testID),
  );

  return { fontFamily, fontSize, fontWeight, fontStyle, color, letterSpacing, textTransform, textAlign };
};

let screenSize: ReturnType<typeof installMatchMedia>;

beforeEach(() => {
  screenSize = installMatchMedia({ width: 400, dark: false });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute("data-ui-theme");
});

describe("a text on its own", () => {
  it("has the default variant, and its colour when another variant has none", () => {
    const { UIText } = setUp();

    render(
      <>
        <UIText testID="body" />
        <UIText testID="code" variant="code" />
        <UIText testID="eyebrow" variant="eyebrow" />
      </>,
    );
    expect(look("body")).toMatchObject({ fontFamily: "Inter_400", fontSize: "16px", color: "rgb(1, 2, 3)" });
    expect(look("code")).toMatchObject({ fontFamily: "Mono_500", fontSize: "13px", color: "rgb(1, 2, 3)" });
    expect(look("eyebrow")).toMatchObject({ fontFamily: "Inter_700", letterSpacing: "2px", color: "rgb(4, 5, 6)" });
  });

  it("picks the font file for its weight and italic, and fakes neither", () => {
    const { UIText } = setUp();

    render(
      <>
        <UIText testID="bold" weight="700" />
        <UIText testID="italic" italic />
        <UIText testID="both" italic weight="700" />
      </>,
    );
    expect(look("bold")).toMatchObject({ fontFamily: "Inter_700", fontStyle: "normal" });
    expect(["400", "normal"]).toContain(look("bold").fontWeight);
    expect(look("italic")).toMatchObject({ fontFamily: "Inter_400_Italic", fontStyle: "normal" });
    expect(look("both")).toMatchObject({ fontFamily: "Inter_700_Italic" });
  });

  it("lets color win over the variant, and style over both", () => {
    const { UIText } = setUp();

    render(
      <>
        <UIText color="red" testID="color" variant="eyebrow" />
        <UIText color="red" style={{ color: "rgb(0, 0, 255)", fontSize: 50 }} testID="style" />
      </>,
    );
    expect(look("color").color).toBe("rgb(255, 0, 0)");
    expect(look("style")).toMatchObject({ color: "rgb(0, 0, 255)", fontSize: "50px" });
  });

  it("shows the nearest font for one that is missing, and says so once", () => {
    const { UIText } = setUp();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    render(
      <>
        <UIText testID="medium" weight="500" />
        <UIText weight="500" />
        <UIText italic testID="mono" variant="code" />
      </>,
    );
    expect(look("medium").fontFamily).toBe("Inter_400");
    expect(look("mono")).toMatchObject({ fontFamily: "Mono_500", fontStyle: "italic" });
    expect(warn.mock.calls.flat()).toEqual([
      "UIText: Inter has no font for 500, so the nearest one is shown.",
      "UIText: Mono has no font for italic, so the nearest one is shown.",
    ]);
  });

  it("is a real heading of its level, which does not change the look", () => {
    const { UIText } = setUp();

    render(
      <UIText headingLevel={3} testID="heading">
        Week <UIText>one</UIText>
      </UIText>,
    );
    expect(screen.getByRole("heading", { level: 3 })).toBe(screen.getByTestId("heading"));
    expect(screen.getByTestId("heading").tagName).toBe("H3");
    expect(screen.getAllByRole("heading")).toHaveLength(1);
    expect(look("heading").fontSize).toBe("16px");
  });
});

describe("a text inside a text", () => {
  it("keeps the outer look and adds what it names, bold inside italic included", () => {
    const { UIText } = setUp();

    render(
      <UIText italic style={{ fontSize: 40 }} variant="eyebrow">
        <UIText testID="same" />
        <UIText testID="bold" weight="400">
          <UIText color="red" testID="deep" />
        </UIText>
      </UIText>,
    );
    expect(look("same")).toMatchObject({ fontFamily: "Inter_700_Italic", fontSize: "40px", letterSpacing: "2px" });
    expect(look("bold")).toMatchObject({ fontFamily: "Inter_400_Italic", fontSize: "40px", color: "rgb(4, 5, 6)" });
    expect(look("deep")).toMatchObject({ fontFamily: "Inter_400_Italic", fontSize: "40px", color: "rgb(255, 0, 0)" });
  });

  it("starts afresh with a new variant, but keeps the colour when that variant has none", () => {
    const { UIText } = setUp();

    render(
      <UIText color="red" italic variant="eyebrow" weight="400">
        <UIText testID="code" variant="code" />
        <UIText testID="body" variant="body" />
      </UIText>,
    );
    expect(look("code")).toMatchObject({ fontFamily: "Mono_500", fontSize: "13px", textTransform: "none", color: "rgb(255, 0, 0)" });
    expect(["0", "0px", "normal"]).toContain(look("code").letterSpacing);
    expect(look("body")).toMatchObject({ fontFamily: "Inter_400", color: "rgb(1, 2, 3)" });
  });
});

describe("Defaults", () => {
  it("reaches text inside Views, one setting at a time", () => {
    const { UIText, text } = setUp();

    render(
      <text.Defaults color="red" style={{ textAlign: "center" }} variant="code">
        <View>
          <UIText testID="plain" />
          <UIText testID="named" variant="heading" />
          <text.Defaults weight="700" variant="body">
            <View>
              <UIText testID="inner" />
              <UIText italic testID="italic" />
            </View>
          </text.Defaults>
        </View>
      </text.Defaults>,
    );
    expect(look("plain")).toMatchObject({ fontFamily: "Mono_500", color: "rgb(255, 0, 0)", textAlign: "center" });
    expect(look("named")).toMatchObject({ fontSize: "24px", color: "rgb(255, 0, 0)", textAlign: "center" });
    expect(look("inner")).toMatchObject({ fontFamily: "Inter_700", color: "rgb(1, 2, 3)", textAlign: "center" });
    expect(look("italic").fontFamily).toBe("Inter_700_Italic");
  });
});

describe("wrap", () => {
  it("keeps the component's props and ref, and ignores the text around it", () => {
    const { text } = setUp();
    const UITextInput = text.wrap(TextInput);
    const ref = createRef<never>();
    const changed = vi.fn();

    render(
      <text.Defaults color="red" variant="code">
        <UITextInput onChangeText={changed} placeholder="Name" ref={ref} testID="plain" />
        <UITextInput style={{ textAlign: "right" }} testID="named" variant="eyebrow" weight="400" />
      </text.Defaults>,
    );
    expect(ref.current).toBe(screen.getByPlaceholderText("Name"));
    expect(look("plain")).toMatchObject({ fontFamily: "Inter_400", fontSize: "16px", color: "rgb(1, 2, 3)" });
    expect(look("named")).toMatchObject({ fontFamily: "Inter_400", fontSize: "11px", textAlign: "right" });
    expect(screen.getByTestId("plain").hasAttribute("variant")).toBe(false);
  });

  it("can inherit, start from its own default, and style another prop", () => {
    const { text } = setUp();
    const Inheriting = text.wrap(Text, { inherit: true, defaultVariant: "heading" });

    function Chip({ label, labelStyle, style }: { label: string; labelStyle?: object; style?: object }) {
      return (
        <View style={style}>
          <Text style={labelStyle} testID="label">
            {label}
          </Text>
        </View>
      );
    }

    const UIChip = text.wrap(Chip, { styleProp: "labelStyle" });

    render(
      <>
        <Inheriting testID="alone" />
        <text.Defaults variant="code">
          <Inheriting testID="inside" />
        </text.Defaults>
        <UIChip label="New" style={{ margin: 3 }} variant="eyebrow" />
      </>,
    );
    expect(look("alone").fontSize).toBe("24px");
    expect(look("inside").fontSize).toBe("13px");
    expect(look("label").fontSize).toBe("11px");
  });
});

it("changes weight with the screen by changing file, in the CSS", () => {
  const { sheet } = setUp();
  const css = sheet.css();

  expect(css).toContain(": Inter_400;");
  expect(css.slice(css.indexOf("min-width: 640px"))).toMatch(/--ui-\w+: Inter_700;/);
});

it("renders nothing again when the width or the theme changes", () => {
  const { sheet, text } = setUp();
  const rendered = vi.fn();

  function Plain(props: { style?: object }) {
    rendered();

    return <Text {...props} />;
  }

  const Probe = text.wrap(Plain);

  render(<Probe color="ink" variant="heading" />);
  rendered.mockClear();
  act(() => screenSize.change({ width: 900 }));
  act(() => sheet.setTheme("night"));
  expect(rendered).not.toHaveBeenCalled();
});

describe("without fonts", () => {
  it("leaves the weight and the italic to the platform", () => {
    const sheet = createUIStyleSheet(StyleSheet);
    const { Text: UIText } = createUIText(sheet, Text, { defaultVariant: "a", variants: { a: { ...base, fontFamily: "Georgia" } } });

    render(<UIText italic testID="text" weight="800" />);
    expect(look("text")).toMatchObject({ fontFamily: "Georgia", fontWeight: "800", fontStyle: "italic" });
  });
});

describe("what createUIText refuses", () => {
  const sheet = createUIStyleSheet(StyleSheet);

  it("a default that is not a variant", () => {
    expect(() =>
      // @ts-expect-error -- the type refuses it too
      createUIText(sheet, Text, { defaultVariant: "b", variants: { a: base } }),
    ).toThrow('createUIText: "b" is not one of its variants.');
  });

  it("a family that is not in fonts, and a weight its family does not have", () => {
    expect(() =>
      // @ts-expect-error -- the type refuses it too
      createUIText(sheet, Text, { fonts: FONTS, defaultVariant: "a", variants: { a: { ...base, fontFamily: "Lato" } } }),
    ).toThrow("the variant a has the font family Lato, which is not in fonts.");
    expect(() =>
      createUIText(sheet, Text, { fonts: FONTS, defaultVariant: "a", variants: { a: { ...base, fontFamily: "Mono" } } }),
    ).toThrow("the variant a has the weight 400, which Mono has no font for.");
  });
});
