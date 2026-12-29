import test from "node:test";
import { scaffold } from "../scripts/scaffold.mjs";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import * as T from "three";
import { disposeTree } from "../packages/core/src/dispose-tree.ts";
import { entries } from "../gallery/catalog.ts";
import {
  checkRegistry,
  checkBundle,
  checkBoundary,
} from "../scripts/architecture.mjs";
import { INQUIRY_GUIDES } from "../inquiry-guides.ts";

test("注册中心拒绝重复、缺失学段、失效导览和不存在的导出", () => {
  checkRegistry(entries, INQUIRY_GUIDES);
  const first = entries[0];
  for (const patch of [
    { grades: [] },
    { register: "notExported" },
    { path: "/missing" },
  ]) {
    assert.throws(() =>
      checkRegistry(
        [{ ...first, ...patch }, ...entries.slice(1)],
        INQUIRY_GUIDES,
      ),
    );
  }
  assert.throws(() => checkRegistry([...entries, first], INQUIRY_GUIDES));
  assert.throws(() =>
    checkRegistry(entries, [{ steps: [{ component: "missing" }] }]),
  );
});
test("禁止入口静态加载面板、跨层依赖和超预算", () => {
  assert.throws(() =>
    checkBoundary("main.ts", 'import "./packages/math/src/cone-panel.ts"'),
  );
  assert.throws(() => checkBoundary("gallery/catalog.ts", 'import "../main"'));
  assert.throws(() =>
    checkBoundary(
      "packages/math/src/x.ts",
      'import "../../../gallery/catalog"',
    ),
  );
  assert.throws(() => checkBoundary("main.ts", "\n".repeat(451)));
  assert.throws(() =>
    checkBoundary("tests/browser/gallery.mjs", 'import("./missing.mjs")'),
  );
  assert.throws(() => checkBundle(500000));
  assert.throws(() => checkBundle(120000, 3000000));
  assert.throws(() => checkBundle(120000, 940000, 10), /静态 JS 文件/);
});
test("信息科技预览必须使用有效的单件入口，不能捎带整个学科包", () => {
  const it = entries.find((entry) => entry.name === "signal");
  for (const preview of [
    undefined,
    { path: "/missing", register: "registerSignal" },
    { path: "/signal", register: "missing" },
  ]) {
    assert.throws(() => checkRegistry([{ ...it, preview }], []));
  }
});
test("共享几何、材质、实例缓冲和反射目标仅释放一次，保留外部贴图", () => {
  const g = new T.BoxGeometry(),
    map = new T.Texture(),
    m = new T.MeshBasicMaterial({ map });
  const root = new T.Group(),
    target = new T.WebGLRenderTarget();
  const instances = new T.InstancedMesh(g, m, 2);
  const line = new T.Line(g, [m, m]);
  for (const obj of [instances, line]) obj.getRenderTarget = () => target;
  root.add(instances, line);
  const counts = [g, m, instances, target, map].map((resource) => {
    const counter = { n: 0 };
    resource.addEventListener("dispose", () => counter.n++);
    return counter;
  });
  disposeTree(root);
  assert.deepEqual(
    counts.map((x) => x.n),
    [1, 1, 1, 1, 0],
  );
  map.dispose();
});

test("脚手架拒绝覆盖、非法路径及现有组件", () => {
  const root = mkdtempSync(join(tmpdir(), "edu-draft-"));
  try {
    for (const slug of ["section", "../bad", "", "Bad"])
      assert.throws(() => scaffold("math", slug, root));
    const folder = scaffold("math", "sample-lab", root);
    const meta = JSON.parse(
      readFileSync(join(folder, "registry.json"), "utf8"),
    );
    assert.equal(meta.register, "registerMathSampleLab");
    assert.equal(meta.name, "math-sample-lab");
    assert.throws(() => scaffold("math", "sample-lab", root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
