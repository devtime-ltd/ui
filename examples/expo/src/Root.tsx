import {
  Inter_400Regular,
  Inter_400Regular_Italic,
  Inter_700Bold,
  Inter_700Bold_Italic,
} from "@expo-google-fonts/inter";
import { useFonts } from "expo-font";

import { App } from "./App";

export function Root() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_400Regular_Italic, Inter_700Bold, Inter_700Bold_Italic });

  return loaded ? <App /> : null;
}
