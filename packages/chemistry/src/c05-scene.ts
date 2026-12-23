import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Build } from "./types.ts";

const clamp01 = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

const readIndex = (
  p: Record<string, number>,
  key: string,
  fallback: number,
  max: number,
) =>
  Math.min(
    max,
    Math.max(0, Math.round(Number.isFinite(p[key]) ? p[key] : fallback)),
  );

const seeded = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

const material = (
  color: number,
  roughness: number,
  metalness: number,
  extra: T.MeshPhysicalMaterialParameters = {},
) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0,
    envMapIntensity: 0.32,
    specularIntensity: 0.28,
    ...extra,
  });

const addMesh = <G extends T.BufferGeometry>(
  parent: T.Object3D,
  geometry: G,
  surface: T.Material,
  name: string,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
) => {
  const mesh = new T.Mesh(geometry, surface);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = castShadow;
  parent.add(mesh);
  return mesh;
};

const rounded = (
  parent: T.Object3D,
  name: string,
  w: number,
  h: number,
  d: number,
  radius: number,
  surface: T.Material,
  x = 0,
  y = 0,
  z = 0,
) =>
  addMesh(
    parent,
    new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2, h / 2, d / 2)),
    surface,
    name,
    x,
    y,
    z,
  );

const cylinder = (
  parent: T.Object3D,
  name: string,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  surface: T.Material,
  x = 0,
  y = 0,
  z = 0,
  axis: "x" | "y" | "z" = "y",
  segments = 32,
  open = false,
) => {
  const mesh = addMesh(
    parent,
    new T.CylinderGeometry(radiusTop, radiusBottom, height, segments, 1, open),
    surface,
    name,
    x,
    y,
    z,
  );
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  return mesh;
};

const beamGeometry = () => new T.CylinderGeometry(1, 1, 1, 18);
const up = new T.Vector3(0, 1, 0);

const placeBeam = (
  mesh: T.Mesh,
  from: T.Vector3,
  to: T.Vector3,
  radius: number,
) => {
  const delta = to.clone().sub(from);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.scale.set(radius, delta.length(), radius);
  mesh.quaternion.setFromUnitVectors(up, delta.normalize());
};

export const build: Build = (root, bind) => {
  root.name = "c05-gas-preparation";

  const ivory = material(0xd8d0bf, 0.68, 0.02);
  const ivorySoft = material(0xb9b09d, 0.76, 0.02);
  const graphite = material(0x34383b, 0.58, 0.42);
  const graphiteSoft = material(0x555b5e, 0.68, 0.34);
  const rubber = material(0x171a1c, 0.92, 0);
  const brass = material(0xa78750, 0.46, 0.72, { envMapIntensity: 0.34 });
  const brassDark = material(0x705a35, 0.56, 0.66);
  const terracotta = material(0xb64f39, 0.7, 0.02);
  const darkReagent = material(0x22272b, 0.88, 0.04);
  const marble = material(0xd6cfc0, 0.9, 0.01);
  const glass = material(0xd7e7e6, 0.26, 0, {
    transparent: true,
    opacity: 0.3,
    transmission: 0.48,
    ior: 1.45,
    thickness: 0.06,
    depthWrite: false,
    side: T.DoubleSide,
    envMapIntensity: 0.3,
    specularIntensity: 0.2,
  });
  const glassEdge = material(0xb9d0d1, 0.34, 0, {
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const water = material(0x8ebbc0, 0.36, 0, {
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const bubbleMat = material(0xe1efef, 0.2, 0, {
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const flowMat = material(0xc9dfe1, 0.34, 0, {
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const tubeCoreMat = material(0xe7f4f3, 0.3, 0, {
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const leakMat = material(0xd98558, 0.42, 0, {
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });

  // Instrument base and feet.
  rounded(root, "ivory-platform", 6.8, 0.2, 2.4, 0.075, ivory, 0, 0.16, 0);
  rounded(
    root,
    "platform-shadow-rail",
    6.45,
    0.055,
    2.15,
    0.025,
    ivorySoft,
    0,
    0.04,
    0,
  );
  for (const x of [-2.98, 2.98]) {
    for (const z of [-0.88, 0.88]) {
      cylinder(
        root,
        "base-foot",
        0.115,
        0.13,
        0.07,
        rubber,
        x,
        0.035,
        z,
        "y",
        24,
      );
    }
  }

  // Graphite support posts with brass collars.
  for (const side of [-1, 1]) {
    const x = side * 2.82;
    cylinder(
      root,
      "graphite-post",
      0.085,
      0.095,
      3.82,
      graphite,
      x,
      2.17,
      -0.28,
      "y",
      32,
    );
    cylinder(
      root,
      "brass-post-foot",
      0.14,
      0.16,
      0.17,
      brass,
      x,
      0.34,
      -0.28,
      "y",
      32,
    );
    cylinder(
      root,
      "post-cap",
      0.095,
      0.095,
      0.09,
      graphiteSoft,
      x,
      4.05,
      -0.28,
      "y",
      28,
    );
  }

  // Left conical flask.
  const flaskX = -1.55;
  const flaskY = 0.32;
  const flaskZ = 0.12;
  const flaskProfile = [
    new T.Vector2(0.045, 0),
    new T.Vector2(0.37, 0.035),
    new T.Vector2(0.54, 0.17),
    new T.Vector2(0.57, 0.34),
    new T.Vector2(0.5, 0.78),
    new T.Vector2(0.34, 1.3),
    new T.Vector2(0.25, 1.52),
    new T.Vector2(0.25, 1.9),
    new T.Vector2(0.29, 1.96),
  ];
  const flask = addMesh(
    root,
    new T.LatheGeometry(flaskProfile, 48),
    glass,
    "conical-flask",
    flaskX,
    flaskY,
    flaskZ,
    false,
  );
  flask.renderOrder = 2;

  const flaskRim = addMesh(
    root,
    new T.TorusGeometry(0.29, 0.045, 12, 44),
    glassEdge,
    "flask-rim",
    flaskX,
    2.3,
    flaskZ,
    false,
  );
  flaskRim.rotation.x = Math.PI / 2;

  const liquidProfile = [
    new T.Vector2(0.03, 0.04),
    new T.Vector2(0.33, 0.07),
    new T.Vector2(0.49, 0.18),
    new T.Vector2(0.52, 0.3),
    new T.Vector2(0.48, 0.59),
    new T.Vector2(0.42, 0.64),
  ];
  const flaskLiquid = addMesh(
    root,
    new T.LatheGeometry(liquidProfile, 40),
    water,
    "flask-liquid",
    flaskX,
    flaskY + 0.015,
    flaskZ,
    false,
  );
  flaskLiquid.renderOrder = 1;
  const flaskMeniscus = addMesh(
    root,
    new T.TorusGeometry(0.425, 0.012, 8, 40),
    water,
    "flask-meniscus",
    flaskX,
    flaskY + 0.64,
    flaskZ,
    false,
  );
  flaskMeniscus.rotation.x = Math.PI / 2;
  flaskMeniscus.renderOrder = 2;
  const flaskFootRing = addMesh(
    root,
    new T.TorusGeometry(0.39, 0.04, 10, 40),
    glassEdge,
    "flask-foot-ring",
    flaskX,
    flaskY + 0.105,
    flaskZ,
    false,
  );
  flaskFootRing.rotation.x = Math.PI / 2;
  flaskFootRing.renderOrder = 2;
  const flaskNeckCollar = addMesh(
    root,
    new T.TorusGeometry(0.255, 0.036, 10, 38),
    glassEdge,
    "flask-neck-collar",
    flaskX,
    flaskY + 1.76,
    flaskZ,
    false,
  );
  flaskNeckCollar.rotation.x = Math.PI / 2;
  flaskNeckCollar.renderOrder = 2;

  const reagentGroup = new T.Group();
  reagentGroup.name = "reagent-chunks";
  root.add(reagentGroup);
  const random = seeded(505);
  for (let i = 0; i < 30; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 0.34;
    const size = 0.055 + random() * 0.055;
    const chunk = addMesh(
      reagentGroup,
      new T.DodecahedronGeometry(size, 0),
      darkReagent,
      "dark-reagent",
      flaskX + Math.cos(angle) * radius,
      flaskY + 0.055 + random() * 0.07,
      flaskZ + Math.sin(angle) * radius * 0.78,
    );
    chunk.rotation.set(random() * 2, random() * 2, random() * 2);
  }
  const marbleGroup = new T.Group();
  marbleGroup.name = "marble-chunks";
  root.add(marbleGroup);
  for (let i = 0; i < 24; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 0.34;
    const size = 0.05 + random() * 0.06;
    const chunk = addMesh(
      marbleGroup,
      new T.DodecahedronGeometry(size, 0),
      marble,
      "marble-reagent",
      flaskX + Math.cos(angle) * radius,
      flaskY + 0.055 + random() * 0.07,
      flaskZ + Math.sin(angle) * radius * 0.78,
    );
    chunk.rotation.set(random() * 2, random() * 2, random() * 2);
  }

  // Vertical inlet stem, stopper and top connector.
  const inletTube = cylinder(
    root,
    "flask-inlet-tube",
    0.036,
    0.036,
    1.37,
    glassEdge,
    flaskX,
    2.135,
    flaskZ,
    "y",
    20,
    true,
  );
  inletTube.renderOrder = 2;
  const stopper = cylinder(
    root,
    "terracotta-stopper",
    0.305,
    0.235,
    0.26,
    terracotta,
    flaskX,
    2.45,
    flaskZ,
    "y",
    36,
  );
  const jointBand = addMesh(
    root,
    new T.TorusGeometry(0.31, 0.028, 10, 36),
    brassDark,
    "stopper-joint-band",
    flaskX,
    2.59,
    flaskZ,
  );
  jointBand.rotation.x = Math.PI / 2;

  // Left flask clamp and brass arm.
  const leftRing = addMesh(
    root,
    new T.TorusGeometry(0.325, 0.052, 12, 42),
    brass,
    "flask-clamp-ring",
    flaskX,
    2.2,
    flaskZ,
  );
  leftRing.rotation.x = Math.PI / 2;
  const leftBeam = addMesh(root, beamGeometry(), brass, "left-clamp-arm");
  placeBeam(
    leftBeam,
    new T.Vector3(-2.82, 2.2, -0.28),
    new T.Vector3(flaskX - 0.31, 2.2, flaskZ),
    0.055,
  );
  cylinder(
    root,
    "left-post-collar",
    0.135,
    0.135,
    0.19,
    brass,
    -2.82,
    2.2,
    -0.28,
    "y",
    28,
  );
  cylinder(
    root,
    "left-clamp-knob",
    0.07,
    0.07,
    0.08,
    brassDark,
    -2.98,
    2.2,
    -0.22,
    "x",
    20,
  );

  // Glass water trough on the right.
  const troughX = 1.23;
  const troughZ = 0.02;
  const troughBottom = 0.32;
  const trough = new T.Group();
  trough.name = "water-trough";
  root.add(trough);
  const troughW = 2.18;
  const troughH = 0.96;
  const troughD = 1.34;
  const glassBottom = rounded(
    trough,
    "trough-bottom",
    troughW,
    0.045,
    troughD,
    0.025,
    glass,
    troughX,
    troughBottom + 0.022,
    troughZ,
  );
  glassBottom.castShadow = false;
  for (const side of [-1, 1]) {
    const wallX = addMesh(
      trough,
      new RoundedBoxGeometry(0.045, troughH, troughD, 2, 0.018),
      glass,
      "trough-side-wall",
      troughX + side * (troughW / 2 - 0.022),
      troughBottom + troughH / 2,
      troughZ,
      false,
    );
    wallX.renderOrder = 2;
    const wallZ = addMesh(
      trough,
      new RoundedBoxGeometry(troughW, troughH, 0.045, 2, 0.018),
      glass,
      "trough-front-wall",
      troughX,
      troughBottom + troughH / 2,
      troughZ + side * (troughD / 2 - 0.022),
      false,
    );
    wallZ.renderOrder = 2;
  }
  const troughWater = addMesh(
    trough,
    new T.BoxGeometry(2.04, 1, 1.2),
    water,
    "trough-water",
    troughX,
    troughBottom + 0.32,
    troughZ,
    false,
  );
  troughWater.renderOrder = 1;

  // Inverted collection jar, with a closed dome and open mouth.
  const jarX = 1.23;
  const jarZ = 0.08;
  const jarGroup = new T.Group();
  jarGroup.name = "gas-jar";
  root.add(jarGroup);
  const jarH = 1.35;
  const jarR = 0.435;
  const jarProfile = [
    new T.Vector2(0.02, -jarH / 2),
    new T.Vector2(0.27, -jarH / 2),
    new T.Vector2(0.39, -jarH / 2 + 0.08),
    new T.Vector2(jarR, -jarH / 2 + 0.22),
    new T.Vector2(jarR, jarH / 2),
  ];
  const gasJar = addMesh(
    jarGroup,
    new T.LatheGeometry(jarProfile, 48),
    glass,
    "gas-jar-glass",
    0,
    0,
    0,
    false,
  );
  gasJar.renderOrder = 3;
  const jarRim = addMesh(
    jarGroup,
    new T.TorusGeometry(jarR, 0.038, 12, 48),
    glassEdge,
    "gas-jar-mouth",
    0,
    jarH / 2,
    0,
    false,
  );
  jarRim.rotation.x = Math.PI / 2;
  jarRim.renderOrder = 3;

  const jarWater = addMesh(
    jarGroup,
    new T.CylinderGeometry(jarR - 0.065, jarR - 0.065, 1, 36),
    water,
    "jar-collected-water",
    0,
    0,
    0,
    false,
  );
  jarWater.renderOrder = 1;
  const jarGasMat = material(0xa7cfd5, 0.36, 0, {
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  const jarGas = addMesh(
    jarGroup,
    new T.CylinderGeometry(jarR - 0.08, jarR - 0.08, 1, 32),
    jarGasMat,
    "collected-gas-volume",
    0,
    0,
    0,
    false,
  );
  jarGas.renderOrder = 1;

  const jarClampRing = addMesh(
    jarGroup,
    new T.TorusGeometry(jarR + 0.07, 0.045, 12, 44),
    brass,
    "gas-jar-clamp-ring",
    0,
    0,
    0,
  );
  jarClampRing.rotation.x = Math.PI / 2;

  const rightCollar = new T.Group();
  rightCollar.name = "right-post-clamp-head";
  root.add(rightCollar);
  cylinder(
    rightCollar,
    "right-post-collar",
    0.135,
    0.135,
    0.19,
    brass,
    2.82,
    0,
    -0.28,
    "y",
    28,
  );
  cylinder(
    rightCollar,
    "right-clamp-knob",
    0.07,
    0.07,
    0.085,
    brassDark,
    2.98,
    0,
    -0.21,
    "x",
    20,
  );
  const rightBeam = addMesh(root, beamGeometry(), brass, "right-clamp-arm");

  // Large frosted delivery tube following the target arch.
  const deliveryTube = addMesh(
    root,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new T.Vector3(flaskX, 2.82, flaskZ),
        new T.Vector3(-1.52, 3.48, 0.08),
        new T.Vector3(-1.02, 4.08, 0.02),
        new T.Vector3(-0.2, 4.28, 0.02),
        new T.Vector3(0.62, 3.82, 0.06),
        new T.Vector3(1.24, 3.02, 0.14),
        new T.Vector3(1.56, 2.04, 0.24),
        new T.Vector3(1.62, 0.88, 0.28),
        new T.Vector3(1.34, 0.62, 0.18),
        new T.Vector3(jarX, 1.55, jarZ),
      ]),
      64,
      0.055,
      12,
      false,
    ),
    glassEdge,
    "delivery-tube",
    0,
    0,
    0,
    false,
  );
  deliveryTube.renderOrder = 4;
  const initialTubeCurve = new T.CatmullRomCurve3([
    new T.Vector3(flaskX, 2.82, flaskZ),
    new T.Vector3(-1.24, 3.86, 0.04),
    new T.Vector3(-0.18, 4.22, 0.02),
    new T.Vector3(1.05, 3.2, 0.12),
    new T.Vector3(1.62, 1.55, 0.22),
    new T.Vector3(jarX, 1.5, jarZ),
  ]);
  const tubeCore = addMesh(
    root,
    new T.TubeGeometry(initialTubeCurve, 64, 0.018, 8, false),
    tubeCoreMat,
    "delivery-tube-core",
    0,
    0,
    0,
    false,
  );
  tubeCore.renderOrder = 4;
  const tubeMouth = addMesh(
    root,
    new T.TorusGeometry(0.058, 0.012, 8, 24),
    glassEdge,
    "tube-mouth-ring",
    0,
    0,
    0,
    false,
  );
  tubeMouth.renderOrder = 5;

  // Shared bubble geometry and deterministic animated bubbles.
  const bubbleGeometry = new T.SphereGeometry(0.028, 8, 6);
  type BubbleItem = {
    mesh: T.Mesh;
    phase: number;
    speed: number;
    nx: number;
    nz: number;
    size: number;
  };
  const makeBubbles = (
    name: string,
    count: number,
    surface: T.Material,
    parent: T.Object3D,
  ): BubbleItem[] => {
    const group = new T.Group();
    group.name = name;
    parent.add(group);
    return Array.from({ length: count }, () => {
      const mesh = addMesh(
        group,
        bubbleGeometry,
        surface,
        name + "-bubble",
        0,
        0,
        0,
        false,
      );
      return {
        mesh,
        phase: random(),
        speed: 0.22 + random() * 0.34,
        nx: random() * 2 - 1,
        nz: random() * 2 - 1,
        size: 0.55 + random() * 0.8,
      };
    });
  };
  const flaskBubbles = makeBubbles("flask-bubbles", 24, bubbleMat, root);
  const jarBubbles = makeBubbles("jar-bubbles", 24, bubbleMat, root);
  const mouthBubbles = makeBubbles("tube-mouth-bubbles", 14, bubbleMat, root);
  const flowBubbles = makeBubbles("tube-flow-bubbles", 12, flowMat, root);
  const leakPuffs = makeBubbles("leak-puffs", 9, leakMat, root);

  // Register direct manipulation targets.
  bind(flask, "reagent");
  bind(stopper, "seal");
  bind(gasJar, "gas");
  bind(jarRim, "orientation");
  bind(deliveryTube, "tube");
  bind(glassBottom, "method");
  bind(leftRing, "reagent");
  bind(jointBand, "seal");

  const tempA = new T.Vector3();
  const tempB = new T.Vector3();
  const zAxis = new T.Vector3(0, 0, 1);
  let tubeKey = "";
  let currentCurve = new T.CatmullRomCurve3([
    new T.Vector3(flaskX, 2.82, flaskZ),
    new T.Vector3(jarX, 1.5, jarZ),
  ]);

  return (p, t, values) => {
    const progress = clamp01(t);
    const gas = readIndex(p, "gas", 0, 1);
    const reagent = readIndex(p, "reagent", 0, 1);
    const method = readIndex(p, "method", 0, 2);
    const orientation = readIndex(p, "orientation", 0, 1);
    const seal = readIndex(p, "seal", 1, 1);
    const tubeDepth = clamp01(p.tube ?? 0.9);
    const fill = clamp01(values.fill ?? 0);
    const bubbles = clamp01(values.bubbles ?? 0);
    const flow = clamp01(values.flow ?? 0);
    const leak = clamp01(values.leak ?? 0);
    const jarWaterLevel = clamp01(values.jarWater ?? 0);
    const inverted = orientation === 0;
    const jarY = inverted ? 1.47 : 1.02;

    // Reagent, stopper seal and gas color.
    reagentGroup.visible = reagent === 0;
    marbleGroup.visible = reagent === 1;
    gasJar.material = glass;
    jarGasMat.color.setHex(gas === 0 ? 0xa7cfd5 : 0xd8d1bd);
    jointBand.material = seal ? brassDark : leakMat;

    // Jar pose and clamp linkage.
    jarGroup.position.set(jarX, jarY, jarZ);
    jarGroup.rotation.z = inverted ? Math.PI : 0;
    rightCollar.position.y = jarY;
    rightBeam.position.y = 0;
    placeBeam(
      rightBeam,
      tempA.set(2.82, jarY, -0.28),
      tempB.set(jarX + jarR + 0.08, jarY, jarZ),
      0.052,
    );

    // Trough water and collected jar volumes.
    const waterHeight = method === 0 ? 0.58 : 0;
    troughWater.scale.set(1, waterHeight, 1);
    troughWater.position.y = troughBottom + 0.045 + waterHeight / 2;
    troughWater.visible = method === 0;

    const waterH =
      method === 0 && inverted ? clamp01(jarWaterLevel) * (jarH - 0.14) : 0;
    jarWater.visible = waterH > 0.015;
    if (jarWater.visible) {
      jarWater.scale.set(1, waterH, 1);
      jarWater.position.y = jarH / 2 - 0.08 - waterH / 2;
    }

    const gasH = fill * (method === 0 ? 0.88 : 1) * (jarH - 0.14);
    jarGas.visible = gasH > 0.015;
    if (jarGas.visible) {
      jarGas.scale.set(1, gasH, 1);
      jarGas.position.y = -jarH / 2 + 0.09 + gasH / 2;
      jarGasMat.opacity = 0.05 + fill * 0.18;
    }

    // Rebuild the delivery tube only when its endpoint changes.
    const mouthY = inverted ? jarY - jarH / 2 : jarY + jarH / 2;
    const waterSurface = troughBottom + 0.045 + waterHeight;
    let endX = jarX;
    let endY: number;
    if (inverted) {
      if (method === 0) {
        const underMouthY = mouthY - 0.08;
        if (tubeDepth <= 0.35) {
          endX = jarX + 0.78;
          endY = mix(mouthY - 0.18, underMouthY, tubeDepth / 0.35);
        } else if (tubeDepth < 0.6) {
          endX = mix(jarX + 0.78, jarX + 0.02, (tubeDepth - 0.35) / 0.25);
          endY = underMouthY;
        } else {
          const insertion = clamp01((tubeDepth - 0.6) / 0.35);
          const deepY = Math.min(
            waterSurface - 0.08,
            mouthY + 0.02 + tubeDepth * 0.16,
          );
          endX = jarX + 0.02;
          endY = mix(mouthY + 0.025, deepY, insertion);
        }
      } else {
        endY = mouthY + 0.02 + tubeDepth * 0.16;
      }
    } else {
      const insertion = clamp01((tubeDepth - 0.15) / 0.8);
      endY = mouthY + 0.12 - insertion * (jarH - 0.25);
    }
    const tubeInsideJar =
      method === 0 &&
      inverted &&
      endY >= mouthY + 0.015 &&
      Math.abs(endX - jarX) < jarR - 0.08;
    const key = `${method}:${orientation}:${tubeDepth.toFixed(2)}:${jarY.toFixed(2)}`;
    if (key !== tubeKey) {
      tubeKey = key;
      const uprightGuideY = Math.min(mouthY + 0.08, endY);
      const points = [
        new T.Vector3(flaskX, 2.82, flaskZ),
        new T.Vector3(-1.52, 3.48, 0.08),
        new T.Vector3(-1.02, 4.08, 0.02),
        new T.Vector3(-0.2, 4.28, 0.02),
        ...(inverted
          ? [
              new T.Vector3(0.32, 3.81, 0.03),
              new T.Vector3(0.49, 2.16, 0.1),
              new T.Vector3(0.54, 0.91, 0.09),
              new T.Vector3(0.72, 0.565, 0.08),
              new T.Vector3(1.09, 0.535, 0.08),
              new T.Vector3(endX, endY, jarZ),
            ]
          : [
              new T.Vector3(0.62, 3.82, 0.06),
              new T.Vector3(1.24, 3.02, 0.14),
              new T.Vector3(1.42, 2.15, 0.22),
              new T.Vector3(1.32, mouthY + 0.28, 0.14),
              ...(uprightGuideY < endY - 0.01
                ? [new T.Vector3(jarX, uprightGuideY, jarZ)]
                : []),
              new T.Vector3(endX, endY, jarZ),
            ]),
      ];
      currentCurve = new T.CatmullRomCurve3(points);
      deliveryTube.geometry.dispose();
      tubeCore.geometry.dispose();
      deliveryTube.geometry = new T.TubeGeometry(
        currentCurve,
        72,
        0.055,
        14,
        false,
      );
      tubeCore.geometry = new T.TubeGeometry(currentCurve, 72, 0.018, 8, false);
    }
    currentCurve.getPointAt(1, tempA);
    tubeMouth.position.copy(tempA);
    currentCurve.getTangentAt(1, tempB).normalize();
    tubeMouth.quaternion.setFromUnitVectors(zAxis, tempB);

    // Flask bubbles: visible for a matched reaction even when the joint leaks.
    for (const item of flaskBubbles) {
      const local = (item.phase + progress * item.speed * 2.8) % 1;
      const y = flaskY + 0.08 + local * 0.56;
      const spread = 0.31 * (1 - local * 0.25);
      item.mesh.position.set(
        flaskX + item.nx * spread,
        y,
        flaskZ + item.nz * spread * 0.7,
      );
      item.mesh.scale.setScalar(item.size * (0.55 + bubbles * 0.75));
      item.mesh.visible = bubbles > 0.02;
    }

    // Bubbles rise only during water-displacement collection.
    for (const item of jarBubbles) {
      const local = (item.phase + progress * item.speed * 2.2) % 1;
      const bubbleRange = Math.max(0.06, waterH - 0.05);
      const y = mouthY + 0.025 + local * bubbleRange;
      item.mesh.position.set(jarX + item.nx * 0.27, y, jarZ + item.nz * 0.27);
      item.mesh.scale.setScalar(item.size * (0.5 + bubbles * 0.7));
      item.mesh.visible =
        tubeInsideJar &&
        values.validAssembly === 1 &&
        values.validMethod === 1 &&
        flow > 0 &&
        method === 0 &&
        inverted &&
        bubbles > 0.02 &&
        jarWaterLevel > 0.02;
    }

    // A shallow delivery tube releases bubbles outside the inverted jar.
    for (const item of mouthBubbles) {
      const local = (item.phase + progress * item.speed * 2.5) % 1;
      const rise = Math.min(0.28, Math.max(0.04, waterSurface - endY - 0.04));
      item.mesh.position.set(
        endX + item.nx * 0.055,
        endY + 0.018 + local * rise,
        jarZ + item.nz * 0.045,
      );
      item.mesh.scale.setScalar(item.size * (0.45 + bubbles * 0.62));
      item.mesh.visible =
        method === 0 &&
        inverted &&
        !tubeInsideJar &&
        flow > 0 &&
        bubbles > 0.02 &&
        endY < waterSurface - 0.03;
    }

    // Sparse flow beads show gas travelling along the arch.
    for (const item of flowBubbles) {
      const along = (item.phase + progress * 0.92) % 1;
      currentCurve.getPointAt(along, item.mesh.position);
      item.mesh.scale.setScalar(item.size * 0.42 * (0.65 + flow * 0.55));
      item.mesh.visible = flow > 0.05 && bubbles > 0.02;
    }

    // Escaping beads around the stopper when the joint is not airtight.
    for (const item of leakPuffs) {
      const local = (item.phase + progress * 1.45) % 1;
      item.mesh.position.set(
        flaskX + item.nx * (0.26 + local * 0.2),
        2.62 + local * 0.72,
        flaskZ + item.nz * (0.18 + local * 0.18),
      );
      item.mesh.scale.setScalar(item.size * (0.45 + leak * 0.65));
      item.mesh.visible = leak > 0.02;
    }
  };
};
