import { execFileSync } from "node:child_process";
import { build } from "vite";
import { sitePreload } from "./site-preload.mjs";

// 课堂总会使用两套演算，信息科技面板共用输入校验。展品与面板按实际引用拆分。
function manualChunks(id) {
  if (
    /\/(?:lesson|pilot|packages\/it\/src\/(?:network|logic-cpu))\.ts$/.test(id)
  )
    return "lesson";
  if (/\/packages\/it\/src\/(?:base|contracts|control-views)\.ts$/.test(id))
    return "it-base";
  if (
    id.includes("/node_modules/three/") &&
    (id.includes("/three/build/") ||
      /\/(OrbitControls|RoomEnvironment|RoundedBoxGeometry)\.js$/.test(id))
  )
    return "three-runtime";
}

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
  await build({
    plugins: [sitePreload()],
    base: pages ? "/edu-components/" : "/",
    build: {
      rollupOptions: {
        output: { onlyExplicitManualChunks: true, manualChunks },
      },
    },
  });
  run("preview.mjs");
  run("scripts/build-demos.mjs");
  run("scripts/build-offline.mjs");
  for (const name of lessons) lesson(name);
  if (pages) run("scripts/pages.mjs");
}
