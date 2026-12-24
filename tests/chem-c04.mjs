import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { c04 } from "../packages/chemistry/src/c04.ts";
import { build as buildMassConservation } from "../packages/chemistry/src/c04-scene.ts";

const params = (overrides = {}) => ({
  seal: 0,
  reactantMass: 15,
  tare: 0,
  onPan: 0,
  ...overrides,
});

const evaluate = (overrides = {}, t = 1) => c04.evaluate(params(overrides), t);

test("C04 完整密闭系统反应前后总质量相等", () => {
  const result = evaluate({ seal: 0 }, 1);
  assert.ok(Math.abs(result.values.mAfter - result.values.mBefore) < 1e-9);
  assert.ok(Math.abs(result.values.massDelta) < 1e-9);
  assert.ok(result.values.balanceResidual < 1e-9);
  assert.equal(result.values.gasEscaped, 0);
  assert.ok(result.values.gasRetained > 0);
  assert.ok(Math.abs(result.values.display - result.values.mBefore) < 1e-9);
  assert.ok(Math.abs(result.values.needle) < 1e-9);
  assert.match(result.observation, /相等|不变|回到/);
});

test("C04 敞口产气后气体逸出且示数下降", () => {
  const result = evaluate({ seal: 1 }, 1);
  assert.ok(result.values.gasEscaped > 0);
  assert.ok(result.values.mAfter < result.values.mBefore);
  assert.ok(
    Math.abs(result.values.massDelta + result.values.gasEscaped) < 1e-9,
  );
  assert.equal(result.values.gasRetained, 0);
  assert.ok(result.values.display < result.values.mBefore);
  assert.match(result.explanation, /逸出|敞口/);
});

test("C04 密闭泄漏只损失部分气体", () => {
  const sealed = evaluate({ seal: 0 }, 1);
  const leaking = evaluate({ seal: 2 }, 1);
  const open = evaluate({ seal: 1 }, 1);
  assert.ok(leaking.values.gasEscaped > 0);
  assert.ok(leaking.values.gasEscaped < open.values.gasEscaped);
  assert.ok(leaking.values.mAfter > open.values.mAfter);
  assert.ok(leaking.values.mAfter < sealed.values.mAfter);
  assert.match(leaking.observation, /泄漏|逸出/);
});

test("C04 敞口与泄漏必须形成明确的读数变化和教学读数文案", () => {
  const sealed = evaluate({ seal: 0 }, 1);
  const leaking = evaluate({ seal: 2 }, 1);
  const open = evaluate({ seal: 1 }, 1);
  assert.ok(Math.abs(sealed.values.readingChange) < 1e-9);
  assert.ok(open.values.readingBefore > open.values.readingAfter);
  assert.ok(
    Math.abs(open.values.readingChange + open.values.gasEscaped) < 1e-9,
  );
  assert.ok(
    Math.abs(leaking.values.readingChange + leaking.values.gasEscaped) < 1e-9,
  );
  assert.ok(
    leaking.values.needle < 0 && open.values.needle < leaking.values.needle,
  );
  assert.match(open.observation, /反应后示数\s*28\.4\s*g|减少\s*3\.60\s*g/);
  assert.match(leaking.observation, /反应后示数\s*30\.4\s*g|减少\s*1\.62\s*g/);
  assert.match(sealed.observation, /32\.0\s*g|差值\s*0\.0/);
});

test("C04 容器未放上托盘时不得把装置质量计入读数", () => {
  const result = evaluate({ onPan: 1, tare: 0 }, 0.8);
  assert.ok(result.values.mBefore > 0);
  assert.equal(result.values.display, 0);
  assert.match(result.observation, /未.*托盘|不计入/);
});

test("C04 反应从 0 到 1 物料质量始终非负且数值有限", () => {
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const result = evaluate({}, t);
    for (const value of Object.values(result.values)) {
      assert.ok(Number.isFinite(value), `non-finite at t=${t}`);
    }
    assert.ok(result.values.gasGenerated >= 0);
    assert.ok(result.values.residueMass >= 0);
    assert.ok(result.values.gasRetained >= 0);
    assert.ok(result.values.mAfter >= 0);
    assert.ok(result.values.balanceResidual < 1e-9);
  }
});

test("C04 超量程输入触发保护且指针限位", () => {
  const result = evaluate({ reactantMass: 60, onPan: 0 }, 1);
  assert.ok(result.values.mAfter > 50);
  assert.equal(result.values.overload, 1);
  assert.ok(result.values.needle >= -1 && result.values.needle <= 1);
  assert.match(result.observation, /量程|超载|限位/);
});

test("C04 密闭高压自动停机且压力不超过上限", () => {
  const result = evaluate({ seal: 0, reactantMass: 60 }, 1);
  assert.equal(result.values.pressureLimited, 1);
  assert.ok(result.values.effectiveProgress < 1);
  assert.ok(result.values.pressureKpa <= 220.0001);
  assert.ok(result.values.pressureKpa > 219.9);
  assert.ok(Math.abs(result.values.mAfter - result.values.mBefore) < 1e-9);
  assert.match(result.observation, /压力|安全|停止/);
});

test("C04 非法负质量被夹取且不产生负物料", () => {
  const result = evaluate({ reactantMass: -20, tare: -3, onPan: -5 }, 2);
  assert.ok(result.values.reactantMass >= 5);
  assert.ok(result.values.residueMass >= 0);
  assert.ok(result.values.mAfter >= 0);
  assert.ok(result.values.tare >= 0);
  assert.equal(result.values.effectiveProgress, 1);
});

test("C04 场景尺寸、命名与多点绑定满足交互预算", () => {
  const root = new THREE.Group();
  const bindings = [];
  const update = buildMassConservation(root, (_object, key) =>
    bindings.push(key),
  );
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
  assert.ok(bindings.length >= 4, `bindings ${bindings.length}`);
  assert.ok(root.getObjectByName("mass-flask"));
  assert.ok(root.getObjectByName("mass-guard-glass"));
  assert.ok(root.getObjectByName("mass-balance-pointer"));
  assert.ok(root.getObjectByName("mass-weights"));
});

test("C04 敞口和泄漏时托盘、横梁、指针必须同向放大倾斜", () => {
  const root = new THREE.Group();
  const update = buildMassConservation(root, () => {});
  const beam = root.getObjectByName("mass-beam");
  const leftPan = root.getObjectByName("mass-pan-left");
  const rightPan = root.getObjectByName("mass-pan-right");
  const pointer = root.getObjectByName("mass-balance-pointer");
  assert.ok(beam && leftPan && rightPan && pointer);

  update(params({ seal: 0 }), 1, evaluate({ seal: 0 }, 1).values);
  const sealedBeam = beam.rotation.z;
  const sealedDelta = leftPan.position.y - rightPan.position.y;

  update(params({ seal: 1 }), 1, evaluate({ seal: 1 }, 1).values);
  const openBeam = beam.rotation.z;
  const openDelta = leftPan.position.y - rightPan.position.y;
  const openPointer = pointer.rotation.z;
  assert.ok(openDelta > 0.025, `open pan delta ${openDelta}`);
  assert.ok(openBeam < -0.005, `open beam ${openBeam}`);
  assert.ok(openPointer < -0.04, `open pointer ${openPointer}`);
  assert.ok(Math.abs(openBeam) > Math.abs(sealedBeam));
  assert.ok(openDelta > sealedDelta);

  update(params({ seal: 2 }), 1, evaluate({ seal: 2 }, 1).values);
  const leakDelta = leftPan.position.y - rightPan.position.y;
  const leakBeam = beam.rotation.z;
  assert.ok(leakDelta > sealedDelta && leakDelta < openDelta);
  assert.ok(
    Math.abs(leakBeam) > Math.abs(sealedBeam) &&
      Math.abs(leakBeam) < Math.abs(openBeam),
  );
});

test("C04 气球连接、瓶塞与天平挂架具备可辨识结构且开口可复位", () => {
  const root = new THREE.Group();
  const update = buildMassConservation(root, () => {});
  for (const name of [
    "mass-balloon-tie",
    "mass-stopper-neck",
    "mass-beam-center-pivot",
    "mass-hanger-left",
    "mass-hanger-right",
    "mass-weight-large-shoulder-ring",
  ]) {
    assert.ok(root.getObjectByName(name), `missing ${name}`);
  }
  update(params({ seal: 1 }), 1, evaluate({ seal: 1 }, 1).values);
  const stopper = root.getObjectByName("mass-stopper");
  const balloon = root.getObjectByName("mass-balloon");
  assert.ok(stopper && stopper.position.x > 0.2);
  assert.equal(balloon?.parent?.visible, false);
  update(params({ seal: 0 }), 1, evaluate({ seal: 0 }, 1).values);
  assert.ok(Math.abs(stopper.position.x) < 0.05);
  assert.equal(balloon?.parent?.visible, true);
});

test("C04 烧瓶离盘后落在独立支撑上且避开托盘与防风罩", () => {
  const root = new THREE.Group();
  const update = buildMassConservation(root, () => {});
  update(params({ onPan: 1 }), 0.4, evaluate({ onPan: 1 }, 0.4).values);
  root.updateMatrixWorld(true);

  const flask = root.getObjectByName("mass-flask");
  const pan = root.getObjectByName("mass-pan-left");
  const flaskBody = root.getObjectByName("mass-flask-body");
  const restPad = root.getObjectByName("mass-flask-rest-pad");
  const restRing = root.getObjectByName("mass-flask-rest-ring");
  assert.ok(flask && pan && flaskBody && restPad && restRing);

  const fp = flask.getWorldPosition(new THREE.Vector3());
  const pp = pan.getWorldPosition(new THREE.Vector3());
  const horizontal = Math.hypot(fp.x - pp.x, fp.z - pp.z);
  assert.ok(horizontal > 1.28, `too close to pan: ${horizontal}`);
  assert.ok(fp.x <= -3.18, `off-pan x ${fp.x}`);
  assert.ok(fp.z >= 0.82, `off-pan z ${fp.z}`);
  assert.ok(fp.y >= 0.46 && fp.y <= 0.49, `rest y ${fp.y}`);

  const flaskBox = new THREE.Box3().setFromObject(flaskBody);
  const padBox = new THREE.Box3().setFromObject(restPad);
  assert.ok(flaskBox.min.x >= -3.79, `flask clips shield: ${flaskBox.min.x}`);
  assert.ok(
    flaskBox.max.z <= 1.48,
    `flask clips front glass: ${flaskBox.max.z}`,
  );
  assert.ok(
    flaskBox.min.y >= padBox.max.y - 0.015,
    "flask penetrates rest pad",
  );
});

test("C04 气球充气只拉伸囊体且连接颈圈保持固定", () => {
  const root = new THREE.Group();
  const update = buildMassConservation(root, () => {});
  const balloon = root.getObjectByName("mass-balloon");
  const group = root.getObjectByName("mass-balloon-group");
  const tie = root.getObjectByName("mass-balloon-tie");
  const neck = root.getObjectByName("mass-stopper-neck");
  assert.ok(balloon && group && tie && neck);

  update(params({ seal: 0 }), 0, evaluate({ seal: 0 }, 0).values);
  const startY = balloon.scale.y;
  const startX = balloon.scale.x;
  const startTilt = group.rotation.z;
  update(params({ seal: 0 }), 0.5, evaluate({ seal: 0 }, 0.5).values);
  const middleY = balloon.scale.y;
  update(params({ seal: 0 }), 1, evaluate({ seal: 0 }, 1).values);
  const endY = balloon.scale.y;
  const endX = balloon.scale.x;

  assert.ok(startY < middleY && middleY < endY, `${startY},${middleY},${endY}`);
  assert.ok(endX > startX + 0.12, `balloon width ${startX} -> ${endX}`);
  assert.ok(endY - startY < 0.6, "inflation should stay elastic and bounded");
  assert.ok(
    Math.abs(group.scale.x - 1) < 1e-6 && Math.abs(group.scale.y - 1) < 1e-6,
  );
  assert.ok(
    Math.abs(tie.scale.x - 1) < 1e-6 && Math.abs(neck.scale.y - 1) < 1e-6,
  );
  assert.ok(
    Math.abs(group.rotation.z - startTilt) > 0.03,
    "balloon should straighten while inflating",
  );
});

test("C04 双托盘具备接触座、接触环与铆钉接触细节", () => {
  const root = new THREE.Group();
  buildMassConservation(root, () => {});
  for (const name of [
    "mass-pan-left-contact-pad",
    "mass-pan-left-contact-ring",
    "mass-pan-right-contact-pad",
    "mass-pan-left-rivet-0",
    "mass-pan-right-rivet-0",
  ]) {
    assert.ok(root.getObjectByName(name), `missing ${name}`);
  }
});

test("C04 去皮影响示数，密闭反应后指针保持原偏角", () => {
  const r = evaluate({ tare: 2 }, 0.65);
  assert.notEqual(r.values.needle, 0);
  assert.doesNotMatch(r.observation, /回到原位/);
  assert.equal(r.values.readingAfter, 30);
});

test("C04 反例：暗背板不得吞没指针刻度，前梁与吊架需连到托盘", () => {
  const root = new THREE.Group();
  const update = buildMassConservation(root, () => {});
  update(params(), 0.65, evaluate({}, 0.65).values);
  root.updateMatrixWorld(true);

  const frame = root.getObjectByName("mass-window-frame");
  const dial = root.getObjectByName("mass-window-dial");
  const bezel = root.getObjectByName("mass-window-bezel-top");
  const pointer = root.getObjectByName("mass-balance-pointer");
  const beam = root.getObjectByName("mass-beam");
  const leftHanger = root.getObjectByName("mass-pan-left-hanger");
  const rightHanger = root.getObjectByName("mass-pan-right-hanger");

  assert.ok(frame && dial && bezel && pointer && beam);
  assert.ok(leftHanger && rightHanger, "双托盘缺少前景吊架");
  assert.ok(dial.material instanceof THREE.MeshStandardMaterial);
  assert.ok(dial.material.color.r > frame.material.color.r + 0.35);
  assert.ok(
    dial.getWorldPosition(new THREE.Vector3()).z >
      frame.getWorldPosition(new THREE.Vector3()).z + 0.03,
  );
  assert.ok(
    pointer.getWorldPosition(new THREE.Vector3()).z >
      dial.getWorldPosition(new THREE.Vector3()).z,
  );
  assert.ok(beam.position.z >= 0.24, `beam z ${beam.position.z}`);
  assert.ok(leftHanger.position.z >= 0.12 && rightHanger.position.z >= 0.12);

  const leftBefore = root
    .getObjectByName("mass-pan-left")
    .getWorldPosition(new THREE.Vector3()).y;
  const hangerBefore = leftHanger.getWorldPosition(new THREE.Vector3()).y;
  update(params({ seal: 1 }), 1, evaluate({ seal: 1 }, 1).values);
  root.updateMatrixWorld(true);
  const leftAfter = root
    .getObjectByName("mass-pan-left")
    .getWorldPosition(new THREE.Vector3()).y;
  const hangerAfter = leftHanger.getWorldPosition(new THREE.Vector3()).y;
  assert.ok(Math.abs(leftAfter - leftBefore) > 0.02);
  assert.ok(
    Math.abs(
      hangerAfter - hangerBefore - (leftAfter - leftBefore),
    ) < 1e-6,
    "吊架未随托盘同步位移",
  );
});

test("C04 反例：密封、敞口、泄漏和超压必须给出不同的可视状态反馈", () => {
  const root = new THREE.Group();
  const update = buildMassConservation(root, () => {});
  const indicator = root.getObjectByName("mass-safety-indicator");
  assert.ok(indicator, "缺少天平状态指示灯");
  assert.ok(indicator.material instanceof THREE.MeshStandardMaterial);

  const read = (overrides) => {
    const p = params(overrides);
    update(p, 1, evaluate(overrides, 1).values);
    return {
      color: indicator.material.color.getHex(),
      intensity: indicator.material.emissiveIntensity,
    };
  };

  const sealed = read({ seal: 0 });
  const open = read({ seal: 1 });
  const leaking = read({ seal: 2 });
  const pressure = read({ seal: 0, reactantMass: 60 });

  assert.notEqual(open.color, sealed.color);
  assert.notEqual(leaking.color, sealed.color);
  assert.notEqual(leaking.color, open.color);
  assert.ok(open.intensity > sealed.intensity + 0.2);
  assert.ok(leaking.intensity > sealed.intensity + 0.2);
  assert.ok(pressure.intensity > sealed.intensity + 0.3);
  assert.notEqual(pressure.color, sealed.color);
  assert.ok(indicator.scale.x > 0);
});

test("C04 反例：防风罩和反应瓶轮廓在深色背景上仍需连续可辨", () => {
  const root = new THREE.Group();
  buildMassConservation(root, () => {});
  const frontGlass = root.getObjectByName("mass-glass-front");
  const frontEdge = root.getObjectByName("mass-glass-rim-front-top");
  const shoulder = root.getObjectByName("mass-flask-shoulder-ring");
  assert.ok(frontGlass && frontEdge && shoulder);
  assert.ok(frontGlass.material.transparent);
  assert.ok(
    frontGlass.material.opacity >= 0.07,
    `front glass opacity ${frontGlass.material.opacity}`,
  );
  assert.ok(frontEdge.material.opacity >= 0.3);
  assert.ok(shoulder.material.opacity >= 0.18);
});

test("C04 重复零件合批后刻度盘、指针、吊架和状态灯仍可辨认", () => {
  const root = new THREE.Group();
  const update = buildMassConservation(root, () => {});
  update(params(), 0.65, evaluate({}, 0.65).values);

  for (const name of [
    "mass-window-dial",
    "mass-balance-pointer",
    "mass-pan-left-hanger",
    "mass-pan-right-hanger",
    "mass-safety-indicator",
    "mass-beam",
    "mass-guard-glass",
  ]) {
    assert.ok(root.getObjectByName(name), `missing ${name}`);
  }
  for (const name of [
    "mass-foot-instances",
    "mass-scale-tick-instances",
    "mass-pan-left-rivet-instances",
    "mass-pan-right-rivet-instances",
    "mass-bubble-instances",
    "mass-escape-instances",
    "mass-glass-edge-v-instances",
    "mass-guard-cap-instances",
    "mass-guard-hinge-instances",
  ]) {
    const batch = root.getObjectByName(name);
    assert.ok(batch instanceof THREE.InstancedMesh, `${name} 未合批`);
    assert.ok(batch.instanceMatrix.count >= 2, `${name} 实例数不足`);
  }

  let visibleDrawables = 0;
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.InstancedMesh && object.count === 0) return;
    let visible = true;
    for (let current = object; current; current = current.parent) {
      visible &&= current.visible;
    }
    if (visible) visibleDrawables++;
  });
  assert.ok(visibleDrawables <= 150, `C04 可见绘制单元 ${visibleDrawables}`);
});
