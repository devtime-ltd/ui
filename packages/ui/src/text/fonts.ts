export type UIFontWeight = "100" | "200" | "300" | "400" | "500" | "600" | "700" | "800" | "900";

/** For each family, the loaded font for each weight, with " italic" after the weight for the italic ones. */
export type UIFonts = Readonly<
  Record<string, Readonly<Partial<Record<UIFontWeight | `${UIFontWeight} italic`, string>>>>
>;

export const WEIGHTS = ["100", "200", "300", "400", "500", "600", "700", "800", "900"] as const;

export type Face = { readonly file: string; readonly weight: UIFontWeight; readonly italic: boolean };

export function facesOf(fonts: UIFonts, family: string): Face[] {
  return WEIGHTS.flatMap((weight) =>
    [false, true].flatMap((italic) => {
      const file = fonts[family]?.[italic ? (`${weight} italic` as const) : weight];

      return file === undefined ? [] : [{ file, weight, italic }];
    }),
  );
}

/** An italic is preferred to the right weight, as browsers do, and of two weights as near the heavier wins. */
export function nearestFace(faces: readonly Face[], weight: UIFontWeight, italic: boolean): Face | undefined {
  const sameSlope = faces.filter((face) => face.italic === italic);
  const distance = (face: Face) => Math.abs(Number(face.weight) - Number(weight));

  return [...(sameSlope.length > 0 ? sameSlope : faces)].sort(
    (a, b) => distance(a) - distance(b) || Number(b.weight) - Number(a.weight),
  )[0];
}
