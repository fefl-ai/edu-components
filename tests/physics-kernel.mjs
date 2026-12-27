import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateKinematics,
  evaluateCircuit,
  evaluateOptics,
  evaluateLever,
  evaluatePendulum,
  evaluateStraightWireField,
  LEVER_PRESETS,
  PENDULUM_LIMITS,
  PENDULUM_PRESETS,
  STRAIGHT_WIRE_FIELD_LIMITS,
  STRAIGHT_WIRE_FIELD_PRESETS,
  straightWireFieldAtFrame,
} from "../packages/physics/src/kernels.ts";
import { validatePhysicsInput } from "../packages/physics/src/contracts.ts";
import { evaluateForces } from "../packages/physics/src/forces.ts";
import { evaluateWave, waveDisplacement } from "../packages/physics/src/wave.ts";

test("HF15 斜面静摩擦临界：静摩擦按需取值，超过临界角转为滑动摩擦", () => {
  const base = { massKg: 4, staticFriction: 0.5, kineticFriction: 0.3 };
  const critical = evaluateForces({ ...base, angleDeg: Math.atan(0.5) * 180 / Math.PI });
  assert.equal(critical.regime, "static");
  assert.ok(Math.abs(critical.frictionN - critical.downslopeN) < 1e-8);
  assert.equal(critical.accelerationMps2, 0);
  const sliding = evaluateForces({ ...base, angleDeg: 35 });
  assert.equal(sliding.regime, "sliding");
  assert.ok(sliding.accelerationMps2 > 0);
  assert.ok(Math.abs(sliding.frictionN - base.kineticFriction * sliding.normalN) < 1e-8);
  const doubleMass = evaluateForces({ ...base, massKg: 8, angleDeg: 35 });
  assert.ok(Math.abs(doubleMass.accelerationMps2 - sliding.accelerationMps2) < 1e-8);
  const flat = evaluateForces({ ...base, angleDeg: 0 });
  assert.equal(flat.frictionN, 0);
});

test("HF15 机械波双图联动：波峰传播而质点不迁移，同相加强反相相消", () => {
  const base = { amplitudeCm: 4, wavelengthM: 4, frequencyHz: 1, timeS: 0, phaseDifferenceDeg: 0, superpose: false };
  const model = evaluateWave(base);
  assert.equal(model.waveSpeedMps, 4);
  assert.equal(model.periodS, 1);
  const before = waveDisplacement(base, 1, 0);
  const after = waveDisplacement(base, 1, 0.25);
  assert.equal(before.probeXM, 1);
  assert.equal(after.probeXM, 1);
  assert.notEqual(before.a, after.a);
  const inPhase = evaluateWave({ ...base, superpose: true, phaseDifferenceDeg: 0 });
  const opposite = evaluateWave({ ...base, superpose: true, phaseDifferenceDeg: 180 });
  assert.equal(inPhase.resultantAmplitudeCm, 8);
  assert.ok(Math.abs(opposite.resultantAmplitudeCm) < 1e-8);
  assert.ok(Math.abs(waveDisplacement({ ...base, superpose: true, phaseDifferenceDeg: 180 }, 2, 0.4).sum) < 1e-8);
});

test("HF15 新物理组件严格契约：合法快照通过，越界与未知字段拒收", () => {
  const forces = { version: 1, id: "f", kind: "edu-phy-forces", config: { mode: "interactive" }, data: { massKg: 4, angleDeg: 20, staticFriction: 0.5, kineticFriction: 0.3 } };
  assert.equal(validatePhysicsInput(forces), null);
  assert.equal(validatePhysicsInput({ ...forces, state: { mode: "demo", frame: 2, params: forces.data } }), null);
  assert.ok(validatePhysicsInput({ ...forces, data: { ...forces.data, kineticFriction: 0.7 } }));
  assert.ok(validatePhysicsInput({ ...forces, data: { ...forces.data, extra: true } }));
  const wave = { version: 1, id: "w", kind: "edu-phy-wave", config: { mode: "demo" }, data: { amplitudeCm: 4, wavelengthM: 4, frequencyHz: 1, timeS: 0, phaseDifferenceDeg: 180, superpose: true } };
  assert.equal(validatePhysicsInput(wave), null);
  assert.ok(validatePhysicsInput({ ...wave, data: { ...wave.data, frequencyHz: 3 } }));
});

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

test("HF13 浮力完全浸没反例：继续下沉浮力不变，半浸为全浸一半", async () => {
  const { evaluateBuoyancy } = await import("../packages/physics/src/buoyancy.ts");
  const base = {
    areaCm2: 20,
    heightCm: 10,
    objectDensityGcm3: 2.5,
    liquidDensityGcm3: 1,
  };
  const half = evaluateBuoyancy({ ...base, immersionDepthCm: 5 });
  const full = evaluateBuoyancy({ ...base, immersionDepthCm: 10 });
  const deeper = evaluateBuoyancy({ ...base, immersionDepthCm: 18 });

  assert.equal(half.displacedVolumeCm3, 100);
  assert.equal(half.buoyantForceN, 0.98);
  assert.equal(full.displacedVolumeCm3, 200);
  assert.equal(full.buoyantForceN, 1.96);
  assert.equal(full.weightN, 4.9);
  assert.equal(full.tensionN, 2.94);
  assert.equal(full.springScaleReadingN, 2.94);
  assert.equal(deeper.displacedVolumeCm3, full.displacedVolumeCm3);
  assert.equal(deeper.buoyantForceN, full.buoyantForceN);
  assert.equal(deeper.regime, "fully-submerged");
});

test("HF13 浮力随液体密度按比例变化，低密度物体松线后浸入比等于密度比", async () => {
  const { BUOYANCY_DEMO_STEPS, LIQUID_PRESETS, evaluateBuoyancy } = await import(
    "../packages/physics/src/buoyancy.ts"
  );
  const base = {
    areaCm2: 20,
    heightCm: 10,
    objectDensityGcm3: 2.5,
    immersionDepthCm: 10,
  };
  const water = evaluateBuoyancy({ ...base, liquidDensityGcm3: 1 });
  const saltwater = evaluateBuoyancy({ ...base, liquidDensityGcm3: 1.1 });
  assert.ok(
    Math.abs(saltwater.buoyantForceN / water.buoyantForceN - 1.1) < 1e-9,
  );

  const floating = evaluateBuoyancy({
    areaCm2: 20,
    heightCm: 10,
    objectDensityGcm3: 0.8,
    liquidDensityGcm3: 1,
    immersionDepthCm: 5,
  });
  assert.equal(floating.willFloat, true);
  assert.equal(floating.floatingImmersionRatio, 0.8);
  assert.equal(floating.floatingImmersionDepthCm, 8);
  assert.ok(
    Math.abs(floating.floatingEquilibriumBuoyantForceN - floating.weightN) < 1e-9,
  );

  const submergedLight = evaluateBuoyancy({
    areaCm2: 20,
    heightCm: 10,
    objectDensityGcm3: 0.6,
    liquidDensityGcm3: 1,
    immersionDepthCm: 10,
  });
  assert.equal(submergedLight.lineSlack, true);
  assert.equal(submergedLight.springScaleReadingN, 0);
  assert.ok(submergedLight.tensionN < 0);

  assert.deepEqual(
    LIQUID_PRESETS.map((preset) => preset.densityGcm3),
    [0.8, 1, 1.1],
  );
  assert.deepEqual(
    BUOYANCY_DEMO_STEPS.map(step => evaluateBuoyancy(step.params).buoyantForceN),
    [0, 0.98, 1.96, 1.96],
  );
});

test("HF13 浮力越界参数给出结构化错误，严格契约支持快照并拒绝未知字段", async () => {
  const { evaluateBuoyancy } = await import("../packages/physics/src/buoyancy.ts");
  assert.throws(
    () =>
      evaluateBuoyancy({
        areaCm2: 20,
        heightCm: 10,
        objectDensityGcm3: 2.5,
        liquidDensityGcm3: 1.5,
        immersionDepthCm: 5,
      }),
    (error) => {
      assert.equal(error.name, "BuoyancyEvaluationError");
      assert.equal(error.code, "RANGE");
      assert.equal(error.path, "data.liquidDensityGcm3");
      assert.equal(error.eduError.code, "RANGE");
      assert.match(error.hint, /1\.4/);
      return true;
    },
  );

  const base = {
    version: 1,
    id: "edu-phy-buoyancy-test",
    kind: "edu-phy-buoyancy",
    config: { mode: "interactive" },
    data: {
      areaCm2: 20,
      heightCm: 10,
      objectDensityGcm3: 2.5,
      liquidDensityGcm3: 1,
      immersionDepthCm: 5,
    },
  };
  assert.equal(validatePhysicsInput(base, "edu-phy-buoyancy"), null);
  assert.equal(
    validatePhysicsInput(
      {
        ...base,
        state: {
          mode: "demo",
          frame: 2,
          params: { ...base.data, immersionDepthCm: 10 },
        },
      },
      "edu-phy-buoyancy",
    ),
    null,
  );

  const outOfRange = validatePhysicsInput(
    { ...base, data: { ...base.data, liquidDensityGcm3: 1.5 } },
    "edu-phy-buoyancy",
  );
  assert.equal(outOfRange?.code, "SCHEMA");
  assert.equal(outOfRange?.path, "data.liquidDensityGcm3");
  assert.equal(
    validatePhysicsInput(
      { ...base, data: { ...base.data, extra: 1 } },
      "edu-phy-buoyancy",
    )?.code,
    "SCHEMA",
  );
});

test("三维接线与负载功率分别遵从串并联和单负载模型", async () => {
  const {evaluateCircuit,circuitLoads}=await import("../packages/physics/src/circuit.ts");
  for(const topology of ["series","parallel","closed"]){
    const result=evaluateCircuit({topology,emf:12,r1:6,r2:12,internalR:6});
    const loads=circuitLoads(result,6,12);
    assert.equal(loads.length,topology==="closed"?1:2);
    assert.ok(Math.abs(loads.reduce((sum,l)=>sum+l.power,0)-result.outputPower)<.002);
    if(topology==="parallel") assert.deepEqual(loads.map(l=>l.current),[2,1]);
    if(topology==="series") assert.equal(loads[0].current,loads[1].current);
    if(topology==="closed") assert.equal(loads[0].power,6);
  }
});

test("闭合电路 r=0 保留理想电源语义且不虚构最大功率点", async () => {
  const {evaluateCircuit}=await import("../packages/physics/src/circuit.ts");
  const ideal=evaluateCircuit({topology:"closed",emf:12,internalR:0,r1:4,r2:10});
  assert.match(ideal.summary,/闭合电路（理想电源 r=0）/);
  assert.doesNotMatch(ideal.summary,/串联电路/);
  assert.equal(ideal.current,3);
  assert.equal(ideal.terminalVoltage,12);
  assert.equal(ideal.outputPower,36);
  assert.equal(ideal.maxOutputPower,null);
  assert.equal(ideal.atMaxPower,false);
});
const base = {
  lengthM: 1,
  massKg: 0.5,
  amplitudeDeg: 20,
  gravityMps2: 9.8,
  timeS: 0,
};

const near = (actual, expected, tolerance, message) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message || "数值"}：期望 ${expected}，实际 ${actual}（容差 ${tolerance}）`,
  );
};

test("PENDULUM01 初始释放点：位移、速率和动能边界", () => {
  const result = evaluatePendulum(base);
  near(result.displacementDeg, 20, 1e-9, "初始角位移");
  near(result.angularVelocityRadS, 0, 1e-10, "初始角速度");
  near(result.speedMps, 0, 1e-10, "初始速率");
  near(result.heightM, 1 - Math.cos((20 * Math.PI) / 180), 1e-12, "初始高度");
  near(result.kineticEnergyJ, 0, 1e-12, "初始动能");
  near(result.potentialEnergyJ, result.totalEnergyJ, 1e-12, "初始势能");
  assert.equal(result.phaseLabel, "正振幅折返点");
});

test("PENDULUM02 小角度周期近似与完全椭圆积分独立参照", () => {
  const small = evaluatePendulum({ ...base, amplitudeDeg: 5 });
  near(small.smallAnglePeriodS, 2 * Math.PI * Math.sqrt(1 / 9.8), 1e-12, "T₀");
  // K(sin 2.5°)≈1.57154；5° 单摆的精确周期约为 2.00804564 s。
  near(small.periodS, 2.0080456442, 2e-9, "5° 周期");
  near(small.periodRatio, 1.00047617, 2e-8, "5° 周期比");
  assert.ok(small.periodIncreasePercent > 0);
  assert.ok(small.periodIncreasePercent < 0.05);
});

test("PENDULUM03 大振幅是等时性的反例：精确周期随振幅增大", () => {
  const small = evaluatePendulum({ ...base, amplitudeDeg: 3 });
  const medium = evaluatePendulum({ ...base, amplitudeDeg: 20 });
  const large = evaluatePendulum({ ...base, amplitudeDeg: 45 });
  assert.ok(large.periodS > medium.periodS);
  assert.ok(medium.periodS > small.periodS);
  near(large.periodRatio, 1.03997334, 2e-8, "45° 周期比");
  near(large.periodIncreasePercent, 3.997334, 2e-5, "45° 周期偏差");
  assert.equal(large.smallAnglePeriodS, small.smallAnglePeriodS);
});

test("PENDULUM04 质量只改变能量，不改变运动状态和周期", () => {
  const light = evaluatePendulum({ ...base, massKg: 0.1, amplitudeDeg: 35 });
  const heavy = evaluatePendulum({ ...base, massKg: 2, amplitudeDeg: 35 });
  near(light.periodS, heavy.periodS, 1e-12, "周期");
  near(light.displacementDeg, heavy.displacementDeg, 1e-12, "位移");
  near(light.speedMps, heavy.speedMps, 1e-12, "速率");
  near(heavy.totalEnergyJ / light.totalEnergyJ, 20, 1e-10, "能量比");
  near(heavy.kineticEnergyJ, light.kineticEnergyJ * 20, 1e-9, "动能比");
});

test("PENDULUM05 摆长与重力只通过 √(L/g) 缩放时间", () => {
  const reference = evaluatePendulum({ ...base, amplitudeDeg: 30 });
  const longer = evaluatePendulum({ ...base, lengthM: 1.8, amplitudeDeg: 30 });
  near(longer.periodS / reference.periodS, Math.sqrt(1.8), 1e-12, "摆长缩放");
  near(longer.smallAnglePeriodS / reference.smallAnglePeriodS, Math.sqrt(1.8), 1e-12);
  const moon = evaluatePendulum({ ...base, gravityMps2: 1.6, amplitudeDeg: 30 });
  near(moon.periodS / reference.periodS, Math.sqrt(9.8 / 1.6), 1e-12, "重力缩放");
  near(moon.displacementDeg, reference.displacementDeg, 1e-12, "初相位相同");
});

test("PENDULUM06 四分之一周期通过平衡位置，机械能全程守恒", () => {
  const initial = evaluatePendulum({ ...base, amplitudeDeg: 45 });
  const quarter = evaluatePendulum({ ...base, amplitudeDeg: 45, timeS: initial.periodS / 4 });
  near(quarter.displacementDeg, 0, 1e-3, "四分之一周期摆角");
  near(quarter.angularVelocityRadS, -2.39597727, 2e-4, "最低点角速度");
  near(quarter.speedMps, Math.sqrt(2 * 9.8 * (1 - Math.cos(Math.PI / 4))), 2e-4, "最低点速率");
  near(quarter.potentialEnergyJ, 0, 1e-7, "最低点势能");
  near(quarter.kineticEnergyJ, quarter.totalEnergyJ, 1e-6, "最低点动能");
  assert.equal(quarter.phaseLabel, "通过平衡位置");

  for (let i = 0; i <= 60; i++) {
    const sample = evaluatePendulum({
      ...base,
      amplitudeDeg: 45,
      timeS: (i / 60) * 4,
    });
    near(
      sample.kineticEnergyJ + sample.potentialEnergyJ,
      sample.totalEnergyJ,
      2e-6,
      `t=${i / 15}s 能量守恒`,
    );
  }
});

test("PENDULUM07 振幅、质量、摆长与重力的上下界均可计算", () => {
  for (const amplitudeDeg of [PENDULUM_LIMITS.amplitudeDeg.min, PENDULUM_LIMITS.amplitudeDeg.max]) {
    for (const lengthM of [PENDULUM_LIMITS.lengthM.min, PENDULUM_LIMITS.lengthM.max]) {
      const result = evaluatePendulum({
        lengthM,
        massKg: PENDULUM_LIMITS.massKg.min,
        amplitudeDeg,
        gravityMps2: PENDULUM_LIMITS.gravityMps2.max,
        timeS: PENDULUM_LIMITS.timeS.max,
      });
      assert.ok(Number.isFinite(result.periodS));
      assert.ok(result.periodS > 0);
      assert.ok(Math.abs(result.displacementDeg) <= amplitudeDeg + 1e-8);
      near(
        result.kineticEnergyJ + result.potentialEnergyJ,
        result.totalEnergyJ,
        2e-6,
        "边界参数能量守恒",
      );
    }
  }
});

test("PENDULUM08 越界与非法输入明确拒绝", () => {
  assert.throws(() => evaluatePendulum({ ...base, lengthM: 0.39 }), /摆长/);
  assert.throws(() => evaluatePendulum({ ...base, amplitudeDeg: 46 }), /初始振幅/);
  assert.throws(() => evaluatePendulum({ ...base, gravityMps2: 0 }), /重力加速度/);
  assert.throws(() => evaluatePendulum({ ...base, timeS: 6.01 }), /时间/);
  assert.throws(() => evaluatePendulum({ ...base, massKg: Number.NaN }), /摆球质量/);
});

test("PENDULUM09 预设与严格输入契约：交互、演示时间及受控快照", () => {
  assert.equal(PENDULUM_PRESETS.length, 3);
  for (const preset of PENDULUM_PRESETS) {
    assert.ok(Number.isFinite(evaluatePendulum(preset.params).periodS));
    const input = {
      version: 1,
      id: `pendulum-${preset.id}`,
      kind: "edu-phy-pendulum",
      config: { mode: "interactive" },
      data: preset.params,
    };
    assert.equal(validatePhysicsInput(input), null);
  }
  const demo = {
    version: 1,
    id: "pendulum-demo",
    kind: "edu-phy-pendulum",
    config: { mode: "demo" },
    data: base,
    state: {
      mode: "demo",
      frame: 20,
      params: { ...base, timeS: 1 },
    },
  };
  assert.equal(validatePhysicsInput(demo), null);
  const invalid = {
    ...demo,
    state: { ...demo.state, params: { ...base, timeS: 1.02 } },
  };
  const error = validatePhysicsInput(invalid);
  assert.ok(error);
  assert.equal(error.path, "state.params.timeS");
  assert.ok(validatePhysicsInput({ ...demo, extra: true }));
  assert.ok(validatePhysicsInput({ ...demo, kind: "edu-phy-lever" }, "edu-phy-pendulum"));
});

test("LAB01 单摆的交互快照也不能越过演示时间轴上限", () => {
  const input = {version:1,id:"bob",kind:"edu-phy-pendulum",config:{},data:base};
  assert.ok(validatePhysicsInput({...input,state:{mode:"interactive",params:base,frame:121}}));
});

test("LAB02 直导线磁场反例：电流反向大小不变方向反转，距离加倍磁场减半", () => {
  const base = {
    currentA: 5,
    direction: "up",
    distanceM: 1,
    angleDeg: 0,
    timeS: 0,
  };
  const field = evaluateStraightWireField(base);
  assert.ok(Math.abs(field.magnitudeT - 1e-6) < 1e-12);
  assert.ok(Math.abs(field.magnitudeUT - 1) < 1e-9);
  assert.ok(Math.abs(field.probeX - 1) < 1e-12);
  assert.ok(Math.abs(field.probeZ) < 1e-12);
  assert.ok(Math.abs(field.fieldX) < 1e-12);
  assert.ok(Math.abs(field.fieldZ + 1e-6) < 1e-12);
  assert.equal(field.circulation, "counterclockwise");
  assert.match(field.circulationLabel, /逆时针/);

  const reversed = evaluateStraightWireField({ ...base, direction: "down" });
  assert.ok(Math.abs(reversed.magnitudeT - field.magnitudeT) < 1e-15);
  assert.ok(Math.abs(reversed.fieldX + field.fieldX) < 1e-15);
  assert.ok(Math.abs(reversed.fieldZ + field.fieldZ) < 1e-15);
  assert.equal(reversed.circulation, "clockwise");
  assert.match(reversed.circulationLabel, /顺时针/);

  const far = evaluateStraightWireField({ ...base, distanceM: 2 });
  assert.ok(Math.abs(far.magnitudeT * 2 - field.magnitudeT) < 1e-15);
  const strong = evaluateStraightWireField({ ...base, currentA: 10 });
  assert.ok(Math.abs(strong.magnitudeT - 2 * field.magnitudeT) < 1e-15);
});

test("LAB02 直导线磁场空间关系：切向垂直于半径，方位不改变大小，零电流无磁场", () => {
  const base = {
    currentA: 8,
    direction: "up",
    distanceM: 2.5,
    angleDeg: 0,
    timeS: 1.25,
  };
  for (const angleDeg of [0, 30, 90, 180, 270, 360]) {
    const result = evaluateStraightWireField({ ...base, angleDeg });
    assert.ok(
      Math.abs(result.fieldX * result.radialX + result.fieldZ * result.radialZ) <
        1e-15,
      `angle ${angleDeg} field perpendicular to radius`,
    );
    assert.ok(
      Math.abs(result.magnitudeT - evaluateStraightWireField(base).magnitudeT) <
        1e-15,
      `angle ${angleDeg} magnitude invariant`,
    );
  }
  const right = evaluateStraightWireField({ ...base, angleDeg: 90 });
  assert.ok(Math.abs(right.probeX) < 1e-12);
  assert.ok(Math.abs(right.probeZ + 2.5) < 1e-12);
  assert.ok(Math.abs(right.fieldX + right.magnitudeT) < 1e-15);
  assert.ok(Math.abs(right.fieldZ) < 1e-15);

  const off = evaluateStraightWireField({ ...base, currentA: 0 });
  assert.equal(off.magnitudeT, 0);
  assert.equal(off.magnitudeUT, 0);
  assert.equal(off.fieldX, 0);
  assert.equal(off.fieldZ, 0);
  assert.equal(off.circulation, "none");
  assert.match(off.circulationLabel, /无磁场/);
});

test("LAB02 直导线磁场边界、预设与演示时间轴同源", () => {
  const base = {
    currentA: 5,
    direction: "up",
    distanceM: 1,
    angleDeg: 30,
    timeS: 0,
  };
  assert.throws(
    () => evaluateStraightWireField({ ...base, currentA: -0.5 }),
    /电流/,
  );
  assert.throws(
    () => evaluateStraightWireField({ ...base, currentA: 10.5 }),
    /电流/,
  );
  assert.throws(
    () =>
      evaluateStraightWireField({
        ...base,
        distanceM: STRAIGHT_WIRE_FIELD_LIMITS.distanceM.min - 0.01,
      }),
    /距离/,
  );
  assert.throws(
    () => evaluateStraightWireField({ ...base, angleDeg: 361 }),
    /方位角/,
  );
  assert.throws(
    () => evaluateStraightWireField({ ...base, timeS: 4.01 }),
    /时间/,
  );
  assert.throws(
    () =>
      evaluateStraightWireField({
        ...base,
        direction: "sideways",
      }),
    /方向/,
  );
  assert.throws(
    () => evaluateStraightWireField({ ...base, currentA: Number.NaN }),
    /电流/,
  );
  assert.equal(STRAIGHT_WIRE_FIELD_PRESETS.length, 5);
  for (const preset of STRAIGHT_WIRE_FIELD_PRESETS) {
    const result = evaluateStraightWireField(preset.params);
    assert.ok(Number.isFinite(result.magnitudeUT));
    assert.ok(result.magnitudeUT >= 0);
  }

  const frame40 = straightWireFieldAtFrame(base, 40);
  const frame50 = straightWireFieldAtFrame(base, 50);
  const at40 = evaluateStraightWireField(frame40);
  const at50 = evaluateStraightWireField(frame50);
  assert.equal(frame40.direction, "up");
  assert.equal(frame50.direction, "down");
  assert.ok(Math.abs(at40.magnitudeUT - at50.magnitudeUT) < 1e-12);
  assert.ok(Math.abs(at40.fieldX + at50.fieldX) < 1e-12);
  assert.ok(Math.abs(at40.fieldZ + at50.fieldZ) < 1e-12);
  assert.equal(frame50.timeS, 2.5);

  const frame60 = straightWireFieldAtFrame(base, 60);
  const frame80 = straightWireFieldAtFrame(base, 80);
  const at60 = evaluateStraightWireField(frame60);
  const at80 = evaluateStraightWireField(frame80);
  assert.ok(Math.abs(frame80.distanceM - 2) < 1e-12);
  assert.ok(Math.abs(at80.magnitudeUT * 2 - at60.magnitudeUT) < 1e-12);
});

test("LAB02 直导线磁场严格契约：合法交互与演示快照通过，伪造帧与未知字段拒收", () => {
  const base = {
    currentA: 5,
    direction: "up",
    distanceM: 1,
    angleDeg: 30,
    timeS: 0,
  };
  const interactive = {
    version: 1,
    id: "field",
    kind: "edu-phy-field",
    config: { mode: "interactive" },
    data: base,
  };
  assert.equal(validatePhysicsInput(interactive), null);
  const replayState = { mode: "demo", frame: 70, params: straightWireFieldAtFrame(base, 70), demoBase: base };
  assert.equal(validatePhysicsInput({ ...interactive, state: replayState }), null);
  assert.ok(validatePhysicsInput({ ...interactive, state: {
    ...replayState, demoBase: { ...base, direction: base.direction === "up" ? "down" : "up" },
  } }));
  assert.equal(
    validatePhysicsInput({
      ...interactive,
      config: { mode: "demo" },
      state: {
        mode: "demo",
        frame: 20,
        params: straightWireFieldAtFrame(base, 20),
      },
    }),
    null,
  );
  assert.ok(
    validatePhysicsInput({
      ...interactive,
      state: {
        mode: "demo",
        frame: 20,
        params: { ...base, timeS: 1.02 },
      },
    }),
  );
  assert.ok(validatePhysicsInput({ ...interactive, extra: true }));
  assert.ok(
    validatePhysicsInput({
      ...interactive,
      data: { ...base, direction: "left" },
    }),
  );
  assert.ok(
    validatePhysicsInput({
      ...interactive,
      data: { ...base, currentA: STRAIGHT_WIRE_FIELD_LIMITS.currentA.max + 1 },
    }),
  );
  assert.ok(
    validatePhysicsInput(
      { ...interactive, kind: "edu-phy-lever" },
      "edu-phy-field",
    ),
  );
});
