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

test("HF14 积木三视图反例：移除被遮挡后排方块正视图不变、俯视图改变且同正视图可异深度", async () => {
  const { evaluateBlocks, compareBlocks } = await import(
    "../packages/math/src/kernels.ts"
  );
  const withRear = [
    { x: 1, y: 0, z: 0 },
    { x: 1, y: 1, z: 0 },
    { x: 2, y: 0, z: 1 },
    { x: 2, y: 2, z: 1 },
  ];
  const withoutRear = withRear.filter((cube) => !(cube.x === 1 && cube.y === 1 && cube.z === 0));
  const before = evaluateBlocks({ cubes: withRear });
  const after = evaluateBlocks({ cubes: withoutRear });

  assert.deepEqual(after.front, before.front);
  assert.notDeepEqual(after.top, before.top);
  assert.equal(before.front.length, 2);
  assert.equal(after.top.length, before.top.length - 1);
  assert.equal(before.counts.front <= before.counts.cubes, true);
  assert.equal(before.counts.side <= before.counts.cubes, true);
  assert.equal(before.counts.top <= before.counts.cubes, true);
  assert.equal(before.projectionsWithinCubeCount, true);

  const shallow = [
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
  ];
  const deep = [
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 1, y: 1, z: 0 },
  ];
  const comparison = compareBlocks(shallow, deep);
  assert.equal(comparison.sameFront, true);
  assert.equal(comparison.sameTop, false);
  assert.equal(comparison.frontSameButTopDifferent, true);
});

test("HF14 积木三视图投影：正/侧/俯按轴向去重、稳定排序并保留投影格集合", async () => {
  const { evaluateBlocks, projectBlocks } = await import(
    "../packages/math/src/kernels.ts"
  );
  const cubes = [
    { x: 0, y: 1, z: 2 },
    { x: 0, y: 2, z: 2 },
    { x: 1, y: 1, z: 2 },
    { x: 0, y: 1, z: 3 },
  ];
  const res = evaluateBlocks({ cubes });

  assert.deepEqual(res.front, [
    { x: 0, z: 2 },
    { x: 0, z: 3 },
    { x: 1, z: 2 },
  ]);
  assert.deepEqual(res.side, [
    { y: 1, z: 2 },
    { y: 1, z: 3 },
    { y: 2, z: 2 },
  ]);
  assert.deepEqual(res.top, [
    { x: 0, y: 1 },
    { x: 0, y: 2 },
    { x: 1, y: 1 },
  ]);
  assert.deepEqual(projectBlocks([
    { x: 0, y: 1, z: 2 },
    { x: 0, y: 2, z: 2 },
    { x: 1, y: 1, z: 2 },
    { x: 0, y: 1, z: 3 },
  ]), {
    front: [
      { x: 0, z: 2 },
      { x: 0, z: 3 },
      { x: 1, z: 2 },
    ],
    side: [
      { y: 1, z: 2 },
      { y: 1, z: 3 },
      { y: 2, z: 2 },
    ],
    top: [
      { x: 0, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 1 },
    ],
  });
  assert.equal(res.cubes.length, 4);
  assert.deepEqual(res.counts, { cubes: 4, front: 3, side: 3, top: 3 });
});

test("HF14 积木三视图拒收：空集、重复、越界与超过 24 块均返回结构化诊断", async () => {
  const { evaluateBlocks, validateBlockCubes } = await import(
    "../packages/math/src/kernels.ts"
  );

  const empty = validateBlockCubes([]);
  assert.equal(empty?.code, "RANGE");
  assert.equal(empty?.path, "cubes");
  assert.deepEqual(empty?.expected, { minLength: 1 });
  assert.ok(empty?.hint);

  const duplicate = validateBlockCubes([
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ]);
  assert.equal(duplicate?.code, "RANGE");
  assert.equal(duplicate?.path, "cubes[2]");
  assert.match(duplicate?.message ?? "", /重复/);

  const outside = validateBlockCubes([
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 4 },
  ]);
  assert.equal(outside?.code, "RANGE");
  assert.equal(outside?.path, "cubes[1].z");
  assert.deepEqual(outside?.expected, { min: 0, max: 3 });

  const fractional = validateBlockCubes([{ x: 0.5, y: 0, z: 0 }]);
  assert.equal(fractional?.code, "RANGE");
  assert.equal(fractional?.path, "cubes[0].x");

  const tooMany = Array.from({ length: 25 }, (_, index) => ({
    x: index % 4,
    y: Math.floor(index / 4) % 4,
    z: Math.floor(index / 16),
  }));
  const overflow = validateBlockCubes(tooMany);
  assert.equal(overflow?.code, "RANGE");
  assert.equal(overflow?.path, "cubes");
  assert.deepEqual(overflow?.expected, { maxLength: 24 });

  assert.throws(() => evaluateBlocks({ cubes: [] }), RangeError);
  assert.throws(
    () => evaluateBlocks({ cubes: [{ x: 4, y: 0, z: 0 }] }),
    RangeError,
  );
});

test("HF14 积木编辑边界：预览添加移除不改原数组，重复/越界/删空均拒绝", async () => {
  const { applyBlockEdit } = await import(
    "../packages/math/src/kernels.ts"
  );
  const base = [
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
  ];

  const added = applyBlockEdit(base, "add", { x: 0, y: 0, z: 1 });
  assert.equal(added.ok, true);
  assert.equal(added.cubes.length, 3);
  assert.equal(base.length, 2);

  const duplicate = applyBlockEdit(base, "add", { x: 0, y: 0, z: 0 });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.error?.code, "RANGE");
  assert.equal(duplicate.error?.path, "cubes");

  const outside = applyBlockEdit(base, "add", { x: 0, y: 4, z: 0 });
  assert.equal(outside.ok, false);
  assert.equal(outside.error?.path, "cubes[2].y");

  const missing = applyBlockEdit(base, "remove", { x: 3, y: 3, z: 3 });
  assert.equal(missing.ok, false);
  assert.equal(missing.error?.code, "RANGE");

  const removed = applyBlockEdit(base, "remove", { x: 1, y: 0, z: 0 });
  assert.equal(removed.ok, true);
  assert.deepEqual(removed.cubes, [{ x: 0, y: 0, z: 0 }]);

  const emptied = applyBlockEdit([{ x: 0, y: 0, z: 0 }], "remove", {
    x: 0,
    y: 0,
    z: 0,
  });
  assert.equal(emptied.ok, false);
  assert.equal(emptied.error?.code, "RANGE");
});

test("HF14 积木严格契约：最小示例通过，未知字段、重复坐标与演示帧越界拒收", async () => {
  const cubes = [
    { x: 0, y: 1, z: 0 },
    { x: 1, y: 1, z: 0 },
    { x: 2, y: 1, z: 0 },
    { x: 0, y: 1, z: 1 },
    { x: 0, y: 1, z: 2 },
  ];
  const valid = {
    version: 1,
    id: "blocks-1",
    kind: "edu-math-blocks",
    config: { mode: "interactive" },
    data: { cubes },
  };

  assert.equal(validateMathInput(valid, "edu-math-blocks"), null);
  assert.equal(
    validateMathInput(
      {
        ...valid,
        state: { mode: "demo", frame: 3, params: { cubes } },
      },
      "edu-math-blocks",
    ),
    null,
  );

  const badExtra = validateMathInput(
    {
      ...valid,
      data: {
        cubes: cubes.map((cube, index) =>
          index === 0 ? { ...cube, extra: true } : cube,
        ),
      },
    },
    "edu-math-blocks",
  );
  assert.equal(badExtra?.code, "SCHEMA");
  assert.equal(badExtra?.path, "data.cubes.0.extra");

  const badDuplicate = validateMathInput(
    {
      ...valid,
      data: {
        cubes: [
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 0, z: 0 },
        ],
      },
    },
    "edu-math-blocks",
  );
  assert.equal(badDuplicate?.code, "SCHEMA");
  assert.equal(badDuplicate?.path, "data.cubes.1");

  const badFrame = validateMathInput(
    {
      ...valid,
      state: { mode: "demo", frame: 4, params: { cubes } },
    },
    "edu-math-blocks",
  );
  assert.equal(badFrame?.code, "SCHEMA");
  assert.equal(badFrame?.path, "state.frame");
  assert.deepEqual(badFrame?.expected, { max: 3, inclusive: true });
});

test("圆柱剪展：首尾、中间帧的弧长、铰接点、直母线及面积保持", async()=>{
  const {cylinderNet,sidePoint,capPoint}=await import("../packages/math/src/cylinder.ts");
  const {validateMathInput}=await import("../packages/math/src/contracts.ts");
  const input={version:1,kind:"edu-math-cylinder",id:"paper",config:{},data:{radius:2,height:5,progress:60}};
  assert.equal(validateMathInput(input),null);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
  const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  for(const [radius,height] of [[1,8],[2,5],[4,2]]){
    for(const progress of [0,15,30,45,65,85,99.99,100]){
      const m=cylinderNet({radius,height,progress});
      near(m.sideArea,2*Math.PI*radius*height);
      near(m.totalArea,2*Math.PI*radius*(height+radius));
      let length=0;
      for(let i=0;i<192;i++){
        const u=i/192;
        length+=dist(sidePoint(m,u,1),sidePoint(m,u+1/192,1));
        near(dist(sidePoint(m,u,-1),sidePoint(m,u,1)),height);
      }
      assert.ok(Math.abs(length/m.perimeter-1)<.00005);
      for(const sign of [-1,1]){
        near(dist(sidePoint(m,.5,sign),capPoint(m,sign,0)),0);
        near(dist(capPoint(m,sign,0),capPoint(m,sign,2)),radius*2);
        assert.ok(sign*capPoint(m,sign,1)[1]>=height/2-1e-7);
      }
      const gap=dist(sidePoint(m,0,1),sidePoint(m,1,1));
      if(progress<=30)near(gap,0);
      else if(progress===100)near(gap,m.perimeter);
      else assert.ok(gap>0&&gap<m.perimeter);
    }
  }
  for(const invalid of [{radius:0},{progress:101},{height:9},{radius:NaN},{foo:true}]){
    const data={...input.data,...invalid};
    assert.ok(validateMathInput({...input,data}));
    assert.throws(()=>cylinderNet(data));
  }
});

test("LAB01 圆锥以母线为扇形半径，展开不拉伸，圆底始终铰接", async () => {
  const { coneNet, conePoint, coneBaseCenter } = await import("../packages/math/src/cone.ts");
  const distance = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]));
  const near = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-9, actual+" vs "+expected);
  for (const [radius,height] of [[3,4],[1,8],[4,2]]) {
    for (const progress of [0,15,30,31,65,99.9,100]) {
      const m = coneNet({radius,height,progress});
      near(m.sectorRad*m.slant, 2*Math.PI*radius);
      near(m.totalArea, Math.PI*radius*(radius+Math.hypot(radius,height)));
      near(distance(coneBaseCenter(m),conePoint(m,.5)),radius);
      let arc = 0;
      for (let i=0;i<=192;i++) {
        const p=conePoint(m,i/192);
        near(Math.hypot(...p),m.slant);
        if(progress===100) near(p[2],0);
        if(progress===0) near(distance(p,coneBaseCenter(m)),radius);
        if(i) arc+=distance(p,conePoint(m,(i-1)/192));
      }
      assert.ok(Math.abs(arc/m.perimeter-1)<.00005);
      const gap = distance(conePoint(m,0),conePoint(m,1));
      if(progress<=30) near(gap,0);
      else assert.ok(gap>0);
    }
  }
  const example=coneNet({radius:3,height:4,progress:100});
  near(example.sectorRad*180/Math.PI,216);
  near(example.sideArea,15*Math.PI);
  near(example.totalArea,24*Math.PI);
  near(coneBaseCenter(example)[1],-8);
});

test("LAB01 圆锥拒绝非法尺寸、伪造帧与未知字段", async () => {
  const {coneNet} = await import("../packages/math/src/cone.ts");
  const data = {radius:3,height:4,progress:65};
  const input = {version:1,kind:"edu-math-cone",id:"cone",config:{},data};
  assert.equal(validateMathInput(input),null);
  assert.equal(validateMathInput({...input,state:{mode:"demo",params:data,frame:2}}),null);
  assert.ok(validateMathInput({...input,state:{mode:"demo",params:data,frame:1}}));
  for(const bad of [{radius:0},{height:NaN},{progress:101},{angle:90}]) {
    assert.throws(()=>coneNet({...data,...bad}),RangeError);
    assert.ok(validateMathInput({...input,data:{...data,...bad}}));
  }
});

test("LAB02 正方体截面反例：正六边形并非四条边，正方形与正三角形边界同源", async () => {
  const {
    sectionCube,
    SECTION_DEFAULT,
    SECTION_CUBE_CORNERS,
  } = await import("../packages/math/src/section.ts");
  const near = (actual, expected, tolerance = 1e-6) =>
    assert.ok(
      Math.abs(actual - expected) < tolerance,
      `${actual} != ${expected}`,
    );

  const hex = sectionCube(SECTION_DEFAULT);
  assert.equal(hex.sideCount, 6);
  assert.equal(hex.regular, true);
  assert.equal(hex.shapeName, "正六边形");
  assert.equal(hex.vertices.length, 6);
  assert.equal(hex.sides.length, 6);
  near(hex.perimeter, 12 * Math.sqrt(2));
  near(hex.area, 12 * Math.sqrt(3));
  for (const side of hex.sides) near(side, 2 * Math.sqrt(2));
  for (const angle of hex.angles) near(angle, 120, 1e-3);

  const square = sectionCube({ yaw: 0, pitch: 90, offset: 0 });
  assert.equal(square.sideCount, 4);
  assert.equal(square.regular, true);
  assert.equal(square.shapeName, "正方形");
  near(square.area, 16);
  near(square.perimeter, 16);

  const triangle = sectionCube({
    yaw: 45,
    pitch: SECTION_DEFAULT.pitch,
    offset: 1.9,
  });
  assert.equal(triangle.sideCount, 3);
  assert.equal(triangle.regular, true);
  assert.equal(triangle.shapeName, "正三角形");
  const minSide = Math.min(...triangle.sides);
  const maxSide = Math.max(...triangle.sides);
  near(minSide, maxSide, 1e-4);

  for (const model of [hex, square, triangle]) {
    for (const [index, vertex] of model.vertices.entries()) {
      const dot =
        vertex[0] * model.normal[0] +
        vertex[1] * model.normal[1] +
        vertex[2] * model.normal[2];
      near(dot, model.offset, 1e-6);
      assert.ok(
        vertex.every((coordinate) => Math.abs(coordinate) <= 2 + 1e-7),
      );
      assert.ok(
        vertex.some((coordinate) => Math.abs(Math.abs(coordinate) - 2) < 1e-7),
        `顶点 ${index} 应落在正方体表面`,
      );
      const projected = model.polygon[index];
      const delta = model.vertices[index].map(
        (coordinate, axis) =>
          coordinate -
          (model.planePoint[axis] +
            projected[0] * model.u[axis] +
            projected[1] * model.v[axis]),
      );
      near(Math.hypot(...delta), 0, 1e-6);
    }
    assert.ok(model.sideCount >= 3 && model.sideCount <= 6);
    assert.equal(model.vertices.length, model.polygon.length);
    assert.equal(model.sides.length, model.sideCount);
    assert.equal(model.angles.length, model.sideCount);
    assert.ok(model.area > 0.001);
  }
  assert.equal(SECTION_CUBE_CORNERS.length, 8);
});

test("LAB02 正方体截面演示：3、4、5、6 条边连续出现且五边形不是正多边形", async () => {
  const {
    sectionCube,
    SECTION_PRESETS,
    SECTION_DEMO_FRAME_MAX,
    isSectionDemoParams,
  } = await import("../packages/math/src/section.ts");
  assert.equal(SECTION_DEMO_FRAME_MAX, 3);
  const counts = [];
  for (const [frame, preset] of SECTION_PRESETS.entries()) {
    const model = sectionCube(preset.params);
    counts.push(model.sideCount);
    assert.ok(isSectionDemoParams(frame, preset.params));
    assert.ok(model.perimeter > 0);
    assert.ok(model.area > 0);
    if (frame === 2) {
      assert.equal(model.sideCount, 5);
      assert.equal(model.regular, false);
      assert.equal(model.shapeName, "五边形");
    }
  }
  assert.deepEqual(counts, [3, 4, 5, 6]);
});

test("LAB02 正方体截面严格契约与边界：轴对齐面、参数范围和伪造演示帧", async () => {
  const { sectionCube, SECTION_DEFAULT, SECTION_PRESETS } = await import(
    "../packages/math/src/section.ts"
  );
  const { validateMathInput } = await import(
    "../packages/math/src/contracts.ts"
  );
  const data = { ...SECTION_DEFAULT };
  const input = {
    version: 1,
    kind: "edu-math-section",
    id: "cube-section",
    config: { mode: "interactive" },
    data,
  };
  assert.equal(validateMathInput(input), null);
  assert.equal(
    validateMathInput({
      ...input,
      state: { mode: "demo", frame: 2, params: SECTION_PRESETS[2].params },
    }),
    null,
  );
  const forged = validateMathInput({
    ...input,
    state: { mode: "demo", frame: 2, params: SECTION_DEFAULT },
  });
  assert.ok(forged);
  assert.equal(forged.code, "SCHEMA");
  assert.equal(forged.path, "state.params");

  const face = sectionCube({ yaw: 0, pitch: 90, offset: 2 });
  assert.equal(face.sideCount, 4);
  assert.equal(face.regular, true);
  assert.ok(Math.abs(face.area - 16) < 1e-7);

  const horizontal = sectionCube({ yaw: 137, pitch: 0, offset: -1.25 });
  assert.equal(horizontal.sideCount, 4);
  assert.equal(horizontal.regular, true);
  assert.ok(Math.abs(horizontal.area - 16) < 1e-7);
  // 水平截面到中心距离 1.25 cm 时应落在 y=-1.25。
  for (const vertex of horizontal.vertices)
    assert.ok(Math.abs(vertex[1] + 1.25) < 1e-6);

  for (const bad of [
    { yaw: -1, pitch: 45, offset: 0 },
    { yaw: 361, pitch: 45, offset: 0 },
    { yaw: 45, pitch: 91, offset: 0 },
    { yaw: 45, pitch: 45, offset: 2.01 },
    { yaw: 45, pitch: 45, offset: -2.01 },
    { yaw: NaN, pitch: 45, offset: 0 },
    { yaw: 45, pitch: 45, offset: 0, extra: 1 },
  ]) {
    assert.throws(() => sectionCube(bad), RangeError);
    assert.ok(validateMathInput({ ...input, data: bad }));
  }
  assert.ok(
    validateMathInput({
      ...input,
      state: { mode: "demo", frame: 4, params: SECTION_PRESETS[3].params },
    }),
  );
});
