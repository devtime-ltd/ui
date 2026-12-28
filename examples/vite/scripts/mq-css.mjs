import { fileURLToPath } from "node:url";
import { findStyleSheetModules, generateStyleSheetFiles } from "@devtime-ltd/mq-stylesheet/generate";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const check = process.argv.includes("--check");
const server = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom" });

const stale = await generateStyleSheetFiles({
  modules: findStyleSheetModules({ roots: [`${root}src`], marker: "AppStyleSheet.create" }),
  load: (module) => server.ssrLoadModule(module),
  sheet: async () => (await server.ssrLoadModule("/src/sheet.ts")).AppStyleSheet,
  css: `${root}src/generated/mq.css`,
  manifest: `${root}src/generated/mqGenerated.ts`,
  check,
});

await server.close();

if (check && stale.length > 0) {
  console.error(`Out of date: ${stale.join(", ")}. Run npm run mq-css and commit the result.`);
  process.exitCode = 1;
}
