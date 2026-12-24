import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  copyFileSync,
  existsSync,
} from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
const dir = mkdtempSync(resolve(tmpdir(), "edu-kit-pack-"));
const dist = resolve("dist");
mkdirSync(dist, { recursive: true });
const pkg = JSON.parse(readFileSync("packages/it/package.json", "utf8"));
const tscBin = resolve("node_modules/typescript/bin/tsc");
const runTsc = (args) =>
  execFileSync(process.execPath, [tscBin, ...args], { stdio: "inherit" });
const runNpm = (args, cwd) =>
  execFileSync("npm", args, { cwd, stdio: "inherit", shell: true });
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
  ...Object.values(pkg.exports).map((p) => "packages/it/" + p),
]);
for (const file of readdirSync(dir)) {
  const path = resolve(dir, file);
  const source = readFileSync(path, "utf8").replace(
    /((?:from\s+|import\()["']\.\/[\w-]+)(?:\.ts)?(["'])/g,
    "$1.js$2",
  );
  writeFileSync(path, source);
}
for (const [name, file] of Object.entries(pkg.exports)) {
  const stem = file.slice(6, -3);
  pkg.exports[name] = {
    types: "./" + stem + ".d.ts",
    import: "./" + stem + ".js",
  };
}
const corePkg = JSON.parse(readFileSync("packages/core/package.json", "utf8"));
if (pkg.dependencies?.["@cleverfengliang/core"]?.startsWith("workspace:")) {
  pkg.dependencies["@cleverfengliang/core"] = corePkg.version;
}
pkg.exports["./schemas/*"] = "./schemas/*";
pkg.exports["./manifest.json"] = "./manifest.json";
writeFileSync(resolve(dir, "package.json"), JSON.stringify(pkg, null, 2));
if (existsSync("LICENSE")) copyFileSync("LICENSE", resolve(dir, "LICENSE"));
mkdirSync(resolve(dir, "schemas"));
// Export schemas and manifest in the stage directory without shipping test tooling.
const { schemas } = await import("../packages/it/src/contracts.ts");
const { buildManifest } = await import("./build-manifest.mjs");
const manifest = await buildManifest("it", "validateInput");
writeFileSync(resolve(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

for (const [name, schema] of Object.entries(schemas)) {
  const json = JSON.stringify(schema.toJSONSchema(), null, 2);
  writeFileSync(resolve(dir, "schemas", name + ".json"), json);
}
runNpm(["pack", "--pack-destination", dist], dir);
const tgzName = pkg.name.replace(/^@/, "").replace("/", "-") + "-" + pkg.version + ".tgz";
const file = resolve(dist, tgzName);
const sha = createHash("sha256").update(readFileSync(file)).digest("hex");
writeFileSync(
  resolve(dist, "it-release.json"),
  JSON.stringify({ file, sha }, null, 2),
);
console.log("SHA256", sha);
