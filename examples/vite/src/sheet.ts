import { createMQHelpers, createMQStyleSheet, deviceTheme } from "@devtime-ltd/mq-stylesheet";
import { StyleSheet } from "react-native";

import { generated } from "./generated/mqGenerated";

export const AppStyleSheet = createMQStyleSheet(StyleSheet, {
  name: "AppStyleSheet",
  themes: {
    day: { page: "#ffffff", ink: "#1c2430", action: "#0b5fff" },
    night: { page: "#11151c", ink: "#e8edf5", action: "#7eb0ff" },
    midnight: { page: "#000000", ink: "#99ccff", action: "#7eb0ff" },
  },
  defaultTheme: "day",
  deviceTheme: deviceTheme({ light: "day", dark: "night" }),
  generated,
});
export const MQ = createMQHelpers(AppStyleSheet);

export const tokens = AppStyleSheet.tokens;
