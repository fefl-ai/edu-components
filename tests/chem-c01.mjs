import { test } from "node:test";
import assert from "node:assert/strict";
import { c01 } from "../packages/chemistry/src/c01.ts";

const baseParams = (overrides = {}) => ({
  ...Object.fromEntries(
    c01.controls.map((control) => [control.key, control.value]),
  ),
  ...overrides,
});

const firstPinkTime = (params) => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (c01.evaluate(params, mid).values.pink > 0) hi = mid;
    else lo = mid;
  }
  return hi;
};

test("C01 时间零与未罩合反例：初始无色，移开大烧杯后不得变红", () => {
  const initial = c01.evaluate(baseParams(), 0);
  assert.equal(initial.values.pink, 0);
  assert.equal(initial.values.concentration, 0);

  const open = c01.evaluate(baseParams({ covered: 0 }), 1);
  assert.equal(open.values.pink, 0);
  assert.match(open.observation, /移开|逸散|无色/);
});

test("C01 温度与距离：升温严格提前变色，近距离早于远距离", () => {
  const cold = firstPinkTime(baseParams({ temp: 15, distance: 4 }));
  const hot = firstPinkTime(baseParams({ temp: 45, distance: 4 }));
  assert.ok(hot < cold);

  const near = firstPinkTime(baseParams({ temp: 25, distance: 1.5 }));
  const far = firstPinkTime(baseParams({ temp: 25, distance: 7 }));
  assert.ok(near < far);

  const finalHot = c01.evaluate(baseParams({ temp: 45 }), 0.7).values.pink;
  const finalCold = c01.evaluate(baseParams({ temp: 15 }), 0.7).values.pink;
  assert.ok(finalHot > finalCold);
});

test("C01 粒子守恒与逸散：密闭总数不变，未罩合单调减少", () => {
  const closed0 = c01.evaluate(baseParams({ covered: 1 }), 0).values;
  const closed1 = c01.evaluate(baseParams({ covered: 1 }), 1).values;
  assert.equal(closed0.insideParticles, closed0.particleTotal);
  assert.equal(closed1.insideParticles, closed0.particleTotal);

  const open0 = c01.evaluate(baseParams({ covered: 0 }), 0).values;
  const openHalf = c01.evaluate(baseParams({ covered: 0 }), 0.5).values;
  const open1 = c01.evaluate(baseParams({ covered: 0 }), 1).values;
  assert.ok(open0.insideParticles > openHalf.insideParticles);
  assert.ok(openHalf.insideParticles > open1.insideParticles);
  assert.equal(
    open0.insideParticles + open0.escapedParticles,
    open0.particleTotal,
  );
  assert.equal(
    open1.insideParticles + open1.escapedParticles,
    open1.particleTotal,
  );
});

test("C01 加量边界：无氨水不变色，超量触发溢出保护", () => {
  const empty = c01.evaluate(baseParams({ volume: 0 }), 1);
  assert.equal(empty.values.pink, 0);

  const overflow = c01.evaluate(baseParams({ volume: 3 }), 1);
  assert.equal(overflow.values.overflow, 1);
  assert.match(overflow.observation, /溢出|上限/);
  assert.throws(() => c01.evaluate(baseParams(), 1.2), RangeError);
});

test("C01 liquid levels follow volume, not diffusion time", async () => {
  const { Group } = await import("three");
  const { build } = await import("../packages/chemistry/src/c01-scene.ts");
  const root = new Group();
  const update = build(root, () => {});
  update({volume:0}, 0, {progress:0});
  const left = root.getObjectByName("ammonia-fill");
  const right = root.getObjectByName("indicator-fill");
  assert.equal(left.visible, false);
  const level = right.scale.y;
  update({volume:1}, 1, {progress:1});
  assert.equal(left.visible, true);
  assert.equal(right.scale.y, level);
  const half = left.scale.y;
  update({volume:3}, 1, {effectiveVolume:2});
  assert.equal(left.scale.y, 2 * half);
});
