import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";

function packageName(subject) {
  if (!/^[a-z]+$/.test(subject ?? "")) throw new Error("Expected an EduKit subject slug");
  return `@cleverfengliang/${subject}`;
}

export function readInstalledCatalog(subject, host = process.cwd()) {
  const require = createRequire(resolve(host, "package.json"));
  const path = require.resolve(`${packageName(subject)}/manifest.json`);
  return readComponents(JSON.parse(readFileSync(path, "utf8")), path);
}

export function readLatestCatalog(subject) {
  const name = packageName(subject);
  const cwd = mkdtempSync(resolve(tmpdir(), "edukit-npm-"));
  try {
    const args = [
      "pack", `${name}@latest`, "--json", "--ignore-scripts", "--prefer-online",
      "--fetch-retries=1", "--fetch-timeout=15000", "--registry=https://registry.npmjs.org/",
    ];
    const options = { cwd, encoding: "utf8", timeout: 35000, windowsHide: true };
    // Windows exposes npm as a command shim. All arguments are fixed or validated slugs.
    const output = process.platform === "win32"
      ? execFileSync("cmd.exe", ["/d", "/c", "npm", ...args], options)
      : execFileSync("npm", args, options);
    const [{ filename }] = JSON.parse(output);
    const readEntry = (entry) => JSON.parse(execFileSync(
      "tar", ["-xOf", resolve(cwd, basename(filename)), entry],
      { ...options, maxBuffer: 16 * 1024 * 1024 },
    ));
    const pkg = readEntry("package/package.json");
    if (pkg.name !== name) throw new Error(`Unexpected package: ${pkg.name}`);
    return {
      package: pkg.name,
      version: pkg.version,
      dependencies: pkg.dependencies ?? {},
      peerDependencies: pkg.peerDependencies ?? {},
      peerDependenciesMeta: pkg.peerDependenciesMeta ?? {},
      exports: pkg.exports,
      components: readComponents(readEntry("package/manifest.json"), `${pkg.name}@${pkg.version}`),
    };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function readComponents(manifest, path) {
  if (!Array.isArray(manifest)) {
    if (manifest.manifestVersion !== 1 || !Array.isArray(manifest.components)) {
      throw new Error(`Unsupported EduKit manifest: ${path}`);
    }
    return manifest.components;
  }

  return manifest.map(({ kind, title, question, controls }) => ({
    tag: kind,
    title,
    question,
    controls,
    example: {
      version: 1,
      id: `${kind}-example`,
      kind,
      config: { mode: "interactive" },
      data: Object.fromEntries(controls.map(({ key, value }) => [key, value])),
    },
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [, , subject, mode] = process.argv;
    if (mode && mode !== "--latest") throw new Error("Expected --latest or no flag");
    const catalog = mode === "--latest" ? readLatestCatalog(subject) : readInstalledCatalog(subject);
    console.log(JSON.stringify(catalog, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
