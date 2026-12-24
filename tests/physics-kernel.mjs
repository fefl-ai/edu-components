import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateKinematics,
  evaluateCircuit,
  evaluateOptics,
  evaluateLever,
  LEVER_PRESETS,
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

test("HF01 光具座在焦面平行，遮挡不改变像点，虚像沿反向延长线相交", async () => {
  const { computeOpticsModel } = await import("../packages/physics/src/optics-geometry.ts");
  const model = (objectDistance, occludedHalf = false) =>
    computeOpticsModel(evaluateOptics({
      focalLength: 10, objectDistance, objectHeight: 4, occludedHalf,
    }), objectDistance, 4, occludedHalf);
  const slope = ([a, b]) => (b.y - a.y) / (b.x - a.x);
  const focus = model(10);
  assert.ok(focus.rays.length >= 2);
  for (const ray of focus.rays) {
    assert.ok(Math.abs(slope(ray.outgoing) - slope(focus.rays[0].outgoing)) < 1e-6);
  }
  const clear = model(20);
  const half = model(20, true);
  assert.ok(half.rays.some((ray) => ray.blocked));
  assert.ok(half.rays.some((ray) => !ray.blocked));
  for (const ray of half.rays.filter((r) => !r.blocked)) {
    const [a] = ray.outgoing;
    assert.ok(Math.abs(a.y + slope(ray.outgoing) * (clear.imageRawX - a.x) - clear.imageRawY) < 1e-6);
  }
  const virtual = model(5);
  for (const ray of virtual.rays) {
    assert.ok(ray.extension[1].x < 0);
    assert.ok(Math.abs(slope(ray.outgoing) - slope(ray.extension)) < 1e-6);
  }
});

test("HF03 光屏独立对焦：离焦光斑、光线止于屏面、一键找像与契约兼容", async () => {
  const { computeOpticsModel, screenFocus } = await import("../packages/physics/src/optics-geometry.ts");
  const res = evaluateOptics({ focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false });
  const auto = computeOpticsModel(res, 20, 4, false);
  assert.equal(auto.screenManual, false);
  assert.ok(Math.abs(auto.screenX - auto.imageRawX) < 1e-9);
  assert.equal(auto.sharpness, 1);

  const manual = computeOpticsModel(res, 20, 4, false, 25);
  assert.equal(manual.screenManual, true);
  assert.ok(Math.abs(manual.screenCm - 25) < 1e-9);
  assert.ok(manual.defocusCm > 4.9);
  assert.equal(manual.sharpness, 0);
  assert.ok(manual.blurRadiusWorld > 0.1);
  for (const ray of manual.rays) {
    assert.ok(Math.abs(ray.outgoing[1].x - manual.screenX) < 1e-6);
  }

  assert.equal(screenFocus(res, 20).sharpness, 1);
  assert.ok(screenFocus(res, 20.5).sharpness > 0.9);
  const virtual = evaluateOptics({ focalLength: 10, objectDistance: 5, objectHeight: 4, occludedHalf: false });
  const vmodel = computeOpticsModel(virtual, 5, 4, false, 20);
  assert.equal(vmodel.screenVisible, true);
  assert.equal(vmodel.sharpness, 0);

  const base = { version: 1, id: "p-screen", kind: "edu-phy-optics", config: { mode: "interactive" } };
  assert.equal(
    validatePhysicsInput({ ...base, data: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false, screenDistance: 25 } }, "edu-phy-optics"),
    null,
  );
  assert.equal(
    validatePhysicsInput({ ...base, data: { focalLength: 10, objectDistance: 20, objectHeight: 4, occludedHalf: false, screenDistance: 99 } }, "edu-phy-optics")?.code,
    "SCHEMA",
  );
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

test("optical ruler matches bench coordinates including screen limits", async () => {
  const { OPTICS_BENCH:b, makeRulerTicks, rulerWidth } = await import("../packages/physics/src/optics-geometry.ts");
  for (const t of makeRulerTicks(-b.rulerHalfCm, b.rulerHalfCm)) {
    assert.ok(Math.abs((t.x / 2048 - 0.5) * rulerWidth - t.cm * b.scaleCm) < 1e-8);
  }
  assert.ok(b.imageMaxX >= b.screenMaxCm * b.scaleCm);
  assert.ok(b.imageMinX <= b.screenMinCm * b.scaleCm);
});

test("HF12 杠杆平衡：力与力臂乘积相等时平衡，力或力臂单独相等不构成平衡", () => {
  const balanced = evaluateLever({
    leftForce: 4,
    leftArm: 0.8,
    rightForce: 2,
    rightArm: 1.6,
  });
  assert.equal(balanced.leftTorque, 3.2);
  assert.equal(balanced.rightTorque, 3.2);
  assert.equal(balanced.netTorque, 0);
  assert.equal(balanced.torqueDifference, 0);
  assert.equal(balanced.balanced, true);
  assert.equal(balanced.tendency, "balanced");
  assert.equal(balanced.counterexample, null);

  const equalForce = evaluateLever({
    leftForce: 3,
    leftArm: 0.6,
    rightForce: 3,
    rightArm: 1.2,
  });
  assert.equal(equalForce.leftTorque, 1.8);
  assert.equal(equalForce.rightTorque, 3.6);
  assert.equal(equalForce.balanced, false);
  assert.equal(equalForce.tendency, "right-down");
  assert.equal(equalForce.counterexample, "equal-force-unequal-arm");

  const equalArm = evaluateLever({
    leftForce: 2,
    leftArm: 1,
    rightForce: 5,
    rightArm: 1,
  });
  assert.equal(equalArm.balanced, false);
  assert.equal(equalArm.tendency, "right-down");
  assert.equal(equalArm.counterexample, "equal-arm-unequal-force");

  const inverse = evaluateLever({
    leftForce: 6,
    leftArm: 0.4,
    rightForce: 2,
    rightArm: 1.2,
  });
  assert.equal(inverse.leftTorque, 2.4);
  assert.equal(inverse.rightTorque, 2.4);
  assert.equal(inverse.balanced, true);
});

test("HF12 杠杆方向与边界：左力矩较大时左端下沉，越界参数拒绝求值", () => {
  const leftHeavy = evaluateLever({
    leftForce: 5,
    leftArm: 1.2,
    rightForce: 2,
    rightArm: 0.8,
  });
  assert.equal(leftHeavy.netTorque, 4.4);
  assert.equal(leftHeavy.tendency, "left-down");

  assert.throws(
    () => evaluateLever({ leftForce: 0, leftArm: 0.8, rightForce: 2, rightArm: 1.6 }),
    RangeError,
  );
  assert.throws(
    () => evaluateLever({ leftForce: 4, leftArm: 1.8, rightForce: 2, rightArm: 1.6 }),
    RangeError,
  );
  assert.throws(
    () => evaluateLever({ leftForce: 4, leftArm: 0.8, rightForce: 11, rightArm: 1.6 }),
    RangeError,
  );
});

test("HF12 杠杆预设覆盖平衡与两类反例，契约支持快照并拒绝未知字段", () => {
  assert.deepEqual(
    LEVER_PRESETS.map((preset) => preset.id),
    ["balanced", "equal-force", "equal-arm", "inverse-balance"],
  );
  assert.deepEqual(
    LEVER_PRESETS.map((preset) => evaluateLever(preset.params).balanced),
    [true, false, false, true],
  );

  const base = {
    version: 1,
    id: "edu-phy-lever-test",
    kind: "edu-phy-lever",
    config: { mode: "interactive" },
    data: { leftForce: 4, leftArm: 0.8, rightForce: 2, rightArm: 1.6 },
  };
  assert.equal(validatePhysicsInput(base, "edu-phy-lever"), null);
  assert.equal(
    validatePhysicsInput(
      {
        ...base,
        state: {
          mode: "demo",
          frame: 1,
          params: { leftForce: 3, leftArm: 0.6, rightForce: 3, rightArm: 1.2 },
        },
      },
      "edu-phy-lever",
    ),
    null,
  );
  assert.equal(
    validatePhysicsInput(
      {
        ...base,
        data: { ...base.data, leftArm: 1.7 },
      },
      "edu-phy-lever",
    )?.code,
    "SCHEMA",
  );
  assert.equal(
    validatePhysicsInput({ ...base, data: { ...base.data, extra: 1 } }, "edu-phy-lever")?.code,
    "SCHEMA",
  );
});
