import type { MQCondition } from "./condition";
import { screenFeatures } from "./condition";
import type { Environment, EnvironmentOptions } from "./environment.types";
import { choicesOf, themeFor } from "./themes";

export const isWeb = true;

export function createEnvironment({ attribute, themes }: EnvironmentOptions): Environment {
  const listeners = new Set<() => void>();
  const lists = new Map<string, MediaQueryList>();
  const inBrowser = typeof document !== "undefined";

  function notify() {
    listeners.forEach((listener) => listener());
  }

  function mediaMatches(query: string): boolean {
    if (typeof window.matchMedia !== "function") {
      return false;
    }

    let list = lists.get(query);

    if (list === undefined) {
      list = window.matchMedia(query);
      list.addEventListener("change", notify);
      lists.set(query, list);
    }

    return list.matches;
  }

  function themeOnServer(): string | null {
    return themes === null ? null : themeFor(themes, themes.initial, "light");
  }

  function theme(): string | null {
    if (themes === null || !inBrowser) {
      return themeOnServer();
    }

    const chosen = document.documentElement.getAttribute(attribute);
    const choice = chosen !== null && choicesOf(themes).includes(chosen) ? chosen : themes.initial;

    return themeFor(themes, choice, themes.device !== null && mediaMatches("(prefers-color-scheme: dark)") ? "dark" : "light");
  }

  function holdsOnServer({ theme: wanted, colorScheme = "light", ...screen }: MQCondition): boolean {
    return (
      screenFeatures(screen).length === 0 &&
      colorScheme === "light" &&
      (wanted === undefined || wanted === themeOnServer())
    );
  }

  function holds(condition: MQCondition): boolean {
    if (!inBrowser) {
      return holdsOnServer(condition);
    }

    const features = screenFeatures(condition);

    return (
      (features.length === 0 || mediaMatches(features.join(" and "))) &&
      (condition.theme === undefined || condition.theme === theme())
    );
  }

  return {
    subscribe: (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    holds,
    holdsOnServer,
    theme,
    themeOnServer,
    setTheme: (next) => {
      if (inBrowser) {
        document.documentElement.setAttribute(attribute, next);
        notify();
      }
    },
  };
}
