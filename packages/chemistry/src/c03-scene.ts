import * as T from "three";
import type { Build, Params } from "./types.ts";

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const control = (params: Params, key: string, fallback: number) => {
  const value = params[key];
  return Number.isFinite(value) ? value : fallback;
};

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
  name: string,
) {
  const geometry = new T.ExtrudeGeometry(
    roundedRectShape(width, depth, radius),
    {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 3,
      curveSegments: 8,
    },
  );
  geometry.translate(0, 0, -height / 2);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addMesh(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  name: string,
  position: [number, number, number],
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function horizontalRing(
  radius: number,
  tube: number,
  material: T.Material,
  name: string,
  position: [number, number, number],
  zScale = 1,
) {
  const geometry = new T.TorusGeometry(radius, tube, 10, 72);
  geometry.scale(1, zScale, 1);
  geometry.rotateX(Math.PI / 2);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

export const build: Build = (root, bind) => {
  root.name = "c03-combustion-conditions";

  const ivory = new T.MeshPhysicalMaterial({
    color: 0xe3dcc8,
    roughness: 0.56,
    metalness: 0.06,
    clearcoat: 0.08,
    clearcoatRoughness: 0.56,
    envMapIntensity: 0.34,
    specularIntensity: 0.42,
  });
  const graphite = new T.MeshStandardMaterial({
    color: 0x30353a,
    roughness: 0.58,
    metalness: 0.38,
    envMapIntensity: 0.3,
  });
  const graphiteDark = new T.MeshStandardMaterial({
    color: 0x171b20,
    roughness: 0.76,
    metalness: 0.16,
    envMapIntensity: 0.24,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x101316,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.22,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xc59a4d,
    roughness: 0.34,
    metalness: 0.78,
    envMapIntensity: 0.42,
  });
  const brassSoft = new T.MeshStandardMaterial({
    color: 0xa77a37,
    roughness: 0.44,
    metalness: 0.64,
    envMapIntensity: 0.34,
  });
  const copper = new T.MeshStandardMaterial({
    color: 0xc8764f,
    roughness: 0.36,
    metalness: 0.72,
    envMapIntensity: 0.36,
  });
  const domeGlass = new T.MeshPhysicalMaterial({
    color: 0xeaf9f6,
    roughness: 0.08,
    metalness: 0,
    transmission: 0.96,
    ior: 1.45,
    thickness: 0.028,
    clearcoat: 0,
    envMapIntensity: 0.22,
    specularIntensity: 0.38,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const domeRimMaterial = new T.MeshPhysicalMaterial({
    color: 0xdff8f4,
    roughness: 0.16,
    metalness: 0,
    transparent: true,
    opacity: 0.34,
    envMapIntensity: 0.2,
    specularIntensity: 0.28,
    depthWrite: false,
  });
  const beakerGlass = new T.MeshPhysicalMaterial({
    color: 0xe9faf7,
    roughness: 0.1,
    metalness: 0,
    transmission: 0.94,
    ior: 1.46,
    thickness: 0.028,
    clearcoat: 0,
    envMapIntensity: 0.2,
    specularIntensity: 0.32,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const water = new T.MeshPhysicalMaterial({
    color: 0xaed9df,
    roughness: 0.18,
    metalness: 0,
    transmission: 0.28,
    ior: 1.33,
    thickness: 0.46,
    attenuationColor: new T.Color(0x5eaab5),
    attenuationDistance: 2.4,
    clearcoat: 0.04,
    envMapIntensity: 0.22,
    specularIntensity: 0.3,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const waterSurface = new T.MeshStandardMaterial({
    color: 0xd9f5f7,
    emissive: 0x3f8f98,
    emissiveIntensity: 0.12,
    roughness: 0.2,
    metalness: 0,
    envMapIntensity: 0.18,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const waterMeniscus = new T.MeshBasicMaterial({
    color: 0xdffbff,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    toneMapped: false,
  });
  const amberGlass = new T.MeshPhysicalMaterial({
    color: 0xc98228,
    roughness: 0.3,
    metalness: 0.08,
    transmission: 0.3,
    transparent: true,
    opacity: 0.92,
    clearcoat: 0.08,
    envMapIntensity: 0.3,
    specularIntensity: 0.42,
    emissive: 0x63320c,
    emissiveIntensity: 0.14,
  });
  const lowSampleMaterial = new T.MeshStandardMaterial({
    color: 0xffb44d,
    emissive: 0xff7318,
    emissiveIntensity: 0.06,
    roughness: 0.38,
    metalness: 0.08,
    envMapIntensity: 0.28,
  });
  const redSampleMaterial = new T.MeshStandardMaterial({
    color: 0xa52f3b,
    roughness: 0.8,
    metalness: 0.02,
    envMapIntensity: 0.22,
  });
  const submergedMaterial = new T.MeshStandardMaterial({
    color: 0x718891,
    roughness: 0.58,
    metalness: 0.14,
    envMapIntensity: 0.26,
  });
  const waterShieldMaterial = new T.MeshBasicMaterial({
    color: 0x59d3e8,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
  });
  const haloMaterial = new T.MeshBasicMaterial({
    color: 0xff9d35,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const coreMaterial = new T.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const heaterMaterial = new T.MeshStandardMaterial({
    color: 0x9d6d30,
    emissive: 0x9d4a14,
    emissiveIntensity: 0.18,
    roughness: 0.46,
    metalness: 0.26,
    envMapIntensity: 0.28,
  });
  const indicatorMaterial = new T.MeshStandardMaterial({
    color: 0xa77534,
    emissive: 0x4d2707,
    emissiveIntensity: 0.16,
    roughness: 0.48,
    metalness: 0.18,
    envMapIntensity: 0.25,
  });
  const bubbleMaterial = new T.MeshBasicMaterial({
    color: 0xe7fcff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    toneMapped: false,
  });
  const oxygenIndicatorMaterial = new T.MeshStandardMaterial({
    color: 0x33474d,
    emissive: 0x4ac9dd,
    emissiveIntensity: 0,
    roughness: 0.38,
    metalness: 0.2,
    envMapIntensity: 0.24,
  });
  const oxygenPipeMaterial = new T.MeshBasicMaterial({
    color: 0x62d5e9,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    toneMapped: false,
  });
  const oxygenFlowMaterial = new T.MeshBasicMaterial({
    color: 0x72e2f4,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const statusMaterial = new T.MeshStandardMaterial({
    color: 0xa77534,
    emissive: 0x4d2707,
    emissiveIntensity: 0.22,
    roughness: 0.28,
    metalness: 0.12,
    envMapIntensity: 0.24,
  });

  const base = roundedSlab(7.35, 0.32, 3.34, 0.22, ivory, "c03-ivory-base");
  base.position.y = 0.27;
  root.add(base);

  for (const x of [-3.02, 3.02]) {
    for (const z of [-1.24, 1.24]) {
      addMesh(
        root,
        new T.CylinderGeometry(0.18, 0.2, 0.14, 24),
        rubber,
        `c03-foot-${x}-${z}`,
        [x, 0.07, z],
      );
      addMesh(
        root,
        new T.CylinderGeometry(0.2, 0.2, 0.025, 24),
        brassSoft,
        `c03-foot-ring-${x}-${z}`,
        [x, 0.142, z],
      );
    }
  }

  const plinth = addMesh(
    root,
    new T.CylinderGeometry(2.82, 2.87, 0.14, 72),
    graphite,
    "c03-graphite-plinth",
    [0, 0.5, 0],
  );
  plinth.scale.z = 0.6;

  const indicatorRing = horizontalRing(
    2.66,
    0.032,
    indicatorMaterial,
    "c03-indicator-ring",
    [0, 0.585, 0],
    0.6,
  );
  root.add(indicatorRing);

  const boltPositions: [number, number][] = [
    [-2.35, -0.62],
    [-2.35, 0.62],
    [-0.95, -1.28],
    [-0.95, 1.28],
    [0.95, -1.28],
    [0.95, 1.28],
    [2.35, -0.62],
    [2.35, 0.62],
  ];
  boltPositions.forEach(([x, z], index) => {
    addMesh(
      root,
      new T.CylinderGeometry(0.105, 0.12, 0.14, 20),
      brass,
      `c03-bolt-${index}`,
      [x, 0.61, z],
    );
  });

  for (const side of [-1, 1]) {
    addMesh(
      root,
      new T.CylinderGeometry(0.27, 0.3, 0.12, 32),
      brass,
      `c03-post-foot-${side}`,
      [side * 2.48, 0.63, 0],
    );
    addMesh(
      root,
      new T.BoxGeometry(0.22, 2.14, 0.27),
      graphite,
      `c03-post-${side}`,
      [side * 2.48, 1.76, 0],
    );
    addMesh(
      root,
      new T.BoxGeometry(0.075, 1.82, 0.04),
      brass,
      `c03-post-inlay-${side}`,
      [side * 2.48, 1.76, 0.15],
    );
    addMesh(
      root,
      new T.BoxGeometry(0.44, 0.18, 0.46),
      brass,
      `c03-post-cap-${side}`,
      [side * 2.48, 2.9, 0],
    );
  }

  addMesh(
    root,
    new T.BoxGeometry(3.76, 0.055, 0.64),
    copper,
    "c03-copper-strip",
    [0, 2.9725, 0.02],
  );
  for (const side of [-1, 1]) {
    addMesh(
      root,
      new T.BoxGeometry(0.06, 0.17, 0.62),
      copper,
      `c03-copper-end-${side}`,
      [side * 1.85, 2.915, 0.02],
    );
    addMesh(
      root,
      new T.TorusGeometry(0.22, 0.016, 8, 36),
      brassSoft,
      `c03-hot-site-ring-${side}`,
      [side * 0.72, 3.008, 0.05],
    ).rotation.x = Math.PI / 2;
    addMesh(
      root,
      new T.CylinderGeometry(0.22, 0.22, 0.016, 28),
      graphiteDark,
      `c03-cool-bay-${side}`,
      [side * 1.6, 3.008, 0.05],
    );
  }

  const heaterRing = horizontalRing(
    1.22,
    0.032,
    heaterMaterial,
    "c03-heater-ring",
    [0, 0.59, 0],
  );
  root.add(heaterRing);
  const heaterOuterRing = horizontalRing(
    1.39,
    0.018,
    heaterMaterial,
    "c03-heater-outer-ring",
    [0, 0.59, 0],
  );
  root.add(heaterOuterRing);

  const beaker = addMesh(
    root,
    new T.CylinderGeometry(1.38, 1.24, 2.27, 64, 1, true),
    beakerGlass,
    "c03-beaker-glass",
    [0, 1.815, 0],
  );
  beaker.renderOrder = 2;
  addMesh(
    root,
    new T.CylinderGeometry(1.25, 1.25, 0.05, 64),
    beakerGlass,
    "c03-beaker-bottom",
    [0, 0.705, 0],
  );
  const rim = horizontalRing(
    1.38,
    0.036,
    beakerGlass,
    "c03-beaker-rim",
    [0, 2.95, 0],
  );
  rim.renderOrder = 3;
  root.add(rim);
  const lip = addMesh(
    root,
    new T.SphereGeometry(0.24, 24, 12),
    beakerGlass,
    "c03-beaker-lip",
    [0, 2.965, 1.34],
  );
  lip.scale.set(1.55, 0.24, 0.65);
  lip.renderOrder = 3;

  const waterBody = addMesh(
    root,
    new T.CylinderGeometry(1.2, 1.2, 2.19, 64),
    water,
    "c03-hot-water",
    [0, 1.82, 0],
  );
  waterBody.renderOrder = 1;
  const waterSurfaceDisc = addMesh(
    root,
    new T.CylinderGeometry(1.19, 1.19, 0.024, 64),
    waterSurface,
    "c03-water-surface",
    [0, 2.925, 0],
  );
  waterSurfaceDisc.castShadow = false;
  waterSurfaceDisc.renderOrder = 2;
  const meniscus = horizontalRing(
    1.2,
    0.03,
    waterMeniscus,
    "c03-water-meniscus",
    [0, 2.93, 0],
  );
  meniscus.renderOrder = 2;
  root.add(meniscus);

  const particleMatrix = new T.Matrix4();
  const bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), bubbleMaterial, 18);
  bubbles.name = "c03-water-bubbles";
  bubbles.frustumCulled = false;
  bubbles.count = 0;
  root.add(bubbles);

  addMesh(
    root,
    new T.CylinderGeometry(0.24, 0.24, 0.025, 28),
    graphiteDark,
    "c03-water-park-dock",
    [1.72, 0.582, 0.18],
  );

  const lowSample = new T.Group();
  lowSample.name = "c03-low-ignition-sample";
  lowSample.position.set(-0.72, 3.0, 0.04);
  lowSample.userData.sampleForm = "ignition-pellet";
  lowSample.userData.reacting = false;
  root.add(lowSample);
  addMesh(
    lowSample,
    new T.CylinderGeometry(0.18, 0.2, 0.035, 28),
    graphite,
    "c03-low-ignition-dish",
    [0, 0.0175, 0],
  );
  const lowPellet = addMesh(
    lowSample,
    new T.SphereGeometry(0.16, 26, 16),
    lowSampleMaterial,
    "c03-low-ignition-pellet",
    [0, 0.145, 0],
  );
  lowPellet.scale.y = 0.68;
  addMesh(
    lowSample,
    new T.TorusGeometry(0.18, 0.018, 8, 32),
    brassSoft,
    "c03-low-ignition-holder",
    [0, 0.055, 0],
  ).rotation.x = Math.PI / 2;

  const redSample = new T.Group();
  redSample.name = "c03-red-phosphorus-sample";
  redSample.position.set(0.72, 3.0, 0.04);
  redSample.userData.sampleForm = "powder-mound";
  redSample.userData.reacting = false;
  root.add(redSample);
  addMesh(
    redSample,
    new T.CylinderGeometry(0.19, 0.21, 0.028, 24),
    graphite,
    "c03-red-sample-boat",
    [0, 0.014, 0],
  );
  const redMoundSeeds: [number, number, number, number][] = [
    [0, 0.092, 0, 0.105],
    [-0.105, 0.072, 0.015, 0.07],
    [0.1, 0.076, 0.01, 0.076],
    [-0.035, 0.072, -0.095, 0.064],
    [0.07, 0.068, -0.09, 0.062],
    [0.015, 0.07, 0.1, 0.068],
  ];
  redMoundSeeds.forEach(([x, y, z, radius], index) => {
    const grain = addMesh(
      redSample,
      new T.IcosahedronGeometry(radius, 1),
      redSampleMaterial,
      `c03-red-grain-${index}`,
      [x, y, z],
    );
    grain.scale.y = index === 0 ? 0.72 : 0.82;
  });

  const submergedSample = new T.Group();
  submergedSample.name = "c03-submerged-sample";
  submergedSample.position.set(0, 0.73, 0.02);
  submergedSample.userData.sampleForm = "submerged-tablet";
  submergedSample.userData.reacting = false;
  root.add(submergedSample);
  addMesh(
    submergedSample,
    new T.CylinderGeometry(0.23, 0.25, 0.026, 28),
    graphiteDark,
    "c03-submerged-cradle",
    [0, 0.013, 0],
  );
  addMesh(
    submergedSample,
    new T.CylinderGeometry(0.185, 0.21, 0.105, 30),
    submergedMaterial,
    "c03-submerged-tablet",
    [0, 0.082, 0],
  );
  const waterShield = addMesh(
    submergedSample,
    new T.SphereGeometry(
      0.255,
      26,
      14,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    ),
    waterShieldMaterial,
    "c03-water-shield",
    [0, 0.075, 0],
  );
  waterShield.scale.y = 0.5;
  waterShield.castShadow = false;
  waterShield.renderOrder = 4;
  addMesh(
    submergedSample,
    new T.TorusGeometry(0.235, 0.017, 8, 36),
    waterShieldMaterial,
    "c03-water-shield-ring",
    [0, 0.076, 0],
  ).rotation.x = Math.PI / 2;

  const lowGlow = new T.Group();
  lowGlow.name = "c03-low-reaction-glow";
  lowGlow.position.copy(lowSample.position);
  lowGlow.visible = false;
  lowGlow.userData.intensity = 0;
  lowGlow.userData.teachingState = "idle";
  root.add(lowGlow);
  const lowHalo = addMesh(
    lowGlow,
    new T.SphereGeometry(0.29, 26, 16),
    haloMaterial,
    "c03-low-halo",
    [0, 0.27, 0],
  );
  lowHalo.scale.set(1.08, 0.56, 1.08);
  lowHalo.castShadow = false;
  lowHalo.renderOrder = 6;
  const lowCore = addMesh(
    lowGlow,
    new T.SphereGeometry(0.11, 18, 12),
    coreMaterial,
    "c03-low-core",
    [0, 0.3, 0],
  );
  lowCore.scale.set(0.8, 1.24, 0.8);
  lowCore.castShadow = false;
  lowCore.renderOrder = 7;
  const lowMotes: T.Mesh[] = [];
  for (let index = 0; index < 3; index++) {
    const mote = addMesh(
      lowGlow,
      new T.SphereGeometry(0.032, 10, 8),
      haloMaterial,
      `c03-low-mote-${index}`,
      [0, 0.42 + index * 0.07, 0],
    );
    mote.castShadow = false;
    mote.renderOrder = 7;
    lowMotes.push(mote);
  }
  const lowLight = new T.PointLight(0xff8a28, 0, 2.4, 2);
  lowLight.position.set(-0.72, 3.25, 0.16);
  root.add(lowLight);

  const domeAssembly = new T.Group();
  domeAssembly.name = "c03-dome-assembly";
  domeAssembly.position.y = 0.58;
  root.add(domeAssembly);

  const domeProfile = [
    new T.Vector2(2.66, 0),
    new T.Vector2(2.66, 2.02),
    new T.Vector2(2.58, 2.38),
    new T.Vector2(2.32, 2.68),
    new T.Vector2(1.86, 2.91),
    new T.Vector2(1.26, 3.11),
    new T.Vector2(0.72, 3.2),
    new T.Vector2(0.5, 3.24),
  ];
  const domeGeometry = new T.LatheGeometry(domeProfile, 72);
  domeGeometry.scale(1, 1, 0.61);
  const domeGlassMesh = addMesh(
    domeAssembly,
    domeGeometry,
    domeGlass,
    "c03-glass-dome",
    [0, 0, 0],
  );
  domeGlassMesh.castShadow = false;
  domeGlassMesh.renderOrder = 3;
  const domeFootRing = horizontalRing(
    2.64,
    0.034,
    domeRimMaterial,
    "c03-dome-foot-ring",
    [0, 0.015, 0],
    0.61,
  );
  domeFootRing.renderOrder = 4;
  domeAssembly.add(domeFootRing);
  const domeShoulderRing = horizontalRing(
    2.61,
    0.026,
    domeRimMaterial,
    "c03-dome-shoulder-ring",
    [0, 2.02, 0],
    0.61,
  );
  domeShoulderRing.renderOrder = 4;
  domeAssembly.add(domeShoulderRing);

  const topAssembly = new T.Group();
  topAssembly.name = "c03-dome-cap";
  topAssembly.position.y = 3.31;
  domeAssembly.add(topAssembly);
  addMesh(
    topAssembly,
    new T.CylinderGeometry(0.46, 0.5, 0.12, 48),
    brass,
    "c03-dome-collar",
    [0, 0, 0],
  );
  addMesh(
    topAssembly,
    new T.CylinderGeometry(0.14, 0.17, 0.17, 28),
    brass,
    "c03-dome-stem",
    [0, 0.14, 0],
  );
  const topKnob = new T.Group();
  topKnob.name = "c03-amber-knob";
  topKnob.position.set(0, 0.28, 0);
  topAssembly.add(topKnob);
  const knobBar = addMesh(
    topKnob,
    new T.CylinderGeometry(0.105, 0.105, 0.56, 24),
    amberGlass,
    "c03-knob-bar",
    [0, 0, 0],
  );
  knobBar.rotation.z = Math.PI / 2;
  for (const x of [-0.29, 0.29]) {
    addMesh(
      topKnob,
      new T.SphereGeometry(0.11, 24, 16),
      amberGlass,
      `c03-knob-end-${x}`,
      [x, 0, 0],
    );
  }

  const oxygenValve = new T.Group();
  oxygenValve.name = "c03-oxygen-valve";
  oxygenValve.position.set(-2.04, 1.62, 1.17);
  oxygenValve.userData.open = true;
  root.add(oxygenValve);
  const oxygenStem = addMesh(
    oxygenValve,
    new T.CylinderGeometry(0.065, 0.075, 0.34, 20),
    brassSoft,
    "c03-oxygen-valve-stem",
    [0, 0, -0.16],
  );
  oxygenStem.rotation.x = Math.PI / 2;
  const oxygenBody = addMesh(
    oxygenValve,
    new T.CylinderGeometry(0.12, 0.14, 0.14, 26),
    brass,
    "c03-oxygen-valve-body",
    [0, 0, -0.02],
  );
  oxygenBody.rotation.x = Math.PI / 2;
  const oxygenIndicator = addMesh(
    oxygenValve,
    new T.TorusGeometry(0.31, 0.025, 8, 44),
    oxygenIndicatorMaterial,
    "c03-oxygen-indicator",
    [0, 0, 0.01],
  );
  oxygenIndicator.castShadow = false;
  addMesh(
    oxygenValve,
    new T.TorusGeometry(0.255, 0.05, 10, 48),
    brass,
    "c03-oxygen-wheel",
    [0, 0, 0.065],
  );
  for (const angle of [0, Math.PI / 2]) {
    const spoke = addMesh(
      oxygenValve,
      new T.BoxGeometry(0.46, 0.04, 0.05),
      brassSoft,
      `c03-oxygen-spoke-${angle}`,
      [0, 0, 0.065],
    );
    spoke.rotation.z = angle;
  }
  addMesh(
    oxygenValve,
    new T.SphereGeometry(0.075, 18, 12),
    brass,
    "c03-oxygen-hub",
    [0, 0, 0.085],
  );

  const oxygenInlet = new T.Group();
  oxygenInlet.name = "c03-oxygen-inlet";
  root.add(oxygenInlet);
  const inletCurve = new T.CatmullRomCurve3([
    new T.Vector3(-2.04, 1.62, 1.02),
    new T.Vector3(-2.18, 1.79, 0.76),
    new T.Vector3(-2.07, 2.42, 0.5),
    new T.Vector3(-1.86, 2.82, 0.27),
  ]);
  const inletGlass = addMesh(
    oxygenInlet,
    new T.TubeGeometry(inletCurve, 38, 0.058, 9, false),
    domeRimMaterial,
    "c03-oxygen-inlet-glass",
    [0, 0, 0],
  );
  inletGlass.castShadow = false;
  inletGlass.renderOrder = 3;
  const inletCore = addMesh(
    oxygenInlet,
    new T.TubeGeometry(inletCurve, 38, 0.024, 8, false),
    oxygenPipeMaterial,
    "c03-oxygen-inlet-core",
    [0, 0, 0],
  );
  inletCore.castShadow = false;
  inletCore.renderOrder = 2;
  addMesh(
    oxygenInlet,
    new T.SphereGeometry(0.072, 18, 12),
    brass,
    "c03-oxygen-outlet",
    [-1.86, 2.82, 0.27],
  );

  const flowCurve = new T.CatmullRomCurve3([
    new T.Vector3(-1.86, 2.81, 0.25),
    new T.Vector3(-1.45, 2.72, 0.17),
    new T.Vector3(-1.02, 2.78, 0.1),
    new T.Vector3(-0.62, 2.94, 0.04),
  ]);
  const oxygenFlow = new T.InstancedMesh(new T.SphereGeometry(0.036, 10, 8), oxygenFlowMaterial, 12);
  oxygenFlow.name = "c03-oxygen-flow";
  oxygenFlow.frustumCulled = false;
  oxygenFlow.renderOrder = 5;
  oxygenFlow.count = 0;
  root.add(oxygenFlow);

  addMesh(
    root,
    new T.CylinderGeometry(0.12, 0.14, 0.24, 24),
    graphite,
    "c03-status-beacon-housing",
    [2.72, 0.55, 0.94],
  );
  addMesh(
    root,
    new T.CylinderGeometry(0.125, 0.125, 0.045, 24),
    brass,
    "c03-status-beacon-collar",
    [2.72, 0.675, 0.94],
  );
  const statusBeacon = addMesh(
    root,
    new T.SphereGeometry(0.095, 24, 16),
    statusMaterial,
    "c03-status-beacon",
    [2.72, 0.755, 0.94],
  );
  statusBeacon.scale.y = 0.78;

  bind(beaker, "temperature");
  bind(heaterRing, "temperature");
  bind(oxygenValve, "oxygen");
  bind(oxygenInlet, "oxygen");
  bind(domeAssembly, "seal");
  bind(domeGlassMesh, "seal");
  bind(topKnob, "seal");
  bind(lowSample, "lowSite");
  bind(redSample, "redSite");
  bind(submergedSample, "waterSite");

  const coolWater = new T.Color(0xaed9df);
  const warmWater = new T.Color(0x79bcc7);
  const idleRing = new T.Color(0x9d6d30);
  const burnRing = new T.Color(0xff9c3d);
  const stopRing = new T.Color(0xe94f43);

  return (p, t, values) => {
    const time = Number.isFinite(t) ? clamp(t, 0, 1) : 0;
    const temperature = clamp(control(p, "temperature", 82), 20, 100);
    const oxygen = clamp(control(p, "oxygen", 21), 0, 100);
    const sealed = control(p, "seal", 1) >= 0.5;
    const lowPresent = control(p, "lowSite", 1) >= 0.5;
    const redPresent = control(p, "redSite", 1) >= 0.5;
    const waterPresent = control(p, "waterSite", 1) >= 0.5;
    const burn = clamp(control(values, "burnIntensity", 0), 0, 1);
    const safetyStop = control(values, "safetyStop", 0) >= 0.5;
    const temperatureFactor = clamp((temperature - 20) / 80, 0, 1);
    const oxygenFraction = clamp(oxygen / 100, 0, 1);

    domeAssembly.position.set(0, sealed ? 0.58 : 0.72, sealed ? 0 : -0.23);
    domeAssembly.rotation.set(0, 0, 0);
    domeGlass.opacity = sealed ? 0.18 : 0.085;
    topKnob.rotation.z = sealed ? 0 : 0.45;
    topKnob.userData.sealed = sealed;
    amberGlass.emissiveIntensity = safetyStop ? 0.05 : sealed ? 0.22 : 0.08;

    oxygenValve.rotation.z = oxygenFraction * 2.2;
    oxygenValve.userData.open = oxygen > 0.5;
    oxygenValve.userData.oxygen = oxygen;
    oxygenIndicatorMaterial.emissiveIntensity =
      0.03 + oxygenFraction * 0.98;
    oxygenIndicatorMaterial.color
      .setHex(0x33474d)
      .lerp(new T.Color(0x2d7f8e), oxygenFraction);
    oxygenPipeMaterial.opacity = 0.14 + oxygenFraction * 0.46;

    const activeFlow = oxygen > 0.5;
    oxygenFlow.visible = activeFlow;
    const flowCount = activeFlow
      ? Math.max(3, Math.round(oxygenFraction * 12))
      : 0;
    oxygenFlow.userData.oxygen = oxygen;
    oxygenFlow.count = flowCount;
    for (let index = 0; index < flowCount; index++) {
      const phase = (index / flowCount + time * (0.2 + oxygenFraction * 0.34)) % 1;
      const point = flowCurve.getPointAt(phase);
      point.y += Math.sin(time * 9 + index) * 0.025;
      point.z += Math.cos(time * 7 + index * 1.3) * 0.025;
      const size = 0.7 + Math.sin(phase * Math.PI) * 0.38;
      oxygenFlow.setMatrixAt(index, particleMatrix.makeScale(size, size, size).setPosition(point));
    }
    oxygenFlow.instanceMatrix.needsUpdate = true;

    lowSample.position.set(
      lowPresent ? -0.72 : -1.6,
      lowPresent ? 3.0 : 3.016,
      0.04,
    );
    lowSample.scale.setScalar(lowPresent ? 1 : 0.9);
    lowSample.userData.site = lowPresent ? "hot-site" : "cool-bay";
    lowSample.userData.reacting = lowPresent && burn > 0.04;
    lowSample.userData.lowPresent = lowPresent;

    redSample.position.set(
      redPresent ? 0.72 : 1.6,
      redPresent ? 3.0 : 3.016,
      0.04,
    );
    redSample.scale.setScalar(redPresent ? 1 : 0.9);
    redSample.userData.site = redPresent ? "hot-site" : "cool-bay";
    redSample.userData.reacting = false;

    submergedSample.position.set(
      waterPresent ? 0 : 1.72,
      waterPresent ? 0.73 : 0.595,
      waterPresent ? 0.02 : 0.18,
    );
    submergedSample.scale.setScalar(waterPresent ? 1 : 0.92);
    submergedSample.userData.site = waterPresent ? "underwater" : "side-dock";
    submergedSample.userData.reacting = false;
    waterShield.visible = waterPresent;
    waterShieldMaterial.opacity = waterPresent ? 0.18 : 0;

    const burning = lowPresent && burn > 0.04;
    lowGlow.visible = burning;
    lowGlow.position.copy(lowSample.position);
    lowGlow.userData.intensity = burning ? burn : 0;
    lowGlow.userData.teachingState = burning ? "burning" : "idle";
    lowHalo.scale.set(
      1.08 + burn * 0.18,
      0.56 + burn * 0.1,
      1.08 + burn * 0.18,
    );
    haloMaterial.opacity = burning ? burn * 0.38 : 0;
    coreMaterial.opacity = burning ? burn * 0.86 : 0;
    lowMotes.forEach((mote, index) => {
      const phase = (time * 1.35 + index / 3) % 1;
      mote.position.set(
        Math.sin(time * 5 + index * 2.1) * 0.11,
        0.34 + phase * 0.26,
        Math.cos(time * 4 + index * 1.7) * 0.1,
      );
      mote.scale.setScalar(burning ? 0.65 + phase * 0.65 : 0.01);
      mote.visible = burning;
    });
    lowSampleMaterial.emissiveIntensity = 0.06 + burn * 2.15;
    lowLight.position.set(lowSample.position.x, lowSample.position.y + 0.25, 0.16);
    lowLight.intensity = burning ? burn * 0.72 : 0;

    water.color.copy(coolWater).lerp(warmWater, temperatureFactor);
    water.opacity = 0.38 + temperatureFactor * 0.12;
    waterSurface.opacity = 0.42 + temperatureFactor * 0.15;
    heaterMaterial.emissiveIntensity = safetyStop
      ? 0.06
      : 0.14 + temperatureFactor * 1.02;
    heaterMaterial.color
      .copy(idleRing)
      .lerp(burnRing, safetyStop ? 0 : temperatureFactor * 0.86);

    const indicatorColor = safetyStop
      ? stopRing
      : burning
        ? burnRing
        : idleRing;
    indicatorMaterial.color.copy(indicatorColor);
    indicatorMaterial.emissive.copy(indicatorColor).multiplyScalar(0.4);
    indicatorMaterial.emissiveIntensity = safetyStop
      ? 1.18
      : 0.14 + temperatureFactor * 0.28 + burn * 0.68;
    statusMaterial.color.copy(indicatorColor);
    statusMaterial.emissive.copy(indicatorColor).multiplyScalar(0.52);
    statusMaterial.emissiveIntensity = safetyStop
      ? 1.35
      : burning
        ? 0.75 + burn * 0.55
        : 0.18;
    statusBeacon.userData.teachingState = safetyStop
      ? "safety-stop"
      : burning
        ? "burning"
        : "idle";
    statusBeacon.userData.stop = safetyStop;
    statusBeacon.scale.setScalar(
      safetyStop ? 1 + Math.sin(time * Math.PI * 10) * 0.08 : 1,
    );

    const bubbleSpeed = 0.42 + temperatureFactor * 0.75;
    const bubbleVisible = temperature > 34 && time > 0 && !safetyStop;
    const activeBubbles = Math.max(3, Math.round(4 + temperatureFactor * 14));
    bubbles.count = bubbleVisible ? activeBubbles : 0;
    for (let i = 0; i < bubbles.count; i++) {
      const progress = (time * bubbleSpeed + i * 0.173) % 1;
      const angle = i * 2.39996 + Math.sin(time * 5 + i) * 0.08;
      const radius = 0.18 + ((i * 37) % 78) / 100;
      const size = (0.016 + (i % 4) * 0.004) * (0.78 + Math.sin(progress * Math.PI) * 0.32);
      bubbles.setMatrixAt(i, particleMatrix.makeScale(size, size, size).setPosition(
        Math.cos(angle) * radius, 0.82 + progress * 2.02, Math.sin(angle) * radius * 0.64,
      ));
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };
};
