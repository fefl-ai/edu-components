import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { entries, retained3DEntries } from "../gallery/catalog.ts";
import { integrationFor } from "../gallery/integration.ts";

test("四个新子路径仅用于工作区预览，已发布包的复制示例保持可用", () => {
  for (const name of ["signal", "expression", "branch", "loop"]) {
    const it = entries.find((entry) => entry.name === name);
    assert.equal(it.preview?.path, "/" + name);
    const { snippets } = integrationFor(it);
    assert.ok(
      snippets.esm.includes("import { register2D } from '@cleverfengliang/it'"),
    );
  }
});

test("目录条目唯一，学段、美术馆和接入路径均可解析", () => {
  const tags = new Set(entries.map((it) => it.tag));
  assert.equal(tags.size, entries.length);
  for (const item of retained3DEntries) assert.ok(entries.includes(item));
  for (const it of entries) {
    assert.ok(it.grades?.length, it.name);
    const { path, register, input, pkg, snippets } = integrationFor(it);
    const manifest = JSON.parse(
      readFileSync(`packages/${it.subject}/package.json`, "utf8"),
    );
    assert.equal(pkg, manifest.name);
    assert.ok(manifest.exports["." + path], it.name);
    assert.ok(
      snippets.esm.includes(`import { ${register} } from '${pkg}${path}'`),
    );
    assert.equal(input.kind, it.tag);
    assert.ok(snippets.esm.includes(JSON.stringify(input, null, 2)));
    assert.ok(snippets.ai.includes(JSON.stringify(input, null, 2)));
  }
});

test("重复打开详情不会继承上次对嵌套示例数据的修改", () => {
  for (const name of ["tech-workflow", "linked-analysis", "phy-circuit"]) {
    const it = entries.find((item) => item.name === name);
    const first = integrationFor(it).input;
    const second = integrationFor(it).input;
    assert.deepEqual(first, second);
    assert.notEqual(first.data, second.data);
    if (name === "tech-workflow")
      assert.notEqual(first.data.tasks[0], second.data.tasks[0]);
  }
});

test("复制给 AI 的清单路径、注册入口和字段依据与实际包一致", () => {
  for (const it of entries) {
    const {
      pkg,
      path,
      register,
      snippets: { ai },
    } = integrationFor(it);
    assert.ok(ai.includes(pkg + "/manifest.json"), it.tag);
    assert.ok(
      ai.includes(`import { ${register} } from '${pkg}${path}'`),
      it.tag,
    );
    assert.ok(ai.includes(register + "()"), it.tag);
    assert.ok(ai.includes("edu:error"), it.tag);
    assert.equal(
      ai.includes("packages/" + it.subject + "/manifest.json"),
      !!it.candidate,
    );
    const manifest = JSON.parse(
      readFileSync(`packages/${it.subject}/manifest.json`, "utf8"),
    );
    if (Array.isArray(manifest)) {
      assert.ok(
        manifest.find((item) => item.kind === it.tag)?.controls.length,
        it.tag,
      );
      assert.match(ai, /kind.*controls/);
    } else {
      assert.ok(
        manifest.components.find((item) => item.tag === it.tag)?.schema,
        it.tag,
      );
      assert.match(ai, /components.*tag.*schema/);
    }
  }
});
