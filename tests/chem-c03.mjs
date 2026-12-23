import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { c03 } from "../packages/chemistry/src/c03.ts";
import { build } from "../packages/chemistry/src/c03-scene.ts";

const defaults = Object.fromEntries(
  c03.controls.map((control) => [control.key, control.value]),
);
const run = (overrides = {}, t = 1) =>
  c03.evaluate({ ...defaults, ...overrides }, t);

test("C03 缺少氧气或温度不足时不得燃烧", () => {
  const noOxygen = run({ oxygen: 0 });
  assert.equal(noOxygen.values.burnConditionMet, 0);
  assert.equal(noOxygen.values.lowBurn, 0);

  const cold = run({ temperature: 40 });
  assert.ok(cold.values.copperTemperature < 48);
  assert.equal(cold.values.burnConditionMet, 0);
  assert.equal(cold.values.lowBurn, 0);
});

test("C03 红磷与水下样品在常规热水装置中不得燃烧", () => {
  const hot = run({ temperature: 100, oxygen: 80, seal: 0 });
  assert.equal(hot.values.redBurn, 0);
  assert.equal(hot.values.waterBurn, 0);
  assert.ok(hot.values.lowBurn > 0.5);
});

test("C03 三条件满足后密闭舱耗氧，低于下限自动熄灭", () => {
  const open = run({ temperature: 82, oxygen: 21, seal: 0 }, 0.8);
  assert.equal(open.values.burnConditionMet, 1);
  assert.ok(open.values.lowBurn > 0.5);

  const starved = run({ temperature: 90, oxygen: 15, seal: 1 }, 1);
  assert.ok(starved.values.oxygenRemainingPercent <= 12.001);
  assert.equal(starved.values.burnConditionMet, 0);
  assert.equal(starved.values.burnIntensity, 0);
});

test("C03 密闭压力超限必须先安全停机，敞开状态不应误报", () => {
  const stopped = run({ temperature: 100, oxygen: 80, seal: 1 });
  assert.equal(stopped.values.safetyStop, 1);
  assert.equal(stopped.values.burnIntensity, 0);
  assert.ok(stopped.values.pressureKPa > 120.5);

  const open = run({ temperature: 100, oxygen: 80, seal: 0 });
  assert.equal(open.values.safetyStop, 0);
  assert.ok(open.values.burnIntensity > 0.5);
});

test("C03 播放进度必须在 0..1 内", () => {
  assert.throws(() => run({}, -0.01), RangeError);
  assert.throws(() => run({}, 1.01), RangeError);
});

test("C03 场景落在 8×4.6×3.6 平台内并绑定全部操作性控件", () => {
  const root = new THREE.Group();
  const bound = [];
  const update = build(root, (object, key) =>
    bound.push(`${object.name}:${key}`),
  );
  const result = c03.evaluate(defaults, 0.75);
  update(defaults, 0.75, result.values);
  root.updateMatrixWorld(true);

  const size = new THREE.Box3()
    .setFromObject(root)
    .getSize(new THREE.Vector3());
  assert.ok(size.x <= 8);
  assert.ok(size.y <= 4.6);
  assert.ok(size.z <= 3.6);
  for (const key of [
    "temperature",
    "oxygen",
    "seal",
    "lowSite",
    "redSite",
    "waterSite",
  ]) {
    assert.ok(
      bound.some((entry) => entry.endsWith(`:${key}`)),
      `缺少 ${key} 绑定`,
    );
  }
});
