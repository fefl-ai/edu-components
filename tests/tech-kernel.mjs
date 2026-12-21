import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateStructure,
  evaluateWorkflow,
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
  assert.ok(quad.shearDeg > 0);
  assert.ok(Math.abs(quad.criticalAngleDeg - 26.57) < 0.05);
  assert.equal(quad.tipped, true);

  const stableTruss = evaluateStructure({
    frameType: "truss",
    lateralForce: 40,
    baseWidth: 100,
    cgHeight: 40,
    tiltDeg: 30,
  });
  assert.equal(stableTruss.rigid, true);
  assert.equal(stableTruss.shearDeg, 0);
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
