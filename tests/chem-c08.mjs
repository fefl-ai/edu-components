import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { c08 } from "../packages/chemistry/src/c08.ts";
import { build } from "../packages/chemistry/src/c08-scene.ts";

const defaults = Object.fromEntries(
  c08.controls.map((control) => [control.key, control.value]),
);

const run = (patch = {}, t = 1) => c08.evaluate({ ...defaults, ...patch }, t);

test("C08 一贴反例：滤纸离壁出现沟流并降低澄清度", () => {
  const good = run();
  assert.equal(good.values.pass, 1);
  assert.equal(good.values.clarity, 1);

  const gap = run({ wallGap: 2 });
  assert.equal(gap.values.tight, 0);
  assert.equal(gap.values.pass, 0);
  assert.ok(gap.values.violations >= 1);
  assert.ok(gap.values.clarity < good.values.clarity);
  assert.match(gap.observation, /贴壁|沟流|浑浊/);
});

test("C08 二低反例：滤纸高于漏斗口或液面越过纸边均触发旁路", () => {
  const paperHigh = run({ paperOffset: 8 });
  assert.equal(paperHigh.values.paperBelowRim, 0);
  assert.equal(paperHigh.values.bypass, 1);
  assert.equal(paperHigh.values.pass, 0);

  const liquidHigh = run({ liquidLevel: 5 });
  assert.equal(liquidHigh.values.liquidBelowPaper, 0);
  assert.equal(liquidHigh.values.bypass, 1);
  assert.match(liquidHigh.observation, /旁路|液面/);
});

test("C08 三靠反例：烧杯嘴、玻璃棒、漏斗下端任一未靠合都失败并产生浑浊或飞溅", () => {
  const spoutOpen = run({ spoutRodGap: 20 });
  assert.equal(spoutOpen.values.spoutTouchRod, 0);
  assert.equal(spoutOpen.values.pass, 0);
  assert.equal(spoutOpen.values.splash, 1);
  assert.ok(spoutOpen.values.clarity < 1);

  const rodOpen = run({ rodPaperGap: 20 });
  assert.equal(rodOpen.values.rodTouchPaper, 0);
  assert.equal(rodOpen.values.pass, 0);
  assert.ok(rodOpen.values.clarity < 1);

  const stemOpen = run({ stemWallGap: 20 });
  assert.equal(stemOpen.values.stemTouchWall, 0);
  assert.equal(stemOpen.values.pass, 0);
  assert.equal(stemOpen.values.splash, 1);
});

test("C08 三靠流量反例：未靠玻璃棒或未靠滤纸时液体飞出，不能仍按正常路径全部过滤", () => {
  const good = run();
  const spoutOpen = run({ spoutRodGap: 20 });
  assert.ok(spoutOpen.values.spillMl > 0);
  assert.ok(spoutOpen.values.spoutMissMl > 0);
  assert.ok(spoutOpen.values.filtrateMl < good.values.filtrateMl * 0.6);

  const rodOpen = run({ rodPaperGap: 20 });
  assert.ok(rodOpen.values.spillMl > 0);
  assert.ok(rodOpen.values.rodMissMl > 0);
  assert.ok(rodOpen.values.filtrateMl < good.values.filtrateMl * 0.7);
});

test("C08 旁路反例：越过纸边的液体计入旁路并明显减少固体截留", () => {
  const good = run();
  const bypass = run({ liquidLevel: 5 });
  assert.ok(bypass.values.bypassMl > 0);
  assert.ok(bypass.values.retainedSolidG < good.values.retainedSolidG * 0.7);
  assert.ok(bypass.values.turbidity > 0.3);
  assert.ok(
    Math.abs(
      bypass.values.filtrateMl +
        bypass.values.holdupMl +
        bypass.values.spillMl +
        bypass.values.overflowMl -
        bypass.values.pouredMl,
    ) < 1e-6,
  );
});

test("C08 六项正确：滤液与截留固体分别满足体积和质量守恒", () => {
  const result = run({}, 1);
  const { values } = result;
  assert.equal(values.pass, 1);
  assert.equal(values.violations, 0);
  assert.ok(values.pouredMl > 0);
  assert.ok(
    Math.abs(
      values.filtrateMl +
        values.holdupMl -
        Math.min(values.pouredMl, values.funnelCapacityMl),
    ) < 1e-6,
  );
  assert.ok(
    Math.abs(
      values.retainedSolidG +
        values.escapedSolidG +
        values.solidRemainingG -
        values.insolubleLoadG,
    ) < 1e-6,
  );
});

test("C08 溶解物边界：过滤不声称除去已溶解的氯化钠", () => {
  const result = run({ dissolvedNaclG: 3 });
  assert.equal(result.values.naclRemovedG, 0);
  assert.ok(result.values.filtrateNaclG > 0);
  assert.match(result.explanation, /氯化钠|溶解/);
});

test("C08 空操作与负输入：零倾倒时间、零流速、负体积或 t=0 均无滤液", () => {
  const cases = [
    [run({ pourTimeS: 0 }, 1)],
    [run({ pourRateMlPerS: 0 }, 1)],
    [run({}, 0)],
    [run({ pourRateMlPerS: -2 }, 1)],
    [run({ pourTimeS: -3 }, 1)],
  ];
  for (const [result] of cases) {
    assert.equal(result.values.pouredMl, 0);
    assert.equal(result.values.filtrateMl, 0);
    assert.equal(result.values.retainedSolidG, 0);
  }
});

test("C08 场景反例：玻璃棒向下吸附纸侧，向上拖离后棒端上移并断流", () => {
  const root = new T.Group();
  const bindings = [];
  const update = build(root, (object, key) => bindings.push({ object, key }));
  const apply = (patch) => {
    const params = { ...defaults, ...patch };
    update(params, 1, c08.evaluate(params, 1).values);
    root.updateMatrixWorld(true);
    const rod = root.getObjectByName("c08-glass-rod");
    assert.ok(rod instanceof T.Mesh);
    return {
      rod,
      tip: rod.localToWorld(new T.Vector3(0, 0.5, 0)),
      contact: root.getObjectByName("c08-rod-contact"),
      drip: root.getObjectByName("c08-pour-drip"),
      fall: root.getObjectByName("c08-rod-fall-drop"),
    };
  };

  const snapped = apply({ rodPaperGap: 1 });
  const toleranceEdge = apply({ rodPaperGap: 3 });
  assert.ok(
    bindings.some(
      ({ object, key }) => object === snapped.rod && key === "rodPaperGap",
    ),
  );
  assert.ok(snapped.contact instanceof T.Object3D);
  const contactWorld = snapped.contact.getWorldPosition(new T.Vector3());
  assert.ok(
    Math.hypot(snapped.tip.x - contactWorld.x, snapped.tip.z - contactWorld.z) <
      0.04,
  );
  assert.ok(snapped.tip.y - contactWorld.y < 0.02);
  assert.ok(snapped.tip.distanceTo(toleranceEdge.tip) < 1e-5);
  assert.equal(snapped.drip.visible, true);
  assert.equal(snapped.fall.visible, false);

  const lifted = apply({ rodPaperGap: 20 });
  assert.ok(lifted.tip.y > snapped.tip.y + 0.18);
  assert.equal(lifted.drip.visible, false);
  assert.equal(lifted.fall.visible, true);
});

test("C08 正负液位在模型中分别高于和低于滤纸边缘", async () => {
  const T = await import("three");
  const { build } = await import("../packages/chemistry/src/c08-scene.ts");
  const root = new T.Group(),
    paint = build(root, () => {});
  const liquid = root.getObjectByName("filter-liquid"),
    rim = root.getObjectByName("paper-rim");
  assert.ok(liquid && rim);
  for (const liquidLevel of [-6, 0, 6]) {
    paint(
      { ...defaults, liquidLevel },
      0.65,
      run({ liquidLevel }, 0.65).values,
    );
    root.updateMatrixWorld();
    const top = new T.Box3().setFromObject(liquid).max.y;
    const edge = rim.getWorldPosition(new T.Vector3()).y;
    assert.equal(
      Math.sign(Math.round((top - edge) * 1e4)),
      Math.sign(liquidLevel),
    );
  }
});

test("C08 场景反例：未贴壁时必须出现独立沟流，贴合时沟流关闭", () => {
  const root = new T.Group();
  const update = build(root, () => {});
  const apply = (patch) => {
    const params = { ...defaults, ...patch };
    update(params, 0.65, c08.evaluate(params, 0.65).values);
    root.updateMatrixWorld(true);
  };

  apply({ wallGap: 0.3 });
  assert.equal(root.getObjectByName("c08-wall-channel-film").visible, false);
  assert.equal(root.getObjectByName("c08-wall-channel-flow").visible, false);

  apply({ wallGap: 2 });
  assert.equal(root.getObjectByName("c08-wall-channel-film").visible, true);
  const flow = root.getObjectByName("c08-wall-channel-flow");
  assert.equal(flow.visible, true);
  assert.ok(flow.children.some((child) => child.visible));
});

test("C08 三靠几何反例：玻璃棒靠三层折边，杯嘴与漏斗管端具备真实接触点", () => {
  const root = new T.Group();
  const updates = [];
  const update = build(root, (object, key) =>
    updates.push({ object, key }),
  );
  const apply = (patch) => {
    const params = { ...defaults, ...patch };
    update(params, 0.65, c08.evaluate(params, 0.65).values);
    root.updateMatrixWorld(true);
    const rodTip = root.getObjectByName("c08-glass-rod-tip");
    const rodTop = root.getObjectByName("c08-glass-rod-top");
    const spoutContact = root.getObjectByName("c08-spout-contact");
    const stem = root.getObjectByName("c08-funnel-stem");
    const wallContact = root.getObjectByName("c08-stem-wall-contact");
    const paperContact = root.getObjectByName("c08-rod-contact");
    assert.ok(rodTip instanceof T.Object3D);
    assert.ok(rodTop instanceof T.Object3D);
    assert.ok(spoutContact instanceof T.Object3D);
    assert.ok(stem instanceof T.Mesh);
    assert.ok(wallContact instanceof T.Object3D);
    assert.ok(paperContact instanceof T.Object3D);
    return {
      rodTip: rodTip.getWorldPosition(new T.Vector3()),
      rodTop: rodTop.getWorldPosition(new T.Vector3()),
      spoutContact: spoutContact.getWorldPosition(new T.Vector3()),
      stemBottom: stem.localToWorld(new T.Vector3(0, 0.5, 0)),
      wallContact: wallContact.getWorldPosition(new T.Vector3()),
      paperContact: paperContact.getWorldPosition(new T.Vector3()),
    };
  };

  assert.ok(root.getObjectByName("c08-paper-triple-layer"));
  const good = apply({});
  assert.ok(
    Math.hypot(good.rodTop.x - good.spoutContact.x, good.rodTop.y - good.spoutContact.y) <
      0.06,
  );
  assert.ok(good.rodTop.distanceTo(good.spoutContact) < 0.06);
  assert.ok(good.stemBottom.distanceTo(good.wallContact) < 0.045);
  const paperCenterX = -0.08;
  assert.ok(
    Math.hypot(good.rodTip.x - paperCenterX, good.rodTip.z) > 0.4,
    "玻璃棒应落在滤纸侧面的三层折边而非中心",
  );

  const spoutOpen = apply({ spoutRodGap: 20 });
  assert.ok(spoutOpen.rodTop.distanceTo(spoutOpen.spoutContact) > 0.15);
  const stemOpen = apply({ stemWallGap: 20 });
  assert.ok(stemOpen.stemBottom.distanceTo(stemOpen.wallContact) > 0.2);
});

test("C08 二低几何反例：滤纸边与漏斗口的实际高度随偏移同号变化", () => {
  const root = new T.Group();
  const update = build(root, () => {});
  const paperRim = root.getObjectByName("paper-rim");
  const funnelRim = root.getObjectByName("c08-funnel-rim");
  assert.ok(paperRim && funnelRim);

  for (const paperOffset of [-6, 0, 6]) {
    const params = { ...defaults, paperOffset };
    update(params, 0.65, c08.evaluate(params, 0.65).values);
    root.updateMatrixWorld(true);
    const delta =
      paperRim.getWorldPosition(new T.Vector3()).y -
      funnelRim.getWorldPosition(new T.Vector3()).y;
    assert.equal(Math.sign(Math.round(delta * 1e4)), Math.sign(paperOffset));
  }
});

test("C08 教学状态反例：空进度仍显示源烧杯悬浊固体，零固体时隐藏", () => {
  const root = new T.Group();
  const update = build(root, () => {});
  const params = { ...defaults, insolubleLoadG: 3 };
  update(params, 0, c08.evaluate(params, 0).values);
  const solids = root.getObjectByName("c08-upper-solids");
  assert.ok(solids instanceof T.Group);
  assert.equal(solids.visible, true);
  assert.ok(solids.children.some((child) => child.visible));

  const emptyParams = { ...defaults, insolubleLoadG: 0 };
  update(emptyParams, 0, c08.evaluate(emptyParams, 0).values);
  assert.equal(solids.visible, false);
});
