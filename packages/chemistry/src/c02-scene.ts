import * as T from "three";
import type { Build, Params } from "./types.ts";

const H2_COLOR = 0xf2aa45;
const O2_COLOR = 0x4ac9dd;
const POSITIVE_COLOR = 0xd45a4d;
const NEGATIVE_COLOR = 0x2d343b;
const TOP_GAS_Y = 3.68;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const control = (params: Params, key: string, fallback: number) => {
  const value = params[key];
  return Number.isFinite(value) ? value : fallback;
};

const matte = (
  color: number,
  roughness = 0.62,
  metalness = 0.05,
  extra: T.MeshStandardMaterialParameters = {},
) =>
  new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 0.3,
    ...extra,
  });

const glass = (
  color = 0xd9eef4,
  opacity = 0.17,
  side: T.Side = T.DoubleSide,
) =>
  new T.MeshPhysicalMaterial({
    color,
    roughness: 0.2,
    metalness: 0,
    transparent: true,
    opacity,
    envMapIntensity: 0.26,
    specularIntensity: 0.34,
    clearcoat: 0.04,
    clearcoatRoughness: 0.3,
    depthWrite: false,
    side,
  });

const water = (opacity = 0.34) =>
  new T.MeshPhysicalMaterial({
    color: 0x8fd2e1,
    roughness: 0.24,
    metalness: 0,
    transparent: true,
    opacity,
    envMapIntensity: 0.2,
    specularIntensity: 0.26,
    clearcoat: 0.03,
    depthWrite: false,
    side: T.DoubleSide,
  });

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

function roundedSlab(
  width: number,
  height: number,
  depth: number,
  radius: number,
  material: T.Material,
  bevel = 0.025,
) {
  const b = Math.min(bevel, height * 0.3, radius * 0.6);
  const shape = roundedRectShape(
    width - 2 * b,
    depth - 2 * b,
    Math.max(0.02, radius - b),
  );
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, height - 2 * b),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geometry.translate(0, 0, b);
  geometry.rotateX(Math.PI / 2);
  geometry.computeBoundingBox();
  if (geometry.boundingBox) geometry.translate(0, -geometry.boundingBox.min.y, 0);
  return new T.Mesh(geometry, material);
}

function addMesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  name: string,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function horizontalRing(
  radius: number,
  tube: number,
  material: T.Material,
  name: string,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(new T.TorusGeometry(radius, tube, 10, 48), material);
  mesh.name = name;
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

export const build: Build = (root, bind) => {
  root.name = "c02-water-electrolysis";

  const ivory = matte(0xe8e1d3, 0.58, 0.04);
  const ivoryTrim = matte(0xd8cfbe, 0.66, 0.05);
  const graphite = matte(0x242a30, 0.64, 0.22);
  const graphiteDark = matte(0x15191d, 0.78, 0.12);
  const rubber = matte(0x121518, 0.9, 0.02);
  const brass = matte(0xc39a52, 0.34, 0.78, {
    envMapIntensity: 0.42,
  });
  const brassSoft = matte(0xa97d3d, 0.44, 0.62);
  const glassMat = glass();
  const glassRim = glass(0xe7f7fa, 0.44);
  const waterMat = water();
  const surfaceMat = glass(0xdff7fb, 0.56, T.FrontSide);
  const meniscusMat = new T.MeshBasicMaterial({
    color: 0xdaf8ff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const bubbleMat = new T.MeshStandardMaterial({
    color: 0xeffcff,
    roughness: 0.18,
    metalness: 0,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const gasMaterials = [
    new T.MeshBasicMaterial({
      color: H2_COLOR,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
    new T.MeshBasicMaterial({
      color: O2_COLOR,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  ];
  const speciesBandMaterials = [
    matte(H2_COLOR, 0.42, 0.06, {
      emissive: H2_COLOR,
      emissiveIntensity: 0.18,
    }),
    matte(O2_COLOR, 0.42, 0.06, {
      emissive: O2_COLOR,
      emissiveIntensity: 0.18,
    }),
  ];
  const alarmMaterial = new T.MeshStandardMaterial({
    color: 0xf05b4f,
    emissive: 0xe93f35,
    emissiveIntensity: 1.2,
    roughness: 0.34,
    metalness: 0.12,
    transparent: true,
    opacity: 0.94,
  });
  const leakHandleMaterial = new T.MeshStandardMaterial({
    color: 0x8a3c36,
    emissive: 0xf05b4f,
    emissiveIntensity: 0,
    roughness: 0.42,
    metalness: 0.18,
  });
  const leakPlumeMaterial = new T.MeshBasicMaterial({
    color: O2_COLOR,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const ionMaterial = new T.MeshBasicMaterial({
    color: 0x83e6f1,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });

  const base = roundedSlab(7.5, 0.3, 2.86, 0.2, ivory, 0.035);
  base.name = "c02-base";
  base.position.y = 0.04;
  root.add(base);
  const topPlate = roundedSlab(7.12, 0.06, 2.48, 0.16, ivoryTrim, 0.02);
  topPlate.name = "c02-base-top";
  topPlate.position.y = 0.31;
  root.add(topPlate);
  addMesh(
    root,
    new T.BoxGeometry(2.62, 0.025, 0.18),
    graphiteDark,
    "c02-control-fascia",
    0,
    0.385,
    1.22,
  );
  addMesh(
    root,
    new T.BoxGeometry(2.28, 0.012, 0.025),
    brassSoft,
    "c02-fascia-inlay",
    0,
    0.402,
    1.313,
  );

  for (const x of [-3.28, 3.28]) {
    for (const z of [-1.0, 1.0]) {
      addMesh(
        root,
        new T.CylinderGeometry(0.17, 0.19, 0.08, 20),
        rubber,
        `c02-foot-${x}-${z}`,
        x,
        0.04,
        z,
      );
      addMesh(
        root,
        new T.CylinderGeometry(0.2, 0.2, 0.018, 20),
        brassSoft,
        `c02-foot-ring-${x}-${z}`,
        x,
        0.084,
        z,
      );
    }
  }

  const posts: T.Mesh[] = [];
  for (const x of [-2.98, 2.98]) {
    const foot = roundedSlab(0.58, 0.12, 0.72, 0.11, graphite, 0.012);
    foot.name = `c02-post-foot-${x}`;
    foot.position.set(x, 0.37, 0);
    root.add(foot);
    const post = addMesh(
      root,
      new T.CylinderGeometry(0.115, 0.125, 3.2, 24),
      graphite,
      `c02-post-${x}`,
      x,
      1.98,
      0,
    );
    posts.push(post);
    for (const y of [0.62, 2.02, 3.5]) {
      addMesh(
        root,
        new T.CylinderGeometry(0.145, 0.145, 0.085, 22),
        brass,
        `c02-post-collar-${x}-${y}`,
        x,
        y,
        0,
      );
    }
    addMesh(
      root,
      new T.CylinderGeometry(0.14, 0.17, 0.11, 22),
      graphiteDark,
      `c02-post-cap-${x}`,
      x,
      3.62,
      0,
    );
  }

  addMesh(
    root,
    new T.BoxGeometry(5.98, 0.11, 0.13),
    graphite,
    "c02-crossbar",
    0,
    2.02,
    0,
  );
  for (const x of [-2.2, 2.2]) {
    const screw = addMesh(
      root,
      new T.CylinderGeometry(0.105, 0.105, 0.3, 18),
      brass,
      `c02-crossbar-clamp-${x}`,
      x,
      2.02,
      0.12,
    );
    screw.rotation.z = Math.PI / 2;
  }

  const tubeXs = [-1.45, 1.45];
  const liquids: T.Mesh[] = [];
  const surfaces: T.Mesh[] = [];
  const meniscusRings: T.Mesh[] = [];
  const gasColumns: T.Mesh[] = [];
  const bubbleMeshes: T.InstancedMesh[] = [];
  const leftCollarMat = matte(NEGATIVE_COLOR, 0.44, 0.26, {
    emissive: 0x000000,
  });
  const rightCollarMat = matte(POSITIVE_COLOR, 0.44, 0.26, {
    emissive: 0x000000,
  });
  const collars = [leftCollarMat, rightCollarMat];

  for (let side = 0; side < 2; side++) {
    const x = tubeXs[side];
    const tag = side === 0 ? "left" : "right";
    addMesh(
      root,
      new T.TorusGeometry(0.52, 0.06, 10, 40),
      graphite,
      `c02-tube-seat-${tag}`,
      x,
      2.02,
      0,
    ).rotation.x = Math.PI / 2;

    const tube = addMesh(
      root,
      new T.CylinderGeometry(0.48, 0.48, 3.24, 40, 1, true),
      glassMat,
      `c02-tube-glass-${tag}`,
      x,
      2.14,
      0,
    );
    tube.renderOrder = 3;
    addMesh(
      root,
      new T.SphereGeometry(0.48, 32, 14),
      glassMat,
      `c02-tube-bottom-${tag}`,
      x,
      0.54,
      0,
    ).scale.y = 0.3;
    addMesh(
      root,
      new T.TorusGeometry(0.48, 0.042, 10, 48),
      glassRim,
      `c02-tube-rim-${tag}`,
      x,
      3.77,
      0,
    ).rotation.x = Math.PI / 2;

    const liquidColumn = addMesh(
      root,
      new T.CylinderGeometry(0.405, 0.405, 1, 32),
      waterMat,
      `c02-liquid-${tag}`,
      x,
      2.0,
      0,
    );
    liquidColumn.renderOrder = 1;
    liquids.push(liquidColumn);

    const surface = addMesh(
      root,
      new T.CylinderGeometry(0.41, 0.41, 0.024, 32),
      surfaceMat,
      `c02-water-surface-${tag}`,
      x,
      3.42,
      0,
    );
    surface.renderOrder = 2;
    surfaces.push(surface);

    const meniscus = horizontalRing(
      0.405,
      0.014,
      meniscusMat,
      `c02-meniscus-${tag}`,
      x,
      0,
      0,
    );
    meniscus.renderOrder = 2;
    root.add(meniscus);
    meniscusRings.push(meniscus);

    const gas = addMesh(
      root,
      new T.CylinderGeometry(0.416, 0.416, 1, 32, 1, true),
      gasMaterials[side],
      `c02-gas-${tag}`,
      x,
      3.6,
      0,
    );
    gas.renderOrder = 1;
    gasColumns.push(gas);

    const speciesBand = horizontalRing(
      0.492,
      0.034,
      speciesBandMaterials[side],
      `c02-species-band-${tag}`,
      x,
      3.48,
      0,
    );
    speciesBand.renderOrder = 4;
    root.add(speciesBand);

    const ticks = new T.InstancedMesh(new T.BoxGeometry(1, 0.018, 0.02), graphiteDark, 10);
    ticks.name = `c02-ticks-${tag}`;
    ticks.renderOrder = 5;
    for (let i = 0; i < ticks.count; i++) {
      ticks.setMatrixAt(i, new T.Matrix4()
        .makeScale(i % 2 === 0 ? 0.18 : 0.105, 1, 1)
        .setPosition(x + 0.115, 0.96 + i * 0.255, 0.486));
    }
    root.add(ticks);
    addMesh(
      root,
      new T.BoxGeometry(0.022, 2.46, 0.016),
      graphiteDark,
      `c02-scale-line-${tag}`,
      x + 0.245,
      2.12,
      0.482,
    );

    addMesh(
      root,
      new T.CylinderGeometry(0.052, 0.058, 1.78, 16),
      graphite,
      `c02-electrode-${tag}`,
      x,
      1.48,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.11, 0.115, 0.15, 20),
      collars[side],
      `c02-electrode-collar-${tag}`,
      x,
      2.3,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.028, 0.035, 0.16, 12),
      brass,
      `c02-electrode-tip-${tag}`,
      x,
      2.4,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.155, 0.18, 0.14, 22),
      brass,
      `c02-electrode-gland-${tag}`,
      x,
      0.57,
      0,
    );
    addMesh(
      root,
      new T.CylinderGeometry(0.085, 0.095, 0.2, 18),
      graphiteDark,
      `c02-electrode-lug-${tag}`,
      x,
      0.59,
      0.34,
    ).rotation.x = Math.PI / 2;

    addMesh(
      root,
      new T.CylinderGeometry(0.12, 0.135, 0.2, 20),
      brass,
      `c02-valve-stem-${tag}`,
      x,
      3.88,
      0,
    );
    addMesh(
      root,
      new T.BoxGeometry(0.58, 0.07, 0.1),
      brass,
      `c02-valve-handle-${tag}`,
      x,
      4.01,
      0,
    );
    addMesh(
      root,
      new T.SphereGeometry(0.07, 18, 12),
      brassSoft,
      `c02-valve-tip-${tag}`,
      x,
      4.085,
      0,
    );

    const bubbles = new T.InstancedMesh(
      new T.SphereGeometry(0.032, 8, 6),
      bubbleMat,
      20,
    );
    bubbles.name = `c02-bubbles-${tag}`;
    bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    bubbles.frustumCulled = false;
    bubbles.renderOrder = 4;
    root.add(bubbles);
    bubbleMeshes.push(bubbles);
  }

  const manifoldGlass = addMesh(
    root,
    new T.CylinderGeometry(0.145, 0.145, 2.9, 28),
    glassRim,
    "c02-manifold-glass",
    0,
    0.62,
    0,
  );
  manifoldGlass.rotation.z = Math.PI / 2;
  manifoldGlass.renderOrder = 3;
  const manifoldWater = addMesh(
    root,
    new T.CylinderGeometry(0.078, 0.078, 2.78, 24),
    waterMat,
    "c02-manifold-water",
    0,
    0.62,
    0,
  );
  manifoldWater.rotation.z = Math.PI / 2;
  manifoldWater.renderOrder = 2;
  for (const x of tubeXs) {
    addMesh(
      root,
      new T.SphereGeometry(0.17, 22, 14),
      brassSoft,
      `c02-manifold-joint-${x}`,
      x,
      0.62,
      0,
    );
  }

  const centerStem = addMesh(
    root,
    new T.CylinderGeometry(0.15, 0.15, 3.14, 28),
    glassMat,
    "c02-reservoir-glass",
    0,
    2.19,
    0,
  );
  centerStem.renderOrder = 3;
  const reservoirWater = addMesh(
    root,
    new T.CylinderGeometry(0.086, 0.086, 2.76, 24),
    waterMat,
    "c02-reservoir-water",
    0,
    2.1,
    0,
  );
  reservoirWater.renderOrder = 2;
  addMesh(
    root,
    new T.TorusGeometry(0.178, 0.04, 10, 40),
    brass,
    "c02-reservoir-neck-ring",
    0,
    3.47,
    0,
  ).rotation.x = Math.PI / 2;
  const bulb = addMesh(
    root,
    new T.SphereGeometry(0.43, 38, 26),
    glassMat,
    "c02-reservoir-bulb",
    0,
    3.89,
    0,
  );
  bulb.scale.y = 1.08;
  bulb.renderOrder = 3;
  const bulbWater = addMesh(
    root,
    new T.SphereGeometry(0.36, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    waterMat,
    "c02-reservoir-bulb-water",
    0,
    3.89,
    0,
  );
  bulbWater.scale.y = 1.08;
  bulbWater.renderOrder = 2;
  const polarityKnob = addMesh(
    root,
    new T.CylinderGeometry(0.13, 0.16, 0.11, 24),
    brass,
    "c02-polarity-knob",
    0,
    4.3,
    0,
  );
  addMesh(
    root,
    new T.BoxGeometry(0.28, 0.055, 0.065),
    brassSoft,
    "c02-polarity-bar",
    0,
    4.375,
    0,
  );

  const alarm = horizontalRing(
    0.445,
    0.04,
    alarmMaterial,
    "c02-safety-alarm",
    0,
    3.89,
    0,
  );
  alarm.visible = false;
  alarm.renderOrder = 6;
  root.add(alarm);

  const ionStream = new T.InstancedMesh(
    new T.SphereGeometry(0.026, 8, 6),
    ionMaterial,
    14,
  );
  ionStream.name = "c02-ion-stream";
  ionStream.instanceMatrix.setUsage(T.DynamicDrawUsage);
  ionStream.frustumCulled = false;
  ionStream.userData.conductive = true;
  root.add(ionStream);

  const leftWireMaterial = new T.MeshStandardMaterial({
    color: NEGATIVE_COLOR,
    roughness: 0.48,
    metalness: 0.12,
    emissive: 0x000000,
    envMapIntensity: 0.28,
  });
  const rightWireMaterial = new T.MeshStandardMaterial({
    color: POSITIVE_COLOR,
    roughness: 0.48,
    metalness: 0.12,
    emissive: 0x000000,
    envMapIntensity: 0.28,
  });
  const wireGroup = new T.Group();
  wireGroup.name = "c02-connect-wires";
  root.add(wireGroup);
  const addWire = (
    points: T.Vector3[],
    material: T.Material,
    name: string,
  ) => {
    const curve = new T.CatmullRomCurve3(points);
    return addMesh(
      wireGroup,
      new T.TubeGeometry(curve, 36, 0.03, 9, false),
      material,
      name,
    );
  };
  addWire(
    [
      new T.Vector3(-0.52, 0.48, 1.06),
      new T.Vector3(-0.74, 0.58, 1.24),
      new T.Vector3(-1.08, 0.55, 0.92),
      new T.Vector3(-1.45, 0.66, 0.42),
    ],
    leftWireMaterial,
    "c02-wire-left",
  );
  addWire(
    [
      new T.Vector3(0.52, 0.48, 1.06),
      new T.Vector3(0.74, 0.58, 1.24),
      new T.Vector3(1.08, 0.55, 0.92),
      new T.Vector3(1.45, 0.66, 0.42),
    ],
    rightWireMaterial,
    "c02-wire-right",
  );
  for (const [x, material, tag] of [
    [-1.45, leftWireMaterial, "left"],
    [1.45, rightWireMaterial, "right"],
  ] as const) {
    addMesh(
      wireGroup,
      new T.CylinderGeometry(0.085, 0.095, 0.16, 16),
      material,
      `c02-wire-electrode-plug-${tag}`,
      x,
      0.62,
      0.46,
    ).rotation.x = Math.PI / 2;
  }

  const terminalMaterialLeft = leftWireMaterial.clone();
  const terminalMaterialRight = rightWireMaterial.clone();
  const leftTerminal = addMesh(
    root,
    new T.CylinderGeometry(0.072, 0.085, 0.15, 18),
    terminalMaterialLeft,
    "c02-terminal-left",
    -0.52,
    0.47,
    1.06,
  );
  const rightTerminal = addMesh(
    root,
    new T.CylinderGeometry(0.072, 0.085, 0.15, 18),
    terminalMaterialRight,
    "c02-terminal-right",
    0.52,
    0.47,
    1.06,
  );
  for (const [x, name] of [
    [-0.52, "left"],
    [0.52, "right"],
  ] as const) {
    addMesh(
      root,
      new T.CylinderGeometry(0.125, 0.135, 0.035, 22),
      brass,
      `c02-terminal-base-${name}`,
      x,
      0.405,
      1.06,
    );
  }

  const powerSwitch = new T.Group();
  powerSwitch.name = "c02-power-switch";
  powerSwitch.position.set(0, 0.5, 1.18);
  root.add(powerSwitch);
  const bezel = addMesh(
    powerSwitch,
    new T.CylinderGeometry(0.155, 0.165, 0.09, 28),
    brass,
    "c02-power-bezel",
    0,
    0,
    0,
  );
  bezel.rotation.x = Math.PI / 2;
  const ledMaterial = new T.MeshStandardMaterial({
    color: 0x39424a,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.28,
    metalness: 0.08,
  });
  const powerLed = addMesh(
    powerSwitch,
    new T.CylinderGeometry(0.082, 0.09, 0.05, 24),
    ledMaterial,
    "c02-power-led",
    0,
    0,
    0.07,
  );
  powerLed.rotation.x = Math.PI / 2;

  const dial = new T.Group();
  dial.name = "c02-voltage-dial";
  dial.position.set(0.9, 0.5, 1.16);
  root.add(dial);
  const dialBezel = addMesh(
    dial,
    new T.CylinderGeometry(0.185, 0.2, 0.085, 30),
    brass,
    "c02-dial-bezel",
    0,
    0,
    0,
  );
  dialBezel.rotation.x = Math.PI / 2;
  addMesh(
    dial,
    new T.CylinderGeometry(0.145, 0.145, 0.025, 28),
    graphiteDark,
    "c02-dial-face",
    0,
    0,
    0.055,
  ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 7; i++) {
    const angle = -2.1 + (i / 6) * 4.2;
    const tick = addMesh(
      dial,
      new T.BoxGeometry(0.012, i === 0 || i === 6 ? 0.05 : 0.034, 0.012),
      i === 0 || i === 6 ? brass : brassSoft,
      `c02-dial-tick-${i}`,
      Math.sin(angle) * 0.105,
      Math.cos(angle) * 0.105,
      0.072,
    );
    tick.rotation.z = -angle;
  }
  const dialNeedle = addMesh(
    dial,
    new T.BoxGeometry(0.022, 0.115, 0.018),
    brass,
    "c02-voltage-needle",
    0,
    0.035,
    0.078,
  );
  addMesh(
    dial,
    new T.SphereGeometry(0.032, 14, 10),
    brassSoft,
    "c02-dial-hub",
    0,
    0,
    0.088,
  );

  addMesh(
    root,
    new T.CylinderGeometry(0.135, 0.145, 0.07, 24),
    graphite,
    "c02-aux-port",
    -0.88,
    0.43,
    1.18,
  ).rotation.x = Math.PI / 2;
  addMesh(
    root,
    new T.TorusGeometry(0.095, 0.026, 8, 32),
    brassSoft,
    "c02-aux-port-ring",
    -0.88,
    0.5,
    1.22,
  );

  const leakValve = new T.Group();
  leakValve.name = "c02-leak-valve";
  leakValve.position.set(2.06, 2.7, 0.08);
  root.add(leakValve);
  addMesh(
    leakValve,
    new T.CylinderGeometry(0.092, 0.105, 0.22, 20),
    brass,
    "c02-leak-valve-body",
    0,
    0,
    0,
  );
  const leakNozzle = addMesh(
    leakValve,
    new T.CylinderGeometry(0.042, 0.05, 0.32, 16),
    brassSoft,
    "c02-leak-nozzle",
    -0.16,
    0,
    0,
  );
  leakNozzle.rotation.z = Math.PI / 2;
  const leakHandle = addMesh(
    leakValve,
    new T.BoxGeometry(0.34, 0.052, 0.07),
    leakHandleMaterial,
    "c02-leak-handle",
    0,
    0,
    0.12,
  );
  addMesh(
    leakValve,
    new T.SphereGeometry(0.065, 16, 10),
    graphiteDark,
    "c02-leak-valve-hub",
    0,
    0,
    0.14,
  );

  const leakPlume = new T.Group();
  leakPlume.name = "c02-leak-plume";
  leakPlume.position.set(2.08, 2.72, 0.14);
  leakPlume.visible = false;
  root.add(leakPlume);
  const leakDrops: T.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const drop = addMesh(
      leakPlume,
      new T.SphereGeometry(0.028 + (i % 3) * 0.006, 8, 6),
      leakPlumeMaterial,
      `c02-leak-drop-${i}`,
    );
    leakDrops.push(drop);
  }

  bind(wireGroup, "connected");
  bind(leftTerminal, "connected");
  bind(rightTerminal, "connected");
  bind(powerSwitch, "powered");
  bind(powerLed, "powered");
  bind(dial, "voltage");
  bind(centerStem, "electrolyte");
  bind(reservoirWater, "electrolyte");
  bind(ionStream, "electrolyte");
  bind(bulb, "polarity");
  bind(polarityKnob, "polarity");
  bind(posts[1], "time");
  bind(surfaces[1], "leak");
  bind(leakValve, "leak");

  const dummy = new T.Object3D();
  const color = new T.Color();
  const leftWireColor = new T.Color();
  const rightWireColor = new T.Color();

  return (p, t, values) => {
    const time = Number.isFinite(t) ? clamp(t, 0, 1) : 0;
    const voltage = clamp(control(p, "voltage", 8), 0, 12);
    const connected = control(p, "connected", 1) >= 0.5;
    const powered = control(p, "powered", 1) >= 0.5;
    const conductive = control(p, "electrolyte", 1) >= 0.5;
    const reversed = control(p, "polarity", 0) >= 0.5;
    const oxygenLeak = control(p, "leak", 0) >= 0.5;
    const capacity = Math.max(1, control(values, "capacityMl", 16));
    const leftVolume = Math.max(
      0,
      control(values, "leftVolumeMl", 0),
    );
    const rightVolume = Math.max(
      0,
      control(values, "rightVolumeMl", 0),
    );
    const active = control(values, "active", 0) > 0.5;
    const pressureSafe = control(values, "pressureSafe", 1) >= 0.5;
    const fractions = [leftVolume / capacity, rightVolume / capacity];

    const oxygenSide = reversed ? -1 : 1;
    const gasSpecies = ["H2", "O2"];
    if (reversed) gasSpecies.reverse();
    const gasColors = reversed ? [O2_COLOR, H2_COLOR] : [H2_COLOR, O2_COLOR];

    for (let side = 0; side < 2; side++) {
      const fraction = clamp(fractions[side], 0, 1);
      const liquidHeight = 2.95 * (1 - 0.86 * fraction);
      const surfaceY = 0.62 + liquidHeight;
      liquids[side].scale.y = liquidHeight;
      liquids[side].position.y = 0.62 + liquidHeight / 2;
      surfaces[side].position.y = surfaceY + 0.01;
      meniscusRings[side].position.y = surfaceY + 0.012;

      const gasHeight = Math.max(0, TOP_GAS_Y - surfaceY - 0.015);
      const hasGas = fraction > 0.006 && gasHeight > 0.025;
      gasColumns[side].visible = hasGas;
      gasColumns[side].scale.y = Math.max(0.01, gasHeight);
      gasColumns[side].position.y = surfaceY + gasHeight / 2;
      gasColumns[side].userData.species = gasSpecies[side];
      gasMaterials[side].color.setHex(gasColors[side]);
      gasMaterials[side].opacity = active ? 0.23 : 0.12;

      speciesBandMaterials[side].color.setHex(gasColors[side]);
      speciesBandMaterials[side].emissive.setHex(gasColors[side]);
      speciesBandMaterials[side].emissiveIntensity = active
        ? 0.58
        : hasGas
          ? 0.24
          : 0.1;
    }

    const leftColor = reversed ? POSITIVE_COLOR : NEGATIVE_COLOR;
    const rightColor = reversed ? NEGATIVE_COLOR : POSITIVE_COLOR;
    leftWireColor.setHex(leftColor);
    rightWireColor.setHex(rightColor);
    leftWireMaterial.color.copy(leftWireColor);
    rightWireMaterial.color.copy(rightWireColor);
    terminalMaterialLeft.color.copy(leftWireColor);
    terminalMaterialRight.color.copy(rightWireColor);
    leftWireMaterial.emissive.copy(leftWireColor).multiplyScalar(active ? 0.2 : 0);
    rightWireMaterial.emissive
      .copy(rightWireColor)
      .multiplyScalar(active ? 0.2 : 0);
    terminalMaterialLeft.emissive.copy(leftWireColor).multiplyScalar(active ? 0.22 : 0);
    terminalMaterialRight.emissive
      .copy(rightWireColor)
      .multiplyScalar(active ? 0.22 : 0);
    leftWireMaterial.emissiveIntensity = active ? 1 : 0;
    rightWireMaterial.emissiveIntensity = active ? 1 : 0;
    leftCollarMat.color.setHex(leftColor);
    rightCollarMat.color.setHex(rightColor);
    leftCollarMat.emissive.setHex(active ? leftColor : 0x000000);
    rightCollarMat.emissive.setHex(active ? rightColor : 0x000000);
    leftCollarMat.emissiveIntensity = active ? 0.62 : 0;
    rightCollarMat.emissiveIntensity = active ? 0.62 : 0;
    wireGroup.visible = connected;
    wireGroup.userData.connected = connected;

    dial.rotation.z = 0;
    dialNeedle.rotation.z = -2.1 + (voltage / 12) * 4.2;
    dial.userData.voltage = voltage;

    const reached = voltage > 0 && powered && connected;
    const ledColor = !reached
      ? 0x39424a
      : !pressureSafe
        ? 0xf05b4f
        : conductive
          ? 0x3cd4a3
          : 0xf2b544;
    ledMaterial.color.setHex(ledColor);
    ledMaterial.emissive.setHex(reached ? ledColor : 0x000000);
    ledMaterial.emissiveIntensity = reached ? 0.95 : 0;
    powerSwitch.userData.on = reached;

    ionStream.visible = conductive;
    ionStream.userData.conductive = conductive;
    ionMaterial.opacity = active ? 0.86 : 0.46;
    if (conductive) {
      for (let i = 0; i < 14; i++) {
        const phase =
          (i / 14 + time * (active ? 0.72 : 0.08) + i * 0.031) % 1;
        const angle = i * 2.399 + time * (active ? 3.4 : 0.45);
        const radius = 0.032 + (i % 3) * 0.008;
        dummy.position.set(
          Math.cos(angle) * radius,
          0.78 + phase * 2.56,
          Math.sin(angle) * radius,
        );
        dummy.scale.setScalar(active ? 0.84 + (i % 4) * 0.07 : 0.62);
        dummy.rotation.set(0, angle, 0);
        dummy.updateMatrix();
        ionStream.setMatrixAt(i, dummy.matrix);
      }
      ionStream.instanceMatrix.needsUpdate = true;
    } else {
      ionStream.count = 0;
    }
    if (conductive) ionStream.count = 14;

    polarityKnob.rotation.y = reversed ? Math.PI / 4 : 0;
    polarityKnob.userData.reversed = reversed;

    alarm.visible = !pressureSafe;
    alarm.userData.active = !pressureSafe;
    if (!pressureSafe) {
      alarmMaterial.emissiveIntensity =
        1.15 + Math.sin(time * Math.PI * 12) * 0.28;
      alarm.scale.setScalar(1 + Math.sin(time * Math.PI * 6) * 0.015);
    } else {
      alarm.scale.setScalar(1);
    }

    leakValve.position.set(oxygenSide * 2.07, 2.72, 0.08);
    leakNozzle.position.x = -oxygenSide * 0.17;
    leakHandle.rotation.z = oxygenLeak ? Math.PI / 2 : 0;
    leakHandleMaterial.color.setHex(oxygenLeak ? 0xf05b4f : 0x5b3d32);
    leakHandleMaterial.emissiveIntensity = oxygenLeak ? 0.88 : 0;
    leakValve.userData.open = oxygenLeak;

    leakPlume.position.set(oxygenSide * 2.08, 2.72, 0.14);
    leakPlume.visible = oxygenLeak && active;
    leakPlume.userData.leaking = oxygenLeak && active;
    if (leakPlume.visible) {
      leakDrops.forEach((drop, index) => {
        const phase = (time * 1.4 + index * 0.137) % 1;
        drop.visible = true;
        drop.position.set(
          oxygenSide * (0.08 + phase * 0.48),
          0.02 + phase * 0.56 + Math.sin(index + time * 4) * 0.025,
          0.03 + Math.cos(index * 1.8) * 0.08,
        );
        drop.scale.setScalar(1 - phase * 0.46);
      });
    } else {
      leakDrops.forEach((drop) => {
        drop.visible = false;
      });
    }

    for (let side = 0; side < 2; side++) {
      const bubbles = bubbleMeshes[side];
      if (!active) {
        bubbles.count = 0;
        continue;
      }
      bubbles.count = Math.max(
        6,
        Math.min(20, Math.round(6 + fractions[side] * 88)),
      );
      const xCenter = tubeXs[side];
      const topY = surfaces[side].position.y - 0.06;
      for (let i = 0; i < 20; i++) {
        const lane = (i % 5) - 2;
        const phase =
          (i / 20 + time * (0.62 + (i % 4) * 0.11) + side * 0.17) % 1;
        const bottom = 0.68;
        const y = bottom + phase * Math.max(0.18, topY - bottom);
        dummy.position.set(
          xCenter + lane * 0.072 + Math.sin((time + i) * 6.3) * 0.024,
          y,
          0.035 + Math.cos(i * 2.1) * 0.22,
        );
        const scale = 0.62 + ((i * 7) % 5) * 0.11;
        dummy.scale.setScalar(scale);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bubbles.setMatrixAt(i, dummy.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    }

    color.setHex(conductive ? 0x8fd2e1 : 0xc8d2d4);
    waterMat.color.copy(color);
    waterMat.opacity = conductive ? 0.34 : 0.23;
  };
};
