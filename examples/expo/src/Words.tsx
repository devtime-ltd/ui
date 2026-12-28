import { useRef } from "react";
import { Animated, View } from "react-native";

import { text, UIText, UITextDefaults } from "./sheet";
import { UITextInput } from "./UITextInput";

const UIAnimatedText = text.wrap(Animated.Text, { inherit: true });

export function Words() {
  const opacity = useRef(new Animated.Value(0.5)).current;

  return (
    <View>
      <UIText headingLevel={1} testID="heading" variant="heading">
        Your week
      </UIText>
      <UIText testID="sentence">
        Due{" "}
        <UIText italic testID="italic">
          very <UIText testID="bold-italic" weight="700">soon</UIText>
        </UIText>
        , says <UIText color="action" testID="bold" weight="700">Sam</UIText>{" "}
        <UIText testID="nested-eyebrow" variant="eyebrow">new</UIText>
      </UIText>
      <UITextDefaults style={{ textAlign: "right" }} variant="eyebrow">
        <View>
          <UIText testID="in-view">Inside a view</UIText>
        </View>
      </UITextDefaults>
      <UIAnimatedText style={{ opacity }} testID="animated" variant="heading">
        Animated
      </UIAnimatedText>
      <UITextInput placeholder="Name" testID="name" variant="body" weight="700" />
    </View>
  );
}
