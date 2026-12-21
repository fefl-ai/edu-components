import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { schemas, validateInput } from "../packages/it/src/contracts.ts";

const cases = JSON.parse(
  readFileSync(new URL("./skill-eval-cases.json", import.meta.url), "utf8"),
);
const skillText = readFileSync(
  new URL("../.agents/skills/edu-it/SKILL.md", import.meta.url),
  "utf8",
);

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

test("EV01 SKILL.md 覆盖全部预期组件、反例索引与拒选边界", () => {
  for (const item of cases) {
    if (item.category === "reject") {
      assert.equal(item.expectedKinds.length, 0);
      assert.ok(item.rejectReason);
      continue;
    }
    assert.ok(item.expectedKinds.length >= 1, `${item.id} 缺少 expectedKinds`);
    for (const kind of item.expectedKinds) {
      assert.ok(Object.hasOwn(schemas, kind), `contracts 缺少 ${kind}`);
      assert.ok(skillText.includes(kind), `SKILL.md 缺少 ${kind}`);
    }
    if (item.counterexampleKeyword) {
      assert.ok(
        skillText.includes(item.counterexampleKeyword),
        `SKILL.md 缺少反例关键词 ${item.counterexampleKeyword}（${item.id}）`,
      );
    }
  }
  for (const boundary of ["静态展示代码片段", "任意用户 Python 脚本", "不得虚构自定义标签名"]) {
    assert.ok(skillText.includes(boundary), `SKILL.md 缺少拒选边界：${boundary}`);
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
