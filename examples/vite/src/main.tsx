import { AppRegistry } from "react-native";

import { App } from "./App";
import "./generated/mq.css";

AppRegistry.registerComponent("App", () => App);
AppRegistry.runApplication("App", {
  rootTag: document.getElementById("root"),
  hydrate: import.meta.env.PROD,
} as unknown as Parameters<typeof AppRegistry.runApplication>[1]);
