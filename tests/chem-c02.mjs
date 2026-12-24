import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { c02 } from "../packages/chemistry/src/c02.ts";
import { build } from "../packages/chemistry/src/c02-scene.ts";

const baseParams = (overrides = {}) => ({
  ...Object.fromEntries(
    c02.controls.map((control) => [control.key, control.value]),
  ),
  ...overrides,
});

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

const sceneRun = (overrides = {}, t = 0.65) => {
  const params = baseParams(overrides);
  const root = new THREE.Group();
  const bound = [];
  const update = build(root, (object, key) => {
    bound.push({ object, key });
  });
  const result = c02.evaluate(params, t);
  update(params, t, result.values);
  root.updateMatrixWorld(true);
  return { root, bound, update, params, result };
};

test("C02 前置条件与纯水反例：断电、断线或无电解液时均不产气", () => {
  const off = c02.evaluate(baseParams({ powered: 0 }), 1);
  assert.equal(off.values.volumeH2Ml, 0);
  assert.equal(off.values.volumeO2Ml, 0);

  const unplugged = c02.evaluate(baseParams({ connected: 0 }), 1);
  assert.equal(unplugged.values.volumeH2Ml, 0);

  const pure = c02.evaluate(baseParams({ electrolyte: 0, voltage: 12 }), 1);
  assert.equal(pure.values.currentA, 0);
  assert.equal(pure.values.volumeH2Ml, 0);
  assert.match(pure.observation, /纯水|导电/);
});

test("C02 体积比、泄漏、极性与压力边界", () => {
  const normal = c02.evaluate(
    baseParams({ voltage: 8, time: 30, leak: 0, polarity: 0 }),
    1,
  );
  assert.ok(normal.values.volumeH2Ml > 0);
  assert.ok(Math.abs(normal.values.ratioH2O2 - 2) < 1e-9);
  assert.ok(Math.abs(normal.values.generationRatio - 2) < 1e-9);

  const reversed = c02.evaluate(
    baseParams({ voltage: 8, time: 30, leak: 0, polarity: 1 }),
    1,
  );
  assert.ok(Math.abs(reversed.values.ratioH2O2 - 2) < 1e-9);
  assert.ok(
    Math.abs(reversed.values.leftVolumeMl - normal.values.volumeO2Ml) < 1e-6,
  );

  const leak = c02.evaluate(baseParams({ voltage: 8, time: 30, leak: 1 }), 1);
  assert.ok(leak.values.volumeO2Ml < normal.values.volumeO2Ml);
  assert.notEqual(leak.values.ratioH2O2, 2);
  assert.ok(Math.abs(leak.values.generationRatio - 2) < 1e-9);

  const capped = c02.evaluate(
    baseParams({ voltage: 12, time: 120, leak: 0 }),
    1,
  );
  assert.equal(capped.values.pressureSafe, 0);
  assert.ok(capped.values.volumeH2Ml <= capped.values.capacityMl);
  assert.ok(capped.values.volumeO2Ml <= capped.values.capacityMl);
  assert.match(capped.explanation, /压力|停止/);

  assert.throws(() => c02.evaluate(baseParams({ time: -1 }), 1), RangeError);
});

test("C02 停止后两管同步封顶，水的消耗量按氢气物质的量计算", () => {
  const params = baseParams({ voltage: 12, time: 120 });
  const a = c02.evaluate(params, 0.9).values,
    b = c02.evaluate(params, 1).values;
  assert.equal(a.chargeC, b.chargeC);
  assert.equal(b.volumeH2Ml, 2 * b.volumeO2Ml);
  assert.ok(Math.abs(b.waterConsumedMg - b.nH2 * 18015) < 1e-9);
  assert.doesNotMatch(c02.evaluate(params, 0).observation, /0\.00:1/);
});

test("C02 场景落在 8×4.6×3.6 平台内并绑定全部拖拽控件", () => {
  const { root, bound } = sceneRun();
  const size = new THREE.Box3()
    .setFromObject(root)
    .getSize(new THREE.Vector3());
  assert.ok(size.x <= 8, `x=${size.x}`);
  assert.ok(size.y <= 4.6, `y=${size.y}`);
  assert.ok(size.z <= 3.6, `z=${size.z}`);
  for (const key of c02.controls.map((control) => control.key)) {
    assert.ok(
      bound.some((entry) => entry.key === key),
      `缺少 ${key} 绑定`,
    );
  }
});

test("C02 纯水反例、导线与电压必须在模型上同步反馈", () => {
  const conductive = sceneRun({ electrolyte: 1 });
  const pure = sceneRun({ electrolyte: 0 });
  const conductiveIons = findNamed(conductive.root, "c02-ion-stream");
  const pureIons = findNamed(pure.root, "c02-ion-stream");
  assert.ok(conductiveIons && pureIons, "缺少 c02-ion-stream");
  assert.equal(conductiveIons.visible, true);
  assert.equal(pureIons.visible, false);
  assert.equal(pureIons.userData.conductive, false);

  const onLed = findNamed(conductive.root, "c02-power-led");
  const pureLed = findNamed(pure.root, "c02-power-led");
  assert.ok(onLed && pureLed, "缺少 c02-power-led");
  assert.notEqual(
    materialColor(onLed).getHex(),
    materialColor(pureLed).getHex(),
  );

  const unplugged = sceneRun({ connected: 0 });
  const wires = findNamed(unplugged.root, "c02-connect-wires");
  assert.ok(wires, "缺少 c02-connect-wires");
  assert.equal(wires.visible, false);

  const low = findNamed(sceneRun({ voltage: 0 }).root, "c02-voltage-needle");
  const high = findNamed(sceneRun({ voltage: 12 }).root, "c02-voltage-needle");
  assert.ok(low && high, "缺少 c02-voltage-needle");
  assert.ok(Math.abs(high.rotation.z - low.rotation.z) > 0.5);
});

test("C02 气体配色随极性互换，泄漏与超压有独立教学状态", () => {
  const normal = sceneRun({ polarity: 0, leak: 0 });
  const left = findNamed(normal.root, "c02-gas-left");
  const right = findNamed(normal.root, "c02-gas-right");
  assert.ok(left && right, "缺少 C02 气体柱");
  assert.equal(left.userData.species, "H2");
  assert.equal(right.userData.species, "O2");
  const leftColor = materialColor(left).getHex();
  const rightColor = materialColor(right).getHex();
  assert.notEqual(leftColor, rightColor);

  const reversed = sceneRun({ polarity: 1, leak: 0 });
  assert.equal(
    materialColor(findNamed(reversed.root, "c02-gas-left")).getHex(),
    rightColor,
  );
  assert.equal(
    materialColor(findNamed(reversed.root, "c02-gas-right")).getHex(),
    leftColor,
  );
  assert.equal(
    findNamed(reversed.root, "c02-gas-left").userData.species,
    "O2",
  );

  const normalValve = findNamed(normal.root, "c02-leak-valve");
  const normalPlume = findNamed(normal.root, "c02-leak-plume");
  assert.ok(normalValve && normalPlume, "缺少 C02 泄漏阀与泄漏流");
  assert.equal(normalValve.userData.open, false);
  assert.equal(normalPlume.visible, false);

  const leak = sceneRun({ polarity: 0, leak: 1 });
  const leakValve = findNamed(leak.root, "c02-leak-valve");
  const leakPlume = findNamed(leak.root, "c02-leak-plume");
  assert.equal(leakValve.userData.open, true);
  assert.equal(leakPlume.visible, true);
  assert.ok(leakValve.position.x > 0.8);

  const reversedLeak = sceneRun({ polarity: 1, leak: 1 });
  assert.ok(
    findNamed(reversedLeak.root, "c02-leak-valve").position.x < -0.8,
  );

  const over = sceneRun({ voltage: 12, time: 120, leak: 0 }, 1);
  const alarm = findNamed(over.root, "c02-safety-alarm");
  assert.ok(alarm, "缺少 c02-safety-alarm");
  assert.equal(over.result.values.pressureSafe, 0);
  assert.equal(alarm.visible, true);
  assert.equal(alarm.userData.active, true);
  assert.equal(
    findNamed(normal.root, "c02-safety-alarm").visible,
    false,
  );
});

test("C02 每支管的十条刻度只需一组实例", () => {
  const {root} = sceneRun();
  for (const side of ["left", "right"]) {
    const ticks = findNamed(root, "c02-ticks-" + side);
    assert.ok(ticks?.isInstancedMesh);
    assert.equal(ticks.count, 10);
  }
});
