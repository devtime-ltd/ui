import type { MQPressableStyleProp, MQStyleProp } from "@devtime-ltd/mq-stylesheet";
import type { PressableProps, ViewProps, ViewStyle } from "react-native";
import { Pressable, Text, TextInput, View } from "react-native";

import { AppStyleSheet, MQ, colors } from "./sheet";

type BoxProps = Omit<ViewProps, "style"> & { style?: MQStyleProp<ViewStyle> };
type ButtonProps = Omit<PressableProps, "style"> & { style?: MQPressableStyleProp };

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
  const ink = AppStyleSheet.useValue(colors.ink);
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
    </Box>
  );
}

const styles = AppStyleSheet.create({
  page: { backgroundColor: colors.page, padding: { default: 16, [MQ.minWidth(700)]: 32 }, gap: 16, minHeight: 400 },
  row: { flexDirection: { default: "column", [MQ.minWidth(700)]: "row" }, gap: 16 },
  card: { borderColor: colors.ink, borderWidth: 1, flexGrow: 1, height: 80 },
  button: { backgroundColor: colors.action, padding: 12 },
  pressed: { opacity: 0.5 },
});
