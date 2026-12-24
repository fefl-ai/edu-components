import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { c03 } from "../packages/chemistry/src/c03.ts";
import { build } from "../packages/chemistry/src/c03-scene.ts";

const defaults = Object.fromEntries(
  c03.controls.map((control) => [control.key, control.value]),
);
const run = (overrides = {}, t = 1) =>
  c03.evaluate({ ...defaults, ...overrides }, t);

const findNamed = (root, name) => {
  let found;
  root.traverse((object) => {
    if (!found && object.name === name) found = object;
  });
  return found;
};

const materialColor = (object) => {
  let color;
  object?.traverse((item) => {
    if (color || !item.isMesh) return;
    for (const material of [item.material].flat()) {
      if (material?.color instanceof THREE.Color) {
        color = material.color.clone();
        return;
      }
    }
  });
  return color;
};

const sceneRun = (overrides = {}, t = 0.75) => {
  const params = { ...defaults, ...overrides };
  const root = new THREE.Group();
  const bound = [];
  const update = build(root, (object, key) => {
    bound.push({ object, key });
  });
  const result = c03.evaluate(params, t);
  update(params, t, result.values);
  root.updateMatrixWorld(true);
  return { root, bound, update, params, result };
};

test("C03 缺少氧气或温度不足时不得燃烧", () => {
  const noOxygen = run({ oxygen: 0 });
  assert.equal(noOxygen.values.burnConditionMet, 0);
  assert.equal(noOxygen.values.lowBurn, 0);

  const cold = run({ temperature: 40 });
  assert.ok(cold.values.copperTemperature < 48);
  assert.equal(cold.values.burnConditionMet, 0);
  assert.equal(cold.values.lowBurn, 0);
});

test("C03 红磷与水下样品在常规热水装置中不得燃烧", () => {
  const hot = run({ temperature: 100, oxygen: 80, seal: 0 });
  assert.equal(hot.values.redBurn, 0);
  assert.equal(hot.values.waterBurn, 0);
  assert.ok(hot.values.lowBurn > 0.5);
});

test("C03 三条件满足后密闭舱耗氧，低于下限自动熄灭", () => {
  const open = run({ temperature: 82, oxygen: 21, seal: 0 }, 0.8);
  assert.equal(open.values.burnConditionMet, 1);
  assert.ok(open.values.lowBurn > 0.5);

  const starved = run({ temperature: 90, oxygen: 15, seal: 1 }, 1);
  assert.ok(starved.values.oxygenRemainingPercent <= 12.001);
  assert.equal(starved.values.burnConditionMet, 0);
  assert.equal(starved.values.burnIntensity, 0);
});

test("C03 密闭压力超限必须先安全停机，敞开状态不应误报", () => {
  const stopped = run({ temperature: 100, oxygen: 80, seal: 1 });
  assert.equal(stopped.values.safetyStop, 1);
  assert.equal(stopped.values.burnIntensity, 0);
  assert.ok(stopped.values.pressureKPa > 120.5);

  const open = run({ temperature: 100, oxygen: 80, seal: 0 });
  assert.equal(open.values.safetyStop, 0);
  assert.ok(open.values.burnIntensity > 0.5);
});

test("C03 播放进度必须在 0..1 内", () => {
  assert.throws(() => run({}, -0.01), RangeError);
  assert.throws(() => run({}, 1.01), RangeError);
});

test("C03 场景落在 8×4.6×3.6 平台内并绑定全部操作性控件", () => {
  const root = new THREE.Group();
  const bound = [];
  const update = build(root, (object, key) =>
    bound.push(`${object.name}:${key}`),
  );
  const result = c03.evaluate(defaults, 0.75);
  update(defaults, 0.75, result.values);
  root.updateMatrixWorld(true);

  const size = new THREE.Box3()
    .setFromObject(root)
    .getSize(new THREE.Vector3());
  assert.ok(size.x <= 8);
  assert.ok(size.y <= 4.6);
  assert.ok(size.z <= 3.6);
  for (const key of [
    "temperature",
    "oxygen",
    "seal",
    "lowSite",
    "redSite",
    "waterSite",
  ]) {
    assert.ok(
      bound.some((entry) => entry.endsWith(`:${key}`)),
      `缺少 ${key} 绑定`,
    );
  }
});

test("C03 罩体在罩合与敞开时都必须通透并保持平台边界", () => {
  const sealed = sceneRun({ seal: 1 });
  const open = sceneRun({ seal: 0 });
  const sealedDome = findNamed(sealed.root, "c03-dome-assembly");
  const openDome = findNamed(open.root, "c03-dome-assembly");
  const sealedGlass = findNamed(sealed.root, "c03-glass-dome");
  const openGlass = findNamed(open.root, "c03-glass-dome");
  const sealedKnob = findNamed(sealed.root, "c03-amber-knob");
  const openKnob = findNamed(open.root, "c03-amber-knob");
  assert.ok(
    sealedDome && openDome && sealedGlass && openGlass && sealedKnob && openKnob,
  );
  assert.ok(sealedGlass.material.opacity <= 0.3, "罩合时仍应看清内部");
  assert.ok(openGlass.material.opacity < sealedGlass.material.opacity);
  assert.ok(Math.abs(openDome.position.z - sealedDome.position.z) > 0.18);
  assert.ok(Math.abs(openDome.position.y - sealedDome.position.y) > 0.08);
  assert.ok(Math.abs(openKnob.rotation.z - sealedKnob.rotation.z) > 0.4);

  for (const [label, scene] of [
    ["sealed", sealed],
    ["open", open],
  ]) {
    const size = new THREE.Box3()
      .setFromObject(scene.root)
      .getSize(new THREE.Vector3());
    assert.ok(size.x <= 8, `${label} x=${size.x}`);
    assert.ok(size.y <= 4.6, `${label} y=${size.y}`);
    assert.ok(size.z <= 3.6, `${label} z=${size.z}`);
  }
});

test("C03 氧气接触必须通过阀轮、入口和可视气流表达", () => {
  const closed = sceneRun({ oxygen: 0 });
  const open = sceneRun({ oxygen: 21 });
  const closedValve = findNamed(closed.root, "c03-oxygen-valve");
  const openValve = findNamed(open.root, "c03-oxygen-valve");
  const closedFlow = findNamed(closed.root, "c03-oxygen-flow");
  const openFlow = findNamed(open.root, "c03-oxygen-flow");
  assert.ok(closedValve && openValve, "缺少 c03-oxygen-valve");
  assert.ok(closedFlow && openFlow, "缺少 c03-oxygen-flow");
  assert.equal(closedValve.userData.open, false);
  assert.equal(openValve.userData.open, true);
  assert.equal(closedFlow.visible, false);
  assert.equal(openFlow.visible, true);
  assert.ok(Math.abs(openValve.rotation.z - closedValve.rotation.z) > 0.4);
});

test("C03 三类样品必须可区分，移开后仍可抓取且只有低燃点样品发光", () => {
  const hot = sceneRun();
  const low = findNamed(hot.root, "c03-low-ignition-sample");
  const red = findNamed(hot.root, "c03-red-phosphorus-sample");
  const water = findNamed(hot.root, "c03-submerged-sample");
  const glow = findNamed(hot.root, "c03-low-reaction-glow");
  assert.ok(low && red && water && glow);
  assert.equal(
    new Set([
      low.userData.sampleForm,
      red.userData.sampleForm,
      water.userData.sampleForm,
    ]).size,
    3,
  );
  assert.equal(glow.visible, true);
  assert.ok(glow.userData.intensity > 0.5);
  assert.equal(red.userData.reacting, false);
  assert.equal(water.userData.reacting, false);

  const cold = sceneRun({ temperature: 40 });
  assert.equal(findNamed(cold.root, "c03-low-reaction-glow").visible, false);

  const lowParked = sceneRun({ lowSite: 0 });
  const parkedLow = findNamed(lowParked.root, "c03-low-ignition-sample");
  assert.equal(parkedLow.visible, true);
  assert.ok(Math.abs(parkedLow.position.x - low.position.x) > 0.45);
  assert.equal(
    findNamed(lowParked.root, "c03-low-reaction-glow").visible,
    false,
  );

  const redParked = sceneRun({ redSite: 0 });
  const parkedRed = findNamed(redParked.root, "c03-red-phosphorus-sample");
  assert.equal(parkedRed.visible, true);
  assert.ok(Math.abs(parkedRed.position.x - red.position.x) > 0.35);

  const waterParked = sceneRun({ waterSite: 0 });
  const parkedWater = findNamed(waterParked.root, "c03-submerged-sample");
  assert.equal(parkedWater.visible, true);
  assert.ok(
    Math.hypot(
      parkedWater.position.x - water.position.x,
      parkedWater.position.y - water.position.y,
    ) > 0.3,
  );
});

test("C03 密闭超压必须点亮独立停机信标并熄灭样品发光", () => {
  const stopped = sceneRun({ temperature: 100, oxygen: 80, seal: 1 }, 1);
  const normal = sceneRun({ temperature: 82, oxygen: 21, seal: 1 }, 0.75);
  const stopBeacon = findNamed(stopped.root, "c03-status-beacon");
  const normalBeacon = findNamed(normal.root, "c03-status-beacon");
  assert.ok(stopBeacon && normalBeacon, "缺少 c03-status-beacon");
  assert.equal(stopped.result.values.safetyStop, 1);
  assert.equal(stopBeacon.userData.teachingState, "safety-stop");
  assert.notEqual(normalBeacon.userData.teachingState, "safety-stop");
  assert.notEqual(
    materialColor(stopBeacon).getHex(),
    materialColor(normalBeacon).getHex(),
  );
  assert.equal(
    findNamed(stopped.root, "c03-low-reaction-glow").visible,
    false,
  );
});

test("C03 气泡与氧流按状态更新实例数量", () => {
  const cold = sceneRun({temperature: 20, oxygen: 0}).root;
  const hot = sceneRun({temperature: 82, oxygen: 21}).root;
  for (const name of ["c03-water-bubbles", "c03-oxygen-flow"]) {
    assert.equal(findNamed(cold, name).count, 0);
    assert.ok(findNamed(hot, name).isInstancedMesh);
    assert.ok(findNamed(hot, name).count > 0);
  }
});
