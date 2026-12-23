import { test } from "node:test";
import assert from "node:assert/strict";
import { c06 } from "../packages/chemistry/src/c06.ts";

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
