import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StyleSheet } from "react-native-web";
import { expect, it } from "vitest";

import { createUIStyleSheet } from "../../src/stylesheet";
import { findStyleSheetModules, generateStyleSheetFiles, writeStyleSheetFiles } from "../../src/stylesheet/generate";

it("finds the modules to run, leaving out phone-only files and tests", () => {
  const root = mkdtempSync(join(tmpdir(), "ui-"));

  mkdirSync(join(root, "screens"));
  writeFileSync(join(root, "screens/Home.tsx"), "AppSheet.create({})");
  writeFileSync(join(root, "Plain.tsx"), "export {}");
  writeFileSync(join(root, "Home.native.tsx"), "AppSheet.create({})");
  writeFileSync(join(root, "Home.test.tsx"), "AppSheet.create({})");

  expect(findStyleSheetModules({ roots: [root], marker: "AppSheet.create" })).toEqual([join(root, "screens/Home.tsx")]);
});

it("runs each module with the loader it is given, then writes the CSS and the manifest", async () => {
  const root = mkdtempSync(join(tmpdir(), "ui-"));
  const files = { css: join(root, "generated/ui.css"), manifest: join(root, "generated/uiGenerated.ts") };
  const sheet = createUIStyleSheet(StyleSheet);
  const wide = sheet.media({ minWidth: 10 });
  const modules = {
    a: () => sheet.create({ box: { gap: { default: 1, [wide]: 2 } } }),
    b: () => sheet.create({ box: { gap: { default: 3, [wide]: 4 } } }),
  };

  await expect(
    generateStyleSheetFiles({
      modules: ["a", "b"],
      load: (module) => {
        expect(readFileSync(files.manifest, "utf8")).toBe("export const generated: readonly string[] = [];\n");
        modules[module as "a" | "b"]();
      },
      sheet: () => sheet,
      ...files,
    }),
  ).resolves.toEqual([files.css, files.manifest]);
  expect(readFileSync(files.css, "utf8")).toBe(sheet.css());
  expect(readFileSync(files.manifest, "utf8")).toMatch(
    /^export const generated: readonly string\[\] = \[\n( {2}"--ui-\w+",\n){2}\];\n$/,
  );
});

it("in check mode reports stale files and writes nothing", () => {
  const root = mkdtempSync(join(tmpdir(), "ui-"));
  const files = { css: join(root, "ui.css"), manifest: join(root, "uiGenerated.ts") };
  const sheet = createUIStyleSheet(StyleSheet);

  expect(writeStyleSheetFiles({ sheet, ...files, check: true })).toEqual([files.css, files.manifest]);
  expect(writeStyleSheetFiles({ sheet, ...files, check: true })).toHaveLength(2);
  writeStyleSheetFiles({ sheet, ...files });
  expect(writeStyleSheetFiles({ sheet, ...files, check: true })).toEqual([]);
});
