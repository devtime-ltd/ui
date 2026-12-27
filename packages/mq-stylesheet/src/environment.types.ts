import type { MQCondition } from "./condition";
import type { ThemeSetup } from "./themes";

export type EnvironmentOptions = {
  readonly attribute: string;
  readonly themes: ThemeSetup | null;
};

export type Environment = {
  readonly subscribe: (listener: () => void) => () => void;
  readonly holds: (condition: MQCondition) => boolean;
  readonly holdsOnServer: (condition: MQCondition) => boolean;
  readonly theme: () => string | null;
  readonly themeOnServer: () => string | null;
  readonly setTheme: (choice: string) => void;
};
