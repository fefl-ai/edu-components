import { test } from "node:test";
import assert from "node:assert/strict";
import {
  simulateSampling,
  evaluateSimpson,
  evaluateFunction,
} from "../packages/math/src/kernels.ts";
import { validateMathInput } from "../packages/math/src/contracts.ts";

test("MTH01 大数定律与抽样偏差：同种子可复算、均匀收敛、偏置持续偏离与越界报错", () => {
  const u1 = simulateSampling({
    populationMean: 60,
    biasStrength: 15,
    sampleSize: 160,
    seed: 42,
    policy: "uniform",
  });
  const u2 = simulateSampling({
    populationMean: 60,
    biasStrength: 15,
    sampleSize: 160,
    seed: 42,
    policy: "uniform",
  });
  assert.deepEqual(u1, u2);
  assert.ok(Math.abs(u1.finalBias) < 3, `均匀抽样偏差过大: ${u1.finalBias}`);

  const biased = simulateSampling({
    populationMean: 60,
    biasStrength: 15,
    sampleSize: 160,
    seed: 42,
    policy: "biased",
  });
  assert.ok(biased.finalBias > 12, `偏置抽样应明显高于总体均值: ${biased.finalBias}`);

  assert.throws(
    () =>
      simulateSampling({
        populationMean: 60,
        biasStrength: 10,
        sampleSize: 5,
        seed: 42,
        policy: "uniform",
      }),
    RangeError,
  );
});

test("MTH01 辛普森悖论：组内均为 A 胜出但合并后 B 反超且校验非法输入", () => {
  const res = evaluateSimpson({
    groups: [
      { label: "甲班", aSuccess: 8, aTotal: 10, bSuccess: 75, bTotal: 100 },
      { label: "乙班", aSuccess: 40, aTotal: 100, bSuccess: 3, bTotal: 10 },
    ],
  });
  assert.equal(res.groups[0].winner, "A");
  assert.equal(res.groups[1].winner, "A");
  assert.equal(res.combined.winner, "B");
  assert.equal(res.paradox, true);
  assert.match(res.summary, /触发辛普森悖论/);

  assert.throws(
    () =>
      evaluateSimpson({
        groups: [
          { label: "甲班", aSuccess: 12, aTotal: 10, bSuccess: 5, bTotal: 10 },
          { label: "乙班", aSuccess: 5, aTotal: 10, bSuccess: 5, bTotal: 10 },
        ],
      }),
    RangeError,
  );
});

test("MTH01 函数变换与导数切线：二次函数驻点/斜率、正弦导数与非法区间报错", () => {
  const qVertex = evaluateFunction({
    kind: "quadratic",
    a: 1,
    b: -2,
    c: 1,
    x0: 1,
    xMin: -5,
    xMax: 5,
    samples: 101,
  });
  assert.equal(qVertex.y0, 0);
  assert.equal(qVertex.slope, 0);
  assert.equal(qVertex.minPoint.y, 0);
  assert.match(qVertex.trendLabel, /驻点/);

  const qSlope = evaluateFunction({
    kind: "quadratic",
    a: 1,
    b: -2,
    c: 1,
    x0: 3,
  });
  assert.equal(qSlope.y0, 4);
  assert.equal(qSlope.slope, 4);

  const s = evaluateFunction({
    kind: "sine",
    a: 2,
    b: 0.5,
    c: 0,
    x0: 0,
  });
  assert.equal(s.y0, 0);
  assert.equal(s.slope, 1);

  assert.throws(
    () =>
      evaluateFunction({
        kind: "quadratic",
        a: 1,
        b: 0,
        c: 0,
        x0: 0,
        xMin: 5,
        xMax: -5,
      }),
    RangeError,
  );
});

test("MTH01 数学严格契约：合法信封通过、未知字段与越界值拒收", () => {
  assert.equal(
    validateMathInput(
      {
        version: 1,
        id: "m-1",
        kind: "edu-math-sampling",
        config: { mode: "interactive" },
        data: {
          populationMean: 60,
          biasStrength: 12,
          sampleSize: 100,
          seed: 42,
          policy: "biased",
        },
      },
      "edu-math-sampling",
    ),
    null,
  );

  assert.equal(
    validateMathInput(
      {
        version: 1,
        id: "m-2",
        kind: "edu-math-simpson",
        config: { mode: "demo" },
        data: {
          groups: [
            { label: "甲班", aSuccess: 8, aTotal: 10, bSuccess: 75, bTotal: 100 },
            { label: "乙班", aSuccess: 40, aTotal: 100, bSuccess: 3, bTotal: 10 },
          ],
        },
      },
      "edu-math-simpson",
    ),
    null,
  );

  assert.equal(
    validateMathInput(
      {
        version: 1,
        id: "m-3",
        kind: "edu-math-function",
        config: { mode: "interactive" },
        data: { kind: "quadratic", a: 1, b: -2, c: 1, x0: 1 },
      },
      "edu-math-function",
    ),
    null,
  );

  const badUnknown = validateMathInput({
    version: 1,
    id: "m-bad",
    kind: "edu-math-function",
    config: { mode: "interactive" },
    data: { kind: "quadratic", a: 1, b: 0, c: 0, x0: 0, extraField: 123 },
  });
  assert.equal(badUnknown?.code, "SCHEMA");

  const badRange = validateMathInput({
    version: 1,
    id: "m-bad2",
    kind: "edu-math-sampling",
    config: {},
    data: {
      populationMean: 120,
      biasStrength: 10,
      sampleSize: 50,
      seed: 1,
      policy: "uniform",
    },
  });
  assert.equal(badRange?.code, "SCHEMA");
});

test("MTH09 抽样显示域：大偏置生成动态 domainMax，覆盖全部样本且同种子稳定", () => {
  const opts = {
    populationMean: 95,
    biasStrength: 30,
    sampleSize: 200,
    seed: 314159,
    policy: "biased",
  };
  const first = simulateSampling(opts);
  const replay = simulateSampling(opts);
  const maxValue = Math.max(...first.steps.map((step) => step.value));

  assert.ok(first.domainMax > 110, `domainMax 应覆盖大偏置样本: ${first.domainMax}`);
  assert.equal(first.domainMax, Math.max(110, Math.ceil(maxValue / 10) * 10));
  for (const step of first.steps) {
    assert.ok(step.value >= 0 && step.value <= first.domainMax);
    assert.ok(step.runningMean >= 0 && step.runningMean <= first.domainMax);
  }
  assert.equal(first.domainMax, replay.domainMax);
  assert.deepEqual(first, replay);
});

test("MTH09 函数文案：常函数无驻点/极值候选，非常函数驻点明确标注", () => {
  const constantQuadratic = evaluateFunction({
    kind: "quadratic",
    a: 0,
    b: 0,
    c: 4,
    x0: 2,
    xMin: -5,
    xMax: 5,
  });
  assert.equal(constantQuadratic.isConstant, true);
  assert.equal(constantQuadratic.slope, 0);
  assert.match(constantQuadratic.trendLabel, /常函数/);
  assert.match(constantQuadratic.trendLabel, /无极值点/);
  assert.doesNotMatch(constantQuadratic.trendLabel, /极值候选|驻点/);

  const constantSine = evaluateFunction({
    kind: "sine",
    a: 0,
    b: 2,
    c: 1,
    x0: 0.5,
  });
  assert.equal(constantSine.isConstant, true);
  assert.match(constantSine.trendLabel, /常函数/);
  assert.doesNotMatch(constantSine.trendLabel, /极值候选|驻点/);

  const stationaryQuadratic = evaluateFunction({
    kind: "quadratic",
    a: 1,
    b: -2,
    c: 1,
    x0: 1,
  });
  assert.equal(stationaryQuadratic.isConstant, false);
  assert.match(stationaryQuadratic.trendLabel, /驻点（切线水平）/);
  assert.doesNotMatch(stationaryQuadratic.trendLabel, /极值候选/);
});
