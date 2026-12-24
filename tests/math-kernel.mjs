import { test } from "node:test";
import assert from "node:assert/strict";
import {
  simulateSampling,
  evaluateSimpson,
  evaluateFunction,
  evaluateFraction,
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

test("MTH12 分数条等值对齐：1/2 与 2/4 通分到同一整体且涂色长度一致", () => {
  const res = evaluateFraction({
    left: { numerator: 1, denominator: 2 },
    right: { numerator: 2, denominator: 4 },
  });

  assert.equal(res.relation, "equal");
  assert.equal(res.equal, true);
  assert.equal(res.equivalentFractions, true);
  assert.equal(res.commonDenominator, 4);
  assert.deepEqual(res.alignedUnits, { left: 2, right: 2, difference: 0 });
  assert.equal(res.left.value, 0.5);
  assert.equal(res.right.value, 0.5);
  assert.deepEqual(
    res.left.segments.map((segment) => segment.shaded),
    [true, false],
  );
  assert.deepEqual(
    res.right.segments.map((segment) => segment.shaded),
    [true, true, false, false],
  );
  assert.match(res.summary, /等值对齐/);
});

test("MTH12 分数条反例：1/3 与 1/4 中分母更大反而分数更小", () => {
  const res = evaluateFraction({
    left: { numerator: 1, denominator: 3 },
    right: { numerator: 1, denominator: 4 },
  });

  assert.equal(res.relation, "left-greater");
  assert.equal(res.equal, false);
  assert.equal(res.denominatorCounterexample, true);
  assert.equal(res.largerDenominatorSide, "right");
  assert.equal(res.commonDenominator, 12);
  assert.deepEqual(res.alignedUnits, { left: 4, right: 3, difference: 1 });
  assert.match(res.summary, /分母大反而小/);
  assert.match(res.summary, /1\/4/);
});

test("MTH12 分数条通分比较与边界涂色：2/3 > 3/5，支持 0 与整个整体", () => {
  const res = evaluateFraction({
    left: { numerator: 2, denominator: 3 },
    right: { numerator: 3, denominator: 5 },
  });
  assert.equal(res.relation, "left-greater");
  assert.equal(res.winner, "left");
  assert.equal(res.commonDenominator, 15);
  assert.deepEqual(res.alignedUnits, { left: 10, right: 9, difference: 1 });
  assert.equal(res.denominatorCounterexample, false);

  const boundary = evaluateFraction({
    left: { numerator: 0, denominator: 4 },
    right: { numerator: 4, denominator: 4 },
  });
  assert.equal(boundary.relation, "left-less");
  assert.equal(boundary.left.value, 0);
  assert.equal(boundary.right.value, 1);
  assert.equal(boundary.left.shadedCount, 0);
  assert.equal(boundary.right.shadedCount, 4);
  assert.equal(boundary.right.segments.every((segment) => segment.shaded), true);
});

test("MTH12 分数条输入校验：非法分母、分子越界与未知字段均带路径拒收", () => {
  assert.throws(
    () =>
      evaluateFraction({
        left: { numerator: 1, denominator: 0 },
        right: { numerator: 1, denominator: 4 },
      }),
    RangeError,
  );
  assert.throws(
    () =>
      evaluateFraction({
        left: { numerator: 5, denominator: 4 },
        right: { numerator: 1, denominator: 2 },
      }),
    RangeError,
  );
  assert.throws(
    () =>
      evaluateFraction({
        left: { numerator: 1.5, denominator: 4 },
        right: { numerator: 1, denominator: 2 },
      }),
    RangeError,
  );

  const valid = {
    version: 1,
    id: "fraction-1",
    kind: "edu-math-fraction",
    config: { mode: "interactive" },
    data: {
      left: { numerator: 1, denominator: 2 },
      right: { numerator: 2, denominator: 4 },
    },
  };
  assert.equal(validateMathInput(valid, "edu-math-fraction"), null);
  assert.equal(
    validateMathInput(
      {
        ...valid,
        state: {
          mode: "demo",
          frame: 1,
          params: valid.data,
        },
      },
      "edu-math-fraction",
    ),
    null,
  );

  const badNumerator = validateMathInput(
    {
      ...valid,
      data: {
        left: { numerator: 5, denominator: 4 },
        right: { numerator: 1, denominator: 2 },
      },
    },
    "edu-math-fraction",
  );
  assert.equal(badNumerator?.code, "SCHEMA");
  assert.equal(badNumerator?.path, "data.left.numerator");

  const badExtra = validateMathInput(
    {
      ...valid,
      data: {
        left: { numerator: 1, denominator: 2, extra: 1 },
        right: { numerator: 1, denominator: 3 },
      },
    },
    "edu-math-fraction",
  );
  assert.equal(badExtra?.code, "SCHEMA");
  assert.equal(badExtra?.path, "data.left.extra");
});

const transformFixture = {
  vertices: [
    { x: 2, y: 2 },
    { x: 5, y: 2 },
    { x: 5, y: 4 },
    { x: 3, y: 4 },
    { x: 3, y: 6 },
    { x: 2, y: 6 },
  ],
  rotationCenter: { x: 6, y: 5 },
  angle: 90,
  direction: "counterclockwise",
  translation: { dx: 1, dy: 0 },
};

const transformEnvelope = {
  version: 1,
  id: "transform-1",
  kind: "edu-math-transform",
  config: { mode: "interactive" },
  data: transformFixture,
};

test("HF13 方格变换反例：同图同角换旋转中心，旋转像顶点不同", async () => {
  const { evaluateTransform } = await import(
    "../packages/math/src/kernels.ts"
  );
  const centerA = evaluateTransform(transformFixture);
  const centerB = evaluateTransform({
    ...transformFixture,
    rotationCenter: { x: 5, y: 5 },
  });

  assert.deepEqual(centerA.rotatedVertices, [
    { x: 9, y: 1 },
    { x: 9, y: 4 },
    { x: 7, y: 4 },
    { x: 7, y: 2 },
    { x: 5, y: 2 },
    { x: 5, y: 1 },
  ]);
  assert.notDeepEqual(centerA.rotatedVertices, centerB.rotatedVertices);
  assert.equal(centerA.correspondenceComplete, true);
  assert.equal(centerB.correspondenceComplete, true);
});

test("HF13 方格变换面积：旋转与平移后鞋带面积严格不变且映射完整", async () => {
  const { evaluateTransform, polygonArea } = await import(
    "../packages/math/src/kernels.ts"
  );
  const res = evaluateTransform(transformFixture);

  assert.equal(polygonArea(transformFixture.vertices), 8);
  assert.equal(res.areas.before, 8);
  assert.equal(res.areas.rotated, 8);
  assert.equal(res.areas.after, 8);
  assert.equal(res.areas.preserved, true);
  assert.equal(res.correspondenceComplete, true);
  assert.equal(res.correspondences.length, transformFixture.vertices.length);
  assert.deepEqual(
    res.correspondences.map((item) => item.label),
    ["A", "B", "C", "D", "E", "F"],
  );
  assert.deepEqual(
    res.correspondences.map((item) => item.index),
    [0, 1, 2, 3, 4, 5],
  );
  for (const [index, item] of res.correspondences.entries()) {
    assert.deepEqual(item.original, transformFixture.vertices[index]);
    assert.deepEqual(item.rotated, res.rotatedVertices[index]);
    assert.deepEqual(item.image, {
      x: item.rotated.x + transformFixture.translation.dx,
      y: item.rotated.y + transformFixture.translation.dy,
    });
    assert.deepEqual(item.image, res.imageVertices[index]);
  }
});

test("HF13 方格变换格点：90 度倍数旋转保持整数坐标，越界返回结构化诊断", async () => {
  const { evaluateTransform, rotateGridPoint } = await import(
    "../packages/math/src/kernels.ts"
  );
  const center = { x: 5, y: 5 };
  const point = { x: 8, y: 6 };
  const rotations = [
    rotateGridPoint(point, center, 90, "counterclockwise"),
    rotateGridPoint(point, center, 180, "counterclockwise"),
    rotateGridPoint(point, center, 270, "counterclockwise"),
    rotateGridPoint(point, center, 90, "clockwise"),
    rotateGridPoint(point, center, 270, "clockwise"),
  ];
  assert.deepEqual(rotations[0], { x: 4, y: 8 });
  assert.deepEqual(rotations[1], { x: 2, y: 4 });
  assert.deepEqual(rotations[2], { x: 6, y: 2 });
  assert.deepEqual(rotations[3], { x: 6, y: 2 });
  assert.deepEqual(rotations[4], { x: 4, y: 8 });
  for (const current of rotations) {
    assert.equal(Number.isInteger(current.x), true);
    assert.equal(Number.isInteger(current.y), true);
  }

  const valid = evaluateTransform(transformFixture);
  assert.equal(valid.bounds.inBounds, true);
  assert.deepEqual(valid.bounds.outOfBounds, []);

  const outside = evaluateTransform({
    ...transformFixture,
    translation: { dx: 3, dy: 0 },
  });
  assert.equal(outside.bounds.rotatedInBounds, true);
  assert.equal(outside.bounds.imageInBounds, false);
  assert.equal(outside.bounds.inBounds, false);
  assert.ok(outside.bounds.outOfBounds.length > 0);
  assert.ok(
    outside.bounds.outOfBounds.every(
      (item) => item.stage === "image" && item.point.x > 11,
    ),
  );

  const rotatedOutside = evaluateTransform({
    ...transformFixture,
    rotationCenter: { x: 10, y: 10 },
  });
  assert.equal(rotatedOutside.bounds.rotatedInBounds, false);
  assert.ok(
    rotatedOutside.bounds.outOfBounds.some((item) => item.stage === "rotated"),
  );
});

test("HF13 方格变换严格契约：合法信封通过，未知字段、非法角度、越界与帧越界拒收", async () => {
  assert.equal(
    validateMathInput(transformEnvelope, "edu-math-transform"),
    null,
  );
  assert.equal(
    validateMathInput(
      {
        ...transformEnvelope,
        state: {
          mode: "demo",
          frame: 2,
          params: transformFixture,
        },
      },
      "edu-math-transform",
    ),
    null,
  );

  const badExtra = validateMathInput(
    {
      ...transformEnvelope,
      data: {
        ...transformFixture,
        translation: { dx: 1, dy: 0, dz: 2 },
      },
    },
    "edu-math-transform",
  );
  assert.equal(badExtra?.code, "SCHEMA");
  assert.equal(badExtra?.path, "data.translation.dz");
  assert.deepEqual(badExtra?.expected, { additionalProperties: false });
  assert.ok(badExtra?.hint);

  const badAngle = validateMathInput(
    {
      ...transformEnvelope,
      data: { ...transformFixture, angle: 135 },
    },
    "edu-math-transform",
  );
  assert.equal(badAngle?.code, "SCHEMA");
  assert.equal(badAngle?.path, "data.angle");
  assert.deepEqual(badAngle?.expected, { step: 90 });
  assert.equal(badAngle?.received, 135);
  assert.ok(badAngle?.hint);

  const badBounds = validateMathInput(
    {
      ...transformEnvelope,
      data: {
        ...transformFixture,
        translation: { dx: 3, dy: 0 },
      },
    },
    "edu-math-transform",
  );
  assert.equal(badBounds?.code, "SCHEMA");
  assert.equal(badBounds?.path, "data.translation");
  assert.ok(badBounds?.message);
  assert.ok(badBounds?.hint);

  const badFrame = validateMathInput(
    {
      ...transformEnvelope,
      state: {
        mode: "demo",
        frame: 3,
        params: transformFixture,
      },
    },
    "edu-math-transform",
  );
  assert.equal(badFrame?.code, "SCHEMA");
  assert.equal(badFrame?.path, "state.frame");
  assert.deepEqual(badFrame?.expected, { max: 2, inclusive: true });
});

test("HF13 方格变换多边形：重复顶点、自交与退化图形被内核拒绝", async () => {
  const { evaluateTransform, isSimplePolygon } = await import(
    "../packages/math/src/kernels.ts"
  );
  const bowTie = [
    { x: 2, y: 2 },
    { x: 5, y: 5 },
    { x: 5, y: 2 },
    { x: 2, y: 5 },
  ];
  const duplicate = [
    { x: 2, y: 2 },
    { x: 2, y: 2 },
    { x: 5, y: 2 },
    { x: 3, y: 5 },
  ];
  const collinear = [
    { x: 2, y: 2 },
    { x: 4, y: 4 },
    { x: 6, y: 6 },
  ];

  assert.equal(isSimplePolygon(bowTie), false);
  assert.equal(isSimplePolygon(duplicate), false);
  assert.equal(isSimplePolygon(collinear), false);
  assert.throws(
    () => evaluateTransform({ ...transformFixture, vertices: bowTie }),
    RangeError,
  );
  assert.throws(
    () => evaluateTransform({ ...transformFixture, vertices: duplicate }),
    RangeError,
  );
  assert.throws(
    () => evaluateTransform({ ...transformFixture, vertices: collinear }),
    RangeError,
  );
});
