// 泛化打包：node scripts/pack.mjs <math|physics|tech|chemistry|it>
// 编译整包 src 为 .js + .d.ts，重写导出，生成 Schema/manifest（化学为数组清单），npm pack 到 dist。
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  copyFileSync,
  cpSync,
  existsSync,
} from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";

const name = process.argv[2];
if (!name) throw new Error("用法：node scripts/pack.mjs <包名>");
const validators = {
  it: "validateInput",
  math: "validateMathInput",
  physics: "validatePhysicsInput",
  tech: "validateTechInput",
  science: "validateScienceInput",
  geography: "validateGeographyInput",
};
const pkgDir = resolve("packages", name);
const pkg = JSON.parse(readFileSync(resolve(pkgDir, "package.json"), "utf8"));
const dir = mkdtempSync(resolve(tmpdir(), `edu-pack-${name}-`));
const dist = resolve("dist");
mkdirSync(dist, { recursive: true });
const tscBin = resolve("node_modules/typescript/bin/tsc");
const runTsc = (args) =>
  execFileSync(process.execPath, [tscBin, ...args], { stdio: "inherit" });
const runNpm = (args, cwd) =>
  execFileSync("npm", args, { cwd, stdio: "inherit", shell: true });

// 化学含动态 import 场景，需整包编译；其余按导出入口编译，避免携带未使用的 core-3d 死代码。
const roots =
  name === "chemistry"
    ? readdirSync(resolve(pkgDir, "src"))
        .filter((f) => f.endsWith(".ts"))
        .map((f) => resolve(pkgDir, "src", f))
    : Object.values(pkg.exports)
        .filter((p) => p.startsWith("./src/") && p.endsWith(".ts"))
        .map((p) => resolve(pkgDir, p));

runTsc([
  "--target",
  "es2022",
  "--module",
  "esnext",
  "--moduleResolution",
  "Bundler",
  "--strict",
  "--skipLibCheck",
  "--rewriteRelativeImportExtensions",
  "--declaration",
  "--outDir",
  dir,
  ...roots,
]);

for (const entry of readdirSync(resolve(pkgDir, "src"), { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  cpSync(
    resolve(pkgDir, "src", entry.name),
    resolve(dir, entry.name),
    { recursive: true },
  );
}

for (const file of readdirSync(dir)) {
  const path = resolve(dir, file);
  if (!/\.(js|d\.ts)$/.test(file)) continue;
  const source = readFileSync(path, "utf8").replace(
    /((?:from\s+|import\()["']\.\/[\w-]+)(?:\.ts)?(["'])/g,
    "$1.js$2",
  );
  writeFileSync(path, source);
}

for (const [key, file] of Object.entries(pkg.exports)) {
  if (file.startsWith("./src/") && file.endsWith(".ts")) {
    const stem = file.slice(6, -3);
    pkg.exports[key] = { types: "./" + stem + ".d.ts", import: "./" + stem + ".js" };
  }
}

const corePkg = JSON.parse(readFileSync(resolve("packages/core/package.json"), "utf8"));
if (pkg.dependencies?.["@cleverfengliang/core"]?.startsWith("workspace:")) {
  pkg.dependencies["@cleverfengliang/core"] = corePkg.version;
}

if (validators[name]) {
  pkg.exports["./schemas/*"] = "./schemas/*";
  pkg.exports["./manifest.json"] = "./manifest.json";
  mkdirSync(resolve(dir, "schemas"));
  const { schemas } = await import(`file://${resolve(pkgDir, "src/contracts.ts").replaceAll("\\", "/")}`);
  const { buildManifest } = await import("./build-manifest.mjs");
  const manifest = await buildManifest(name, validators[name]);
  writeFileSync(resolve(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  for (const [tag, schema] of Object.entries(schemas)) {
    writeFileSync(resolve(dir, "schemas", tag + ".json"), JSON.stringify(schema.toJSONSchema(), null, 2));
  }
} else if (name === "chemistry") {
  // 化学：数组清单，无 contracts/schemas。
  pkg.exports["./manifest.json"] = "./manifest.json";
  copyFileSync(resolve(pkgDir, "manifest.json"), resolve(dir, "manifest.json"));
}

writeFileSync(resolve(dir, "package.json"), JSON.stringify(pkg, null, 2));
if (existsSync("LICENSE")) copyFileSync("LICENSE", resolve(dir, "LICENSE"));
runNpm(["pack", "--pack-destination", dist], dir);
const tgzName = pkg.name.replace(/^@/, "").replace("/", "-") + "-" + pkg.version + ".tgz";
const file = resolve(dist, tgzName);
const sha = createHash("sha256").update(readFileSync(file)).digest("hex");
writeFileSync(resolve(dist, `${name}-release.json`), JSON.stringify({ file, sha }, null, 2));
console.log("PACKED", pkg.name, pkg.version, "SHA256", sha);
