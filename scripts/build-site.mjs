import { execFileSync } from "node:child_process";
import { build } from "vite";
import { checkBundle } from "./architecture.mjs";

const lessons = ["math", "tech", "physics"];
const mode = process.argv[2] ?? "site";
const run = (script, ...args) =>
  execFileSync(process.execPath, [script, ...args], { stdio: "inherit" });
function lesson(name) {
  const file = name + "-lessons";
  const global = "Edu" + name[0].toUpperCase() + name.slice(1) + "Lessons";
  run(
    "scripts/build-offline.mjs",
    "--html",
    "examples/" + file + ".html",
    "--entry",
    "examples/" + file + ".ts",
    "--out",
    "dist/demos/" + file + ".html",
    "--name",
    global,
    "--allow-three",
  );
}
if (lessons.includes(mode)) {
  lesson(mode);
} else {
  if (!["site", "pages"].includes(mode)) throw Error("未知构建模式 " + mode);
  const pages = mode === "pages";
  const result = await build(pages ? { base: "/edu-components/" } : {});
  const chunks = new Map(
    result.output.filter((c) => c.type === "chunk").map((c) => [c.fileName, c]),
  );
  const seen = new Set();
  function measure(chunk) {
    if (!chunk || seen.has(chunk)) return 0;
    seen.add(chunk);
    return (
      Buffer.byteLength(chunk.code) +
      chunk.imports.reduce((sum, file) => sum + measure(chunks.get(file)), 0)
    );
  }
  const entry = [...chunks.values()].find((c) => c.isEntry);
  const museum = [...chunks.values()].find((c) =>
    c.facadeModuleId?.endsWith("/museum-3d.ts"),
  );
  if (!entry || !museum) throw Error("缺少独立的页面或美术馆入口");
  const initial = measure(entry);
  const home = initial + measure(museum);
  console.log("静态入口 / 含展厅静态依赖 (B)", initial, home);
  checkBundle(initial, home);
  for (const chunk of seen)
    for (const id of chunk.moduleIds) {
      if (/\/packages\/[^/]+\/src\/[^/]+-panel\.ts$/.test(id))
        throw Error("首页不应加载面板 " + id);
    }
  run("preview.mjs");
  run("scripts/build-demos.mjs");
  run("scripts/build-offline.mjs");
  for (const name of lessons) lesson(name);
  if (pages) run("scripts/pages.mjs");
}
