import { test } from "node:test";
import assert from "node:assert/strict";
import { c02 } from "../packages/chemistry/src/c02.ts";

const baseParams = (overrides = {}) => ({
  ...Object.fromEntries(
    c02.controls.map((control) => [control.key, control.value]),
  ),
  ...overrides,
});

test("C02 前置条件与纯水反例：断电、断线或无电解液时均不产气", () => {
  const off = c02.evaluate(baseParams({ powered: 0 }), 1);
  assert.equal(off.values.volumeH2Ml, 0);
  assert.equal(off.values.volumeO2Ml, 0);

  const unplugged = c02.evaluate(baseParams({ connected: 0 }), 1);
  assert.equal(unplugged.values.volumeH2Ml, 0);

  const pure = c02.evaluate(baseParams({ electrolyte: 0, voltage: 12 }), 1);
  assert.equal(pure.values.currentA, 0);
  assert.equal(pure.values.volumeH2Ml, 0);
  assert.match(pure.observation, /纯水|导电/);
});

test("C02 体积比、泄漏、极性与压力边界", () => {
  const normal = c02.evaluate(
    baseParams({ voltage: 8, time: 30, leak: 0, polarity: 0 }),
    1,
  );
  assert.ok(normal.values.volumeH2Ml > 0);
  assert.ok(Math.abs(normal.values.ratioH2O2 - 2) < 1e-9);
  assert.ok(Math.abs(normal.values.generationRatio - 2) < 1e-9);

  const reversed = c02.evaluate(
    baseParams({ voltage: 8, time: 30, leak: 0, polarity: 1 }),
    1,
  );
  assert.ok(Math.abs(reversed.values.ratioH2O2 - 2) < 1e-9);
  assert.ok(
    Math.abs(reversed.values.leftVolumeMl - normal.values.volumeO2Ml) < 1e-6,
  );

  const leak = c02.evaluate(baseParams({ voltage: 8, time: 30, leak: 1 }), 1);
  assert.ok(leak.values.volumeO2Ml < normal.values.volumeO2Ml);
  assert.notEqual(leak.values.ratioH2O2, 2);
  assert.ok(Math.abs(leak.values.generationRatio - 2) < 1e-9);

  const capped = c02.evaluate(
    baseParams({ voltage: 12, time: 120, leak: 0 }),
    1,
  );
  assert.equal(capped.values.pressureSafe, 0);
  assert.ok(capped.values.volumeH2Ml <= capped.values.capacityMl);
  assert.ok(capped.values.volumeO2Ml <= capped.values.capacityMl);
  assert.match(capped.explanation, /压力|停止/);

  assert.throws(() => c02.evaluate(baseParams({ time: -1 }), 1), RangeError);
});

test("C02 停止后两管同步封顶，水的消耗量按氢气物质的量计算", () => {
  const params = baseParams({ voltage: 12, time: 120 });
  const a = c02.evaluate(params, 0.9).values,
    b = c02.evaluate(params, 1).values;
  assert.equal(a.chargeC, b.chargeC);
  assert.equal(b.volumeH2Ml, 2 * b.volumeO2Ml);
  assert.ok(Math.abs(b.waterConsumedMg - b.nH2 * 18015) < 1e-9);
  assert.doesNotMatch(c02.evaluate(params, 0).observation, /0\.00:1/);
});
