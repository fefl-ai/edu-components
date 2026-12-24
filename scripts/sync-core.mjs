// 将 packages/core/src/core-*.ts 同步到各学科包 src/ 下（发布包需自包含，不跨包引用）。
// 用法：node scripts/sync-core.mjs          写入
//       node scripts/sync-core.mjs --check  只校验，不一致时退出码 1
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";

export const CORE_DIR = "packages/core/src";
export const TARGET_PACKAGES = ["it", "math", "physics", "tech", "science", "geography"];
export const HEADER =
  "// ⚠️ 由 scripts/sync-core.mjs 从 packages/core/src 生成，请勿手改；修改源文件后运行 node scripts/sync-core.mjs\n";

export function coreFiles() {
  return readdirSync(CORE_DIR).filter((f) => /^core-[\w-]+\.ts$/.test(f));
}

export function expectedCopies() {
  const out = [];
  for (const file of coreFiles()) {
    const body = HEADER + readFileSync(`${CORE_DIR}/${file}`, "utf8").replaceAll("\r\n", "\n");
    for (const pkg of TARGET_PACKAGES) out.push({ path: `packages/${pkg}/src/${file}`, body });
  }
  return out;
}

export function driftedCopies() {
  return expectedCopies()
    .filter(
      ({ path, body }) =>
        !existsSync(path) || readFileSync(path, "utf8").replaceAll("\r\n", "\n") !== body,
    )
    .map(({ path }) => path);
}

if (import.meta.url === `file:///${process.argv[1].replaceAll("\\", "/")}` || process.argv[1]?.endsWith("sync-core.mjs")) {
  if (process.argv.includes("--check")) {
    const drift = driftedCopies();
    if (drift.length) {
      console.error("core 副本与 packages/core/src 不一致：\n" + drift.join("\n"));
      process.exit(1);
    }
    console.log("core 副本一致");
  } else {
    for (const { path, body } of expectedCopies()) writeFileSync(path, body);
    console.log(`已同步 ${coreFiles().length} 个 core 文件到 ${TARGET_PACKAGES.length} 个包`);
  }
}
