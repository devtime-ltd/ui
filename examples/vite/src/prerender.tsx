import type { ReactElement } from "react";
import { AppRegistry } from "react-native";
import { renderToString } from "react-dom/server";

import { App } from "./App";

type WebAppRegistry = {
  getApplication: (key: string) => { element: ReactElement; getStyleElement: () => ReactElement };
};

export function prerender() {
  AppRegistry.registerComponent("App", () => App);

  const { element, getStyleElement } = (AppRegistry as unknown as WebAppRegistry).getApplication("App");
  const body = renderToString(element);

  return { body, head: renderToString(getStyleElement()) };
}
