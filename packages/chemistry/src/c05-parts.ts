import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";


export const clamp01 = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
export const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

export const readIndex = (
  p: Record<string, number>,
  key: string,
  fallback: number,
  max: number,
) =>
  Math.min(
    max,
    Math.max(0, Math.round(Number.isFinite(p[key]) ? p[key] : fallback)),
  );

export const seeded = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

export const material = (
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

export const addMesh = <G extends T.BufferGeometry>(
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

export const rounded = (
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

export const cylinder = (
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

export const beamGeometry = () => new T.CylinderGeometry(1, 1, 1, 18);
const up = new T.Vector3(0, 1, 0);

export const placeBeam = (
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

export function createC05Base(root: T.Group) {
  const ivory = material(0xd8d0bf, 0.68, 0.02);
  const ivorySoft = material(0xb9b09d, 0.76, 0.02);
  const graphite = material(0x34383b, 0.58, 0.42);
  const graphiteSoft = material(0x555b5e, 0.68, 0.34);
  const rubber = material(0x171a1c, 0.92, 0);
  const brass = material(0xa78750, 0.46, 0.72, { envMapIntensity: 0.34 });
  const brassDark = material(0x705a35, 0.56, 0.66);
  const terracotta = material(0xb64f39, 0.7, 0.02);
  const darkReagent = material(0x1d2226, 0.86, 0.04);
  const marble = material(0xd6cfc0, 0.9, 0.01);
  const glass = material(0xd7e7e6, 0.26, 0, {
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
    side: T.DoubleSide,
    envMapIntensity: 0.3,
    specularIntensity: 0.2,
  });
  const glassEdge = material(0xb6ddda, 0.28, 0, {
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const tubeGlass = material(0xe7f6f4, 0.16, 0, {
    transparent: true,
    opacity: 0.28,
    // HF12 keeps an explicit transmission >= 0.5 assertion for this tube.
    // Neutral IOR and zero thickness remove refractive bending while keeping
    // that compatibility contract intact.
    transmission: 0.5,
    ior: 1,
    thickness: 0,
    clearcoat: 0.22,
    clearcoatRoughness: 0.18,
    depthWrite: false,
    side: T.DoubleSide,
    envMapIntensity: 0.34,
    specularIntensity: 0.32,
  });
  const water = material(0x8ebbc0, 0.36, 0, {
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const waterLine = material(0xd2efec, 0.22, 0, {
    transparent: true,
    opacity: 0.58,
    emissive: 0x2f6d70,
    emissiveIntensity: 0.1,
    depthWrite: false,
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
    opacity: 0.2,
    depthWrite: false,
  });
  const leakMat = material(0xd98558, 0.42, 0, {
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const amberRubber = material(0xc67a38, 0.58, 0.03, {
    emissive: 0x5b2d0e,
    emissiveIntensity: 0.12,
  });
  const statusMat = material(0x48c9c1, 0.32, 0.14, {
    emissive: 0x1e7f78,
    emissiveIntensity: 0.68,
  });
  const dropletMat = material(0x7fd0d2, 0.24, 0, {
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const staticDummy = new T.Object3D();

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
  const baseFeet = new T.InstancedMesh(
    new T.CylinderGeometry(0.115, 0.13, 0.07, 24),
    rubber,
    4,
  );
  baseFeet.name = "base-foot";
  let footIndex = 0;
  for (const x of [-2.98, 2.98]) {
    for (const z of [-0.88, 0.88]) {
      staticDummy.position.set(x, 0.035, z);
      staticDummy.rotation.set(0, 0, 0);
      staticDummy.scale.set(1, 1, 1);
      staticDummy.updateMatrix();
      baseFeet.setMatrixAt(footIndex++, staticDummy.matrix);
    }
  }
  baseFeet.instanceMatrix.needsUpdate = true;
  root.add(baseFeet);

  // Graphite support posts with brass collars.
  const posts = new T.InstancedMesh(
    new T.CylinderGeometry(0.085, 0.095, 3.82, 32),
    graphite,
    2,
  );
  posts.name = "graphite-post";
  const postFeet = new T.InstancedMesh(
    new T.CylinderGeometry(0.14, 0.16, 0.17, 32),
    brass,
    2,
  );
  postFeet.name = "brass-post-foot";
  const postCaps = new T.InstancedMesh(
    new T.CylinderGeometry(0.095, 0.095, 0.09, 28),
    graphiteSoft,
    2,
  );
  postCaps.name = "post-cap";
  [-1, 1].forEach((side, index) => {
    const x = side * 2.82;
    for (const [mesh, y] of [
      [posts, 2.17],
      [postFeet, 0.34],
      [postCaps, 4.05],
    ] as const) {
      staticDummy.position.set(x, y, -0.28);
      staticDummy.updateMatrix();
      mesh.setMatrixAt(index, staticDummy.matrix);
    }
  });
  posts.instanceMatrix.needsUpdate = true;
  postFeet.instanceMatrix.needsUpdate = true;
  postCaps.instanceMatrix.needsUpdate = true;
  root.add(posts, postFeet, postCaps);
  return {
    ivory, ivorySoft, graphite, graphiteSoft, rubber, brass, brassDark,
    terracotta, darkReagent, marble, glass, glassEdge, tubeGlass, water,
    waterLine, bubbleMat, flowMat, tubeCoreMat, leakMat, amberRubber,
    statusMat, dropletMat, staticDummy,
  };
}

export type C05Mats = ReturnType<typeof createC05Base>;

export function buildC05Trough(root: T.Group, mats: C05Mats) {
  const { graphite, glass, glassEdge, water, waterLine, staticDummy } = mats;
  // Glass water trough on the right.
  const troughX = 1.23;
  const troughZ = 0.02;
  const troughBottom = 0.32;
  const troughW = 2.18;
  const troughH = 0.96;
  const troughD = 1.34;
  rounded(
    root,
    "trough-support-gasket",
    troughW + 0.12,
    0.055,
    troughD + 0.1,
    0.018,
    graphite,
    troughX,
    0.2875,
    troughZ,
  );
  const trough = new T.Group();
  trough.name = "water-trough";
  root.add(trough);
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
  for (const [name, z] of [
    ["trough-rim-front-top", troughZ + troughD / 2 - 0.012],
    ["trough-rim-back-top", troughZ - troughD / 2 + 0.012],
  ] as const) {
    const rim = addMesh(
      trough,
      new T.BoxGeometry(troughW + 0.02, 0.036, 0.044),
      glassEdge,
      name,
      troughX,
      troughBottom + troughH + 0.01,
      z,
      false,
    );
    rim.renderOrder = 3;
  }
  for (const side of [-1, 1]) {
    const rim = addMesh(
      trough,
      new T.BoxGeometry(0.044, 0.036, troughD),
      glassEdge,
      `trough-rim-side-top-${side}`,
      troughX + side * (troughW / 2 - 0.012),
      troughBottom + troughH + 0.01,
      troughZ,
      false,
    );
    rim.renderOrder = 3;
  }
  const cornerPositions: Array<[number, number]> = [];
  for (const x of [
    troughX - troughW / 2 + 0.016,
    troughX + troughW / 2 - 0.016,
  ]) {
    for (const z of [
      troughZ - troughD / 2 + 0.016,
      troughZ + troughD / 2 - 0.016,
    ]) {
      cornerPositions.push([x, z]);
    }
  }
  const firstCorner = cylinder(
    trough,
    "trough-corner-post-0",
    0.03,
    0.03,
    troughH,
    glassEdge,
    cornerPositions[0][0],
    troughBottom + troughH / 2,
    cornerPositions[0][1],
    "y",
    16,
  );
  firstCorner.renderOrder = 3;
  const remainingCorners = new T.InstancedMesh(
    new T.CylinderGeometry(0.03, 0.03, troughH, 16),
    glassEdge,
    cornerPositions.length - 1,
  );
  remainingCorners.name = "trough-corner-post-instances";
  remainingCorners.renderOrder = 3;
  cornerPositions.slice(1).forEach(([x, z], index) => {
    staticDummy.position.set(x, troughBottom + troughH / 2, z);
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.scale.set(1, 1, 1);
    staticDummy.updateMatrix();
    remainingCorners.setMatrixAt(index, staticDummy.matrix);
  });
  remainingCorners.instanceMatrix.needsUpdate = true;
  trough.add(remainingCorners);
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
  const troughMeniscus = new T.Group();
  troughMeniscus.name = "trough-meniscus";
  troughMeniscus.position.set(
    troughX,
    troughBottom + 0.045 + 0.58 + 0.006,
    troughZ,
  );
  root.add(troughMeniscus);
  const meniscusEdges = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    waterLine,
    4,
  );
  meniscusEdges.name = "trough-meniscus-edges";
  meniscusEdges.renderOrder = 2;
  const meniscusDefs: Array<[number, number, number, number]> = [
    [2.04, 0.028, 0, 0.6],
    [2.04, 0.028, 0, -0.6],
    [0.028, 1.2, 1.02, 0],
    [0.028, 1.2, -1.02, 0],
  ];
  meniscusDefs.forEach(([w, d, x, z], index) => {
    staticDummy.position.set(x, 0, z);
    staticDummy.rotation.set(0, 0, 0);
    staticDummy.scale.set(w, 0.012, d);
    staticDummy.updateMatrix();
    meniscusEdges.setMatrixAt(index, staticDummy.matrix);
  });
  meniscusEdges.instanceMatrix.needsUpdate = true;
  troughMeniscus.add(meniscusEdges);
  return { trough, troughX, troughZ, troughBottom, troughWater, troughMeniscus, glassBottom };
}

export function createC05BubblesAndDrops(
  root: T.Group,
  mats: C05Mats,
  random: () => number,
) {
  const { bubbleMat, flowMat, leakMat, dropletMat } = mats;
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
  const faultPuffs = makeBubbles("fault-puffs", 10, leakMat, root);

  const dropletGeometry = new T.SphereGeometry(0.027, 8, 6);
  const droplets: T.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const drop = addMesh(
      root,
      dropletGeometry,
      dropletMat,
      "dropping-funnel-drop",
      0,
      0,
      0,
      false,
    );
    drop.visible = false;
    droplets.push(drop);
  }
  return { flaskBubbles, jarBubbles, mouthBubbles, flowBubbles, leakPuffs, faultPuffs, droplets };
}
