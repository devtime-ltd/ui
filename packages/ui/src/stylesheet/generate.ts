import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import type { UIStyleSheet } from "./createUIStyleSheet";

export type GeneratedSheet = Pick<UIStyleSheet, "css" | "variableNames">;

export type FindStyleSheetModulesOptions = {
  readonly roots: readonly string[];
  readonly marker?: string;
  readonly ignore?: RegExp;
};

const NEVER_ON_THE_WEB = /\.(native|ios|android)\.[jt]sx?$|\.(test|spec)\.[jt]sx?$/;

export function findStyleSheetModules({
  roots,
  marker,
  ignore,
}: FindStyleSheetModulesOptions): string[] {
  const found: string[] = [];

  function walk(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);

      if (entry.isDirectory()) {
        if (entry.name !== "node_modules" && !entry.name.startsWith(".")) {
          walk(path);
        }
      } else if (
        /\.[jt]sx?$/.test(entry.name) &&
        !NEVER_ON_THE_WEB.test(entry.name) &&
        !(ignore?.test(path) ?? false) &&
        (marker === undefined || readFileSync(path, "utf8").includes(marker))
      ) {
        found.push(path);
      }
    }
  }

  roots.forEach(walk);

  return found.sort();
}

/** The sheet imports the manifest, so both files have to exist before the first run. */
export function createMissingFiles({ css, manifest }: { readonly css: string; readonly manifest: string }) {
  for (const [path, text] of [
    [css, ""],
    [manifest, "export const generated: readonly string[] = [];\n"],
  ] as const) {
    if (!existsSync(path)) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
  }
}

export type WriteStyleSheetFilesOptions = {
  readonly sheet: GeneratedSheet;
  readonly css: string;
  readonly manifest: string;
  readonly check?: boolean;
  readonly header?: string;
};

export function writeStyleSheetFiles({
  sheet,
  css,
  manifest,
  check = false,
  header,
}: WriteStyleSheetFilesOptions): string[] {
  const note = header === undefined ? "" : `/* ${header} */\n`;
  const names = sheet.variableNames().map((variable) => `  "${variable}",`);
  const files = [
    [css, `${note}${sheet.css()}`],
    [manifest, `${note}export const generated: readonly string[] = [\n${names.join("\n")}\n];\n`],
  ] as const;
  const stale = files.filter(([path, text]) => {
    try {
      return readFileSync(path, "utf8") !== text;
    } catch {
      return true;
    }
  });

  if (!check) {
    stale.forEach(([path, text]) => {
      writeFileSync(path, text);
    });
  }

  return stale.map(([path]) => path);
}

export type GenerateStyleSheetFilesOptions = Omit<WriteStyleSheetFilesOptions, "sheet"> & {
  readonly modules: readonly string[];
  readonly load: (module: string) => unknown;
  readonly sheet: () => GeneratedSheet | Promise<GeneratedSheet>;
};

export async function generateStyleSheetFiles({
  modules,
  load,
  sheet,
  ...files
}: GenerateStyleSheetFilesOptions): Promise<string[]> {
  if (files.check !== true) {
    createMissingFiles(files);
  }

  for (const module of modules) {
    await load(module);
  }

  return writeStyleSheetFiles({ sheet: await sheet(), ...files });
}
