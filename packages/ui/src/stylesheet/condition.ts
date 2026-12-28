export type MQColorScheme = "light" | "dark";

export type MQCondition<Theme extends string = string> = {
  readonly minWidth?: number;
  readonly maxWidth?: number;
  readonly minHeight?: number;
  readonly maxHeight?: number;
  readonly orientation?: "portrait" | "landscape";
  readonly colorScheme?: MQColorScheme;
  readonly reducedMotion?: boolean;
  readonly theme?: Theme;
};

export type MQMediaQuery = `@media ${string}`;

export function screenFeatures(condition: MQCondition): string[] {
  const { minWidth, maxWidth, minHeight, maxHeight, orientation, reducedMotion, colorScheme } = condition;

  return [
    minWidth === undefined ? null : `(min-width: ${minWidth}px)`,
    maxWidth === undefined ? null : `(max-width: ${maxWidth}px)`,
    minHeight === undefined ? null : `(min-height: ${minHeight}px)`,
    maxHeight === undefined ? null : `(max-height: ${maxHeight}px)`,
    orientation === undefined ? null : `(orientation: ${orientation})`,
    reducedMotion === undefined ? null : `(prefers-reduced-motion: ${reducedMotion ? "reduce" : "no-preference"})`,
    colorScheme === undefined ? null : `(prefers-color-scheme: ${colorScheme})`,
  ].filter((feature) => feature !== null);
}

export function mediaQueryFor(condition: MQCondition): MQMediaQuery {
  const features = [
    ...screenFeatures(condition),
    // Not a real media feature: it only makes the key, and the CSS uses the theme attribute.
    ...(condition.theme === undefined ? [] : [`(mq-theme: ${condition.theme})`]),
  ];

  if (features.length === 0) {
    throw new Error("A media condition needs at least one feature.");
  }

  return `@media ${features.join(" and ")}`;
}
