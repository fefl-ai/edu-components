import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateKinematics,
  evaluateCircuit,
  evaluateOptics,
} from "../packages/physics/src/kernels.ts";
import { validatePhysicsInput } from "../packages/physics/src/contracts.ts";

test("PHY01 运动学三图联动：折返点 v=0 但 a≠0、位移与路程分离及越界报错", () => {
  const turn = evaluateKinematics({ v0: 8, a: -2, duration: 10, t: 4 });
  assert.equal(turn.velocity, 0);
  assert.equal(turn.isTurningPoint, true);
  assert.equal(turn.displacement, 16);
  assert.equal(turn.distance, 16);

  const back = evaluateKinematics({ v0: 8, a: -2, duration: 10, t: 8 });
  assert.equal(back.displacement, 0);
  assert.equal(back.distance, 32);

  assert.throws(
    () => evaluateKinematics({ v0: 8, a: -2, duration: 10, t: 12 }),
    RangeError,
  );
});

test("PHY01 闭合电路与串并联：R=r 最大输出功率反例、并联总电阻小于支路及越界报错", () => {
  const maxP = evaluateCircuit({
    topology: "closed",
    emf: 12,
    internalR: 4,
    r1: 4,
    r2: 10,
  });
  assert.equal(maxP.atMaxPower, true);
  assert.equal(maxP.outputPower, 9);

  const largerR = evaluateCircuit({
    topology: "closed",
    emf: 12,
    internalR: 4,
    r1: 20,
    r2: 10,
  });
  assert.equal(largerR.atMaxPower, false);
  assert.equal(largerR.outputPower, 5);
  assert.ok(maxP.outputPower > largerR.outputPower);

  const parallel = evaluateCircuit({
    topology: "parallel",
    emf: 12,
    internalR: 4,
    r1: 6,
    r2: 12,
  });
  assert.equal(parallel.effectiveR, 4);
  assert.ok(parallel.effectiveR < Math.min(6, 12));

  assert.throws(
    () =>
      evaluateCircuit({
        topology: "closed",
        emf: 12,
        internalR: 4,
        r1: 0,
        r2: 10,
      }),
    RangeError,
  );
});

test("PHY01 透镜成像与遮挡反例：焦平面不成像、实/虚像及遮挡半透镜像完整亮度减半", () => {
  const none = evaluateOptics({
    focalLength: 10,
    objectDistance: 10,
    objectHeight: 4,
    occludedHalf: false,
  });
  assert.equal(none.imageType, "none");
  assert.equal(none.imageDistance, null);

  const realEq = evaluateOptics({
    focalLength: 10,
    objectDistance: 20,
    objectHeight: 4,
    occludedHalf: false,
  });
  assert.equal(realEq.imageType, "real");
  assert.equal(realEq.imageDistance, 20);
  assert.equal(realEq.magnification, -1);

  const occluded = evaluateOptics({
    focalLength: 10,
    objectDistance: 20,
    objectHeight: 4,
    occludedHalf: true,
  });
  assert.equal(occluded.imageDistance, realEq.imageDistance);
  assert.equal(occluded.imageHeight, realEq.imageHeight);
  assert.equal(occluded.brightnessRatio, 0.5);

  const virtual = evaluateOptics({
    focalLength: 10,
    objectDistance: 5,
    objectHeight: 4,
    occludedHalf: false,
  });
  assert.equal(virtual.imageType, "virtual");
  assert.equal(virtual.imageDistance, -10);
  assert.equal(virtual.magnification, 2);
});

test("PHY01 物理严格契约：合法信封通过、未知字段与越界值拒收", () => {
  assert.equal(
    validatePhysicsInput(
      {
        version: 1,
        id: "p-1",
        kind: "edu-phy-kinematics",
        config: { mode: "interactive" },
        data: { v0: 8, a: -2, duration: 10, t: 4 },
      },
      "edu-phy-kinematics",
    ),
    null,
  );
  assert.equal(
    validatePhysicsInput(
      {
        version: 1,
        id: "p-2",
        kind: "edu-phy-circuit",
        config: { mode: "demo" },
        data: { topology: "closed", emf: 12, internalR: 4, r1: 4, r2: 10 },
      },
      "edu-phy-circuit",
    ),
    null,
  );
  assert.equal(
    validatePhysicsInput(
      {
        version: 1,
        id: "p-3",
        kind: "edu-phy-optics",
        config: { mode: "interactive" },
        data: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: true },
      },
      "edu-phy-optics",
    ),
    null,
  );

  const badUnknown = validatePhysicsInput({
    version: 1,
    id: "p-bad",
    kind: "edu-phy-optics",
    config: {},
    data: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false, extra: 1 },
  });
  assert.equal(badUnknown?.code, "SCHEMA");
});
