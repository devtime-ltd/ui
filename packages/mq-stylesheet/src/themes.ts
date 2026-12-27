import type { MQColorScheme } from "./condition";

export type MQThemes = Readonly<Record<string, Readonly<Record<string, string | number>>>>;

export type MQThemeName<T extends MQThemes> = Extract<keyof T, string>;

type TokenOf<T extends MQThemes> = { [N in keyof T]: Extract<keyof T[N], string> }[keyof T];

/** Every theme defines every token that any of them does. */
export type MQCompleteThemes<T extends MQThemes> = {
  readonly [N in keyof T]: { readonly [K in TokenOf<T>]: string | number };
};

export type MQThemeTokens<T extends MQThemes> = { readonly [K in TokenOf<T>]: T[keyof T][K] };

export type MQDeviceTheme<Name extends string = string> = { readonly light: Name; readonly dark: Name };

export type ThemeSetup = {
  readonly names: readonly string[];
  readonly initial: string;
  readonly device: MQDeviceTheme | null;
};

export const DEVICE = "device";

/** Says which theme stands for the device's light setting and which for its dark one. */
export function deviceTheme<const Light extends string, const Dark extends string>(themes: {
  readonly light: Light;
  readonly dark: Dark;
}): MQDeviceTheme<Light | Dark> {
  return { light: themes.light, dark: themes.dark };
}

export function choicesOf({ names, device }: ThemeSetup): readonly string[] {
  return device === null ? names : [...names, DEVICE];
}

export function themeFor(setup: ThemeSetup, choice: string, scheme: MQColorScheme): string {
  return choice === DEVICE && setup.device !== null ? setup.device[scheme] : choice;
}

export function setUpThemes(
  sheet: string,
  themes: MQThemes,
  initial: string | undefined,
  device: MQDeviceTheme | undefined,
): ThemeSetup | null {
  const names = Object.keys(themes);

  if (names.length === 0) {
    if (initial !== undefined || device !== undefined) {
      throw new Error(`${sheet} has a defaultTheme or a deviceTheme but no themes.`);
    }

    return null;
  }

  const tokens = new Set(Object.values(themes).flatMap((theme) => Object.keys(theme)));

  for (const [name, theme] of Object.entries(themes)) {
    if (name === DEVICE || !/^[\w-]+$/.test(name)) {
      throw new Error(
        `${sheet} cannot have a theme called ${JSON.stringify(name)}. Use letters, digits, hyphens and underscores, and not "${DEVICE}", which setTheme takes to mean the device's setting.`,
      );
    }

    for (const token of tokens) {
      if (!(token in theme)) {
        throw new Error(`${sheet}: the theme ${name} has no ${token}, which another theme defines.`);
      }
    }
  }

  for (const name of device === undefined ? [] : [device.light, device.dark]) {
    if (!names.includes(name)) {
      throw new Error(`${sheet}: deviceTheme names ${JSON.stringify(name)}, which is not one of its themes.`);
    }
  }

  const setup = { names, initial: initial ?? "", device: device ?? null };

  if (!choicesOf(setup).includes(setup.initial)) {
    throw new Error(
      `${sheet} needs a defaultTheme that is one of its themes, or "${DEVICE}" when it has a deviceTheme.`,
    );
  }

  return setup;
}
