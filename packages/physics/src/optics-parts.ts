import * as T from "three";
import { createBeveledBoxGeometry, createKnurledGeometry, type OpticsMaterials } from "./optics-materials.ts";
import { OPTICS_BENCH as B, rulerWidth } from "./optics-geometry.ts";

export interface SourceParts {
  root: T.Group;
  head: T.Group;
  emitterCore: T.Mesh;
  emitterHalo: T.Sprite;
  filament: T.Group;
  lampLight: T.PointLight;
}

export interface ScreenParts {
  root: T.Group;
  image: T.Group;
  bar: T.Mesh;
  arrow: T.Mesh;
  glow: T.Sprite;
  blur: T.Sprite;
  panel: T.Mesh;
}

export function buildStudio(mats: OpticsMaterials) {
  const group = new T.Group();
  group.name = "optics-studio";

  const backdrop = new T.Mesh(new T.PlaneGeometry(64, 24), mats.backdrop);
  backdrop.position.set(0, 4.8, -3.85);
  backdrop.renderOrder = -10;
  backdrop.userData.noShadow = true;
  group.add(backdrop);

  // 地面盘覆盖到地平线附近，避免背景板沉入 y<0 的部分被当作地面看到。
  const floor = new T.Mesh(new T.CircleGeometry(60, 96), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.001;
  floor.receiveShadow = true;
  floor.renderOrder = -2;
  group.add(floor);
  // Soft frontal fill keeps the black lens mount legible against the dark sweep.
  const softbox = new T.DirectionalLight(0xe6efff, 1.22);
  softbox.position.set(-3.2, 4.6, 6.5);
  group.add(softbox);
  // 暖色轮廓光勾出镀铬立柱与玻璃边缘，冷色背光分离黑色滑座与背景。
  const warmRim = new T.DirectionalLight(0xffd9a8, 0.35);
  warmRim.position.set(4.5, 3.2, -4.2);
  group.add(warmRim);
  const coolRim = new T.DirectionalLight(0xbfd4ff, 0.3);
  coolRim.position.set(-5.5, 2.6, -3.5);
  group.add(coolRim);

  return group;
}

export function buildBench(mats: OpticsMaterials) {
  const group = new T.Group();
  group.name = "precision-optical-bench";

  const plinth = new T.Mesh(createBeveledBoxGeometry(6.78, 0.13, 0.79, 0.08, 0.025), mats.graphite);
  plinth.position.set(0, 0.105, 0);
  group.add(plinth);

  const chassis = new T.Mesh(createBeveledBoxGeometry(7.06, 0.5, 0.72, 0.16, 0.035), mats.chassis);
  chassis.position.set(0, 0.37, 0);
  chassis.name = "ivory-chassis";
  group.add(chassis);

  const shoulder = new T.Mesh(new T.BoxGeometry(6.68, 0.06, 0.63), mats.chassisInset);
  shoulder.position.set(0, 0.635, 0);
  group.add(shoulder);

  // 顶部 T 型槽导轨与两条抛光钢边
  const railBed = new T.Mesh(createBeveledBoxGeometry(6.66, 0.07, 0.39, 0.025, 0.014), mats.graphite);
  railBed.position.set(0, 0.685, 0);
  group.add(railBed);
  for (const z of [-0.165, 0.165]) {
    const steelRail = new T.Mesh(new T.BoxGeometry(6.72, 0.032, 0.045), mats.steel);
    steelRail.position.set(0, 0.725, z);
    group.add(steelRail);
  }
  const slotBed = new T.Mesh(new T.BoxGeometry(6.6, 0.012, 0.078), mats.graphiteSoft);
  slotBed.position.set(0, 0.726, 0);
  group.add(slotBed);
  for (const z of [-0.042, 0.042]) {
    const slotLip = new T.Mesh(new T.BoxGeometry(6.62, 0.014, 0.013), mats.darkSteel);
    slotLip.position.set(0, 0.733, z);
    group.add(slotLip);
  }

  // 前脸深色仪表槽 + 高精度连续刻度尺
  const fascia = new T.Mesh(createBeveledBoxGeometry(6.82, 0.255, 0.064, 0.05, 0.015), mats.graphite);
  fascia.position.set(0, 0.39, 0.367);
  group.add(fascia);
  const ruler = new T.Mesh(new T.PlaneGeometry(rulerWidth, 0.225), mats.ruler);
  ruler.position.set(0, 0.39, 0.404);
  ruler.name = "precision-ruler";
  group.add(ruler);

  for (const side of [-1, 1]) {
    const orange = new T.Mesh(createBeveledBoxGeometry(0.06, 0.21, 0.024, 0.022, 0.006), mats.accent);
    orange.position.set(side * 3.31, 0.39, 0.407);
    group.add(orange);

    const plinthStrip = new T.Mesh(createBeveledBoxGeometry(0.52, 0.045, 0.02, 0.016, 0.005), mats.accent);
    plinthStrip.position.set(side * 2.9, 0.105, 0.398);
    group.add(plinthStrip);

    const bumper = new T.Mesh(createBeveledBoxGeometry(0.1, 0.42, 0.74, 0.05, 0.02), mats.rubber);
    bumper.position.set(side * 3.5, 0.37, 0);
    group.add(bumper);

    const edgeTrim = new T.Mesh(new T.BoxGeometry(0.19, 0.035, 0.05), mats.steel);
    edgeTrim.position.set(side * 3.45, 0.598, 0.33);
    group.add(edgeTrim);

    for (const z of [-0.255, 0.255]) {
      const foot = new T.Mesh(createBeveledBoxGeometry(0.34, 0.14, 0.25, 0.055, 0.018), mats.rubber);
      foot.position.set(side * 2.82, 0.07, z);
      group.add(foot);
    }

    const screw = new T.Mesh(new T.CylinderGeometry(0.029, 0.029, 0.02, 18), mats.steel);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(side * 3.17, 0.305, 0.414);
    group.add(screw);
    const screwSlot = new T.Mesh(new T.BoxGeometry(0.035, 0.007, 0.008), mats.graphite);
    screwSlot.position.set(side * 3.17, 0.305, 0.427);
    group.add(screwSlot);
  }

  for (const x of [-3.0, -1.6, 1.6, 3.0]) {
    for (const z of [-0.26, 0.26]) {
      const deckScrew = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.012, 14), mats.steel);
      deckScrew.position.set(x, 0.668, z);
      group.add(deckScrew);
    }
  }

  const idPlate = new T.Mesh(createBeveledBoxGeometry(0.42, 0.075, 0.014, 0.018, 0.004), mats.steel);
  idPlate.position.set(-2.62, 0.238, 0.408);
  group.add(idPlate);
  const idMark = new T.Mesh(new T.BoxGeometry(0.22, 0.012, 0.008), mats.graphite);
  idMark.position.set(-2.62, 0.242, 0.418);
  group.add(idMark);

  return group;
}

function addBolt(parent: T.Object3D, mats: OpticsMaterials, x: number, y: number, z: number, radius = 0.023) {
  const bolt = new T.Mesh(new T.CylinderGeometry(radius, radius, 0.018, 14), mats.steel);
  bolt.rotation.x = Math.PI / 2;
  bolt.position.set(x, y, z);
  parent.add(bolt);
  const recess = new T.Mesh(new T.BoxGeometry(radius * 1.25, radius * 0.28, 0.008), mats.graphite);
  recess.position.set(x, y, z + 0.012);
  parent.add(recess);
}

/** 咬合 T 型槽的滑座、镀铬立柱与滚花锁紧旋钮。 */
export const SOURCE_FACE_OFFSET = 0.462;
export const SCREEN_FACE_OFFSET = 0.069;

export function buildCarriage(mats: OpticsMaterials, postTopY: number, knobX = 0.23, indexX = 0) {
  const group = new T.Group();
  group.name = "calibrated-carriage";

  const base = new T.Mesh(createBeveledBoxGeometry(0.58, 0.25, 0.82, 0.055, 0.026), mats.graphite);
  base.position.y = 0.78;
  group.add(base);

  // Read the optical plane, not the geometric centre of its carriage.
  const indexArm = new T.Mesh(new T.BoxGeometry(Math.abs(indexX) + 0.064, 0.04, 0.04), mats.darkSteel);
  indexArm.position.set(indexX / 2, 0.68, 0.44);
  const index = new T.Mesh(new T.BoxGeometry(0.036, 0.215, 0.024), mats.accent);
  index.position.set(indexX, 0.575, 0.445);
  group.add(indexArm, index);

  const inset = new T.Mesh(new T.BoxGeometry(0.43, 0.075, 0.70), mats.graphiteSoft);
  inset.position.set(0, 0.922, 0);
  group.add(inset);

  for (const z of [-0.417, 0.417]) {
    const jaw = new T.Mesh(new T.BoxGeometry(0.48, 0.145, 0.036), mats.steel);
    jaw.position.set(0, 0.73, z);
    group.add(jaw);
    addBolt(group, mats, -0.16, 0.73, z + Math.sign(z) * 0.02, 0.018);
    addBolt(group, mats, 0.16, 0.73, z + Math.sign(z) * 0.02, 0.018);
  }

  const socket = new T.Mesh(new T.CylinderGeometry(0.135, 0.16, 0.115, 28), mats.darkSteel);
  socket.position.y = 0.982;
  group.add(socket);

  const postStart = 0.995;
  const postHeight = Math.max(0.12, postTopY - postStart);
  const post = new T.Mesh(new T.CylinderGeometry(0.068, 0.073, postHeight, 28), mats.steel);
  post.position.y = postStart + postHeight / 2;
  post.name = "chrome-post";
  group.add(post);

  const lockingY = Math.min(postTopY - 0.075, 1.075);
  const collar = new T.Mesh(new T.CylinderGeometry(0.112, 0.112, 0.135, 24), mats.darkSteel);
  collar.position.y = lockingY;
  group.add(collar);

  const setScrew = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.022, 12), mats.brass);
  setScrew.rotation.z = Math.PI / 2;
  setScrew.position.set(0.112, lockingY, 0);
  group.add(setScrew);

  const arm = new T.Mesh(new T.BoxGeometry(0.21, 0.07, 0.075), mats.steel);
  arm.position.set(knobX * 0.48, lockingY, 0.13);
  group.add(arm);

  const knob = new T.Mesh(createKnurledGeometry(28, 0.118, 0.125, 0.102), mats.steel);
  knob.position.set(knobX, lockingY, 0.205);
  knob.name = "knurled-lock-knob";
  group.add(knob);

  const hub = new T.Mesh(new T.CylinderGeometry(0.046, 0.046, 0.018, 20), mats.darkSteel);
  hub.rotation.x = Math.PI / 2;
  hub.position.set(knobX, lockingY, 0.272);
  group.add(hub);

  return group;
}

function createBiconvexLensGeometry(radius: number, centerHalf: number, edgeHalf: number, radial = 64, rings = 22) {
  const pts: T.Vector2[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const r = radius * t;
    const bulge = 1 - t * t;
    pts.push(new T.Vector2(r, edgeHalf + (centerHalf - edgeHalf) * Math.pow(bulge, 1.22)));
  }
  for (let i = rings; i >= 0; i--) {
    const t = i / rings;
    const r = radius * t;
    const bulge = 1 - t * t;
    pts.push(new T.Vector2(r, -(edgeHalf + (centerHalf - edgeHalf) * Math.pow(bulge, 1.22))));
  }
  const geo = new T.LatheGeometry(pts, radial);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildLensAssembly(mats: OpticsMaterials) {
  const group = new T.Group();
  group.name = "biconvex-lens-assembly";
  group.add(buildCarriage(mats, 0.915, 0.22));

  const lensGeo = createBiconvexLensGeometry(0.585, 0.115, 0.024, 72, 26);
  const lens = new T.Mesh(lensGeo, mats.glass);
  lens.position.y = B.axisY;
  lens.name = "biconvex-optical-glass";
  group.add(lens);

  const outerRim = new T.Mesh(new T.TorusGeometry(0.64, 0.04, 18, 84), mats.graphite);
  outerRim.rotation.y = Math.PI / 2;
  outerRim.position.y = B.axisY;
  group.add(outerRim);

  const innerRim = new T.Mesh(new T.TorusGeometry(0.586, 0.016, 12, 72), mats.darkSteel);
  innerRim.rotation.y = Math.PI / 2;
  innerRim.position.set(0.012, B.axisY, 0);
  group.add(innerRim);

  const polish = new T.Mesh(new T.TorusGeometry(0.512, 0.007, 8, 68), mats.glassEdge);
  polish.rotation.y = Math.PI / 2;
  polish.position.set(-0.012, B.axisY, 0);
  polish.userData.noShadow = true;
  group.add(polish);

  const retaining = new T.Mesh(new T.TorusGeometry(0.615, 0.01, 10, 72), mats.steel);
  retaining.rotation.y = Math.PI / 2;
  retaining.position.set(0.05, B.axisY, 0);
  group.add(retaining);

  const pinGeo = new T.CylinderGeometry(0.014, 0.014, 0.034, 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const pin = new T.Mesh(pinGeo, mats.darkSteel);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0.048, B.axisY + Math.cos(a) * 0.648, Math.sin(a) * 0.648);
    group.add(pin);
  }

  const bridge = new T.Mesh(new T.BoxGeometry(0.12, 0.13, 0.22), mats.graphite);
  bridge.position.set(0, B.axisY - 0.7, 0);
  group.add(bridge);

  return group;
}

export function buildSourceAssembly(mats: OpticsMaterials): SourceParts {
  const root = new T.Group();
  root.name = "precision-light-source";
  root.add(buildCarriage(mats, 1.45, 0.24, SOURCE_FACE_OFFSET));

  const head = new T.Group();
  head.name = "source-head";
  head.position.y = B.axisY + 0.24;

  const shell = new T.Mesh(createBeveledBoxGeometry(0.8, 0.82, 0.64, 0.12, 0.042), mats.chassis);
  shell.name = "source-ivory-shell";
  head.add(shell);

  const seamBand = new T.Mesh(createBeveledBoxGeometry(0.07, 0.73, 0.66, 0.04, 0.016), mats.chassisInset);
  seamBand.position.x = -0.33;
  head.add(seamBand);

  const facePlate = new T.Mesh(createBeveledBoxGeometry(0.07, 0.63, 0.57, 0.07, 0.018), mats.graphite);
  facePlate.position.x = 0.403;
  head.add(facePlate);

  const bezel = new T.Mesh(new T.TorusGeometry(0.168, 0.026, 14, 48), mats.graphiteSoft);
  bezel.rotation.y = Math.PI / 2;
  bezel.position.x = 0.45;
  head.add(bezel);

  const bezelRing = new T.Mesh(new T.TorusGeometry(0.15, 0.008, 10, 48), mats.steel);
  bezelRing.rotation.y = Math.PI / 2;
  bezelRing.position.x = 0.452;
  head.add(bezelRing);

  const amberDisk = new T.Mesh(new T.CylinderGeometry(0.147, 0.147, 0.024, 40), mats.sourceAmber);
  amberDisk.rotation.z = Math.PI / 2;
  amberDisk.position.x = 0.438;
  amberDisk.userData.noShadow = true;
  head.add(amberDisk);

  const emitterCore = new T.Mesh(new T.CircleGeometry(0.074, 36), mats.sourceCore);
  emitterCore.rotation.y = Math.PI / 2;
  emitterCore.position.x = 0.454;
  emitterCore.userData.noShadow = true;
  head.add(emitterCore);

  const filament = new T.Group();
  filament.name = "luminous-object-filament";
  const filamentBody = new T.Mesh(new T.CylinderGeometry(0.013, 0.013, 1, 10), mats.sourceCore);
  filamentBody.userData.noShadow = true;
  filament.add(filamentBody);
  filament.position.x = 0.462;
  head.add(filament);

  // 散热口为壳面内凹的深色窄缝，避免凸出成条状。
  const ventGeo = createBeveledBoxGeometry(0.31, 0.044, 0.014, 0.018, 0.004);
  for (let i = 0; i < 4; i++) {
    const vent = new T.Mesh(ventGeo, mats.graphite);
    vent.position.set(-0.08, 0.16 - i * 0.105, 0.323);
    head.add(vent);
  }

  const topTrim = new T.Mesh(createBeveledBoxGeometry(0.62, 0.035, 0.46, 0.012, 0.006), mats.steel);
  topTrim.position.set(-0.04, 0.419, 0);
  head.add(topTrim);

  addBolt(head, mats, -0.27, -0.245, 0.344, 0.019);
  addBolt(head, mats, -0.27, 0.245, 0.344, 0.019);

  const emitterHalo = new T.Sprite(mats.sourceGlow);
  emitterHalo.position.set(0.51, 0, 0.025);
  emitterHalo.scale.set(0.78, 0.78, 1);
  emitterHalo.userData.noShadow = true;
  head.add(emitterHalo);

  const lampLight = new T.PointLight(0xffa33c, 2.1, 4.8, 2);
  lampLight.position.set(0.58, 0, 0.08);
  head.add(lampLight);
  root.add(head);

  const cablePts = [
    new T.Vector3(-0.42, 1.74, -0.05),
    new T.Vector3(-0.68, 1.62, -0.1),
    new T.Vector3(-0.83, 1.22, -0.14),
    new T.Vector3(-0.94, 0.64, -0.16),
    new T.Vector3(-1.18, 0.19, -0.08),
    new T.Vector3(-1.56, 0.13, -0.02),
  ];
  const cableCurve = new T.CatmullRomCurve3(cablePts, false, "centripetal", 0.3);
  const cable = new T.Mesh(new T.TubeGeometry(cableCurve, 72, 0.021, 10, false), mats.cable);
  cable.name = "power-cable";
  root.add(cable);
  const strainRelief = new T.Mesh(new T.CylinderGeometry(0.05, 0.038, 0.12, 16), mats.rubber);
  strainRelief.rotation.z = Math.PI / 2 - 0.24;
  strainRelief.position.set(-0.435, 1.735, -0.05);
  root.add(strainRelief);

  const plug = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.09, 14), mats.rubber);
  plug.rotation.z = Math.PI / 2;
  plug.position.set(-1.6, 0.13, -0.02);
  root.add(plug);
  const plugTip = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.03, 10), mats.steel);
  plugTip.rotation.z = Math.PI / 2;
  plugTip.position.set(-1.66, 0.13, -0.02);
  root.add(plugTip);

  return { root, head, emitterCore, emitterHalo, filament, lampLight };
}

export function buildScreenAssembly(mats: OpticsMaterials): ScreenParts {
  const root = new T.Group();
  root.name = "projection-screen-assembly";
  root.add(buildCarriage(mats, 0.955, 0.22, -SCREEN_FACE_OFFSET));

  const frame = new T.Mesh(createBeveledBoxGeometry(0.125, 1.49, 1.19, 0.07, 0.026), mats.screenFrame);
  frame.position.set(0, B.axisY + 0.01, 0);
  frame.name = "screen-frame";
  root.add(frame);

  const panel = new T.Mesh(new T.PlaneGeometry(1.055, 1.35), mats.screenPanel);
  panel.rotation.y = -Math.PI / 2;
  panel.position.set(-0.069, B.axisY + 0.01, 0);
  panel.name = "frosted-projection-panel";
  panel.userData.noShadow = true;
  root.add(panel);

  for (const y of [-0.688, 0.688]) {
    const trim = new T.Mesh(new T.BoxGeometry(0.028, 0.033, 1.13), mats.darkSteel);
    trim.position.set(-0.081, B.axisY + 0.01 + y, 0);
    root.add(trim);
  }
  for (const z of [-0.545, 0.545]) {
    const trim = new T.Mesh(new T.BoxGeometry(0.028, 1.39, 0.032), mats.darkSteel);
    trim.position.set(-0.081, B.axisY + 0.01, z);
    root.add(trim);
  }

  const hinge = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.8, 18), mats.darkSteel);
  hinge.rotation.x = Math.PI / 2;
  hinge.position.set(0.083, B.axisY + 0.67, 0);
  root.add(hinge);
  for (const z of [-0.48, 0.48]) {
    const hingeCap = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.055, 18), mats.brass);
    hingeCap.rotation.x = Math.PI / 2;
    hingeCap.position.set(0.083, B.axisY + 0.67, z);
    root.add(hingeCap);
  }

  addBolt(root, mats, -0.088, B.axisY + 0.67, 0.43, 0.02);
  addBolt(root, mats, -0.088, B.axisY + 0.67, -0.43, 0.02);

  for (const y of [-0.66, 0.66]) {
    for (const z of [-0.52, 0.52]) {
      const cornerScrew = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.012, 12), mats.steel);
      cornerScrew.rotation.z = Math.PI / 2;
      cornerScrew.position.set(-0.068, B.axisY + 0.01 + y, z);
      root.add(cornerScrew);
    }
  }

  const image = new T.Group();
  image.name = "real-image-marker";
  image.position.set(-0.09, B.axisY, 0);
  const bar = new T.Mesh(new T.BoxGeometry(0.018, 1, 0.025), mats.imageMarker);
  bar.userData.noShadow = true;
  const arrow = new T.Mesh(new T.ConeGeometry(0.06, 0.14, 18), mats.imageMarker);
  arrow.userData.noShadow = true;
  const glow = new T.Sprite(mats.screenGlow);
  glow.scale.set(0.82, 0.82, 1);
  glow.position.x = -0.035;
  glow.userData.noShadow = true;
  const blur = new T.Sprite(mats.screenBlur);
  blur.name = "defocus-light-patch";
  blur.scale.set(0.5, 0.5, 1);
  blur.position.x = -0.045;
  blur.userData.noShadow = true;
  image.add(bar, arrow, glow, blur);
  root.add(image);

  return { root, image, bar, arrow, glow, blur, panel };
}

export function buildShutter(mats: OpticsMaterials) {
  const group = new T.Group();
  group.name = "half-aperture-shutter";
  const card = new T.Mesh(createBeveledBoxGeometry(0.055, 0.61, 1.12, 0.04, 0.016), mats.shutter);
  card.position.set(0.125, B.axisY - 0.305, 0);
  group.add(card);
  const clampBar = new T.Mesh(createBeveledBoxGeometry(0.085, 0.075, 1.17, 0.03, 0.014), mats.graphite);
  clampBar.position.set(0.125, B.axisY + 0.005, 0);
  group.add(clampBar);
  const grip = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.22, 16), mats.darkSteel);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0.125, B.axisY + 0.03, 0.65);
  group.add(grip);
  const thumbScrew = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.022, 12), mats.brass);
  thumbScrew.position.set(0.125, B.axisY + 0.05, 0.3);
  group.add(thumbScrew);
  return group;
}

export function buildFocalMarkers(mats: OpticsMaterials) {
  const fMarkers: T.Mesh[] = [];
  const f2Markers: T.Mesh[] = [];
  const fGeo = new T.TorusGeometry(0.05, 0.011, 9, 24);
  const f2Geo = new T.TorusGeometry(0.045, 0.009, 8, 20);
  for (let i = 0; i < 2; i++) {
    const f = new T.Mesh(fGeo, mats.marker);
    f.rotation.y = Math.PI / 2;
    f.position.y = B.axisY;
    f.userData.noShadow = true;
    fMarkers.push(f);
    const f2 = new T.Mesh(f2Geo, mats.darkSteel);
    f2.rotation.y = Math.PI / 2;
    f2.position.y = B.axisY;
    f2.userData.noShadow = true;
    f2Markers.push(f2);
  }
  return { fMarkers, f2Markers };
}

export function buildOpticalAxis() {
  const mat = new T.MeshBasicMaterial({
    color: 0xaeb9c8,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    fog: false,
  });
  const axis = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 6.72, 8), mat);
  axis.rotation.z = Math.PI / 2;
  axis.position.y = B.axisY;
  axis.userData.noShadow = true;
  return axis;
}
