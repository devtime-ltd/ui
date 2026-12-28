import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const src = join(root, "src");
const dist = join(root, "dist");

rmSync(dist, { recursive: true, force: true });
execFileSync("npx", ["tsc", "-p", "tsconfig.build.json"], { cwd: root, stdio: "inherit" });

const types = join(dist, "types");

for (const file of readdirSync(types, { recursive: true }).filter((name) => name.endsWith(".d.ts"))) {
  const path = join(types, file);

  writeFileSync(path, readFileSync(path, "utf8").replace(/(from ")(\.\.?\/[^"]+)(")/g, "$1$2.js$3"));
}

await build({
  entryPoints: readdirSync(src, { recursive: true })
    .filter((name) => name.endsWith(".ts"))
    .map((file) => join(src, file)),
  outbase: src,
  outdir: join(dist, "cjs"),
  format: "cjs",
  target: "es2020",
});
writeFileSync(join(dist, "cjs/package.json"), `${JSON.stringify({ type: "commonjs" })}\n`);

await build({
  entryPoints: ["stylesheet/index.ts", "stylesheet/generate.ts", "text/index.ts"].map((file) => join(src, file)),
  outbase: src,
  outdir: join(dist, "esm"),
  bundle: true,
  packages: "external",
  format: "esm",
  platform: "neutral",
  external: ["node:*"],
  target: "es2020",
});
