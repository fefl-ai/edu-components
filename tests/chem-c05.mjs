import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { c05 } from "../packages/chemistry/src/c05.ts";
import { build as buildGasPreparation } from "../packages/chemistry/src/c05-scene.ts";

const params = (overrides = {}) => ({
  gas: 0,
  reagent: 0,
  method: 0,
  orientation: 0,
  seal: 1,
  tube: 0.9,
  ...overrides,
});

const evaluate = (overrides = {}, t = 1) => c05.evaluate(params(overrides), t);

test("C05 错误药品组合不产气", () => {
  const result = evaluate({ gas: 0, reagent: 1 });
  assert.equal(result.values.reaction, 0);
  assert.equal(result.values.bubbles, 0);
  assert.equal(result.values.fill, 0);
  assert.match(result.observation, /不产生|不反应|不匹配/);
});

test("C05 二氧化碳不能使用排水法", () => {
  const result = evaluate({ gas: 1, reagent: 1, method: 0 });
  assert.equal(result.values.reaction, 1);
  assert.equal(result.values.validMethod, 0);
  assert.equal(result.values.fill, 0);
  assert.match(result.explanation, /溶于水|排水/);
});

test("C05 氧气使用向下排空气法不得收集", () => {
  const result = evaluate({ gas: 0, reagent: 0, method: 2 });
  assert.equal(result.values.validMethod, 0);
  assert.equal(result.values.fill, 0);
  assert.match(result.explanation, /密度大于空气|向下排空气/);
});

test("C05 氧气排水法随播放进度单调集满", () => {
  const start = evaluate({ gas: 0, reagent: 0, method: 0 }, 0);
  const middle = evaluate({ gas: 0, reagent: 0, method: 0 }, 0.5);
  const end = evaluate({ gas: 0, reagent: 0, method: 0 }, 1);
  assert.equal(start.values.fill, 0);
  assert.ok(middle.values.fill > 0.45 && middle.values.fill < 0.55);
  assert.equal(end.values.fill, 1);
  assert.equal(end.values.success, 1);
  assert.ok(end.values.bubbles > 0);
  assert.match(end.observation, /氧气/);
});

test("C05 二氧化碳向上排空气法可以集满", () => {
  const result = evaluate({
    gas: 1,
    reagent: 1,
    method: 1,
    orientation: 1,
  });
  assert.equal(result.values.reaction, 1);
  assert.equal(result.values.validMethod, 1);
  assert.equal(result.values.fill, 1);
  assert.equal(result.values.success, 1);
  assert.match(result.observation, /二氧化碳/);
});

test("C05 漏气仍产生气泡但无法集气", () => {
  const result = evaluate({ seal: 0 });
  assert.equal(result.values.reaction, 1);
  assert.ok(result.values.bubbles > 0);
  assert.equal(result.values.fill, 0);
  assert.ok(result.values.leak > 0);
  assert.match(result.observation, /漏气|逸出/);
});

test("C05 导管口过浅时气体从瓶口逸出", () => {
  const result = evaluate({ tube: 0.15 });
  assert.equal(result.values.validAssembly, 0);
  assert.equal(result.values.fill, 0);
  assert.match(result.observation, /导管/);
});

test("C05 状态数值有限并限制越界进度", () => {
  const result = evaluate({}, 5);
  assert.equal(result.values.fill, 1);
  for (const value of Object.values(result.values)) {
    assert.ok(Number.isFinite(value));
  }
  assert.ok(c05.controls.some((control) => control.key === "method"));
  assert.ok(c05.controls.find((control) => control.key === "gas").options);
});

test("C05 场景保持在尺寸预算内且提供多点交互", () => {
  const root = new THREE.Group();
  const keys = [];
  const update = buildGasPreparation(root, (_object, key) => keys.push(key));
  update(params(), 0.65, evaluate({}, 0.65).values);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  assert.ok(size.x <= 8.01, `width ${size.x}`);
  assert.ok(size.y <= 4.61, `height ${size.y}`);
  assert.ok(size.z <= 3.61, `depth ${size.z}`);
  assert.ok(box.min.y >= -0.01, `min y ${box.min.y}`);
  assert.ok(Math.abs(center.x) < 0.25, `center x ${center.x}`);
  assert.ok(Math.abs(center.z) < 0.25, `center z ${center.z}`);
  assert.ok(keys.length >= 4, `bindings ${keys.length}`);
  assert.ok(root.getObjectByName("gas-jar"));
  assert.ok(root.getObjectByName("delivery-tube"));
});

test("C05 发生瓶液面、瓶口细节和气泡边界正确", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  const p = params();
  update(p, 0.65, evaluate(p, 0.65).values);
  const flask = root.getObjectByName("conical-flask");
  const meniscus = root.getObjectByName("flask-meniscus");
  const collar = root.getObjectByName("flask-neck-collar");
  assert.ok(flask);
  assert.ok(meniscus);
  assert.ok(collar);
  const surfaceY = meniscus.getWorldPosition(new THREE.Vector3()).y;
  const bubbles = root
    .getObjectsByProperty("name", "flask-bubbles-bubble")
    .filter((object) => object.visible);
  assert.ok(bubbles.length >= 18);
  for (const bubble of bubbles) {
    const y = bubble.getWorldPosition(new THREE.Vector3()).y;
    assert.ok(y > 0.34 && y < surfaceY + 0.02, `bubble y ${y}`);
  }
});

test("C05 排水法导管末端位于水下且集气瓶与发生瓶分离", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  const p = params({ method: 0, orientation: 0 });
  update(p, 0.5, evaluate(p, 0.5).values);
  const jar = root
    .getObjectByName("gas-jar-glass")
    .getWorldPosition(new THREE.Vector3());
  const flask = root
    .getObjectByName("conical-flask")
    .getWorldPosition(new THREE.Vector3());
  const end = tubeEnd(root);
  assert.ok(jar.x - flask.x > 2.5, `jar ${jar.x}, flask ${flask.x}`);
  assert.ok(end.y > 0.8 && end.y < 0.9, `water tube end ${end.y}`);
});

test("C05 排空气法导管深入直立集气瓶底部", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  const p = params({
    gas: 1,
    reagent: 1,
    method: 1,
    orientation: 1,
  });
  update(p, 0.6, evaluate(p, 0.6).values);
  const end = tubeEnd(root);
  assert.ok(end.y > 0.45 && end.y < 0.98, `air tube end ${end.y}`);
  assert.equal(root.getObjectByName("jar-collected-water").visible, false);
  assert.ok(root.getObjectByName("collected-gas-volume").visible);
});

test("C05 漏气时接口与逸散气泡具有可见反馈", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  const p = params({ seal: 0 });
  update(p, 0.55, evaluate(p, 0.55).values);
  const joint = root.getObjectByName("stopper-joint-band");
  assert.equal(joint.material.transparent, true);
  const visiblePuffs = root
    .getObjectsByProperty("name", "leak-puffs-bubble")
    .filter((object) => object.visible);
  assert.ok(visiblePuffs.length >= 6);
});

test("C05 排水法浅管口留在瓶外且气泡不进入集气瓶", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  const p = params({ method: 0, orientation: 0, tube: 0.15 });
  update(p, 0.65, evaluate(p, 0.65).values);
  const jar = root
    .getObjectByName("gas-jar-glass")
    .getWorldPosition(new THREE.Vector3());
  const mouth = root.getObjectByName("tube-mouth-ring");
  assert.ok(mouth);
  const mouthPosition = mouth.getWorldPosition(new THREE.Vector3());
  assert.ok(mouthPosition.x - jar.x > 0.55, `mouth x ${mouthPosition.x}`);
  const mouthBubbles = root
    .getObjectsByProperty("name", "tube-mouth-bubbles-bubble")
    .filter((object) => object.visible);
  const jarBubbles = root
    .getObjectsByProperty("name", "jar-bubbles-bubble")
    .filter((object) => object.visible);
  assert.ok(mouthBubbles.length >= 8);
  assert.equal(jarBubbles.length, 0);
});

test("C05 排水法拖深导管时管口明显上移并进入集气瓶", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  const setTube = (tube) => {
    const p = params({ method: 0, orientation: 0, tube });
    update(p, 0.65, evaluate(p, 0.65).values);
  };
  setTube(0.15);
  const shallow = root
    .getObjectByName("tube-mouth-ring")
    .getWorldPosition(new THREE.Vector3());
  setTube(0.95);
  const deep = root
    .getObjectByName("tube-mouth-ring")
    .getWorldPosition(new THREE.Vector3());
  const jar = root
    .getObjectByName("gas-jar-glass")
    .getWorldPosition(new THREE.Vector3());
  assert.ok(deep.y - shallow.y > 0.08, `${shallow.y} -> ${deep.y}`);
  assert.ok(shallow.x - deep.x > 0.35, `${shallow.x} -> ${deep.x}`);
  assert.ok(deep.x < jar.x + 0.35 && deep.y < 0.95);
  assert.ok(root.getObjectByName("delivery-tube-core"));
});

test("C05 排空气法完全无水且拖深导管下探到瓶底", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  const setTube = (tube) => {
    const p = params({
      gas: 1,
      reagent: 1,
      method: 1,
      orientation: 1,
      tube,
    });
    update(p, 0.65, evaluate(p, 0.65).values);
  };
  setTube(0.2);
  const shallow = root
    .getObjectByName("tube-mouth-ring")
    .getWorldPosition(new THREE.Vector3());
  assert.equal(root.getObjectByName("trough-water").visible, false);
  assert.equal(root.getObjectByName("jar-collected-water").visible, false);
  setTube(0.95);
  const deep = root
    .getObjectByName("tube-mouth-ring")
    .getWorldPosition(new THREE.Vector3());
  assert.ok(shallow.y - deep.y > 0.6, `${shallow.y} -> ${deep.y}`);
  assert.ok(deep.y > 0.4 && deep.y < 0.72, `deep ${deep.y}`);
  assert.ok(Math.abs(deep.x - 1.23) < 0.08, `deep x ${deep.x}`);
});

test("C05 管口环严格跟随导管几何末端", () => {
  const root = new THREE.Group();
  updateTubeCase(root, 0.9);
  const mouth = root
    .getObjectByName("tube-mouth-ring")
    .getWorldPosition(new THREE.Vector3());
  const end = tubeEnd(root);
  assert.ok(mouth.distanceTo(end) < 0.03, mouth.distanceTo(end));
});

function updateTubeCase(root, tube) {
  const update = buildGasPreparation(root, () => {});
  const p = params({ method: 0, orientation: 0, tube });
  update(p, 0.65, evaluate(p, 0.65).values);
}

function tubeEnd(root) {
  const geometry = root.getObjectByName("delivery-tube").geometry;
  const position = geometry.attributes.position;
  const ring = 15;
  const end = new THREE.Vector3();
  for (let index = position.count - ring; index < position.count; index++) {
    end.add(new THREE.Vector3().fromBufferAttribute(position, index));
  }
  return end.multiplyScalar(1 / ring);
}

test("C05 导管绕过集气瓶壁，浅管在瓶口外，漏气时瓶内无气泡", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  for (const overrides of [{}, { seal: 0 }, { tube: 0.1 }]) {
    const p = params(overrides);
    update(p, 0.65, evaluate(p, 0.65).values);
    const points = root
      .getObjectByName("delivery-tube")
      .geometry.parameters.path.getPoints(250);
    const bottom = 1.47 - 1.35 / 2;
    for (const point of points) {
      if (point.y < bottom || point.y > 2.21) continue;
      const radius = Math.hypot(point.x - 1.23, point.z - 0.08);
      assert.ok(radius < 0.34 || radius > 0.49, "导管穿过集气瓶壁");
    }
    if (overrides.tube) assert.ok(tubeEnd(root).y < bottom);
    const collecting = root
      .getObjectsByProperty("name", "jar-bubbles-bubble")
      .some((o) => o.visible);
    assert.equal(collecting, !Object.keys(overrides).length);
  }
});

test("C05 排水法在伸入深度临界值内外，管口位置和集气读数一致", () => {
  const root = new THREE.Group();
  const update = buildGasPreparation(root, () => {});
  for (const tube of [0.55, 0.6, 0.65, 0.8, 0.95]) {
    const p = params({ tube });
    const { values } = evaluate(p, 0.65);
    update(p, 0.65, values);
    const end = tubeEnd(root);
    const rim = root
      .getObjectByName("gas-jar-mouth")
      .getWorldPosition(new THREE.Vector3());
    assert.equal(end.y > rim.y, values.fill > 0, "tube=" + tube);
  }
});
