// 校验各学科包已迁移至 @cleverfengliang/core（不再复制 src/core-*.ts 副本）。
// 用法：node scripts/sync-core.mjs --check
import { readFileSync, readdirSync, existsSync } from "node:fs";

export const CORE_DIR = "packages/core/src";
export const TARGET_PACKAGES = ["it", "math", "physics", "tech", "science", "geography"];

export function driftedCopies() {
  const issues = [];
  for (const pkg of TARGET_PACKAGES) {
    const dir = `packages/${pkg}/src`;
    if (existsSync(dir)) {
      for (const file of readdirSync(dir)) {
        if (/^core-[\w-]+\.ts$/.test(file)) {
          issues.push(`packages/${pkg}/src/${file}（应移除副本并改用 @cleverfengliang/core）`);
        }
      }
    }
    const pkgJsonPath = `packages/${pkg}/package.json`;
    if (existsSync(pkgJsonPath)) {
      const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
      if (!pkgJson.dependencies?.["@cleverfengliang/core"]) {
        issues.push(`${pkgJsonPath} 缺少 @cleverfengliang/core 依赖`);
      }
    }
  }
  return issues;
}

if (import.meta.url === `file:///${process.argv[1].replaceAll("\\", "/")}` || process.argv[1]?.endsWith("sync-core.mjs")) {
  const drift = driftedCopies();
  if (drift.length) {
    console.error("@cleverfengliang/core 依赖校验失败：\n" + drift.join("\n"));
    process.exit(1);
  }
  console.log("@cleverfengliang/core 单一来源校验通过");
}
