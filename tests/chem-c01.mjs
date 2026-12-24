import { test } from "node:test";
import assert from "node:assert/strict";
import { c01 } from "../packages/chemistry/src/c01.ts";

const baseParams = (overrides = {}) => ({
  ...Object.fromEntries(
    c01.controls.map((control) => [control.key, control.value]),
  ),
  ...overrides,
});

const firstPinkTime = (params) => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (c01.evaluate(params, mid).values.pink > 0) hi = mid;
    else lo = mid;
  }
  return hi;
};

test("C01 时间零与未罩合反例：初始无色，移开大烧杯后不得变红", () => {
  const initial = c01.evaluate(baseParams(), 0);
  assert.equal(initial.values.pink, 0);
  assert.equal(initial.values.concentration, 0);

  const open = c01.evaluate(baseParams({ covered: 0 }), 1);
  assert.equal(open.values.pink, 0);
  assert.match(open.observation, /移开|逸散|无色/);
});

test("C01 温度与距离：升温严格提前变色，近距离早于远距离", () => {
  const cold = firstPinkTime(baseParams({ temp: 15, distance: 4 }));
  const hot = firstPinkTime(baseParams({ temp: 45, distance: 4 }));
  assert.ok(hot < cold);

  const near = firstPinkTime(baseParams({ temp: 25, distance: 1.5 }));
  const far = firstPinkTime(baseParams({ temp: 25, distance: 7 }));
  assert.ok(near < far);

  const finalHot = c01.evaluate(baseParams({ temp: 45 }), 0.7).values.pink;
  const finalCold = c01.evaluate(baseParams({ temp: 15 }), 0.7).values.pink;
  assert.ok(finalHot > finalCold);
});

test("C01 粒子守恒与逸散：密闭总数不变，未罩合单调减少", () => {
  const closed0 = c01.evaluate(baseParams({ covered: 1 }), 0).values;
  const closed1 = c01.evaluate(baseParams({ covered: 1 }), 1).values;
  assert.equal(closed0.insideParticles, closed0.particleTotal);
  assert.equal(closed1.insideParticles, closed0.particleTotal);

  const open0 = c01.evaluate(baseParams({ covered: 0 }), 0).values;
  const openHalf = c01.evaluate(baseParams({ covered: 0 }), 0.5).values;
  const open1 = c01.evaluate(baseParams({ covered: 0 }), 1).values;
  assert.ok(open0.insideParticles > openHalf.insideParticles);
  assert.ok(openHalf.insideParticles > open1.insideParticles);
  assert.equal(
    open0.insideParticles + open0.escapedParticles,
    open0.particleTotal,
  );
  assert.equal(
    open1.insideParticles + open1.escapedParticles,
    open1.particleTotal,
  );
});

test("C01 加量边界：无氨水不变色，超量触发溢出保护", () => {
  const empty = c01.evaluate(baseParams({ volume: 0 }), 1);
  assert.equal(empty.values.pink, 0);

  const overflow = c01.evaluate(baseParams({ volume: 3 }), 1);
  assert.equal(overflow.values.overflow, 1);
  assert.match(overflow.observation, /溢出|上限/);
  assert.throws(() => c01.evaluate(baseParams(), 1.2), RangeError);
});

test("C01 liquid levels follow volume, not diffusion time", async () => {
  const { Group } = await import("three");
  const { build } = await import("../packages/chemistry/src/c01-scene.ts");
  const root = new Group();
  const update = build(root, () => {});
  update({volume:0}, 0, {progress:0});
  const left = root.getObjectByName("ammonia-fill");
  const right = root.getObjectByName("indicator-fill");
  assert.equal(left.visible, false);
  const level = right.scale.y;
  update({volume:1}, 1, {progress:1});
  assert.equal(left.visible, true);
  assert.equal(right.scale.y, level);
  const half = left.scale.y;
  update({volume:3}, 1, {effectiveVolume:2});
  assert.equal(left.scale.y, 2 * half);
});

test("C01 器材细节、罩体停放位与平台预算完整可辨", async () => {
  const THREE = await import("three");
  const { build } = await import("../packages/chemistry/src/c01-scene.ts");
  const root = new THREE.Group();
  const bindings = [];
  const update = build(root, (object, key) =>
    bindings.push({ name: object.name, key }),
  );
  const defaults = baseParams();
  update(defaults, 0.65, c01.evaluate(defaults, 0.65).values);
  root.updateMatrixWorld(true);

  for (const name of [
    "c01-cover-beaker",
    "c01-cover-shell",
    "c01-cover-rim",
    "c01-cover-spout",
    "c01-cover-park",
    "c01-ammonia-beaker",
    "c01-indicator-beaker",
    "c01-ammonia-wall",
    "c01-indicator-wall",
    "c01-ammonia-spout",
    "c01-indicator-spout",
    "c01-ammonia-meniscus",
    "c01-indicator-meniscus",
    "c01-ammonia-dropper-bottle",
    "c01-bottle-rest",
    "c01-dropper-bulb",
    "c01-dropper-collar",
    "c01-dropper-tube",
  ]) {
    assert.ok(root.getObjectByName(name), `missing ${name}`);
  }

  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.x <= 8.01, `width ${size.x}`);
  assert.ok(size.y <= 4.61, `height ${size.y}`);
  assert.ok(size.z <= 3.61, `depth ${size.z}`);
  assert.ok(box.min.y >= -0.01, `min y ${box.min.y}`);

  const cover = root.getObjectByName("c01-cover-beaker");
  const park = root.getObjectByName("c01-cover-park");
  const closed = cover.position.clone();
  const open = baseParams({ covered: 0 });
  update(open, 0.4, c01.evaluate(open, 0.4).values);
  root.updateMatrixWorld(true);
  assert.ok(cover.position.distanceTo(closed) > 0.8, "罩体移开后位置未变化");
  assert.ok(
    cover.position.distanceTo(park.getWorldPosition(new THREE.Vector3())) < 0.16,
    "罩体移开后未落在独立停放位",
  );

  const openBox = new THREE.Box3().setFromObject(root);
  const openSize = openBox.getSize(new THREE.Vector3());
  assert.ok(openSize.x <= 8.01, `open width ${openSize.x}`);
  assert.ok(openSize.y <= 4.61, `open height ${openSize.y}`);
  assert.ok(openSize.z <= 3.61, `open depth ${openSize.z}`);
});

test("C01 间距轨道、温度量表与全部拖拽绑定保持有效", async () => {
  const THREE = await import("three");
  const { build } = await import("../packages/chemistry/src/c01-scene.ts");
  const root = new THREE.Group();
  const bindings = [];
  const update = build(root, (object, key) =>
    bindings.push({ name: object.name, key }),
  );

  for (const key of ["covered", "volume", "distance", "temp"]) {
    assert.ok(
      bindings.some((binding) => binding.key === key && binding.name),
      `未绑定 ${key}`,
    );
  }
  const bound = (name, key) =>
    assert.ok(
      bindings.some((binding) => binding.name === name && binding.key === key),
      `${name} 未绑定 ${key}`,
    );
  bound("c01-cover-beaker", "covered");
  bound("c01-ammonia-beaker", "volume");
  bound("c01-indicator-beaker", "distance");
  bound("c01-ammonia-dropper-bottle", "volume");
  bound("c01-temp-knob", "temp");

  const track = root.getObjectByName("c01-distance-track");
  const stops = root.getObjectByName("c01-distance-stops");
  const gauge = root.getObjectByName("c01-temp-gauge");
  const tempFill = root.getObjectByName("c01-temp-fill");
  assert.ok(track && gauge && tempFill);
  assert.ok(stops instanceof THREE.InstancedMesh, "间距停靠刻度未合批");
  assert.ok(stops.count >= 12, `distance stops ${stops.count}`);

  const indicator = root.getObjectByName("c01-indicator-beaker");
  const near = baseParams({ distance: 1 });
  update(near, 0.5, c01.evaluate(near, 0.5).values);
  const nearX = indicator.position.x;
  const far = baseParams({ distance: 8 });
  update(far, 0.5, c01.evaluate(far, 0.5).values);
  const farX = indicator.position.x;
  assert.ok(farX - nearX > 0.4, `indicator distance travel ${nearX} -> ${farX}`);

  const cold = baseParams({ temp: 10 });
  update(cold, 0.5, c01.evaluate(cold, 0.5).values);
  const coldFill = tempFill.scale.y;
  const coldKnob = root.getObjectByName("c01-temp-knob").rotation.x;
  const hot = baseParams({ temp: 45 });
  update(hot, 0.5, c01.evaluate(hot, 0.5).values);
  assert.ok(tempFill.scale.y > coldFill + 0.2, "温度量表未随温度增长");
  assert.ok(
    Math.abs(root.getObjectByName("c01-temp-knob").rotation.x - coldKnob) >
      0.4,
    "温度旋钮未随温度转动",
  );
});

test("C01 液面弯月面、变色前沿与粒子逸散提供连续可视反馈", async () => {
  const THREE = await import("three");
  const { build } = await import("../packages/chemistry/src/c01-scene.ts");
  const root = new THREE.Group();
  const update = build(root, () => {});
  const matrix = new THREE.Matrix4();

  const defaultParams = baseParams();
  const defaultValues = c01.evaluate(defaultParams, 0.65).values;
  update(defaultParams, 0.65, defaultValues);
  const fill = root.getObjectByName("indicator-fill");
  const meniscus = root.getObjectByName("c01-indicator-meniscus");
  assert.ok(meniscus);
  assert.ok(
    Math.abs(
      meniscus.position.y -
        (fill.position.y + fill.geometry.boundingBox.max.y * fill.scale.y),
    ) < 0.08 || meniscus.position.y > fill.position.y,
    "弯月面未跟随液面",
  );

  const front = root.getObjectByName("c01-color-front");
  const air = root.getObjectByName("c01-air-particles");
  const escaped = root.getObjectByName("c01-escape-particles");
  assert.ok(front instanceof THREE.InstancedMesh, "缺少合批的变色前沿");
  assert.ok(air instanceof THREE.InstancedMesh, "缺少合批的密闭粒子");
  assert.ok(escaped instanceof THREE.InstancedMesh, "缺少合批的逸散粒子");
  assert.ok(front.count > 0 && front.count < front.instanceMatrix.count);

  const sampleXs = (count) => {
    const xs = [];
    for (let i = 0; i < count; i++) {
      front.getMatrixAt(i, matrix);
      xs.push(matrix.elements[12]);
    }
    return xs;
  };
  const earlyCount = front.count;
  const earlyXs = sampleXs(earlyCount);
  update(defaultParams, 1, c01.evaluate(defaultParams, 1).values);
  assert.ok(front.count > earlyCount, "变色前沿未继续推进");
  const lateXs = sampleXs(front.count);
  assert.ok(
    Math.max(...lateXs) > Math.max(...earlyXs) + 0.15,
    "变色前沿未从氨水一侧向酚酞杯内部推进",
  );

  const coldParams = baseParams({ temp: 10 });
  update(coldParams, 0.4, c01.evaluate(coldParams, 0.4).values);
  air.getMatrixAt(0, matrix);
  const coldX = matrix.elements[12];
  const hotParams = baseParams({ temp: 45 });
  update(hotParams, 0.4, c01.evaluate(hotParams, 0.4).values);
  air.getMatrixAt(0, matrix);
  assert.ok(Math.abs(matrix.elements[12] - coldX) > 0.02, "升温未加快粒子运动");

  const openParams = baseParams({ covered: 0 });
  const openValues = c01.evaluate(openParams, 0.6).values;
  update(openParams, 0.6, openValues);
  assert.ok(escaped.count > 0, "移开大烧杯后没有逸散粒子");
  assert.ok(air.count < air.instanceMatrix.count, "未罩合时密闭粒子未减少");
  update(defaultParams, 0.6, c01.evaluate(defaultParams, 0.6).values);
  assert.equal(escaped.count, 0, "罩合后不应继续显示逸散粒子");
});

test("C01 材质保持低环境反射且不使用折射 transmission", async () => {
  const THREE = await import("three");
  const { build } = await import("../packages/chemistry/src/c01-scene.ts");
  const root = new THREE.Group();
  build(root, () => {});
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of [object.material].flat()) {
      if (material.userData.signal) continue;
      assert.ok(
        (material.envMapIntensity ?? 0) <= 0.5,
        `${object.name || object.type} envMapIntensity`,
      );
      assert.equal(material.transmission ?? 0, 0, `${object.name || object.type}`);
    }
  });
});
