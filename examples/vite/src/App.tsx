import type { UIPressableStyleProp, UIStyleProp } from "@devtime-ltd/ui/stylesheet";
import type { PressableProps, ViewProps, ViewStyle } from "react-native";
import { Pressable, Text, TextInput, View } from "react-native";

import { AppStyleSheet, MQ, tokens } from "./sheet";
import { Words } from "./Words";

type BoxProps = Omit<ViewProps, "style"> & { style?: UIStyleProp<ViewStyle> };
type ButtonProps = Omit<PressableProps, "style"> & { style?: UIPressableStyleProp };

function Box({ style, ...props }: BoxProps) {
  return <View {...props} style={AppStyleSheet.useStyle(style)} />;
}

function Button({ style, ...props }: ButtonProps) {
  return <Pressable {...props} style={AppStyleSheet.useStyle(style)} />;
}

const NEXT = { day: "night", night: "midnight", midnight: "day" } as const;

function choose(theme: Parameters<typeof AppStyleSheet.setTheme>[0]) {
  AppStyleSheet.setTheme(theme);
  localStorage.setItem("theme", theme);
}

export function App() {
  const theme = AppStyleSheet.useTheme();
  const ink = AppStyleSheet.useValue(tokens.ink);
  const wide = AppStyleSheet.useMedia({ minWidth: 700 });

  return (
    <Box style={styles.page} testID="page">
      <Box style={styles.row} testID="row">
        <Box style={styles.card} testID="card" />
        <Box style={styles.card} />
      </Box>
      <TextInput placeholder="Placeholder" placeholderTextColor={ink} testID="input" />
      <Button
        accessibilityRole="button"
        onPress={() => choose(NEXT[theme])}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        testID="toggle"
      >
        <Text>{`${theme} ${ink} ${wide ? "wide" : "narrow"}`}</Text>
      </Button>
      <Button accessibilityRole="button" onPress={() => choose("device")} style={() => styles.button} testID="device">
        <Text>Follow the device</Text>
      </Button>
      <Words />
    </Box>
  );
}

const styles = AppStyleSheet.create({
  page: { backgroundColor: tokens.page, padding: { default: 16, [MQ.minWidth(700)]: 32 }, gap: 16, minHeight: 400 },
  row: { flexDirection: { default: "column", [MQ.minWidth(700)]: "row" }, gap: 16 },
  card: { borderColor: tokens.ink, borderWidth: 1, flexGrow: 1, height: 80 },
  button: { backgroundColor: tokens.action, padding: 12 },
  pressed: { opacity: 0.5 },
});
