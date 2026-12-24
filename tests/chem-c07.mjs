import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { c07 } from "../packages/chemistry/src/c07.ts";
import { build } from "../packages/chemistry/src/c07-scene.ts";

const baseParams = (overrides = {}) => ({
  ...Object.fromEntries(
    c07.controls.map((control) => [control.key, control.value]),
  ),
  ...overrides,
});

test("C07 初始碱性与等量中和：初始粉红，40 滴时恰好中和且无色", () => {
  const additions = c07.controls.find((control) => control.key === "drops");
  assert.equal(additions?.label, "计划加入次数");
  assert.equal(additions?.unit, "次");
  const demoStart = c07.evaluate(baseParams(), 0);
  const demoEnd = c07.evaluate(baseParams(), 1);
  assert.equal(demoStart.values.effectiveDrops, 0);
  assert.ok(demoStart.values.pink > 0.9);
  assert.ok(demoEnd.values.effectiveDrops >= 40);
  assert.equal(demoEnd.values.pink, 0);

  const initial = c07.evaluate(baseParams({ drops: 0 }), 1);
  assert.ok(initial.values.pink > 0.9);
  assert.equal(initial.values.state, 1);
  assert.match(initial.observation, /碱过量|玫瑰红/);

  const neutral = c07.evaluate(baseParams({ drops: 40 }), 1);
  assert.equal(neutral.values.state, 0);
  assert.equal(neutral.values.neutral, 1);
  assert.ok(Math.abs(neutral.values.pH - 7) < 1e-9);
  assert.equal(neutral.values.pink, 0);
  assert.match(neutral.observation, /恰好中和|无色/);
  assert.match(neutral.explanation, /40 mL/);
  assert.match(neutral.explanation, /pH/);
});

test("C07 无色不等于中性：酸过量保持无色但状态必须改变", () => {
  const acidic = c07.evaluate(baseParams({ drops: 48 }), 1);
  assert.equal(acidic.values.state, -1);
  assert.equal(acidic.values.acidExcess, 1);
  assert.ok(acidic.values.excessAcidMmol > 0);
  assert.equal(acidic.values.excessBaseMmol, 0);
  assert.ok(acidic.values.pH < 7);
  assert.equal(acidic.values.pink, 0);
  assert.match(acidic.observation, /酸过量|无色/);
});

test("C07 少一滴与跳入大量酸：少一滴仍浅红，大量酸不出现负剩余碱", () => {
  const oneLess = c07.evaluate(baseParams({ drops: 39 }), 1);
  assert.equal(oneLess.values.state, 1);
  assert.ok(oneLess.values.pink > 0 && oneLess.values.pink < 1);

  const jump = c07.evaluate(baseParams({ drops: 80 }), 1);
  assert.equal(jump.values.state, -1);
  assert.equal(jump.values.excessBaseMmol, 0);
  assert.ok(jump.values.excessAcidMmol > 0);
  assert.equal(jump.values.pink, 0);
});

test("C07 滴管位置、容量上限与搅拌边界", () => {
  const away = c07.evaluate(baseParams({ dropper: 0, drops: 40 }), 1);
  assert.equal(away.values.effectiveDrops, 0);
  assert.equal(away.values.nAcidMmol, 0);
  assert.equal(away.values.state, 1);
  assert.match(away.observation, /滴管|未加入/);

  const overflow = c07.evaluate(baseParams({ baseVolume: 60, drops: 80 }), 1);
  assert.equal(overflow.values.overflow, 1);
  assert.equal(overflow.values.totalVolumeMl, 120);
  assert.ok(overflow.values.effectiveDrops < 80);
  assert.match(overflow.observation, /容量|阻止/);

  const still = c07.evaluate(baseParams({ drops: 20, mixed: 0 }), 0.7);
  const mixed = c07.evaluate(baseParams({ drops: 20, mixed: 1 }), 0.7);
  assert.equal(still.values.mixed, 0);
  assert.equal(mixed.values.mixed, 1);
  assert.equal(still.values.pH, mixed.values.pH);
  assert.equal(still.values.nAcidMmol, mixed.values.nAcidMmol);
  assert.equal(still.values.pink, mixed.values.pink);
  assert.throws(() => c07.evaluate(baseParams(), -0.1), RangeError);
});

const mountScene = () => {
  const root = new T.Group();
  const bindings = [];
  const update = build(root, (object, key) =>
    bindings.push({ object, key }),
  );
  const apply = (patch = {}, t = 1) => {
    const params = { ...baseParams(), ...patch };
    update(params, t, c07.evaluate(params, t).values);
    root.updateMatrixWorld(true);
    return { root, bindings, params, result: c07.evaluate(params, t) };
  };
  return { root, bindings, apply };
};

test("C07 场景反例：滴管移到一旁时必须真正离开杯口并保留全部拖拽绑定", () => {
  const { root, bindings, apply } = mountScene();
  const beaker = root.getObjectByName("c07-beaker-wall");
  const tip = root.getObjectByName("c07-dropper-tip");
  assert.ok(beaker instanceof T.Mesh);
  assert.ok(tip instanceof T.Object3D);
  assert.ok(root.getObjectByName("c07-beaker-spout"));
  assert.ok(root.getObjectByName("c07-dropper-dock"));

  apply({ dropper: 1 });
  const on = tip.getWorldPosition(new T.Vector3());
  const center = beaker.getWorldPosition(new T.Vector3());
  assert.ok(Math.hypot(on.x - center.x, on.z - center.z) < 0.22);

  apply({ dropper: 0 });
  const away = tip.getWorldPosition(new T.Vector3());
  assert.ok(Math.hypot(away.x - center.x, away.z - center.z) > 0.84);

  const boundKeys = bindings.map(({ key }) => key);
  for (const key of [
    "dropper",
    "drops",
    "baseVolume",
    "mixed",
    "acidConc",
    "baseConc",
  ]) {
    assert.ok(boundKeys.includes(key), `缺少 ${key} 拖拽绑定`);
  }
});

test("C07 教学状态反例：中性和酸过量都无色，但装置状态灯必须区分两者", () => {
  const { root, apply } = mountScene();
  const liquid = root.getObjectByName("c07-liquid");
  const basePip = root.getObjectByName("c07-state-base");
  const neutralPip = root.getObjectByName("c07-state-neutral");
  const acidPip = root.getObjectByName("c07-state-acid");
  assert.ok(liquid instanceof T.Mesh);
  assert.ok(basePip instanceof T.Mesh);
  assert.ok(neutralPip instanceof T.Mesh);
  assert.ok(acidPip instanceof T.Mesh);

  apply({ drops: 40 });
  const neutralColor = liquid.material.color.getHex();
  const neutralOpacity = liquid.material.opacity;
  assert.ok(
    neutralPip.material.emissiveIntensity >
      Math.max(
        basePip.material.emissiveIntensity,
        acidPip.material.emissiveIntensity,
      ),
  );

  apply({ drops: 48 });
  assert.equal(liquid.material.color.getHex(), neutralColor);
  assert.equal(liquid.material.opacity, neutralOpacity);
  assert.ok(
    acidPip.material.emissiveIntensity >
      Math.max(
        basePip.material.emissiveIntensity,
        neutralPip.material.emissiveIntensity,
      ),
  );
});

test("C07 搅拌反例：未搅拌有局部羽流，搅拌后羽流消失且纹流加速", () => {
  const { root, apply } = mountScene();
  const plume = root.getObjectByName("c07-unmixed-plume");
  const swirl = root.getObjectByName("c07-swirl-0");
  assert.ok(plume instanceof T.Object3D);
  assert.ok(swirl instanceof T.Object3D);

  apply({ drops: 29, mixed: 0 }, 0.3);
  assert.equal(plume.visible, true);
  const stillA = swirl.rotation.z;
  apply({ drops: 29, mixed: 0 }, 0.45);
  const stillDelta = Math.abs(swirl.rotation.z - stillA);

  apply({ drops: 29, mixed: 1 }, 0.3);
  assert.equal(plume.visible, false);
  const mixedA = swirl.rotation.z;
  apply({ drops: 29, mixed: 1 }, 0.45);
  const mixedDelta = Math.abs(swirl.rotation.z - mixedA);
  assert.ok(mixedDelta > stillDelta * 2.5);
});

test("C07 滴加状态反例：开始只悬一滴待滴液，过程中下落，结束隐藏", () => {
  const { root, apply } = mountScene();
  apply({ drops: 44, dropper: 1 }, 0);
  assert.equal(root.getObjectByName("c07-dropper-pendant").visible, true);
  assert.equal(root.getObjectByName("c07-droplet-0").visible, false);

  apply({ drops: 44, dropper: 1 }, 0.4);
  assert.equal(root.getObjectByName("c07-droplet-0").visible, true);

  apply({ drops: 44, dropper: 1 }, 1);
  assert.equal(root.getObjectByName("c07-dropper-pendant").visible, false);
  assert.equal(root.getObjectByName("c07-droplet-0").visible, false);
});
