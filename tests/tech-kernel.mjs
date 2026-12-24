import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STRUCTURE_SELF_WEIGHT_N,
  evaluateStructure,
  evaluateWorkflow,
  evaluateTechSystem,
  evaluateTechControl,
} from "../packages/tech/src/kernels.ts";
import { validateTechInput } from "../packages/tech/src/contracts.ts";

test("TCH01 结构受力与稳定性：三角形抗剪切、倾角越界倾倒与加宽支撑恢复", () => {
  const quad = evaluateStructure({
    frameType: "quad",
    lateralForce: 40,
    baseWidth: 40,
    cgHeight: 40,
    tiltDeg: 30,
  });
  assert.equal(quad.rigid, false);
  assert.equal(quad.shearDeg, 10);
  assert.equal(quad.criticalAngleDeg, 0);
  assert.equal(quad.tipped, true);

  const stableTruss = evaluateStructure({
    frameType: "truss",
    lateralForce: 10,
    baseWidth: 100,
    cgHeight: 40,
    tiltDeg: 30,
  });
  assert.equal(stableTruss.rigid, true);
  assert.equal(stableTruss.shearDeg, 0);
  assert.ok(Math.abs(stableTruss.criticalAngleDeg - 36.87) < 0.05);
  assert.equal(stableTruss.tipped, false);

  assert.throws(
    () =>
      evaluateStructure({
        frameType: "quad",
        lateralForce: 150,
        baseWidth: 40,
        cgHeight: 40,
        tiltDeg: 0,
      }),
    RangeError,
  );
});

test("TCH01 流程优化与关键路径：并行优于串行、缩短非关键工序工期不变、循环依赖报错", () => {
  const parallel = evaluateWorkflow({
    tasks: [
      { id: "T1", label: "备料", duration: 4, deps: [] },
      { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
      { id: "T3", label: "加工支架", duration: 3, deps: ["T1"] },
      { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
    ],
  });
  assert.equal(parallel.totalDuration, 19);
  assert.deepEqual(parallel.criticalIds, ["T1", "T2", "T4"]);

  const shortenedNonCritical = evaluateWorkflow({
    tasks: [
      { id: "T1", label: "备料", duration: 4, deps: [] },
      { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
      { id: "T3", label: "加工支架", duration: 1, deps: ["T1"] },
      { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
    ],
  });
  assert.equal(shortenedNonCritical.totalDuration, 19);

  const serial = evaluateWorkflow({
    tasks: [
      { id: "T1", label: "备料", duration: 4, deps: [] },
      { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
      { id: "T3", label: "加工支架", duration: 3, deps: ["T2"] },
      { id: "T4", label: "总装调试", duration: 5, deps: ["T3"] },
    ],
  });
  assert.equal(serial.totalDuration, 22);
  assert.ok(parallel.totalDuration < serial.totalDuration);

  assert.throws(
    () =>
      evaluateWorkflow({
        tasks: [
          { id: "A", label: "工序A", duration: 3, deps: ["B"] },
          { id: "B", label: "工序B", duration: 4, deps: ["A"] },
        ],
      }),
    RangeError,
  );
});

test("HF09 结构侧推力力矩边界：零推力回退旧公式、临界角单调下降、推力主导时零倾角即倾倒", () => {
  assert.equal(STRUCTURE_SELF_WEIGHT_N, 20);

  const zeroForce = evaluateStructure({
    frameType: "quad",
    lateralForce: 0,
    baseWidth: 60,
    cgHeight: 40,
    tiltDeg: 0,
  });
  const expectedZeroForce = (Math.atan(60 / (2 * 40)) * 180) / Math.PI;
  assert.ok(Math.abs(zeroForce.criticalAngleDeg - expectedZeroForce) < 0.01);

  const criticalByForce = [0, 5, 10, 15, 20, 25].map(
    (lateralForce) =>
      evaluateStructure({
        frameType: "truss",
        lateralForce,
        baseWidth: 100,
        cgHeight: 40,
        tiltDeg: 0,
      }).criticalAngleDeg,
  );
  for (let i = 1; i < criticalByForce.length; i++) {
    assert.ok(criticalByForce[i] < criticalByForce[i - 1]);
  }
  assert.equal(criticalByForce.at(-1), 0);

  const forceDominant = evaluateStructure({
    frameType: "truss",
    lateralForce: (STRUCTURE_SELF_WEIGHT_N * 40) / (2 * 40),
    baseWidth: 40,
    cgHeight: 40,
    tiltDeg: 0,
  });
  assert.equal(forceDominant.criticalAngleDeg, 0);
  assert.equal(forceDominant.marginDeg, 0);
  assert.equal(forceDominant.tipped, true);
  assert.match(forceDominant.summary, /侧推力.*倾覆/);
});

test("HF09 流程关键路径拓扑序：打乱任务输入顺序后 criticalIds 仍按 ES 升序", () => {
  const result = evaluateWorkflow({
    tasks: [
      { id: "T4", label: "总装调试", duration: 5, deps: ["T2", "T3"] },
      { id: "T3", label: "加工支架", duration: 3, deps: ["T1"] },
      { id: "T2", label: "加工底座", duration: 10, deps: ["T1"] },
      { id: "T1", label: "备料", duration: 4, deps: [] },
    ],
  });
  assert.deepEqual(result.criticalIds, ["T1", "T2", "T4"]);
  assert.match(result.summary, /关键路径：T1 → T2 → T4/);
});

test("TCH01 通用技术严格契约：合法信封通过、未知字段与越界值拒收", () => {
  assert.equal(
    validateTechInput(
      {
        version: 1,
        id: "t-1",
        kind: "edu-tech-structure",
        config: { mode: "interactive" },
        data: {
          frameType: "quad",
          lateralForce: 30,
          baseWidth: 50,
          cgHeight: 40,
          tiltDeg: 10,
        },
      },
      "edu-tech-structure",
    ),
    null,
  );

  assert.equal(
    validateTechInput(
      {
        version: 1,
        id: "t-2",
        kind: "edu-tech-workflow",
        config: { mode: "demo" },
        data: {
          tasks: [
            { id: "T1", label: "备料", duration: 4, deps: [] },
            { id: "T2", label: "组装", duration: 6, deps: ["T1"] },
          ],
        },
      },
      "edu-tech-workflow",
    ),
    null,
  );

  const badUnknown = validateTechInput({
    version: 1,
    id: "t-bad",
    kind: "edu-tech-structure",
    config: {},
    data: {
      frameType: "quad",
      lateralForce: 30,
      baseWidth: 50,
      cgHeight: 40,
      tiltDeg: 10,
      extra: true,
    },
  });
  assert.equal(badUnknown?.code, "SCHEMA");
});

test("tilted frame fits the desktop stage without rescaling during tilt", async () => {
  const { frameScale } = await import("../packages/tech/src/structure.ts");
  for (const w of [20,60,120]) for (const h of [10,60,120]) {
    const s = frameScale(w,h);
    assert.ok(Math.hypot(w*s, h*s + Math.max(0.35,h*s/4)) <= 3.91);
  }
});

test("TCH02 系统分析反例：串联节点归零整体失效、局部超限过载反而拉低整体评分", () => {
  const failed = evaluateTechSystem({
    supplyGain: 80,
    valveHealth: 0,
    redundantPump: true,
    envLoad: 20,
  });
  assert.equal(failed.seriesFailed, true);
  assert.equal(failed.effectiveOutput, 0);
  assert.equal(failed.overallScore, 0);

  const optimal = evaluateTechSystem({
    supplyGain: 60,
    valveHealth: 100,
    redundantPump: false,
    envLoad: 20,
  });
  const overloaded = evaluateTechSystem({
    supplyGain: 120,
    valveHealth: 100,
    redundantPump: false,
    envLoad: 20,
  });
  assert.equal(overloaded.overloaded, true);
  assert.ok(overloaded.overallScore < optimal.overallScore);

  assert.equal(
    validateTechInput({
      version: 1,
      id: "sys",
      kind: "edu-tech-system",
      config: {},
      data: {
        supplyGain: 80,
        valveHealth: 100,
        redundantPump: false,
        envLoad: 20,
      },
    }),
    null,
  );
});

test("TCH03 控制分析反例：开环无法抗干扰、正反馈发散失控、闭环负反馈收敛", () => {
  const open = evaluateTechControl({
    controlMode: "open",
    target: 60,
    disturbance: 20,
    gain: 1.0,
  });
  assert.equal(open.steadyError, 20);

  const closed = evaluateTechControl({
    controlMode: "closed-negative",
    target: 60,
    disturbance: 20,
    gain: 1.0,
  });
  assert.ok(closed.steadyError < open.steadyError);
  assert.equal(closed.diverging, false);

  const positive = evaluateTechControl({
    controlMode: "closed-positive",
    target: 60,
    disturbance: 10,
    gain: 1.0,
  });
  assert.equal(positive.diverging, true);
  assert.ok(positive.steadyError > 50);
});
