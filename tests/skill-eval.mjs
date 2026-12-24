import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readInstalledCatalog } from "../.agents/skills/edukit/scripts/catalog.mjs";
import { schemas, validateInput } from "../packages/it/src/contracts.ts";

const cases = JSON.parse(
  readFileSync(new URL("./skill-eval-cases.json", import.meta.url), "utf8"),
);
const manifest = JSON.parse(
  readFileSync(new URL("../packages/it/manifest.json", import.meta.url), "utf8"),
);

test("Skill discovers newly installed tags without a Skill edit", (t) => {
  const host = mkdtempSync(join(tmpdir(), "edukit-catalog-"));
  t.after(() => rmSync(host, { recursive: true, force: true }));
  const install = (subject, catalog) => {
    const dir = join(host, "node_modules", "@cleverfengliang", subject);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({
      exports: { "./manifest.json": "./manifest.json" },
    }));
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(catalog));
  };
  const candidate = {
    tag: "edu-test-new", schema: { type: "object" },
    example: { version: 1, id: "fixture", kind: "edu-test-new", config: {}, data: {} },
  };
  install("it", { manifestVersion: 1, components: [] });
  assert.deepEqual(readInstalledCatalog("it", host), []);
  install("it", { manifestVersion: 1, components: [candidate] });
  assert.deepEqual(readInstalledCatalog("it", host), [candidate]);
  assert.throws(() => readInstalledCatalog("missingcatalogfixture", host), { code: "MODULE_NOT_FOUND" });

  install("chemistry", [{
    kind: "edu-test-chemistry", title: "测试实验", question: "观察什么？",
    controls: [{ key: "enabled", value: 0 }, { key: "temperature", value: 25 }],
  }]);
  const [experiment] = readInstalledCatalog("chemistry", host);
  assert.equal(experiment.tag, "edu-test-chemistry");
  assert.equal(experiment.title, "测试实验");
  assert.deepEqual(experiment.example, {
    version: 1, id: "edu-test-chemistry-example", kind: "edu-test-chemistry",
    config: { mode: "interactive" }, data: { enabled: 0, temperature: 25 },
  });
});

test("EV01 评测集规模与学段/场景覆盖完备", () => {
  assert.ok(cases.length >= 15 && cases.length <= 20, `期望 15–20 条，实际 ${cases.length}`);
  const grades = new Set(cases.map((c) => c.grade));
  assert.deepEqual([...grades].sort(), ["junior", "primary", "senior"]);
  const categories = new Set(cases.map((c) => c.category));
  assert.deepEqual([...categories].sort(), ["combo", "reject", "single"]);
  assert.equal(cases.filter((c) => c.category === "single").length, 14);
  assert.equal(cases.filter((c) => c.category === "combo").length, 3);
  assert.equal(cases.filter((c) => c.category === "reject").length, 3);
});

test("EV01 预期组件可通过包清单发现，拒选用例保留原因", () => {
  const catalog = new Map(manifest.components.map((entry) => [entry.tag, entry]));
  for (const item of cases) {
    if (item.category === "reject") {
      assert.deepEqual(item.expectedKinds, []);
      assert.ok(item.rejectReason);
      continue;
    }
    assert.ok(item.expectedKinds.length >= 1, `${item.id} 缺少 expectedKinds`);
    for (const kind of item.expectedKinds) {
      assert.ok(Object.hasOwn(schemas, kind), `contracts 缺少 ${kind}`);
      const entry = catalog.get(kind);
      assert.ok(entry?.schema, `manifest 缺少 ${kind} schema`);
      assert.equal(validateInput(entry.example, kind), null);
    }
  }
});

test("EV01 正向用例预设信封 100% 通过契约校验与 Three.js 边界", () => {
  for (const item of cases) {
    if (item.category === "reject") continue;
    assert.ok(
      Array.isArray(item.samplePayloads) && item.samplePayloads.length === item.expectedKinds.length,
      `${item.id} samplePayloads 数量应与 expectedKinds 一致`,
    );
    for (let i = 0; i < item.samplePayloads.length; i++) {
      const payload = item.samplePayloads[i];
      const err = validateInput(payload, item.expectedKinds[i]);
      assert.equal(err, null, `${item.id} 契约校验失败：${err?.path} ${err?.message}`);
    }
    assert.equal(
      item.requiresThree,
      item.expectedKinds.includes("edu-sorter"),
      `${item.id} Three.js 依赖标记错误`,
    );
  }
});
