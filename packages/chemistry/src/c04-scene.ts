import * as T from "three";
import type { Build, Params } from "./types.ts";

const BASE_TOP = 0.42;
const PAN_Y = 1.4;
const PAN_SURFACE = 0.083;
const PAN_TILT = 0.07;
const GLASS_SHIELD_Y = 2.3;
const FLASK_ON_X = -2.25;
const FLASK_OFF_X = -3.22;
const FLASK_OFF_Z = 0.9;
const FLASK_REST_Y = 0.468;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const num = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const smooth = (value: number) => value * value * (3 - 2 * value);

function roundedRectShape(width: number, depth: number, radius: number) {
  const x = -width / 2;
  const y = -depth / 2;
  const r = Math.min(radius, width / 2, depth / 2);
  const shape = new T.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + depth - r);
  shape.quadraticCurveTo(x + width, y + depth, x + width - r, y + depth);
  shape.lineTo(x + r, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

/** 有倒角的圆角平板，底面落在 y=0，便于严格控制场景包围盒。 */
function roundedSlab(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevel = 0.03,
) {
  const b = Math.min(bevel, height * 0.3, radius * 0.6);
  const shape = roundedRectShape(
    width - 2 * b,
    depth - 2 * b,
    Math.max(0.02, radius - b),
  );
  const geo = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, height - 2 * b),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, b);
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) geo.translate(0, -geo.boundingBox.min.y, 0);
  return geo;
}

function profileMesh(
  parent: T.Object3D,
  name: string,
  profile: Array<[number, number]>,
  material: T.Material,
  segments = 32,
) {
  const points = profile.map(([radius, y]) => new T.Vector2(radius, y));
  const geo = new T.LatheGeometry(
    name === "mass-balloon" ? new T.SplineCurve(points).getPoints(56) : points,
    segments,
  );
  const mesh = new T.Mesh(geo, material);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function addBox(
  parent: T.Object3D,
  name: string,
  width: number,
  height: number,
  depth: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addCylinder(
  parent: T.Object3D,
  name: string,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  axis: "x" | "y" | "z" = "y",
  segments = 24,
) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    material,
  );
  mesh.name = name;
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addTorus(
  parent: T.Object3D,
  name: string,
  radius: number,
  tube: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  radialSegments = 10,
  tubularSegments = 36,
) {
  const mesh = new T.Mesh(
    new T.TorusGeometry(radius, tube, radialSegments, tubularSegments),
    material,
  );
  mesh.name = name;
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export const build: Build = (root, bind) => {
  root.name = "chem-c04";

  const ivory = new T.MeshPhysicalMaterial({
    color: 0xe8e0cf,
    roughness: 0.58,
    metalness: 0.08,
    clearcoat: 0.03,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.32,
    specularIntensity: 0.32,
  });
  const graphite = new T.MeshStandardMaterial({
    color: 0x252a30,
    roughness: 0.62,
    metalness: 0.34,
    envMapIntensity: 0.32,
  });
  const graphiteDark = new T.MeshStandardMaterial({
    color: 0x15191e,
    roughness: 0.72,
    metalness: 0.22,
    envMapIntensity: 0.26,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xd7ab52,
    roughness: 0.34,
    metalness: 0.86,
    envMapIntensity: 0.44,
  });
  const brassSoft = new T.MeshStandardMaterial({
    color: 0xbd9142,
    roughness: 0.42,
    metalness: 0.8,
    envMapIntensity: 0.38,
  });
  const weightBrass = new T.MeshPhysicalMaterial({
    color: 0xe0b55b,
    roughness: 0.31,
    metalness: 0.82,
    clearcoat: 0.04,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.48,
    specularIntensity: 0.42,
  });
  const weightShadow = new T.MeshStandardMaterial({
    color: 0x9e782f,
    roughness: 0.4,
    metalness: 0.78,
    envMapIntensity: 0.36,
  });
  const rubberOrange = new T.MeshPhysicalMaterial({
    color: 0xe58522,
    roughness: 0.58,
    metalness: 0.02,
    clearcoat: 0.02,
    clearcoatRoughness: 0.64,
    envMapIntensity: 0.24,
    specularIntensity: 0.24,
  });
  const rubberOrangeDark = new T.MeshPhysicalMaterial({
    color: 0xb85f1a,
    roughness: 0.68,
    metalness: 0.02,
    clearcoat: 0.02,
    clearcoatRoughness: 0.72,
    envMapIntensity: 0.22,
    specularIntensity: 0.2,
  });
  const orangeNeedle = new T.MeshStandardMaterial({
    color: 0xf08a1e,
    emissive: 0x7a2f00,
    emissiveIntensity: 0.25,
    roughness: 0.44,
    metalness: 0.1,
    envMapIntensity: 0.28,
  });
  const dialFace = new T.MeshStandardMaterial({
    color: 0xe9e4d8,
    roughness: 0.7,
    metalness: 0.04,
    emissive: 0x33413e,
    emissiveIntensity: 0.12,
    envMapIntensity: 0.24,
  });
  const safetyIndicator = new T.MeshStandardMaterial({
    color: 0x45d6a8,
    emissive: 0x1d8065,
    emissiveIntensity: 0.42,
    roughness: 0.32,
    metalness: 0.12,
    envMapIntensity: 0.24,
  });
  const guardGlass = new T.MeshPhysicalMaterial({
    color: 0xd4f0ea,
    roughness: 0.28,
    metalness: 0,
    transparent: true,
    opacity: 0.085,
    envMapIntensity: 0.13,
    specularIntensity: 0.08,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const guardBackGlass = new T.MeshPhysicalMaterial({
    color: 0xa6d6cc,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: 0.035,
    envMapIntensity: 0.1,
    specularIntensity: 0.06,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const guardSideGlass = new T.MeshPhysicalMaterial({
    color: 0xc9ebe4,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: 0.06,
    envMapIntensity: 0.1,
    specularIntensity: 0.06,
    depthWrite: false,
    side: T.FrontSide,
  });
  const flaskGlass = new T.MeshPhysicalMaterial({
    color: 0xe0f4ef,
    roughness: 0.28,
    metalness: 0,
    transparent: true,
    opacity: 0.16,
    envMapIntensity: 0.13,
    specularIntensity: 0.08,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const glassEdge = new T.MeshPhysicalMaterial({
    color: 0x6dcaba,
    roughness: 0.32,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 0.12,
    specularIntensity: 0.1,
    depthWrite: false,
  });
  const liquidMat = new T.MeshPhysicalMaterial({
    color: 0xc4dbd2,
    roughness: 0.36,
    metalness: 0,
    transparent: true,
    opacity: 0.5,
    envMapIntensity: 0.16,
    specularIntensity: 0.15,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const bubbleMat = new T.MeshPhysicalMaterial({
    color: 0xf6fbf8,
    roughness: 0.4,
    metalness: 0,
    transparent: true,
    opacity: 0.56,
    envMapIntensity: 0.12,
    specularIntensity: 0.12,
    depthWrite: false,
  });
  const escapeMat = new T.MeshBasicMaterial({
    color: 0xf6e4c4,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const instanceDummy = new T.Object3D();

  // —— 象牙白底座与四只黄铜调平脚 ——
  const base = new T.Mesh(roundedSlab(7.72, 0.3, 3.18, 0.16, 0.035), ivory);
  base.name = "mass-base";
  base.position.y = 0.12;
  root.add(base);
  const footPositions: Array<[number, number]> = [
    [-3.42, -1.2],
    [-3.42, 1.2],
    [3.42, -1.2],
    [3.42, 1.2],
  ];
  const footBodies = new T.InstancedMesh(
    new T.CylinderGeometry(0.2, 0.22, 0.105, 24),
    brassSoft,
    footPositions.length,
  );
  footBodies.name = "mass-foot-instances";
  const footCollars = new T.InstancedMesh(
    new T.CylinderGeometry(0.225, 0.225, 0.026, 24),
    brass,
    footPositions.length,
  );
  footCollars.name = "mass-foot-collar-instances";
  const footPads = new T.InstancedMesh(
    new T.CylinderGeometry(0.16, 0.18, 0.014, 20),
    graphiteDark,
    footPositions.length,
  );
  footPads.name = "mass-foot-pad-instances";
  footPositions.forEach(([x, z], index) => {
    instanceDummy.rotation.set(0, 0, 0);
    instanceDummy.scale.set(1, 1, 1);
    instanceDummy.position.set(x, 0.0525, z);
    instanceDummy.updateMatrix();
    footBodies.setMatrixAt(index, instanceDummy.matrix);
    instanceDummy.position.set(x, 0.108, z);
    instanceDummy.updateMatrix();
    footCollars.setMatrixAt(index, instanceDummy.matrix);
    instanceDummy.position.set(x, 0.007, z);
    instanceDummy.updateMatrix();
    footPads.setMatrixAt(index, instanceDummy.matrix);
  });
  footBodies.instanceMatrix.needsUpdate = true;
  footCollars.instanceMatrix.needsUpdate = true;
  footPads.instanceMatrix.needsUpdate = true;
  root.add(footBodies, footCollars, footPads);

  // —— 烧瓶离盘后的独立停放座：防滑垫、黄铜限位环与石墨承托面 ——
  const flaskRest = new T.Group();
  flaskRest.name = "mass-flask-rest";
  flaskRest.position.set(FLASK_OFF_X, BASE_TOP, FLASK_OFF_Z);
  root.add(flaskRest);
  addCylinder(
    flaskRest,
    "mass-flask-rest-pad",
    0.555,
    0.56,
    0.035,
    graphiteDark,
    0,
    0.0175,
    0,
    "y",
    32,
  );
  addTorus(
    flaskRest,
    "mass-flask-rest-ring",
    0.535,
    0.017,
    brassSoft,
    0,
    0.034,
    0,
    8,
    32,
  );
  addCylinder(
    flaskRest,
    "mass-flask-rest-grip",
    0.38,
    0.4,
    0.012,
    graphite,
    0,
    0.041,
    0,
    "y",
    28,
  );

  // —— 低反光玻璃防风罩与黄铜角码 ——
  const guard = new T.Group();
  guard.name = "mass-guard-glass";
  root.add(guard);
  addBox(
    guard,
    "mass-glass-front",
    7.64,
    3.72,
    0.012,
    guardGlass,
    0,
    GLASS_SHIELD_Y,
    1.5,
  );
  addBox(
    guard,
    "mass-glass-back",
    7.64,
    3.72,
    0.01,
    guardBackGlass,
    0,
    GLASS_SHIELD_Y,
    -1.5,
  );
  addBox(
    guard,
    "mass-glass-left",
    0.012,
    3.72,
    3.0,
    guardSideGlass,
    -3.82,
    GLASS_SHIELD_Y,
    0,
  );
  addBox(
    guard,
    "mass-glass-right",
    0.012,
    3.72,
    3.0,
    guardSideGlass,
    3.82,
    GLASS_SHIELD_Y,
    0,
  );
  addBox(guard, "mass-glass-top", 7.66, 0.018, 3.04, guardGlass, 0, 4.168, 0);
  addBox(
    guard,
    "mass-glass-rim-front-top",
    7.64,
    0.034,
    0.034,
    glassEdge,
    0,
    4.16,
    1.515,
  );
  addBox(
    guard,
    "mass-glass-rim-front-bottom",
    7.64,
    0.034,
    0.034,
    glassEdge,
    0,
    0.46,
    1.515,
  );
  for (const x of [-3.82, 3.82]) {
    addBox(
      guard,
      `mass-glass-rim-front-side-${x}`,
      0.034,
      3.7,
      0.034,
      glassEdge,
      x,
      GLASS_SHIELD_Y,
      1.515,
    );
  }

  const guardVerticalEdges = new T.InstancedMesh(
    new T.BoxGeometry(0.02, 3.72, 0.02),
    glassEdge,
    4,
  );
  guardVerticalEdges.name = "mass-glass-edge-v-instances";
  let guardIndex = 0;
  for (const x of [-3.83, 3.83]) {
    for (const z of [-1.5, 1.5]) {
      instanceDummy.rotation.set(0, 0, 0);
      instanceDummy.scale.set(1, 1, 1);
      instanceDummy.position.set(x, GLASS_SHIELD_Y, z);
      instanceDummy.updateMatrix();
      guardVerticalEdges.setMatrixAt(guardIndex++, instanceDummy.matrix);
    }
  }
  guard.add(guardVerticalEdges);

  const guardTopEdges = new T.InstancedMesh(
    new T.BoxGeometry(7.66, 0.02, 0.02),
    glassEdge,
    2,
  );
  guardTopEdges.name = "mass-glass-edge-t-instances";
  [-1.5, 1.5].forEach((z, index) => {
    instanceDummy.position.set(0, 4.16, z);
    instanceDummy.updateMatrix();
    guardTopEdges.setMatrixAt(index, instanceDummy.matrix);
  });
  guard.add(guardTopEdges);

  const guardCaps = new T.InstancedMesh(
    new T.BoxGeometry(0.26, 0.085, 0.18),
    brass,
    4,
  );
  guardCaps.name = "mass-guard-cap-instances";
  guardIndex = 0;
  for (const x of [-3.76, 3.76]) {
    for (const z of [-1.43, 1.43]) {
      instanceDummy.position.set(x, 4.13, z);
      instanceDummy.updateMatrix();
      guardCaps.setMatrixAt(guardIndex++, instanceDummy.matrix);
    }
  }
  guard.add(guardCaps);

  const guardHinges = new T.InstancedMesh(
    new T.CylinderGeometry(0.07, 0.07, 0.09, 18),
    brassSoft,
    4,
  );
  guardHinges.name = "mass-guard-hinge-instances";
  guardIndex = 0;
  for (const x of [-3.85, 3.85]) {
    for (const z of [-1.22, 1.22]) {
      instanceDummy.rotation.set(0, 0, Math.PI / 2);
      instanceDummy.position.set(x, 2.42, z);
      instanceDummy.updateMatrix();
      guardHinges.setMatrixAt(guardIndex++, instanceDummy.matrix);
    }
  }
  guard.add(guardHinges);
  addCylinder(
    guard,
    "mass-top-knob-base",
    0.17,
    0.17,
    0.12,
    brass,
    0,
    4.24,
    0,
    "y",
    24,
  );
  addCylinder(
    guard,
    "mass-top-knob-stem",
    0.075,
    0.075,
    0.09,
    brassSoft,
    0,
    4.335,
    0,
    "y",
    20,
  );
  const topKnob = new T.Mesh(new T.SphereGeometry(0.115, 20, 12), brass);
  topKnob.name = "mass-top-knob";
  topKnob.scale.y = 0.72;
  topKnob.position.y = 4.42;
  guard.add(topKnob);

  // —— 石墨天平骨架 ——
  const balance = new T.Group();
  balance.name = "mass-balance";
  root.add(balance);
  addBox(
    balance,
    "mass-balance-pedestal",
    0.98,
    0.17,
    0.7,
    graphite,
    0,
    0.525,
    0,
  );
  addBox(
    balance,
    "mass-balance-column",
    0.56,
    2.18,
    0.46,
    graphite,
    0,
    1.65,
    -0.02,
  );
  for (const x of [-1.25, 1.25]) {
    addBox(
      balance,
      `mass-balance-arm-${x}`,
      2.08,
      0.13,
      0.42,
      graphite,
      x,
      0.515,
      0,
    );
  }
  for (const x of [-2.44, 2.44]) {
    addBox(
      balance,
      `mass-balance-foot-${x}`,
      0.62,
      0.105,
      0.72,
      graphiteDark,
      x,
      0.49,
      0,
    );
    addCylinder(
      balance,
      `mass-balance-foot-bolt-${x}`,
      0.065,
      0.065,
      0.035,
      brass,
      x,
      0.56,
      0.3,
      "y",
      18,
    );
  }
  for (const x of [-2.15, 2.15]) {
    addBox(
      balance,
      `mass-balance-upright-${x}`,
      0.24,
      0.68,
      0.42,
      graphite,
      x,
      0.88,
      -0.02,
    );
    addCylinder(
      balance,
      `mass-balance-pivot-${x}`,
      0.115,
      0.115,
      0.075,
      brass,
      x,
      1.18,
      0.245,
      "z",
      22,
    );
    addCylinder(
      balance,
      `mass-balance-lower-pin-${x}`,
      0.055,
      0.055,
      0.075,
      brassSoft,
      x,
      0.79,
      0.235,
      "z",
      18,
    );
  }

  // —— 黄铜横梁与中央指针窗口 ——
  const beamGroup = new T.Group();
  beamGroup.name = "mass-beam";
  beamGroup.position.set(0, 1.185, 0.33);
  balance.add(beamGroup);
  addBox(
    beamGroup,
    "mass-beam-upper",
    4.45,
    0.068,
    0.14,
    brass,
    0,
    0.055,
    0.01,
  );
  addBox(
    beamGroup,
    "mass-beam-lower",
    4.25,
    0.048,
    0.12,
    brassSoft,
    0,
    -0.105,
    0.01,
  );
  addCylinder(
    beamGroup,
    "mass-beam-center-pivot",
    0.105,
    0.105,
    0.095,
    brass,
    0,
    0,
    0.12,
    "z",
    24,
  );
  for (const x of [-2.15, 2.15]) {
    addBox(
      beamGroup,
      `mass-beam-end-${x}`,
      0.19,
      0.28,
      0.2,
      graphiteDark,
      x,
      -0.025,
      0.01,
    );
    addCylinder(
      beamGroup,
      `mass-beam-end-pin-${x}`,
      0.045,
      0.045,
      0.22,
      brass,
      x,
      -0.025,
      0.075,
      "z",
      16,
    );
  }
  for (const side of [-1, 1]) {
    addBox(
      beamGroup,
      `mass-hanger-${side < 0 ? "left" : "right"}`,
      0.065,
      0.3,
      0.085,
      brassSoft,
      side * 2.25,
      0.04,
      0.08,
    );
    addCylinder(
      beamGroup,
      `mass-hanger-eye-${side < 0 ? "left" : "right"}`,
      0.05,
      0.05,
      0.13,
      brass,
      side * 2.25,
      0.045,
      0.115,
      "z",
      18,
    );
  }

  addBox(
    balance,
    "mass-window-frame",
    0.67,
    1.78,
    0.08,
    graphiteDark,
    0,
    1.93,
    0.255,
  );
  addBox(
    balance,
    "mass-window-back",
    0.61,
    1.56,
    0.035,
    graphiteDark,
    0,
    1.93,
    0.305,
  );
  addBox(
    balance,
    "mass-window-dial",
    0.53,
    1.46,
    0.018,
    dialFace,
    0,
    1.93,
    0.326,
  );
  addBox(
    balance,
    "mass-window-bezel-top",
    0.76,
    0.085,
    0.16,
    brass,
    0,
    2.805,
    0.33,
  );
  addBox(
    balance,
    "mass-window-bezel-bottom",
    0.76,
    0.085,
    0.16,
    brass,
    0,
    1.055,
    0.33,
  );
  for (const x of [-0.335, 0.335]) {
    addBox(
      balance,
      `mass-window-bezel-side-${x}`,
      0.085,
      1.68,
      0.16,
      brassSoft,
      x,
      1.93,
      0.33,
    );
  }
  addBox(
    balance,
    "mass-scale-tick-0",
    0.026,
    0.115,
    0.016,
    orangeNeedle,
    0,
    2.65,
    0.347,
  );
  const scaleTicks = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    brassSoft,
    10,
  );
  scaleTicks.name = "mass-scale-tick-instances";
  let tickIndex = 0;
  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    const angle = i * 0.04;
    const major = i % 5 === 0;
    instanceDummy.position.set(
      -1.38 * Math.sin(angle),
      1.27 + 1.38 * Math.cos(angle),
      0.347,
    );
    instanceDummy.rotation.set(0, 0, angle);
    instanceDummy.scale.set(major ? 0.026 : 0.014, major ? 0.095 : 0.065, 0.016);
    instanceDummy.updateMatrix();
    scaleTicks.setMatrixAt(tickIndex++, instanceDummy.matrix);
  }
  scaleTicks.instanceMatrix.needsUpdate = true;
  balance.add(scaleTicks);
  addBox(
    balance,
    "mass-window-glass",
    0.61,
    1.58,
    0.012,
    guardGlass,
    0,
    1.93,
    0.335,
  );
  addBox(
    balance,
    "mass-window-top-bar",
    0.72,
    0.12,
    0.16,
    brass,
    0,
    2.83,
    0.24,
  );
  for (const x of [-0.3, 0.3]) {
    addCylinder(
      balance,
      `mass-window-top-pin-${x}`,
      0.055,
      0.055,
      0.055,
      brassSoft,
      x,
      2.83,
      0.33,
      "z",
      18,
    );
  }
  addCylinder(
    balance,
    "mass-window-bottom-pivot",
    0.07,
    0.07,
    0.065,
    brass,
    0,
    1.22,
    0.34,
    "z",
    20,
  );
  addCylinder(
    balance,
    "mass-safety-indicator-seat",
    0.062,
    0.072,
    0.05,
    brass,
    0,
    2.915,
    0.33,
    "y",
    22,
  );
  const safetyLamp = new T.Mesh(
    new T.SphereGeometry(0.058, 20, 12),
    safetyIndicator,
  );
  safetyLamp.name = "mass-safety-indicator";
  safetyLamp.position.set(0, 2.97, 0.33);
  safetyLamp.scale.y = 0.82;
  balance.add(safetyLamp);

  const needleGroup = new T.Group();
  needleGroup.name = "mass-balance-pointer";
  needleGroup.position.set(0, 1.27, 0.37);
  balance.add(needleGroup);
  addBox(
    needleGroup,
    "mass-needle",
    0.025,
    1.34,
    0.022,
    orangeNeedle,
    0,
    0.67,
    0,
  );
  addCylinder(
    needleGroup,
    "mass-needle-pivot-cap",
    0.045,
    0.045,
    0.036,
    brass,
    0,
    0,
    0.02,
    "z",
    18,
  );
  addBox(
    needleGroup,
    "mass-needle-tail",
    0.034,
    0.2,
    0.024,
    orangeNeedle,
    0,
    -0.1,
    -0.004,
  );

  // —— 左右黄铜托盘 ——
  const panProfile: Array<[number, number]> = [
    [0, 0],
    [0.78, 0],
    [0.9, 0.02],
    [0.98, 0.068],
    [1.0, 0.095],
    [0.95, 0.095],
    [0.88, 0.048],
    [0.79, 0.03],
    [0, 0.03],
  ];
  const leftPanGroup = new T.Group();
  leftPanGroup.name = "mass-pan-left";
  leftPanGroup.position.set(-2.25, PAN_Y, 0);
  root.add(leftPanGroup);
  profileMesh(leftPanGroup, "mass-pan-left-dish", panProfile, brass, 48);
  addCylinder(
    leftPanGroup,
    "mass-pan-left-stem",
    0.075,
    0.09,
    0.2,
    brassSoft,
    0,
    -0.1,
    0,
    "y",
    20,
  );
  addBox(
    leftPanGroup,
    "mass-pan-left-hanger",
    0.075,
    0.26,
    0.075,
    brassSoft,
    0,
    -0.1,
    0.29,
  );
  addTorus(
    leftPanGroup,
    "mass-pan-left-hanger-eye",
    0.075,
    0.018,
    brass,
    0,
    -0.2,
    0.29,
    8,
    24,
  );
  addCylinder(
    leftPanGroup,
    "mass-pan-left-contact-pad",
    0.45,
    0.47,
    0.053,
    graphiteDark,
    0,
    PAN_SURFACE - 0.0265,
    0,
    "y",
    32,
  );
  addTorus(
    leftPanGroup,
    "mass-pan-left-contact-ring",
    0.465,
    0.014,
    brassSoft,
    0,
    PAN_SURFACE - 0.018,
    0,
    8,
    34,
  );

  const rightPanGroup = new T.Group();
  rightPanGroup.name = "mass-pan-right";
  rightPanGroup.position.set(2.25, PAN_Y, 0);
  root.add(rightPanGroup);
  profileMesh(rightPanGroup, "mass-pan-right-dish", panProfile, brass, 48);
  addCylinder(
    rightPanGroup,
    "mass-pan-right-stem",
    0.075,
    0.09,
    0.2,
    brassSoft,
    0,
    -0.1,
    0,
    "y",
    20,
  );
  addBox(
    rightPanGroup,
    "mass-pan-right-hanger",
    0.075,
    0.26,
    0.075,
    brassSoft,
    0,
    -0.1,
    0.29,
  );
  addTorus(
    rightPanGroup,
    "mass-pan-right-hanger-eye",
    0.075,
    0.018,
    brass,
    0,
    -0.2,
    0.29,
    8,
    24,
  );
  addCylinder(
    rightPanGroup,
    "mass-pan-right-contact-pad",
    0.5,
    0.52,
    0.053,
    brassSoft,
    0,
    PAN_SURFACE - 0.0265,
    0,
    "y",
    32,
  );
  for (const [side, group] of [
    ["left", leftPanGroup],
    ["right", rightPanGroup],
  ] as const) {
    const firstAngle = 0.25;
    addCylinder(
      group,
      `mass-pan-${side}-rivet-0`,
      0.028,
      0.028,
      0.018,
      brassSoft,
      Math.cos(firstAngle) * 0.86,
      0.062,
      Math.sin(firstAngle) * 0.86,
      "y",
      14,
    );
    const rivets = new T.InstancedMesh(
      new T.CylinderGeometry(0.028, 0.028, 0.018, 14),
      brassSoft,
      5,
    );
    rivets.name = `mass-pan-${side}-rivet-instances`;
    for (let i = 1; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.25;
      instanceDummy.position.set(
        Math.cos(angle) * 0.86,
        0.062,
        Math.sin(angle) * 0.86,
      );
      instanceDummy.rotation.set(0, 0, 0);
      instanceDummy.scale.set(1, 1, 1);
      instanceDummy.updateMatrix();
      rivets.setMatrixAt(i - 1, instanceDummy.matrix);
    }
    rivets.instanceMatrix.needsUpdate = true;
    group.add(rivets);
  }

  // —— 右盘黄铜砝码 ——
  const weightsGroup = new T.Group();
  weightsGroup.name = "mass-weights";
  weightsGroup.position.y = PAN_SURFACE - 0.002;
  rightPanGroup.add(weightsGroup);
  const makeWeight = (
    name: string,
    x: number,
    z: number,
    radius: number,
    height: number,
  ) => {
    const group = new T.Group();
    group.name = name;
    group.position.set(x, 0, z);
    weightsGroup.add(group);

    const baseHeight = height * 0.13;
    const bodyHeight = height * 0.58;
    const shoulderHeight = height * 0.29;
    addCylinder(
      group,
      `${name}-base-lip`,
      radius * 1.07,
      radius * 1.07,
      baseHeight,
      weightShadow,
      0,
      baseHeight / 2,
      0,
      "y",
      24,
    );
    addCylinder(
      group,
      `${name}-body`,
      radius * 0.92,
      radius * 1.02,
      bodyHeight,
      weightBrass,
      0,
      baseHeight + bodyHeight / 2,
      0,
      "y",
      24,
    );
    addCylinder(
      group,
      `${name}-shoulder`,
      radius * 0.68,
      radius * 0.9,
      shoulderHeight,
      weightBrass,
      0,
      baseHeight + bodyHeight + shoulderHeight / 2,
      0,
      "y",
      24,
    );
    addTorus(
      group,
      `${name}-base-ring`,
      radius * 0.98,
      radius * 0.045,
      weightShadow,
      0,
      baseHeight + 0.006,
      0,
      6,
      22,
    );
    addTorus(
      group,
      `${name}-shoulder-ring`,
      radius * 0.76,
      radius * 0.032,
      weightShadow,
      0,
      baseHeight + bodyHeight,
      0,
      6,
      20,
    );
    addCylinder(
      group,
      `${name}-neck-flange`,
      radius * 0.38,
      radius * 0.4,
      0.045,
      weightShadow,
      0,
      height + 0.022,
      0,
      "y",
      20,
    );
    addCylinder(
      group,
      `${name}-neck`,
      radius * 0.26,
      radius * 0.3,
      0.07,
      weightBrass,
      0,
      height + 0.08,
      0,
      "y",
      18,
    );
    const knob = new T.Mesh(
      new T.SphereGeometry(radius * 0.38, 18, 12),
      weightBrass,
    );
    knob.name = `${name}-knob`;
    knob.scale.y = 0.68;
    knob.position.y = height + 0.16;
    group.add(knob);
    addTorus(
      group,
      `${name}-knob-seat`,
      radius * 0.27,
      radius * 0.035,
      weightShadow,
      0,
      height + 0.115,
      0,
      6,
      18,
    );
    return group;
  };
  const bigWeight = makeWeight("mass-weight-large", 0, 0.04, 0.17, 0.52);
  makeWeight("mass-weight-left", -0.41, 0.01, 0.13, 0.42);
  makeWeight("mass-weight-right", 0.4, 0.03, 0.12, 0.36);
  const trimWeight = makeWeight("mass-weight-trim", 0.23, 0.24, 0.065, 0.18);
  trimWeight.visible = false;

  // —— 前侧质量调节旋钮 ——
  const massDial = new T.Group();
  massDial.name = "mass-dial";
  massDial.position.set(0, 0.53, 0.39);
  balance.add(massDial);
  addCylinder(
    massDial,
    "mass-dial-face",
    0.09,
    0.09,
    0.055,
    brass,
    0,
    0,
    0,
    "z",
    24,
  );
  addBox(
    massDial,
    "mass-dial-marker",
    0.018,
    0.05,
    0.012,
    graphiteDark,
    0,
    0.034,
    0.034,
  );

  // —— 左侧密闭反应瓶、气球与气泡 ——
  const flaskRoot = new T.Group();
  flaskRoot.name = "mass-flask";
  flaskRoot.position.set(FLASK_ON_X, PAN_Y + PAN_SURFACE + 0.005, 0.02);
  root.add(flaskRoot);

  const flaskProfile: Array<[number, number]> = [
    [0, 0],
    [0.46, 0],
    [0.52, 0.04],
    [0.48, 0.18],
    [0.3, 0.94],
    [0.21, 1.22],
    [0.19, 1.39],
    [0.17, 1.42],
    [0.15, 1.39],
    [0.165, 1.22],
    [0.25, 0.95],
    [0.43, 0.2],
    [0.47, 0.08],
    [0.43, 0.035],
    [0, 0.035],
  ];
  const flaskBody = profileMesh(
    flaskRoot,
    "mass-flask-body",
    flaskProfile,
    flaskGlass,
    36,
  );
  const liquidMesh = profileMesh(
    flaskRoot,
    "mass-liquid",
    [
      [0, 0.045],
      [0.44, 0.045],
      [0.39, 0.54],
      [0, 0.54],
    ],
    liquidMat,
    32,
  );
  addTorus(
    flaskRoot,
    "mass-flask-rim",
    0.185,
    0.022,
    flaskGlass,
    0,
    1.418,
    0,
    8,
    28,
  );
  addTorus(
    flaskRoot,
    "mass-flask-shoulder-ring",
    0.315,
    0.018,
    glassEdge,
    0,
    0.94,
    0,
    8,
    32,
  );
  addTorus(
    flaskRoot,
    "mass-flask-foot-ring",
    0.47,
    0.02,
    glassEdge,
    0,
    0.04,
    0,
    8,
    32,
  );
  addTorus(
    flaskRoot,
    "mass-liquid-surface-ring",
    0.395,
    0.014,
    liquidMat,
    0,
    0.54,
    0,
    8,
    32,
  );

  const bubbleGroup = new T.Group();
  bubbleGroup.name = "mass-bubbles";
  flaskRoot.add(bubbleGroup);
  const bubbleGeo = new T.SphereGeometry(0.032, 10, 8);
  const bubbleInstances = new T.InstancedMesh(bubbleGeo, bubbleMat, 15);
  bubbleInstances.name = "mass-bubble-instances";
  bubbleInstances.instanceMatrix.setUsage(T.DynamicDrawUsage);
  bubbleInstances.frustumCulled = false;
  bubbleInstances.count = 0;
  bubbleGroup.add(bubbleInstances);

  const sealGroup = new T.Group();
  sealGroup.name = "mass-seal";
  sealGroup.position.set(0, 1.42, 0.015);
  flaskRoot.add(sealGroup);

  const stopperGroup = new T.Group();
  stopperGroup.name = "mass-stopper";
  stopperGroup.position.set(0, 0.05, 0);
  sealGroup.add(stopperGroup);
  addCylinder(
    stopperGroup,
    "mass-stopper-body",
    0.18,
    0.21,
    0.17,
    rubberOrangeDark,
    0,
    0,
    0,
    "y",
    24,
  );
  addTorus(
    stopperGroup,
    "mass-stopper-seal",
    0.19,
    0.022,
    rubberOrangeDark,
    0,
    -0.065,
    0,
    8,
    26,
  );
  addTorus(
    stopperGroup,
    "mass-stopper-flange",
    0.178,
    0.034,
    rubberOrangeDark,
    0,
    0.082,
    0,
    8,
    28,
  );

  const balloonConnector = new T.Group();
  balloonConnector.name = "mass-balloon-connector";
  balloonConnector.position.set(0, 0.2, -0.005);
  sealGroup.add(balloonConnector);
  addCylinder(
    balloonConnector,
    "mass-stopper-neck",
    0.11,
    0.135,
    0.13,
    rubberOrangeDark,
    0,
    -0.02,
    0,
    "y",
    24,
  );
  addTorus(
    balloonConnector,
    "mass-balloon-tie",
    0.145,
    0.03,
    rubberOrangeDark,
    0,
    0.052,
    0,
    8,
    26,
  );

  const balloonGroup = new T.Group();
  balloonGroup.name = "mass-balloon-group";
  balloonGroup.position.set(0, 0.2, -0.005);
  balloonGroup.rotation.z = -0.17;
  sealGroup.add(balloonGroup);
  const balloonMesh = profileMesh(
    balloonGroup,
    "mass-balloon",
    [
      [0.125, 0.02],
      [0.17, 0.07],
      [0.225, 0.15],
      [0.31, 0.32],
      [0.36, 0.54],
      [0.35, 0.75],
      [0.27, 0.92],
      [0.12, 1.02],
      [0, 1.05],
    ],
    rubberOrange,
    40,
  );

  const escapeGroup = new T.Group();
  escapeGroup.name = "mass-escape-gas";
  escapeGroup.position.set(0, 1.48, 0.02);
  flaskRoot.add(escapeGroup);
  const escapeGeo = new T.SphereGeometry(0.06, 10, 8);
  const escapeInstances = new T.InstancedMesh(escapeGeo, escapeMat, 4);
  escapeInstances.name = "mass-escape-instances";
  escapeInstances.instanceMatrix.setUsage(T.DynamicDrawUsage);
  escapeInstances.frustumCulled = false;
  escapeInstances.count = 0;
  escapeGroup.add(escapeInstances);

  // —— 点击/拖动绑定：装置位置、密封方式、去皮与反应物质量 ——
  bind(flaskRoot, "onPan");
  bind(flaskBody, "onPan");
  bind(liquidMesh, "onPan");
  bind(sealGroup, "seal");
  bind(stopperGroup, "seal");
  bind(balloonMesh, "seal");
  bind(weightsGroup, "tare");
  bind(bigWeight, "tare");
  bind(needleGroup, "reactantMass");
  bind(massDial, "reactantMass");

  const update = (p: Params, t: number, values: Params) => {
    const time = clamp(num(t, 0), 0, 1);
    const off = clamp(num(p.onPan, 0), 0, 1);
    const seal = Math.round(clamp(num(p.seal, 0), 0, 2));
    const reactantMass = clamp(num(p.reactantMass, 15), 5, 60);
    const tare = clamp(num(p.tare, 0), 0, 4);
    const needle = clamp(num(values.needle, 0), -1, 1);
    const balloonFill = clamp(num(values.balloonFill, 0.35), 0, 1);
    const bubbleLevel = clamp(num(values.bubbleLevel, time), 0, 1);
    const overload = num(values.overload, 0) > 0.5;
    const pressureLimited = num(values.pressureLimited, 0) > 0.5;

    needleGroup.rotation.z = needle * 0.2;
    beamGroup.rotation.z = needle * 0.03;
    leftPanGroup.position.y = PAN_Y - needle * PAN_TILT;
    rightPanGroup.position.y = PAN_Y + needle * PAN_TILT;

    const onY = PAN_Y - needle * PAN_TILT + PAN_SURFACE + 0.005;
    const moveK = smooth(clamp(off / 0.65, 0, 1));
    const lowerK = smooth(clamp((off - 0.65) / 0.35, 0, 1));
    const carryY = onY + 0.03;
    flaskRoot.position.set(
      FLASK_ON_X + (FLASK_OFF_X - FLASK_ON_X) * moveK,
      carryY + (FLASK_REST_Y - carryY) * lowerK,
      0.02 + (FLASK_OFF_Z - 0.02) * moveK,
    );
    flaskRoot.rotation.y = off * 0.1;

    if (seal === 0) {
      stopperGroup.position.set(0, 0.05, 0);
      stopperGroup.rotation.set(0, 0, 0);
    } else if (seal === 1) {
      stopperGroup.position.set(0.64, -1.365, 0.26);
      stopperGroup.rotation.set(0, 0, 0);
    } else {
      stopperGroup.position.set(0.06, 0.06, 0.025);
      stopperGroup.rotation.set(0.04, 0, 0.18);
    }

    balloonGroup.visible = seal !== 1;
    const fill = seal === 1 ? 0.12 : balloonFill;
    const fillNorm = clamp((fill - 0.12) / 0.88, 0, 1);
    const inflation = smooth(fillNorm);
    const wobble =
      Math.sin(time * Math.PI * 6) * 0.008 * inflation * (1 - inflation * 0.5);
    const bx = 0.76 + inflation * 0.28 + wobble;
    const by = 0.64 + inflation * 0.31 - wobble * 0.35;
    balloonGroup.scale.set(1, 1, 1);
    balloonGroup.rotation.z = -0.17 + inflation * 0.12 + wobble * 0.4;
    balloonMesh.scale.set(bx, by, bx);

    massDial.rotation.z = ((reactantMass - 5) / 55) * Math.PI * 2;
    liquidMesh.scale.y = 0.88 + 0.18 * (reactantMass / 60);
    if (bubbleLevel < 0.015) {
      bubbleInstances.count = 0;
    } else {
      bubbleInstances.count = 15;
      for (let i = 0; i < 15; i++) {
        const phase = (time * 2.1 + i * 0.173) % 1;
        const angle = i * 2.399;
        const radius = 0.15 + 0.18 * (1 - phase);
        instanceDummy.position.set(
          Math.cos(angle) * radius,
          0.13 + phase * 0.38,
          Math.sin(angle) * radius * 0.72,
        );
        instanceDummy.rotation.set(0, 0, 0);
        instanceDummy.scale.setScalar((0.58 + phase * 0.48) * bubbleLevel);
        instanceDummy.updateMatrix();
        bubbleInstances.setMatrixAt(i, instanceDummy.matrix);
      }
      bubbleInstances.instanceMatrix.needsUpdate = true;
    }

    const escapeCount =
      seal !== 0 && bubbleLevel > 0.02 ? (seal === 1 ? 4 : 2) : 0;
    escapeInstances.count = escapeCount;
    for (let i = 0; i < escapeCount; i++) {
      const phase = (time * 1.8 + i * 0.23) % 1;
      if (seal === 1) {
        instanceDummy.position.set(
          Math.sin(i * 1.7 + time * 5.2) * 0.1,
          0.18 + phase * 1.02,
          Math.cos(i * 1.3 + time * 4.1) * 0.08,
        );
        instanceDummy.scale.setScalar(0.65 + phase * 0.8);
      } else {
        instanceDummy.position.set(
          0.22 + phase * 0.55,
          0.14 + phase * 0.58,
          (i === 0 ? -1 : 1) * (0.06 + phase * 0.12),
        );
        instanceDummy.scale.setScalar(0.45 + phase * 0.52);
      }
      instanceDummy.rotation.set(0, 0, 0);
      instanceDummy.updateMatrix();
      escapeInstances.setMatrixAt(i, instanceDummy.matrix);
    }
    escapeInstances.instanceMatrix.needsUpdate = true;

    trimWeight.visible = tare > 0.05;
    trimWeight.scale.y = 0.65 + 0.35 * (tare / 4);
    orangeNeedle.emissiveIntensity = overload || pressureLimited ? 0.58 : 0.25;

    const reactionActive = bubbleLevel > 0.02;
    const fault = overload || pressureLimited;
    const statusColor = fault
      ? 0xff4d3d
      : seal === 1 && reactionActive
        ? 0xff623d
        : seal === 2 && reactionActive
          ? 0xf2a33a
          : 0x45d6a8;
    const statusIntensity = fault
      ? 1.2
      : seal === 0
        ? 0.42 + (reactionActive ? 0.18 : 0)
        : reactionActive
          ? 1.02
          : 0.68;
    safetyIndicator.color.setHex(statusColor);
    safetyIndicator.emissive.setHex(statusColor);
    safetyIndicator.emissiveIntensity = statusIntensity;
    const statusPulse = fault
      ? 1 + Math.sin(time * Math.PI * 8) * 0.07
      : reactionActive && seal !== 0
        ? 1 + Math.sin(time * Math.PI * 5) * 0.035
        : 1;
    safetyLamp.scale.set(statusPulse, statusPulse * 0.82, statusPulse);
  };

  update({ seal: 0, reactantMass: 15, tare: 0, onPan: 0 }, 0, {
    needle: 0,
    balloonFill: 0.35,
    bubbleLevel: 0,
    overload: 0,
    pressureLimited: 0,
  });
  return update;
};
