import { test } from "node:test";
import assert from "node:assert/strict";
import { c07 } from "../packages/chemistry/src/c07.ts";

const baseParams = (overrides = {}) => ({
  ...Object.fromEntries(
    c07.controls.map((control) => [control.key, control.value]),
  ),
  ...overrides,
});

test("C07 初始碱性与等量中和：初始粉红，40 滴时恰好中和且无色", () => {
  const additions = c07.controls.find((control) => control.key === "drops");
  assert.equal(additions?.label, "计划加入次数");
  assert.equal(additions?.unit, "次");
  const demoStart = c07.evaluate(baseParams(), 0);
  const demoEnd = c07.evaluate(baseParams(), 1);
  assert.equal(demoStart.values.effectiveDrops, 0);
  assert.ok(demoStart.values.pink > 0.9);
  assert.ok(demoEnd.values.effectiveDrops >= 40);
  assert.equal(demoEnd.values.pink, 0);

  const initial = c07.evaluate(baseParams({ drops: 0 }), 1);
  assert.ok(initial.values.pink > 0.9);
  assert.equal(initial.values.state, 1);
  assert.match(initial.observation, /碱过量|玫瑰红/);

  const neutral = c07.evaluate(baseParams({ drops: 40 }), 1);
  assert.equal(neutral.values.state, 0);
  assert.equal(neutral.values.neutral, 1);
  assert.ok(Math.abs(neutral.values.pH - 7) < 1e-9);
  assert.equal(neutral.values.pink, 0);
  assert.match(neutral.observation, /恰好中和|无色/);
  assert.match(neutral.explanation, /40 mL/);
  assert.match(neutral.explanation, /pH/);
});

test("C07 无色不等于中性：酸过量保持无色但状态必须改变", () => {
  const acidic = c07.evaluate(baseParams({ drops: 48 }), 1);
  assert.equal(acidic.values.state, -1);
  assert.equal(acidic.values.acidExcess, 1);
  assert.ok(acidic.values.excessAcidMmol > 0);
  assert.equal(acidic.values.excessBaseMmol, 0);
  assert.ok(acidic.values.pH < 7);
  assert.equal(acidic.values.pink, 0);
  assert.match(acidic.observation, /酸过量|无色/);
});

test("C07 少一滴与跳入大量酸：少一滴仍浅红，大量酸不出现负剩余碱", () => {
  const oneLess = c07.evaluate(baseParams({ drops: 39 }), 1);
  assert.equal(oneLess.values.state, 1);
  assert.ok(oneLess.values.pink > 0 && oneLess.values.pink < 1);

  const jump = c07.evaluate(baseParams({ drops: 80 }), 1);
  assert.equal(jump.values.state, -1);
  assert.equal(jump.values.excessBaseMmol, 0);
  assert.ok(jump.values.excessAcidMmol > 0);
  assert.equal(jump.values.pink, 0);
});

test("C07 滴管位置、容量上限与搅拌边界", () => {
  const away = c07.evaluate(baseParams({ dropper: 0, drops: 40 }), 1);
  assert.equal(away.values.effectiveDrops, 0);
  assert.equal(away.values.nAcidMmol, 0);
  assert.equal(away.values.state, 1);
  assert.match(away.observation, /滴管|未加入/);

  const overflow = c07.evaluate(baseParams({ baseVolume: 60, drops: 80 }), 1);
  assert.equal(overflow.values.overflow, 1);
  assert.equal(overflow.values.totalVolumeMl, 120);
  assert.ok(overflow.values.effectiveDrops < 80);
  assert.match(overflow.observation, /容量|阻止/);

  const still = c07.evaluate(baseParams({ drops: 20, mixed: 0 }), 0.7);
  const mixed = c07.evaluate(baseParams({ drops: 20, mixed: 1 }), 0.7);
  assert.equal(still.values.mixed, 0);
  assert.equal(mixed.values.mixed, 1);
  assert.equal(still.values.pH, mixed.values.pH);
  assert.equal(still.values.nAcidMmol, mixed.values.nAcidMmol);
  assert.equal(still.values.pink, mixed.values.pink);
  assert.throws(() => c07.evaluate(baseParams(), -0.1), RangeError);
});
