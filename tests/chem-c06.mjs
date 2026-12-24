import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { c06 } from "../packages/chemistry/src/c06.ts";
import { build } from "../packages/chemistry/src/c06-scene.ts";

const baseParams = (overrides = {}) => ({
  ...Object.fromEntries(
    c06.controls.map((control) => [control.key, control.value]),
  ),
  ...overrides,
});

const metalIndex = (label) =>
  c06.controls
    .find((control) => control.key === "metal")
    .options.indexOf(label);
const liquidIndex = (label) =>
  c06.controls
    .find((control) => control.key === "liquid")
    .options.indexOf(label);

test("C06 稀盐酸：铜不产气，镁锌铁产气且镁早期速率高于铁", () => {
  const acid = liquidIndex("稀盐酸");
  const copper = c06.evaluate(
    baseParams({ metal: metalIndex("铜"), liquid: acid, immersion: 80 }),
    1,
  );
  assert.equal(copper.values.gasMl, 0);
  assert.equal(copper.values.rate, 0);

  const magnesium = c06.evaluate(
    baseParams({ metal: metalIndex("镁"), liquid: acid, immersion: 80 }),
    1,
  );
  const iron = c06.evaluate(
    baseParams({ metal: metalIndex("铁"), liquid: acid, immersion: 80 }),
    1,
  );
  assert.ok(magnesium.values.gasMl > 0);
  assert.ok(iron.values.gasMl > 0);
  assert.ok(magnesium.values.rate > iron.values.rate);
});

test("C06 置换反应与边界：铁析铜、铜/银不置换、未浸入与耗尽停止", () => {
  const copperSulfate = liquidIndex("硫酸铜溶液");
  const iron = c06.evaluate(
    baseParams({
      metal: metalIndex("铁"),
      liquid: copperSulfate,
      immersion: 80,
    }),
    1,
  );
  assert.ok(iron.values.deposit > 0);
  assert.ok(iron.values.solutionColor < 1);

  const copper = c06.evaluate(
    baseParams({
      metal: metalIndex("铜"),
      liquid: copperSulfate,
      immersion: 80,
    }),
    1,
  );
  assert.equal(copper.values.deposit, 0);

  const silver = c06.evaluate(
    baseParams({
      metal: metalIndex("银"),
      liquid: copperSulfate,
      immersion: 80,
    }),
    1,
  );
  assert.equal(silver.values.deposit, 0);

  const dry = c06.evaluate(
    baseParams({
      metal: metalIndex("镁"),
      liquid: liquidIndex("稀盐酸"),
      immersion: 0,
    }),
    1,
  );
  assert.equal(dry.values.rate, 0);
  assert.equal(dry.values.gasMl, 0);

  const exhausted = c06.evaluate(
    baseParams({
      metal: metalIndex("镁"),
      liquid: liquidIndex("稀盐酸"),
      contactTime: 500,
    }),
    1,
  );
  assert.equal(exhausted.values.extent, 1);
  assert.equal(exhausted.values.remainingFraction, 0);
  assert.equal(exhausted.values.rate, 0);

  assert.throws(
    () => c06.evaluate(baseParams({ contactTime: -1 }), 1),
    RangeError,
  );
});

const mountScene = () => {
  const root = new T.Group();
  const bindings = [];
  const update = build(root, (object, key) =>
    bindings.push({ object, key }),
  );
  const apply = (patch = {}, t = 1) => {
    const params = { ...baseParams(), ...patch };
    update(params, t, c06.evaluate(params, t).values);
    root.updateMatrixWorld(true);
    return { root, bindings, params };
  };
  return { root, bindings, apply };
};

test("C06 场景反例：四支试管具备内外壁、液面、金属条与独立气泡层", () => {
  const { root, bindings, apply } = mountScene();
  apply();

  for (let i = 0; i < 4; i++) {
    const tube = root.getObjectByName(`c06-tube-${i}`);
    const liquid = root.getObjectByName(`c06-liquid-${i}`);
    const strip = root.getObjectByName(`c06-metal-strip-${i}`);
    const bubbles = root.getObjectByName(`c06-bubbles-${i}`);
    assert.ok(tube instanceof T.Mesh, `缺少试管 ${i}`);
    assert.ok(tube.geometry instanceof T.LatheGeometry, "试管需有内外壁");
    assert.ok(liquid instanceof T.Mesh, `缺少试管液柱 ${i}`);
    assert.ok(strip instanceof T.Mesh, `缺少金属条 ${i}`);
    assert.ok(bubbles instanceof T.InstancedMesh, `缺少气泡层 ${i}`);
  }
  assert.ok(root.getObjectByName("c06-selection-ring"));
  const boundKeys = bindings.map(({ key }) => key);
  for (const key of [
    "metal:0",
    "metal:1",
    "metal:2",
    "metal:3",
    "liquid",
    "concentration",
    "temperature",
    "contactTime",
    "immersion",
  ]) {
    assert.ok(boundKeys.includes(key), `缺少 ${key} 拖拽绑定`);
  }
});

test("C06 教学状态反例：选条、置换析出与溶液褪色必须同步到对应试管", () => {
  const { root, apply } = mountScene();
  apply({ metal: 3, liquid: liquidIndex("稀盐酸") }, 1);
  const ironRing = root.getObjectByName("c06-selection-ring");
  const ironX = ironRing.position.x;
  const ironStrip = root.getObjectByName("c06-metal-strip-0");
  const ironStripColor = ironStrip.material.color.getHex();

  apply({ metal: metalIndex("铝"), liquid: liquidIndex("稀盐酸") }, 1);
  const aluminiumRing = root.getObjectByName("c06-selection-ring");
  const aluminiumStrip = root.getObjectByName("c06-metal-strip-0");
  assert.ok(aluminiumRing.position.x < ironX - 0.8);
  assert.notEqual(aluminiumStrip.material.color.getHex(), ironStripColor);
  assert.ok(
    aluminiumStrip.material.emissiveIntensity >
      root.getObjectByName("c06-metal-strip-1").material.emissiveIntensity,
  );

  apply({ metal: metalIndex("铜"), liquid: liquidIndex("稀盐酸") }, 1);
  assert.equal(root.getObjectByName("c06-bubbles-3").count, 0);

  apply({ metal: metalIndex("铁"), liquid: liquidIndex("硫酸铜溶液") }, 0);
  const copperSulfateBefore = root
    .getObjectByName("c06-liquid-2")
    .material.color.getHex();
  assert.equal(root.getObjectByName("c06-deposit-2").visible, false);
  apply({ metal: metalIndex("铁"), liquid: liquidIndex("硫酸铜溶液") }, 1);
  const deposit = root.getObjectByName("c06-deposit-2");
  assert.equal(deposit.visible, true);
  assert.ok(deposit.scale.y > 0.1);
  assert.notEqual(
    root.getObjectByName("c06-liquid-2").material.color.getHex(),
    copperSulfateBefore,
  );
});

test("C06 浸入边界反例：未浸入时金属条离开液面且不冒泡", () => {
  const { root, apply } = mountScene();
  apply({ metal: metalIndex("镁"), immersion: 0 }, 1);
  const dryY = root.getObjectByName("c06-strip-group-0").position.y;
  assert.equal(root.getObjectByName("c06-bubbles-0").count, 0);

  apply({ metal: metalIndex("镁"), immersion: 80 }, 1);
  const wetY = root.getObjectByName("c06-strip-group-0").position.y;
  assert.ok(dryY > wetY + 0.8);
  assert.ok(root.getObjectByName("c06-bubbles-0").count > 0);
});
