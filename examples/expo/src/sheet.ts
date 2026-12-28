import { createMQHelpers, createUIStyleSheet } from "@devtime-ltd/ui/stylesheet";
import { createUIText } from "@devtime-ltd/ui/text";
import { StyleSheet, Text } from "react-native";

import { generated } from "./generated/uiGenerated";

export const AppStyleSheet = createUIStyleSheet(StyleSheet, {
  name: "AppStyleSheet",
  themes: {
    day: { page: "#ffffff", ink: "#1c2430", action: "#0b5fff" },
    night: { page: "#11151c", ink: "#e8edf5", action: "#7eb0ff" },
    midnight: { page: "#000000", ink: "#99ccff", action: "#7eb0ff" },
  },
  defaultTheme: "day",
  deviceTheme: { light: "day", dark: "night" },
  generated,
});
export const MQ = createMQHelpers(AppStyleSheet);

export const tokens = AppStyleSheet.tokens;

export const text = createUIText(AppStyleSheet, Text, {
  fonts: {
    Inter: {
      "400": "Inter_400Regular",
      "400 italic": "Inter_400Regular_Italic",
      "700": "Inter_700Bold",
      "700 italic": "Inter_700Bold_Italic",
    },
  },
  colors: { ink: tokens.ink, action: tokens.action },
  defaultVariant: "body",
  variants: {
    body: { fontSize: 16, lineHeight: 24, fontWeight: "400", color: tokens.ink },
    eyebrow: { fontSize: 11, lineHeight: 16, fontWeight: "700", letterSpacing: 2, textTransform: "uppercase" },
    heading: {
      fontSize: { default: 24, [MQ.minWidth(700)]: 32 },
      lineHeight: { default: 30, [MQ.minWidth(700)]: 40 },
      fontWeight: { default: "400", [MQ.minWidth(700)]: "700" },
    },
  },
});

export const UIText = text.Text;
export const UITextDefaults = text.Defaults;
