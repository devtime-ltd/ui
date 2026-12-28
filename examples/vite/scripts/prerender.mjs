import { readFileSync, writeFileSync } from "node:fs";
import { prerender } from "../dist-ssr/prerender.js";

const page = new URL("../dist/index.html", import.meta.url);
const { body, head } = prerender();

writeFileSync(
  page,
  readFileSync(page, "utf8")
    .replace("<!--head-->", () => head)
    .replace("<!--app-->", () => body),
);
