// 生成并校验各学科包的 manifest.json（供 AI 与宿主直接读取 tag、JSON Schema、最小示例）。
// 用法：node scripts/build-manifest.mjs          生成
//       node scripts/build-manifest.mjs --check  只校验是否最新且示例合法
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const PACKAGES = [
  { name: "it", validator: "validateInput" },
  { name: "math", validator: "validateMathInput" },
  { name: "physics", validator: "validatePhysicsInput" },
  { name: "tech", validator: "validateTechInput" },
  { name: "science", validator: "validateScienceInput" },
  { name: "geography", validator: "validateGeographyInput" },
];

export async function buildManifest(pkgName, validatorName) {
  const pkgDir = resolve("packages", pkgName);
  const pkg = JSON.parse(readFileSync(resolve(pkgDir, "package.json"), "utf8"));
  const examples = JSON.parse(readFileSync(resolve(pkgDir, "examples.json"), "utf8"));
  const mod = await import(`file://${resolve(pkgDir, "src/contracts.ts").replaceAll("\\", "/")}`);
  const schemas = mod.schemas;
  const validate = mod[validatorName];

  const components = [];
  for (const [tag, schema] of Object.entries(schemas)) {
    const example = examples[tag];
    if (!example) throw new Error(`[${pkgName}] 缺少组件 ${tag} 的最小示例（packages/${pkgName}/examples.json）`);
    const err = validate(example, tag);
    if (err) throw new Error(`[${pkgName}] 组件 ${tag} 的最小示例未通过校验：${err.path} ${err.message}`);
    components.push({
      tag,
      example,
      schema: schema.toJSONSchema(),
    });
  }
  const extra = Object.keys(examples).filter((k) => !Object.hasOwn(schemas, k));
  if (extra.length) throw new Error(`[${pkgName}] examples.json 含未声明组件：${extra.join(", ")}`);

  return {
    manifestVersion: 1,
    package: pkg.name,
    version: pkg.version,
    components,
  };
}

const isMain = process.argv[1]?.endsWith("build-manifest.mjs");
if (isMain) {
  const checkOnly = process.argv.includes("--check");
  const stale = [];
  for (const { name, validator } of PACKAGES) {
    const data = await buildManifest(name, validator);
    const json = JSON.stringify(data, null, 2) + "\n";
    const target = resolve("packages", name, "manifest.json");
    if (checkOnly) {
      const actual = existsSync(target) ? readFileSync(target, "utf8").replaceAll("\r\n", "\n") : "";
      if (actual !== json) stale.push(`packages/${name}/manifest.json`);
    } else {
      writeFileSync(target, json);
      console.log(`已生成 packages/${name}/manifest.json（${data.components.length} 件组件）`);
    }
  }
  if (stale.length) {
    console.error("manifest.json 已过期，请运行 node scripts/build-manifest.mjs：\n" + stale.join("\n"));
    process.exit(1);
  }
  if (checkOnly) console.log("全部 manifest.json 最新且示例合法");
}
