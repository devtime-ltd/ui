import { AccessibilityInfo, Appearance, Dimensions } from "react-native";

import type { MQColorScheme, MQCondition } from "./condition";
import type { Environment, EnvironmentOptions } from "./environment.types";
import { themeFor } from "./themes";

export const isWeb = false;

type Device = {
  readonly width: number;
  readonly height: number;
  readonly systemScheme: MQColorScheme;
  readonly reducedMotion: boolean;
};

function schemeOf(name: string | null | undefined): MQColorScheme {
  return name === "dark" ? "dark" : "light";
}

export function createEnvironment({ themes }: EnvironmentOptions): Environment {
  const listeners = new Set<() => void>();
  let choice = themes?.initial ?? "";
  let device: Device = { width: 0, height: 0, systemScheme: "light", reducedMotion: false };
  let stop: (() => void) | null = null;

  function read(): Device {
    const { width, height } = Dimensions.get("window");

    return { width, height, systemScheme: schemeOf(Appearance.getColorScheme()), reducedMotion: device.reducedMotion };
  }

  function current(): Device {
    return stop === null ? read() : device;
  }

  function notify() {
    listeners.forEach((listener) => listener());
  }

  function changed(next: Partial<Device>) {
    device = { ...device, ...next };
    notify();
  }

  function watch(): () => void {
    const dimensions = Dimensions.addEventListener("change", ({ window }: { window: { width: number; height: number } }) => {
      changed({ width: window.width, height: window.height });
    });
    const appearance = Appearance.addChangeListener(({ colorScheme: next }) => {
      changed({ systemScheme: schemeOf(next) });
    });
    let motionChanged = false;
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", (reducedMotion) => {
      motionChanged = true;
      changed({ reducedMotion });
    });

    void AccessibilityInfo.isReduceMotionEnabled().then((reducedMotion) => {
      if (!motionChanged && reducedMotion !== device.reducedMotion) {
        changed({ reducedMotion });
      }
    });

    return () => {
      dimensions.remove();
      appearance.remove();
      motion.remove();
    };
  }

  function theme(): string | null {
    return themes === null ? null : themeFor(themes, choice, current().systemScheme);
  }

  function holds(condition: MQCondition): boolean {
    const { width, height, reducedMotion, systemScheme } = current();

    return (
      (condition.minWidth === undefined || width >= condition.minWidth) &&
      (condition.maxWidth === undefined || width <= condition.maxWidth) &&
      (condition.minHeight === undefined || height >= condition.minHeight) &&
      (condition.maxHeight === undefined || height <= condition.maxHeight) &&
      (condition.orientation === undefined || condition.orientation === (width > height ? "landscape" : "portrait")) &&
      (condition.colorScheme === undefined || condition.colorScheme === systemScheme) &&
      (condition.theme === undefined || condition.theme === theme()) &&
      (condition.reducedMotion === undefined || condition.reducedMotion === reducedMotion)
    );
  }

  return {
    subscribe: (listener) => {
      if (stop === null) {
        device = read();
        stop = watch();
      }

      listeners.add(listener);

      return () => {
        listeners.delete(listener);

        if (listeners.size === 0) {
          stop?.();
          stop = null;
        }
      };
    },
    holds,
    holdsOnServer: holds,
    theme,
    themeOnServer: theme,
    setTheme: (next) => {
      choice = next;
      notify();
    },
  };
}
