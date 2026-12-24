// 组件扩展标准自动检查（棘轮门禁）
// 规则来源：docs/component-standard.md
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { driftedCopies } from "../scripts/sync-core.mjs";
import { buildManifest } from "../scripts/build-manifest.mjs";

const PACKAGES = [
  { name: "it", validator: "validateInput", maxHex: 458, maxTimers: 21 },
  { name: "math", validator: "validateMathInput", maxHex: 0, maxTimers: 0 },
  { name: "physics", validator: "validatePhysicsInput", maxHex: 0, maxTimers: 0 },
  { name: "tech", validator: "validateTechInput", maxHex: 0, maxTimers: 0 },
  { name: "science", validator: "validateScienceInput", maxHex: 0, maxTimers: 0 },
  { name: "geography", validator: "validateGeographyInput", maxHex: 0, maxTimers: 0 },
];

const hexRe = /#[0-9a-fA-F]{3,8}\b/g;
const timerRe = /\bset(?:Interval|Timeout)\s*\(/g;

test("standard: packages use @cleverfengliang/core with zero copied core-* files", () => {
  const drift = driftedCopies();
  assert.deepEqual(
    drift,
    [],
    `发现 core 副本或缺失 @cleverfengliang/core 依赖：\n${drift.join("\n")}`,
  );
});

test("standard: chemistry manifest and scene files are valid", () => {
  const manifest = JSON.parse(readFileSync(resolve("packages/chemistry/manifest.json"), "utf8"));
  assert.ok(Array.isArray(manifest) && manifest.length >= 8, "chemistry manifest 应为至少 8 项实验数组");
  const indexSrc = readFileSync(resolve("packages/chemistry/src/index.ts"), "utf8");
  assert.ok(indexSrc.includes("registerChemistry"), "chemistry/src/index.ts 应导出 registerChemistry");
  for (const item of manifest) {
    assert.ok(typeof item.kind === "string" && item.kind.startsWith("edu-chem-"), `无效实验 kind: ${item.kind}`);
    assert.ok(typeof item.title === "string" && item.title.length > 0, `缺少实验 title: ${item.kind}`);
  }
});

test("standard: all manifests are fresh and every example passes validation", async () => {
  for (const { name, validator } of PACKAGES) {
    const data = await buildManifest(name, validator);
    const expected = JSON.stringify(data, null, 2) + "\n";
    const file = resolve("packages", name, "manifest.json");
    assert.ok(existsSync(file), `缺少 ${file}，请运行 node --experimental-strip-types scripts/build-manifest.mjs`);
    const actual = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
    assert.equal(
      actual,
      expected,
      `packages/${name}/manifest.json 已过期，请运行 node --experimental-strip-types scripts/build-manifest.mjs`,
    );
  }
});

test("standard: hardcoded hex colors do not exceed ratchet baseline", () => {
  for (const { name, maxHex } of PACKAGES) {
    const dir = resolve("packages", name, "src");
    let count = 0;
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".ts") || file.startsWith("core-")) continue;
      const src = readFileSync(resolve(dir, file), "utf8");
      count += (src.match(hexRe) ?? []).length;
    }
    assert.ok(
      count <= maxHex,
      `packages/${name}/src 硬编码十六进制颜色数 ${count} 超过基线 ${maxHex}；请改用 --_edu-* 令牌`,
    );
  }
});

test("standard: raw setInterval/setTimeout do not exceed ratchet baseline", () => {
  for (const { name, maxTimers } of PACKAGES) {
    const dir = resolve("packages", name, "src");
    let count = 0;
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".ts") || file.startsWith("core-")) continue;
      const src = readFileSync(resolve(dir, file), "utf8");
      count += (src.match(timerRe) ?? []).length;
    }
    assert.ok(
      count <= maxTimers,
      `packages/${name}/src 裸计时器数 ${count} 超过基线 ${maxTimers}；请改用 PlaybackController`,
    );
  }
});

test("standard: every LitElement panel wraps withErrorCard", () => {
  const offenders = [];
  for (const { name } of PACKAGES) {
    const dir = resolve("packages", name, "src");
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".ts") || file.startsWith("core-")) continue;
      const src = readFileSync(resolve(dir, file), "utf8");
      if (/export class \w+ extends LitElement\b/.test(src)) {
        offenders.push(`packages/${name}/src/${file}`);
      }
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `以下组件直接继承 LitElement 未接入 withErrorCard：\n${offenders.join("\n")}`,
  );
});
