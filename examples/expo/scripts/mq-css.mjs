import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createMissingFiles, findStyleSheetModules, writeStyleSheetFiles } from "@devtime-ltd/mq-stylesheet/generate";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const check = process.argv.includes("--check");
const modules = findStyleSheetModules({ roots: [join(root, "src")], marker: "AppStyleSheet.create" });
const files = {
  css: join(root, "src/generated/mq.css"),
  manifest: join(root, "src/generated/mqGenerated.ts"),
};
const work = mkdtempSync(join(tmpdir(), "mq-"));
const outfile = join(work, "sheet.cjs");

if (!check) {
  createMissingFiles(files);
}

try {
  await build({
    stdin: {
      contents: [
        ...modules.map((module) => `import ${JSON.stringify(module)};`),
        'export { AppStyleSheet } from "./src/sheet";',
      ].join("\n"),
      resolveDir: root,
    },
    bundle: true,
    format: "cjs",
    platform: "node",
    jsx: "automatic",
    resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".js"],
    alias: { "react-native": "react-native-web" },
    outfile,
  });

  const { AppStyleSheet } = createRequire(import.meta.url)(outfile);
  const stale = writeStyleSheetFiles({
    sheet: AppStyleSheet,
    ...files,
    check,
  });

  if (check && stale.length > 0) {
    console.error(`Out of date: ${stale.join(", ")}. Run npm run mq-css and commit the result.`);
    process.exitCode = 1;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
