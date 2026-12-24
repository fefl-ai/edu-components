import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type TheaterStageKind =
  | "optics"
  | "sorter"
  | "truss"
  | "globe"
  | "chemistry"
  | "circuit"
  | "kinematics";

export interface TheaterStage {
  root: T.Group;
  surfaceY: number;
  pickMeshes: T.Object3D[];
  setSelected(selected: boolean): void;
}

interface GlowControl {
  material: T.MeshStandardMaterial;
  idle: number;
  active: number;
}

interface StageKit {
  root: T.Group;
  box: T.BoxGeometry;
  round: RoundedBoxGeometry;
  rod: T.CylinderGeometry;
  accent: T.MeshStandardMaterial;
  accentSoft: T.MeshStandardMaterial;
  glow: GlowControl[];
  pickMeshes: T.Object3D[];
  mats: {
    graphite: T.MeshStandardMaterial;
    black: T.MeshStandardMaterial;
    steelDark: T.MeshStandardMaterial;
    steel: T.MeshStandardMaterial;
    deck: T.MeshStandardMaterial;
    rubber: T.MeshStandardMaterial;
  };
}

type BoxSpec = readonly [
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  rotationY?: number,
];

const UP = new T.Vector3(0, 1, 0);
const Y_AXIS = new T.Vector3(0, 1, 0);

function standard(
  color: number,
  roughness = 0.48,
  metalness = 0.42,
  envMapIntensity = 0.46,
) {
  return new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity,
  });
}

function glowMaterial(
  color: number,
  emissiveIntensity: number,
  roughness = 0.3,
  metalness = 0.46,
) {
  return new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity,
    roughness,
    metalness,
    envMapIntensity: 0.54,
  });
}

function addGlow(
  kit: StageKit,
  color: number,
  idle: number,
  active: number,
  roughness = 0.3,
  metalness = 0.46,
) {
  const material = glowMaterial(color, idle, roughness, metalness);
  kit.glow.push({ material, idle, active });
  return material;
}

function createStageKit(accent: number): StageKit {
  const glow: GlowControl[] = [];
  const accentMaterial = glowMaterial(accent, 0.52);
  const accentSoft = glowMaterial(accent, 0.18, 0.36, 0.4);
  glow.push(
    { material: accentMaterial, idle: 0.52, active: 1.55 },
    { material: accentSoft, idle: 0.18, active: 0.62 },
  );
  return {
    root: new T.Group(),
    box: new T.BoxGeometry(1, 1, 1),
    round: new RoundedBoxGeometry(1, 1, 1, 3, 0.08),
    rod: new T.CylinderGeometry(1, 1, 1, 12),
    accent: accentMaterial,
    accentSoft,
    glow,
    pickMeshes: [],
    mats: {
      graphite: standard(0x11181b, 0.5, 0.58),
      black: standard(0x070b0d, 0.64, 0.42),
      steelDark: standard(0x27343a, 0.35, 0.84),
      steel: standard(0x89979b, 0.27, 0.9, 0.56),
      deck: standard(0x172327, 0.31, 0.7, 0.62),
      rubber: standard(0x090d0f, 0.82, 0.08, 0.24),
    },
  };
}

interface MergeBucket {
  material: T.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  meshes: T.Mesh[];
}

function prepareStaticGeometry(mesh: T.Mesh, matrix: T.Matrix4) {
  const geometry = mesh.geometry.index
    ? mesh.geometry.toNonIndexed()
    : mesh.geometry.clone();
  if (!geometry.getAttribute("position")) {
    geometry.dispose();
    return null;
  }
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  if (!geometry.getAttribute("uv")) {
    geometry.setAttribute(
      "uv",
      new T.BufferAttribute(new Float32Array(geometry.getAttribute("position").count * 2), 2),
    );
  }
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== "position" && name !== "normal" && name !== "uv") {
      geometry.deleteAttribute(name);
    }
  }
  geometry.morphAttributes = {};
  geometry.morphTargetsRelative = false;
  geometry.clearGroups();
  geometry.applyMatrix4(matrix);
  return geometry;
}

function pruneEmptyGroups(root: T.Object3D) {
  const empty: T.Object3D[] = [];
  root.traverse((object) => {
    if (object !== root && object.children.length === 0) {
      const candidate = object as T.Object3D & {
        isMesh?: boolean;
        isLight?: boolean;
      };
      if (!candidate.isMesh && !candidate.isLight && object.type === "Group") {
        empty.push(object);
      }
    }
  });
  for (const group of empty) group.removeFromParent();
}

export function mergeStaticMeshes(
  root: T.Object3D,
  preserved: ReadonlySet<T.Object3D> = new Set(),
  prefix = "merged",
) {
  root.updateMatrixWorld(true);
  const rootInverse = root.matrixWorld.clone().invert();
  const buckets = new Map<T.Material, Map<string, MergeBucket>>();
  root.traverse((object) => {
    if (!(object instanceof T.Mesh) || object instanceof T.InstancedMesh)
      return;
    if (preserved.has(object) || !object.visible) return;
    const material = object.material;
    if (
      Array.isArray(material) ||
      material.transparent ||
      material.opacity < 1
    ) {
      return;
    }
    const shadowKey = `${object.castShadow ? 1 : 0}:${object.receiveShadow ? 1 : 0}`;
    let byShadow = buckets.get(material);
    if (!byShadow) {
      byShadow = new Map();
      buckets.set(material, byShadow);
    }
    let bucket = byShadow.get(shadowKey);
    if (!bucket) {
      bucket = {
        material,
        castShadow: object.castShadow,
        receiveShadow: object.receiveShadow,
        meshes: [],
      };
      byShadow.set(shadowKey, bucket);
    }
    bucket.meshes.push(object);
  });

  let mergeIndex = 0;
  const localMatrix = new T.Matrix4();
  for (const byShadow of buckets.values()) {
    for (const bucket of byShadow.values()) {
      if (bucket.meshes.length < 2) continue;
      const geometries: T.BufferGeometry[] = [];
      const meshes: T.Mesh[] = [];
      for (const mesh of bucket.meshes) {
        localMatrix.multiplyMatrices(rootInverse, mesh.matrixWorld);
        const geometry = prepareStaticGeometry(mesh, localMatrix);
        if (!geometry) continue;
        geometries.push(geometry);
        meshes.push(mesh);
      }
      if (geometries.length < 2) {
        geometries.forEach((geometry) => geometry.dispose());
        continue;
      }
      const mergedGeometry = mergeGeometries(geometries, false);
      geometries.forEach((geometry) => geometry.dispose());
      if (!mergedGeometry) continue;
      mergedGeometry.computeBoundingBox();
      mergedGeometry.computeBoundingSphere();
      const merged = new T.Mesh(mergedGeometry, bucket.material);
      merged.name = `${prefix}-merged-${mergeIndex++}`;
      merged.castShadow = bucket.castShadow;
      merged.receiveShadow = bucket.receiveShadow;
      merged.userData.noShadow = !bucket.castShadow;
      merged.matrixAutoUpdate = false;
      merged.updateMatrix();
      root.add(merged);
      for (const mesh of meshes) mesh.removeFromParent();
    }
  }
  pruneEmptyGroups(root);
}

function finishStage(kit: StageKit, surfaceY: number): TheaterStage {
  mergeStaticMeshes(kit.root, new Set(kit.pickMeshes), "stage");
  return {
    root: kit.root,
    surfaceY,
    pickMeshes: kit.pickMeshes,
    setSelected(selected: boolean) {
      for (const item of kit.glow) {
        item.material.emissiveIntensity = selected ? item.active : item.idle;
      }
    },
  };
}

function addBox(
  kit: StageKit,
  parent: T.Object3D,
  material: T.Material,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  rotationY = 0,
  castShadow = true,
  receiveShadow = true,
) {
  const mesh = new T.Mesh(kit.box, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.y = rotationY;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function addRound(
  kit: StageKit,
  parent: T.Object3D,
  material: T.Material,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(kit.round, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCylinder(
  kit: StageKit,
  parent: T.Object3D,
  material: T.Material,
  radius: number,
  height: number,
  x: number,
  y: number,
  z: number,
  rotationX = 0,
  rotationZ = 0,
) {
  const mesh = new T.Mesh(kit.rod, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(radius, height, radius);
  mesh.rotation.set(rotationX, 0, rotationZ);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addRod(
  kit: StageKit,
  parent: T.Object3D,
  material: T.Material,
  a: T.Vector3,
  b: T.Vector3,
  radius: number,
  castShadow = true,
) {
  const direction = b.clone().sub(a);
  const length = direction.length();
  if (length < 1e-5) return null;
  const mesh = new T.Mesh(kit.rod, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(radius, length, radius);
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addRing(
  parent: T.Object3D,
  material: T.Material,
  radius: number,
  tube: number,
  x: number,
  y: number,
  z: number,
  rotationX = 0,
  rotationY = 0,
  rotationZ = 0,
  arc = Math.PI * 2,
  tubularSegments = 64,
) {
  const mesh = new T.Mesh(
    new T.TorusGeometry(radius, tube, 8, tubularSegments, arc),
    material,
  );
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotationX, rotationY, rotationZ);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addTube(
  kit: StageKit,
  parent: T.Object3D,
  material: T.Material,
  points: readonly (readonly [number, number, number])[],
  radius: number,
) {
  const curve = new T.CatmullRomCurve3(
    points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    false,
    "centripetal",
  );
  const mesh = new T.Mesh(
    new T.TubeGeometry(
      curve,
      Math.max(16, points.length * 8),
      radius,
      8,
      false,
    ),
    material,
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addBoxInstances(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  material: T.Material,
  specs: readonly BoxSpec[],
  castShadow = false,
  receiveShadow = true,
) {
  const instances = new T.InstancedMesh(geometry, material, specs.length);
  const matrix = new T.Matrix4();
  const position = new T.Vector3();
  const quaternion = new T.Quaternion();
  const scale = new T.Vector3();
  specs.forEach(([x, y, z, width, height, depth, rotationY = 0], index) => {
    position.set(x, y, z);
    quaternion.setFromAxisAngle(Y_AXIS, rotationY);
    scale.set(width, height, depth);
    matrix.compose(position, quaternion, scale);
    instances.setMatrixAt(index, matrix);
  });
  instances.instanceMatrix.needsUpdate = true;
  instances.castShadow = castShadow;
  instances.receiveShadow = receiveShadow;
  parent.add(instances);
  return instances;
}

function addFeet(
  kit: StageKit,
  parent: T.Object3D,
  positions: readonly (readonly [number, number])[],
  height = 0.12,
) {
  for (const [x, z] of positions) {
    addCylinder(kit, parent, kit.mats.rubber, 0.085, height, x, height / 2, z);
    addCylinder(
      kit,
      parent,
      kit.mats.steelDark,
      0.1,
      height * 0.24,
      x,
      height * 0.86,
      z,
    );
  }
}

function buildOpticsStage(kit: StageKit) {
  const root = kit.root;
  const warm = addGlow(kit, 0xf0ad5d, 0.38, 1.15, 0.34, 0.38);
  const surfaceY = 0.72;

  const top = addRound(kit, root, kit.mats.deck, 9.25, 0.16, 2.2, 0, 0.64, 0);
  top.name = "optics-table-top";
  kit.pickMeshes.push(top);

  addBox(kit, root, kit.mats.black, 8.72, 0.25, 0.09, 0, 0.47, 1.105);
  addBox(kit, root, kit.mats.steelDark, 8.95, 0.045, 0.15, 0, 0.655, 1.08);
  addBox(kit, root, kit.mats.steelDark, 8.95, 0.045, 0.15, 0, 0.655, -1.08);
  addBox(
    kit,
    root,
    warm,
    4.75,
    0.032,
    0.03,
    0.55,
    0.43,
    1.158,
    0,
    false,
    false,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.05,
    0.026,
    0.03,
    -3.4,
    0.43,
    1.158,
    0,
    false,
    false,
  );

  for (const x of [-3.75, -1.25, 1.25, 3.75]) {
    addBox(kit, root, kit.mats.steelDark, 0.14, 0.55, 1.48, x, 0.34, 0);
    addRod(
      kit,
      root,
      kit.mats.graphite,
      new T.Vector3(x, 0.17, -0.65),
      new T.Vector3(x + Math.sign(x || 1) * 0.46, 0.57, -0.65),
      0.035,
    );
  }
  addBox(kit, root, kit.mats.graphite, 7.95, 0.13, 0.18, 0, 0.28, -0.73);
  addBox(kit, root, kit.mats.graphite, 7.95, 0.13, 0.18, 0, 0.28, 0.73);
  addBox(kit, root, kit.mats.black, 7.5, 0.06, 0.85, 0, 0.17, 0);
  addFeet(
    kit,
    root,
    [
      [-4.12, -0.82],
      [-4.12, 0.82],
      [0, -0.82],
      [0, 0.82],
      [4.12, -0.82],
      [4.12, 0.82],
    ],
    0.16,
  );

  addRound(kit, root, kit.mats.graphite, 0.5, 0.46, 1.55, -4.45, 0.43, 0);
  addRound(kit, root, kit.mats.graphite, 0.44, 0.42, 1.28, 4.45, 0.41, 0);
  const leftVents: BoxSpec[] = Array.from({ length: 6 }, (_, index) => [
    -4.45,
    0.26 + index * 0.065,
    0.786,
    0.3,
    0.024,
    0.012,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, leftVents);
  addBox(kit, root, kit.mats.steelDark, 6.5, 0.08, 0.16, 0, 0.09, -0.78);
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-4.2, 0.18, 0],
      [-3.8, 0.11, -0.35],
      [-2.5, 0.1, -0.66],
      [-0.6, 0.1, -0.78],
    ],
    0.035,
  );

  for (const x of [-4.18, 4.18]) {
    addBox(kit, root, kit.mats.steelDark, 0.11, 0.9, 0.11, x, 1.14, -0.92);
    addBox(
      kit,
      root,
      kit.accentSoft,
      0.04,
      0.52,
      0.04,
      x,
      1.11,
      -0.855,
      0,
      false,
      false,
    );
  }
  addBox(kit, root, kit.mats.steelDark, 8.45, 0.1, 0.14, 0, 1.58, -0.92);
  addBox(kit, root, warm, 6.2, 0.035, 0.045, 0, 1.51, -0.845, 0, false, false);
  addBox(kit, root, kit.mats.graphite, 1.5, 0.12, 0.46, -2.5, 1.57, -0.94);
  addBox(kit, root, kit.mats.graphite, 1.05, 0.12, 0.46, 2.75, 1.57, -0.94);

  for (const x of [-4.02, 4.02]) {
    addCylinder(
      kit,
      root,
      kit.mats.steel,
      0.075,
      0.12,
      x,
      0.49,
      1.17,
      Math.PI / 2,
    );
    addCylinder(
      kit,
      root,
      kit.mats.black,
      0.044,
      0.132,
      x,
      0.49,
      1.17,
      Math.PI / 2,
    );
  }

  addBox(kit, root, kit.mats.steel, 0.18, 0.025, 0.18, -3.65, 0.735, 0.82);
  addBox(kit, root, kit.mats.steel, 0.18, 0.025, 0.18, 3.65, 0.735, -0.82);
  return finishStage(kit, surfaceY);
}

function buildSorterStage(kit: StageKit) {
  const root = kit.root;
  const hazard = addGlow(kit, 0xe3a13a, 0.24, 0.56, 0.42, 0.28);
  const surfaceY = 0.22;

  const base = addRound(kit, root, kit.mats.graphite, 5.7, 0.2, 3.3, 0, 0.1, 0);
  base.name = "sorter-cell-base";
  kit.pickMeshes.push(base);

  const bed = addRound(
    kit,
    root,
    kit.mats.deck,
    4.55,
    0.08,
    2.34,
    0.72,
    0.18,
    0,
  );
  bed.name = "sorter-equipment-bed";
  kit.pickMeshes.push(bed);

  addBox(kit, root, kit.mats.black, 5.88, 0.055, 3.48, 0, 0.028, 0);
  addBox(kit, root, kit.mats.steelDark, 4.78, 0.055, 0.14, 0.72, 0.15, 1.18);
  addBox(kit, root, kit.mats.steelDark, 4.78, 0.055, 0.14, 0.72, 0.15, -1.18);
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.3,
    0.022,
    0.04,
    1.65,
    0.152,
    1.266,
    0,
    false,
    false,
  );

  const amberStripes: BoxSpec[] = [];
  const darkStripes: BoxSpec[] = [];
  for (let index = 0; index < 14; index++) {
    const x = -2.42 + index * 0.375;
    const spec: BoxSpec = [x, 0.016, 1.88, 0.16, 0.02, 0.34, 0.58];
    if (index % 2 === 0) amberStripes.push(spec);
    else darkStripes.push(spec);
  }
  addBoxInstances(root, kit.box, hazard, amberStripes, false, false);
  addBoxInstances(root, kit.box, kit.mats.rubber, darkStripes, false, false);

  const sideAmber: BoxSpec[] = [];
  const sideDark: BoxSpec[] = [];
  for (let index = 0; index < 8; index++) {
    const z = -1.1 + index * 0.3;
    const spec: BoxSpec = [-3.08, 0.016, z, 0.16, 0.02, 0.32, 0.58];
    if (index % 2 === 0) sideAmber.push(spec);
    else sideDark.push(spec);
  }
  addBoxInstances(root, kit.box, hazard, sideAmber, false, false);
  addBoxInstances(root, kit.box, kit.mats.rubber, sideDark, false, false);

  const railPosts: Array<readonly [number, number, number, number]> = [
    [-2.72, 0.42, -1.52, 0.78],
    [-1.35, 0.42, -1.52, 0.78],
    [0.05, 0.42, -1.52, 0.78],
    [-2.72, 0.42, 0.25, 0.78],
    [-2.72, 0.42, 1.2, 0.78],
  ];
  for (const [x, y, z, height] of railPosts) {
    addCylinder(kit, root, kit.mats.steel, 0.042, height, x, y, z);
    addBox(kit, root, kit.mats.steelDark, 0.15, 0.055, 0.15, x, 0.035, z);
    addCylinder(kit, root, kit.accent, 0.068, 0.055, x, height - 0.01, z);
  }
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.72, 0.77, -1.52),
    new T.Vector3(0.05, 0.77, -1.52),
    0.036,
  );
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.72, 0.48, -1.52),
    new T.Vector3(0.05, 0.48, -1.52),
    0.028,
  );
  addRod(
    kit,
    root,
    hazard,
    new T.Vector3(-2.72, 0.77, -1.52),
    new T.Vector3(-2.72, 0.77, 1.2),
    0.035,
    false,
  );
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.72, 0.47, -1.52),
    new T.Vector3(-2.72, 0.47, 1.2),
    0.027,
  );

  addRound(kit, root, kit.mats.graphite, 0.62, 0.94, 0.58, -2.18, 0.49, 0.76);
  addBox(kit, root, kit.mats.black, 0.5, 0.16, 0.04, -2.18, 0.58, 1.06);
  const console = new T.Group();
  console.position.set(-2.18, 0.96, 0.78);
  console.rotation.x = -0.42;
  root.add(console);
  addRound(kit, console, kit.mats.steelDark, 0.64, 0.1, 0.44, 0, 0, 0);
  addBox(kit, console, kit.mats.black, 0.46, 0.02, 0.27, 0, 0.061, -0.04);
  addBox(
    kit,
    console,
    kit.accentSoft,
    0.32,
    0.014,
    0.035,
    0,
    0.074,
    -0.15,
    0,
    false,
    false,
  );
  addBox(
    kit,
    console,
    kit.accent,
    0.09,
    0.02,
    0.07,
    0.19,
    0.074,
    0.11,
    0,
    false,
    false,
  );
  addBox(kit, console, kit.mats.steel, 0.055, 0.018, 0.055, 0.06, 0.073, 0.11);
  addBox(kit, console, kit.mats.steel, 0.055, 0.018, 0.055, -0.06, 0.073, 0.11);

  addCylinder(kit, root, kit.mats.steelDark, 0.07, 0.25, -2.18, 1.28, 0.57);
  addCylinder(kit, root, kit.accent, 0.09, 0.1, -2.18, 1.45, 0.57);
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-0.72, 0.23, -1.08],
      [-1.06, 0.15, -1.28],
      [-1.55, 0.12, -1.32],
      [-1.94, 0.16, -1.18],
    ],
    0.045,
  );
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [2.84, 0.22, -0.65],
      [3.0, 0.12, -0.15],
      [2.89, 0.12, 0.45],
      [2.66, 0.19, 0.82],
    ],
    0.036,
  );

  const anchorPlates: BoxSpec[] = [
    [-0.9, 0.225, -0.9, 0.34, 0.025, 0.22],
    [2.38, 0.225, -0.9, 0.34, 0.025, 0.22],
    [-0.9, 0.225, 0.9, 0.34, 0.025, 0.22],
    [2.38, 0.225, 0.9, 0.34, 0.025, 0.22],
  ];
  addBoxInstances(root, kit.box, kit.mats.steelDark, anchorPlates, false, true);
  for (const [x, z] of [
    [-0.9, -0.9],
    [2.38, -0.9],
    [-0.9, 0.9],
    [2.38, 0.9],
  ] as const) {
    addCylinder(kit, root, kit.mats.steel, 0.045, 0.05, x, 0.26, z);
  }

  return finishStage(kit, surfaceY);
}

function buildTrussStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.34;

  const reactionBed = addBox(
    kit,
    root,
    kit.mats.graphite,
    5.9,
    0.22,
    3.0,
    0,
    0.11,
    0,
  );
  reactionBed.name = "truss-reaction-bed";
  kit.pickMeshes.push(reactionBed);

  const testPad = addRound(
    kit,
    root,
    kit.mats.deck,
    4.62,
    0.17,
    1.92,
    0,
    0.255,
    0.08,
  );
  testPad.name = "truss-test-pad";
  kit.pickMeshes.push(testPad);

  addBox(kit, root, kit.mats.black, 6.1, 0.06, 3.2, 0, 0.03, 0);
  addBox(kit, root, kit.mats.steelDark, 4.7, 0.07, 0.13, 0, 0.22, 1.38);
  addBox(kit, root, kit.mats.steelDark, 4.7, 0.07, 0.13, 0, 0.22, -1.38);
  addFeet(
    kit,
    root,
    [
      [-2.55, -1.18],
      [-2.55, 1.18],
      [2.55, -1.18],
      [2.55, 1.18],
    ],
    0.1,
  );

  for (const x of [-2.52, 2.52]) {
    addBox(kit, root, kit.mats.steelDark, 0.32, 2.84, 0.36, x, 1.45, -1.18);
    addBox(kit, root, kit.mats.graphite, 0.76, 0.25, 0.86, x, 0.125, -1.18);
    addBox(
      kit,
      root,
      kit.accentSoft,
      0.045,
      2.2,
      0.045,
      x,
      1.43,
      -0.985,
      0,
      false,
      false,
    );
    addRod(
      kit,
      root,
      kit.mats.steel,
      new T.Vector3(x, 2.65, -1.18),
      new T.Vector3(x - Math.sign(x) * 0.62, 0.3, -1.18),
      0.038,
    );
  }
  addBox(kit, root, kit.mats.steelDark, 5.45, 0.3, 0.42, 0, 2.84, -1.18);
  addBox(kit, root, kit.mats.graphite, 5.05, 0.14, 0.5, 0, 3.04, -1.18);
  addBox(
    kit,
    root,
    kit.accent,
    1.75,
    0.035,
    0.04,
    0.2,
    2.65,
    -0.94,
    0,
    false,
    false,
  );

  const actuator = new T.Group();
  actuator.position.set(0.35, 2.69, -0.98);
  root.add(actuator);
  addCylinder(kit, actuator, kit.mats.black, 0.14, 0.72, 0, -0.36, 0);
  addCylinder(kit, actuator, kit.mats.steel, 0.045, 0.72, 0, -1.03, 0);
  addCylinder(kit, actuator, kit.accent, 0.165, 0.07, 0, -0.73, 0);
  addRound(kit, actuator, kit.mats.steelDark, 0.34, 0.11, 0.34, 0, -1.43, 0);
  addTube(
    kit,
    actuator,
    kit.mats.rubber,
    [
      [0.11, -0.18, 0.04],
      [0.28, -0.22, 0.1],
      [0.31, -0.55, 0.07],
      [0.19, -0.82, 0.03],
    ],
    0.035,
  );

  addRound(kit, root, kit.mats.graphite, 0.8, 0.88, 0.68, 2.02, 0.44, 0.65);
  const vents: BoxSpec[] = Array.from({ length: 5 }, (_, index) => [
    2.02,
    0.26 + index * 0.085,
    1.002,
    0.46,
    0.03,
    0.018,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, vents);
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.095,
    0.035,
    1.8,
    0.72,
    1.004,
    Math.PI / 2,
  );
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.095,
    0.035,
    2.22,
    0.72,
    1.004,
    Math.PI / 2,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.68,
    0.032,
    0.018,
    2.02,
    0.55,
    1.006,
    0,
    false,
    false,
  );

  for (const x of [-1.7, 1.7]) {
    for (const z of [-0.38, 0.5]) {
      addBox(kit, root, kit.mats.steelDark, 0.34, 0.06, 0.3, x, 0.365, z);
      addCylinder(kit, root, kit.mats.steel, 0.055, 0.065, x, 0.405, z);
    }
  }
  addBox(kit, root, kit.mats.steel, 4.75, 0.045, 0.11, 0, 0.23, 1.55);
  const majorTicks: BoxSpec[] = [];
  const minorTicks: BoxSpec[] = [];
  for (let index = 0; index < 17; index++) {
    const x = -2.1 + index * 0.2625;
    const spec: BoxSpec = [
      x,
      0.254,
      1.56,
      index % 4 === 0 ? 0.03 : 0.018,
      0.012,
      index % 4 === 0 ? 0.13 : 0.08,
    ];
    if (index % 4 === 0) majorTicks.push(spec);
    else minorTicks.push(spec);
  }
  addBoxInstances(root, kit.box, kit.accentSoft, majorTicks, false, false);
  addBoxInstances(root, kit.box, kit.mats.steel, minorTicks, false, false);

  return finishStage(kit, surfaceY);
}

function buildGlobeStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.3;

  const terrace = new T.Mesh(
    new T.CylinderGeometry(2.68, 2.84, 0.14, 8),
    kit.mats.graphite,
  );
  terrace.position.y = 0.07;
  terrace.rotation.y = Math.PI / 8;
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  terrace.name = "globe-observation-terrace";
  root.add(terrace);
  kit.pickMeshes.push(terrace);

  const plinth = new T.Mesh(
    new T.CylinderGeometry(0.95, 1.05, 0.16, 32),
    kit.mats.deck,
  );
  plinth.position.y = 0.22;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  plinth.name = "globe-calibration-plinth";
  root.add(plinth);
  kit.pickMeshes.push(plinth);

  addBox(kit, root, kit.mats.steelDark, 1.1, 0.07, 1.42, 0, 0.2, 1.18);
  addBox(
    kit,
    root,
    kit.mats.steelDark,
    1.38,
    0.07,
    0.72,
    -1.24,
    0.2,
    0.05,
    Math.PI / 5,
  );
  addBox(
    kit,
    root,
    kit.mats.steelDark,
    1.38,
    0.07,
    0.72,
    1.24,
    0.2,
    0.05,
    -Math.PI / 5,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.72,
    0.02,
    0.08,
    0,
    0.243,
    1.85,
    0,
    false,
    false,
  );

  const ringGroup = new T.Group();
  ringGroup.rotation.y = Math.PI * 0.73;
  root.add(ringGroup);
  addRing(
    ringGroup,
    kit.mats.steelDark,
    1.86,
    0.05,
    0,
    0.205,
    0,
    Math.PI / 2,
    0,
    0,
    Math.PI * 1.34,
    64,
  );
  addRing(
    root,
    kit.mats.steelDark,
    2.61,
    0.035,
    0,
    0.145,
    0,
    Math.PI / 2,
    0,
    0,
    Math.PI * 2,
    64,
  );
  addRing(
    root,
    kit.accentSoft,
    2.36,
    0.018,
    0,
    0.151,
    0,
    Math.PI / 2,
    0,
    0,
    Math.PI * 1.18,
    64,
  );

  const arc = addRing(
    root,
    kit.mats.steelDark,
    1.82,
    0.047,
    0,
    1.55,
    -0.52,
    0,
    0,
    -Math.PI * 0.06,
    Math.PI * 1.12,
    64,
  );
  arc.name = "globe-calibration-arc";
  for (let index = 0; index < 9; index++) {
    const angle = -Math.PI * 0.06 + (index / 8) * Math.PI * 1.12;
    const length = index % 2 === 0 ? 0.14 : 0.085;
    const tick = new T.Mesh(kit.box, kit.accentSoft);
    tick.position.set(
      Math.cos(angle) * 1.82,
      1.55 + Math.sin(angle) * 1.82,
      -0.475,
    );
    tick.scale.set(0.035, length, 0.055);
    tick.rotation.z = angle - Math.PI / 2;
    tick.castShadow = false;
    tick.receiveShadow = false;
    root.add(tick);
  }
  for (const angle of [-Math.PI * 0.06, Math.PI * 1.06]) {
    const x = Math.cos(angle) * 1.82;
    const y = 1.55 + Math.sin(angle) * 1.82;
    addCylinder(
      kit,
      root,
      kit.mats.steelDark,
      0.09,
      y - 0.14,
      x,
      (y + 0.14) / 2,
      -0.52,
    );
    addCylinder(kit, root, kit.mats.steel, 0.12, 0.07, x, y, -0.52);
    addCylinder(kit, root, kit.accent, 0.06, 0.09, x, y, -0.46);
  }

  addRound(kit, root, kit.mats.graphite, 0.72, 0.86, 0.58, -2.02, 0.43, 0.56);
  const console = new T.Group();
  console.position.set(-2.02, 0.91, 0.65);
  console.rotation.x = -0.36;
  root.add(console);
  addRound(kit, console, kit.mats.steelDark, 0.72, 0.11, 0.46, 0, 0, 0);
  addBox(kit, console, kit.mats.black, 0.51, 0.02, 0.29, 0, 0.07, -0.03);
  addBox(
    kit,
    console,
    kit.accentSoft,
    0.32,
    0.014,
    0.035,
    0,
    0.084,
    -0.13,
    0,
    false,
    false,
  );
  addBox(
    kit,
    console,
    kit.accent,
    0.08,
    0.02,
    0.075,
    0.18,
    0.082,
    0.11,
    0,
    false,
    false,
  );

  const terraceTicks: BoxSpec[] = [];
  for (let index = 0; index < 10; index++) {
    const angle = Math.PI * (0.2 + index * 0.075);
    terraceTicks.push([
      Math.cos(angle) * 2.5,
      0.148,
      Math.sin(angle) * 2.5,
      0.24,
      0.016,
      0.055,
      -angle + Math.PI / 2,
    ]);
  }
  addBoxInstances(root, kit.box, kit.mats.steel, terraceTicks, false, false);

  return finishStage(kit, surfaceY);
}

function buildChemistryStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.68;
  const warm = addGlow(kit, 0xe8b16e, 0.26, 0.86, 0.36, 0.34);
  const glass = new T.MeshPhysicalMaterial({
    color: 0xa7dce0,
    roughness: 0.12,
    metalness: 0,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.8,
    depthWrite: false,
  });
  const copper = standard(0xa46f42, 0.32, 0.82, 0.52);

  const top = addRound(kit, root, kit.mats.deck, 5.15, 0.15, 2.35, 0, 0.605, 0);
  top.name = "chemistry-wet-bench-top";
  kit.pickMeshes.push(top);

  for (const x of [-2.03, 2.03]) {
    for (const z of [-0.78, 0.78]) {
      addBox(kit, root, kit.mats.steelDark, 0.14, 0.53, 0.14, x, 0.27, z);
    }
    addBox(kit, root, kit.mats.steel, 0.09, 0.09, 1.62, x, 0.18, 0);
    addBox(kit, root, kit.mats.steelDark, 0.08, 0.08, 1.56, x, 0.47, 0);
    addRod(
      kit,
      root,
      kit.mats.steelDark,
      new T.Vector3(x, 0.18, -0.68),
      new T.Vector3(x, 0.52, 0.68),
      0.025,
    );
  }
  addBox(kit, root, kit.mats.steelDark, 4.12, 0.08, 0.09, 0, 0.47, -0.78);
  addBox(kit, root, kit.mats.steelDark, 4.12, 0.08, 0.09, 0, 0.47, 0.78);
  addRound(kit, root, kit.mats.black, 4.3, 0.06, 1.7, 0, 0.17, 0);
  addFeet(
    kit,
    root,
    [
      [-2.03, -0.78],
      [-2.03, 0.78],
      [0, -0.78],
      [0, 0.78],
      [2.03, -0.78],
      [2.03, 0.78],
    ],
    0.09,
  );

  addBox(kit, root, kit.mats.black, 4.72, 0.18, 0.075, 0, 0.51, 1.185);
  addBox(kit, root, kit.mats.steelDark, 4.86, 0.05, 0.17, 0, 0.665, 1.15);
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.55,
    0.026,
    0.028,
    1.32,
    0.5,
    1.23,
    0,
    false,
    false,
  );
  addRound(kit, root, kit.mats.graphite, 1.0, 0.42, 1.1, 1.65, 0.4, 0);
  const cabinetVents: BoxSpec[] = Array.from({ length: 5 }, (_, index) => [
    1.65,
    0.27 + index * 0.065,
    0.556,
    0.58,
    0.024,
    0.018,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, cabinetVents);

  addBox(kit, root, kit.mats.steelDark, 4.78, 0.42, 0.13, 0, 0.9, -1.13);
  addBox(kit, root, kit.mats.steel, 4.85, 0.075, 0.18, 0, 1.13, -1.08);
  addBox(kit, root, copper, 4.45, 0.045, 0.045, 0, 0.47, -1.04);
  const outlets: BoxSpec[] = Array.from({ length: 4 }, (_, index) => [
    -1.72 + index * 1.15,
    0.92,
    -1.055,
    0.28,
    0.16,
    0.035,
  ]);
  addBoxInstances(root, kit.box, kit.mats.black, outlets);
  for (const x of [-1.72, -0.57, 0.58, 1.73]) {
    addBox(
      kit,
      root,
      kit.accentSoft,
      0.09,
      0.02,
      0.018,
      x - 0.05,
      0.96,
      -1.028,
      0,
      false,
      false,
    );
    addBox(
      kit,
      root,
      kit.mats.steel,
      0.025,
      0.07,
      0.018,
      x + 0.05,
      0.92,
      -1.026,
    );
  }

  const shield = addBox(
    kit,
    root,
    glass,
    3.1,
    0.58,
    0.03,
    0.5,
    1.04,
    -1.02,
    0,
    false,
    false,
  );
  shield.name = "chemistry-glass-shield";
  for (const x of [-1.08, 2.08]) {
    addCylinder(kit, root, kit.mats.steel, 0.035, 0.66, x, 1.03, -1.015);
  }
  addBox(kit, root, kit.mats.graphite, 3.1, 0.06, 0.43, 0.5, 1.44, -0.92);
  for (const x of [-0.72, 1.72]) {
    addRod(
      kit,
      root,
      kit.mats.steelDark,
      new T.Vector3(x, 1.13, -1.02),
      new T.Vector3(x, 1.41, -1.02),
      0.028,
    );
  }

  const vialSpecs: Array<readonly [number, number, number, number]> = [
    [1.44, 0.075, 0.24, -0.93],
    [1.7, 0.058, 0.18, -0.92],
    [1.89, 0.047, 0.14, -0.93],
  ];
  for (const [x, radius, height, z] of vialSpecs) {
    const vial = new T.Mesh(
      new T.CylinderGeometry(radius, radius * 0.9, height, 20, 1, true),
      glass,
    );
    vial.position.set(x, 1.47 + height / 2, z);
    vial.castShadow = false;
    root.add(vial);
    addCylinder(kit, root, kit.mats.steelDark, radius * 0.86, 0.02, x, 1.48, z);
    addCylinder(
      kit,
      root,
      kit.accent,
      radius * 1.05,
      0.045,
      x,
      1.47 + height,
      z,
    );
  }

  for (const x of [-2.25, 2.35]) {
    addBox(kit, root, kit.mats.steelDark, 0.075, 1.28, 0.075, x, 1.32, -1.14);
  }
  addBox(kit, root, kit.mats.steelDark, 4.7, 0.1, 0.13, 0.05, 1.98, -1.14);
  addBox(
    kit,
    root,
    kit.accent,
    2.7,
    0.032,
    0.04,
    0.55,
    1.91,
    -1.06,
    0,
    false,
    false,
  );
  addBox(kit, root, warm, 1.1, 0.03, 0.04, -1.25, 1.91, -1.06, 0, false, false);

  addCylinder(kit, root, kit.mats.steel, 0.045, 1.0, -2.3, 1.18, -0.63);
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.3, 1.67, -0.63),
    new T.Vector3(-2.3, 1.67, -0.22),
    0.045,
  );
  addRod(
    kit,
    root,
    kit.mats.steel,
    new T.Vector3(-2.3, 1.67, -0.22),
    new T.Vector3(-2.3, 1.54, -0.15),
    0.045,
  );
  addRing(
    kit.root,
    kit.mats.steel,
    0.2,
    0.035,
    -2.3,
    0.705,
    -0.23,
    Math.PI / 2,
    0,
    0,
    Math.PI * 2,
    32,
  );
  addCylinder(kit, root, kit.accent, 0.07, 0.1, -2.3, 1.15, -0.58, Math.PI / 2);

  return finishStage(kit, surfaceY);
}

function buildCircuitStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.34;
  const copper = standard(0xa56e3d, 0.32, 0.86, 0.54);

  const base = addRound(
    kit,
    root,
    kit.mats.graphite,
    3.15,
    0.24,
    2.15,
    0,
    0.12,
    0,
  );
  base.name = "circuit-test-plinth";
  kit.pickMeshes.push(base);

  const deck = addRound(
    kit,
    root,
    kit.mats.deck,
    2.9,
    0.11,
    1.76,
    0,
    0.285,
    0.05,
  );
  deck.name = "circuit-isolation-deck";
  kit.pickMeshes.push(deck);

  addBox(kit, root, kit.mats.black, 3.24, 0.055, 2.22, 0, 0.028, 0);
  addBox(kit, root, kit.mats.steelDark, 2.85, 0.055, 0.11, 0, 0.195, 0.98);
  addBox(kit, root, kit.mats.steelDark, 2.85, 0.055, 0.11, 0, 0.195, -0.98);
  addBox(
    kit,
    root,
    kit.accentSoft,
    1.4,
    0.024,
    0.035,
    0.1,
    0.33,
    0.95,
    0,
    false,
    false,
  );

  for (const x of [-1.21, 1.21]) {
    addBox(kit, root, kit.mats.steel, 0.035, 0.022, 1.48, x, 0.347, 0.05);
  }
  for (const z of [-0.62, 0.66]) {
    addBox(kit, root, kit.mats.steelDark, 2.5, 0.03, 0.055, 0, 0.348, z);
  }
  addFeet(
    kit,
    root,
    [
      [-1.25, -0.82],
      [-1.25, 0.82],
      [1.25, -0.82],
      [1.25, 0.82],
    ],
    0.09,
  );

  addRound(kit, root, kit.mats.graphite, 2.45, 0.68, 0.22, -0.18, 0.68, -0.9);
  addBox(kit, root, kit.mats.steelDark, 2.66, 0.1, 0.28, -0.18, 1.03, -0.9);
  const meterFrame = addBox(
    kit,
    root,
    kit.mats.black,
    0.84,
    0.24,
    0.035,
    -0.65,
    0.79,
    -0.773,
  );
  meterFrame.name = "circuit-meter-window";
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.56,
    0.03,
    0.018,
    -0.65,
    0.79,
    -0.748,
    0,
    false,
    false,
  );
  addBox(
    kit,
    root,
    kit.accent,
    0.11,
    0.09,
    0.018,
    -0.92,
    0.79,
    -0.748,
    0,
    false,
    false,
  );
  for (const x of [0.12, 0.42, 0.72]) {
    addCylinder(
      kit,
      root,
      kit.mats.steel,
      0.055,
      0.045,
      x,
      0.8,
      -0.735,
      Math.PI / 2,
    );
    addBox(kit, root, kit.mats.black, 0.018, 0.09, 0.02, x, 0.8, -0.709);
  }
  for (const x of [-1.24, 1.24]) {
    addBox(kit, root, kit.mats.steelDark, 0.12, 0.36, 0.12, x, 0.52, -0.92);
    addCylinder(kit, root, kit.accentSoft, 0.048, 0.19, x, 0.72, -0.92);
  }

  for (const x of [-1.16, 1.16]) {
    addCylinder(kit, root, kit.mats.steel, 0.06, 0.16, x, 0.42, 0.8);
    addCylinder(kit, root, kit.accent, 0.075, 0.04, x, 0.5, 0.8);
    addCylinder(kit, root, kit.mats.black, 0.025, 0.045, x, 0.535, 0.8);
  }
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-1.16, 0.53, 0.8],
      [-1.38, 0.4, 0.58],
      [-1.38, 0.38, -0.2],
      [-1.23, 0.53, -0.75],
    ],
    0.028,
  );
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [1.16, 0.53, 0.8],
      [1.4, 0.39, 0.46],
      [1.44, 0.37, -0.08],
      [1.23, 0.45, -0.68],
    ],
    0.028,
  );
  addBox(kit, root, copper, 1.5, 0.035, 0.055, 0, 0.362, 0.76);
  addBox(kit, root, copper, 1.25, 0.035, 0.045, -0.18, 0.362, -0.7);

  addBox(kit, root, kit.mats.steelDark, 0.2, 0.46, 0.82, 1.4, 0.58, 0.04);
  const fins: BoxSpec[] = Array.from({ length: 8 }, (_, index) => [
    1.405,
    0.58,
    -0.27 + index * 0.085,
    0.32,
    0.43,
    0.03,
  ]);
  addBoxInstances(root, kit.box, kit.mats.steel, fins, true, true);
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.025,
    0.35,
    0.68,
    1.525,
    0.57,
    0.04,
    0,
    false,
    false,
  );

  return finishStage(kit, surfaceY);
}

function buildKinematicsStage(kit: StageKit) {
  const root = kit.root;
  const surfaceY = 0.28;

  const base = addRound(
    kit,
    root,
    kit.mats.graphite,
    4.15,
    0.2,
    1.65,
    0,
    0.1,
    0,
  );
  base.name = "kinematics-track-bed";
  kit.pickMeshes.push(base);

  const track = addRound(kit, root, kit.mats.deck, 3.7, 0.1, 0.68, 0, 0.23, 0);
  track.name = "kinematics-track-deck";
  kit.pickMeshes.push(track);

  addBox(kit, root, kit.mats.black, 4.24, 0.05, 1.74, 0, 0.025, 0);
  for (const z of [-0.46, 0.46]) {
    addBox(kit, root, kit.mats.steelDark, 3.92, 0.16, 0.095, 0, 0.24, z);
    addBox(kit, root, kit.mats.steel, 3.78, 0.024, 0.055, 0, 0.33, z);
    addBox(
      kit,
      root,
      kit.accentSoft,
      2.65,
      0.018,
      0.03,
      0,
      0.345,
      z,
      0,
      false,
      false,
    );
  }
  for (const x of [-1.92, 1.92]) {
    addBox(kit, root, kit.mats.steelDark, 0.17, 0.3, 1.14, x, 0.34, 0);
    addBox(
      kit,
      root,
      kit.mats.rubber,
      0.11,
      0.22,
      0.74,
      x - Math.sign(x) * 0.11,
      0.38,
      0,
    );
    addBox(
      kit,
      root,
      kit.accent,
      0.06,
      0.2,
      0.78,
      x - Math.sign(x) * 0.18,
      0.4,
      0,
      0,
      false,
      false,
    );
  }
  addFeet(
    kit,
    root,
    [
      [-1.65, -0.62],
      [-1.65, 0.62],
      [0, -0.62],
      [0, 0.62],
      [1.65, -0.62],
      [1.65, 0.62],
    ],
    0.085,
  );

  addBox(kit, root, kit.mats.steelDark, 3.9, 0.055, 0.12, 0, 0.19, 0.74);
  const majorTicks: BoxSpec[] = [];
  const minorTicks: BoxSpec[] = [];
  for (let index = 0; index < 25; index++) {
    const x = -1.8 + index * 0.15;
    const spec: BoxSpec = [
      x,
      0.228,
      0.748,
      index % 5 === 0 ? 0.03 : 0.016,
      0.012,
      index % 5 === 0 ? 0.13 : 0.075,
    ];
    if (index % 5 === 0) majorTicks.push(spec);
    else minorTicks.push(spec);
  }
  addBoxInstances(root, kit.box, kit.accentSoft, majorTicks, false, false);
  addBoxInstances(root, kit.box, kit.mats.steel, minorTicks, false, false);

  for (const z of [-0.57, 0.57]) {
    addBox(kit, root, kit.mats.steelDark, 0.105, 0.78, 0.105, 1.28, 0.61, z);
    addBox(kit, root, kit.mats.steel, 0.32, 0.07, 0.24, 1.28, 0.19, z);
  }
  addBox(kit, root, kit.mats.steelDark, 0.14, 0.11, 1.35, 1.28, 1.02, 0);
  addBox(kit, root, kit.mats.graphite, 0.28, 0.25, 0.34, 1.28, 0.84, 0);
  addBox(
    kit,
    root,
    kit.accent,
    0.18,
    0.05,
    0.24,
    1.28,
    0.705,
    0,
    0,
    false,
    false,
  );
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.18,
    0.16,
    0.08,
    1.18,
    0.84,
    0.2,
    0,
    false,
    false,
  );

  addRound(kit, root, kit.mats.graphite, 0.58, 0.38, 0.42, -1.28, 0.39, -0.58);
  addBox(kit, root, kit.mats.black, 0.42, 0.16, 0.02, -1.28, 0.41, -0.36);
  addBox(
    kit,
    root,
    kit.accentSoft,
    0.26,
    0.025,
    0.015,
    -1.28,
    0.43,
    -0.345,
    0,
    false,
    false,
  );
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.055,
    0.035,
    -1.44,
    0.47,
    -0.36,
    Math.PI / 2,
  );
  addCylinder(
    kit,
    root,
    kit.mats.steel,
    0.055,
    0.035,
    -1.24,
    0.47,
    -0.36,
    Math.PI / 2,
  );

  addBox(kit, root, kit.mats.steelDark, 3.15, 0.06, 0.1, 0, 0.16, -0.68);
  addTube(
    kit,
    root,
    kit.mats.rubber,
    [
      [-1.2, 0.24, -0.58],
      [-0.8, 0.13, -0.72],
      [0.1, 0.11, -0.76],
      [0.86, 0.13, -0.72],
      [1.16, 0.32, -0.63],
    ],
    0.032,
  );

  return finishStage(kit, surfaceY);
}

export function createTheaterStage(
  kind: TheaterStageKind,
  accent: number,
): TheaterStage {
  const kit = createStageKit(accent);
  kit.root.name = `theater-stage-${kind}`;
  switch (kind) {
    case "optics":
      return buildOpticsStage(kit);
    case "sorter":
      return buildSorterStage(kit);
    case "truss":
      return buildTrussStage(kit);
    case "globe":
      return buildGlobeStage(kit);
    case "chemistry":
      return buildChemistryStage(kit);
    case "circuit":
      return buildCircuitStage(kit);
    case "kinematics":
      return buildKinematicsStage(kit);
  }
}

export function buildTheaterArchitecture(scene: T.Scene): void {
  const root = new T.Group();
  root.name = "theater-architecture";
  scene.add(root);

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const floorMaterial = standard(0x0d1518, 0.38, 0.62, 0.52);
  const polishedFloor = standard(0x111b1d, 0.23, 0.74, 0.72);
  const wallMaterial = standard(0x11181c, 0.74, 0.26, 0.32);
  const wallInset = standard(0x192327, 0.5, 0.5, 0.42);
  const ribMaterial = standard(0x27343a, 0.34, 0.82, 0.58);
  const seamMaterial = standard(0x060a0c, 0.66, 0.42, 0.24);
  const steelMaterial = standard(0x647277, 0.3, 0.86, 0.56);
  const guideMaterial = glowMaterial(0x2dc6b8, 0.42, 0.34, 0.5);
  const guideSoft = glowMaterial(0x2aa59b, 0.2, 0.4, 0.42);
  const amberGuide = glowMaterial(0xdf9b42, 0.34, 0.38, 0.4);
  const lightCool = glowMaterial(0xa9d4d2, 0.86, 0.28, 0.28);
  const lightWarm = glowMaterial(0xe3a35a, 0.82, 0.32, 0.26);
  const portalGlow = glowMaterial(0x3ac4b8, 0.44, 0.35, 0.5);
  const portalEnd = new T.MeshBasicMaterial({ color: 0x0b3033 });

  const putBox = (
    material: T.Material,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    rotationY = 0,
    castShadow = true,
    receiveShadow = true,
  ) => {
    const mesh = new T.Mesh(unitBox, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.rotation.y = rotationY;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    return mesh;
  };

  putBox(floorMaterial, 40, 0.24, 44, 0, -0.12, -4, 0, false, true);
  putBox(polishedFloor, 13.5, 0.015, 28, 0.5, 0.0075, -4.5, 0, false, true);
  putBox(floorMaterial, 2.4, 0.16, 29, -13.95, 0.08, -2.5, 0, false, true);
  putBox(wallInset, 1.25, 0.3, 29, -15.02, 0.15, -2.5, 0, false, true);
  putBox(steelMaterial, 0.08, 0.03, 28.5, -14.37, 0.315, -2.5, 0, false, true);
  putBox(wallInset, 1.15, 0.22, 29, 15.35, 0.11, -2.5, 0, false, true);
  putBox(steelMaterial, 0.08, 0.025, 28.5, 14.75, 0.235, -2.5, 0, false, true);

  const seamSpecs: BoxSpec[] = [];
  for (const x of [-11.6, -7.8, -4, -0.2, 3.6, 7.4, 11.2]) {
    seamSpecs.push([x, 0.008, -4.2, 0.035, 0.012, 34]);
  }
  for (const z of [11.6, 7.1, 2.6, -2.2, -7, -11.8, -15.2]) {
    seamSpecs.push([-0.4, 0.008, z, 33, 0.012, 0.032]);
  }
  addBoxInstances(root, unitBox, seamMaterial, seamSpecs, false, false);

  const zonePads: BoxSpec[] = [
    [-6.3, 0.016, 1.1, 6.2, 0.02, 4.1],
    [3.9, 0.016, 1.7, 10.2, 0.02, 3.8],
    [-5.1, 0.016, -4.8, 5.1, 0.02, 4.0],
    [5.35, 0.016, -5.0, 5.7, 0.02, 4.4],
    [7.2, 0.016, -8.8, 6.5, 0.02, 3.8],
    [-8.8, 0.016, -6.8, 4.5, 0.02, 4.1],
  ];
  addBoxInstances(root, unitBox, polishedFloor, zonePads, false, true);

  const coolDashes: BoxSpec[] = [];
  const softDashes: BoxSpec[] = [];
  const addDashLine = (
    target: BoxSpec[],
    points: readonly (readonly [number, number])[],
    dashesPerSegment: number,
    width: number,
    length: number,
  ) => {
    for (let index = 0; index < points.length - 1; index++) {
      const [ax, az] = points[index];
      const [bx, bz] = points[index + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const span = Math.hypot(dx, dz);
      const rotationY = Math.atan2(dx, dz);
      for (let dash = 0; dash < dashesPerSegment; dash++) {
        const t = (dash + 0.55) / (dashesPerSegment + 0.1);
        target.push([
          ax + dx * t,
          0.031,
          az + dz * t,
          width,
          0.014,
          Math.min(length, (span / (dashesPerSegment + 0.4)) * 0.62),
          rotationY,
        ]);
      }
    }
  };
  addDashLine(
    coolDashes,
    [
      [-9.4, 10.5],
      [-7.4, 6.3],
      [-5.2, 2.4],
      [-2.5, -1.3],
      [0.1, -5.1],
      [2.7, -9.3],
      [3.2, -15.4],
    ],
    2,
    0.065,
    0.56,
  );
  addDashLine(
    softDashes,
    [
      [-2.5, -1.3],
      [0.6, -2.1],
      [3.8, -2.7],
      [6.3, -4.1],
      [7.1, -7.4],
    ],
    2,
    0.05,
    0.42,
  );
  const warmDashes: BoxSpec[] = [];
  addDashLine(
    warmDashes,
    [
      [0.7, 7.3],
      [2.3, 5.4],
      [4.1, 3.8],
      [5.5, 2.9],
    ],
    2,
    0.055,
    0.44,
  );
  addBoxInstances(root, unitBox, guideMaterial, coolDashes, false, false);
  addBoxInstances(root, unitBox, guideSoft, softDashes, false, false);
  addBoxInstances(root, unitBox, amberGuide, warmDashes, false, false);

  putBox(wallMaterial, 16.6, 8.2, 0.72, -9.1, 4.1, -16.6);
  putBox(wallMaterial, 10.4, 8.2, 0.72, 12.2, 4.1, -16.6);
  putBox(wallMaterial, 7.6, 2.4, 0.72, 3, 7, -16.6);
  putBox(ribMaterial, 0.64, 8.1, 1.05, -0.86, 4.05, -16.35);
  putBox(ribMaterial, 0.64, 8.1, 1.05, 6.86, 4.05, -16.35);
  putBox(ribMaterial, 8.36, 0.62, 1.05, 3, 5.9, -16.35);
  putBox(portalGlow, 0.06, 4.8, 0.06, -0.49, 3.05, -15.78, 0, false, false);
  putBox(portalGlow, 0.06, 4.8, 0.06, 6.49, 3.05, -15.78, 0, false, false);
  putBox(portalGlow, 6.92, 0.06, 0.06, 3, 5.47, -15.78, 0, false, false);
  putBox(wallMaterial, 0.38, 5.95, 8.9, -0.8, 2.98, -21.2);
  putBox(wallMaterial, 0.38, 5.95, 8.9, 6.8, 2.98, -21.2);
  putBox(polishedFloor, 7.2, 0.03, 9.1, 3, 0.015, -21.2, 0, false, true);
  putBox(wallMaterial, 7.1, 0.45, 9.1, 3, 6.05, -21.2);
  putBox(portalEnd, 6.78, 5.5, 0.12, 3, 2.8, -25.2, 0, false, false);

  const portalFrameSpecs: BoxSpec[] = [];
  for (const z of [-17.25, -18.85, -20.7, -23.05]) {
    portalFrameSpecs.push([-1.03, 3, z, 0.34, 6.0, 0.36]);
    portalFrameSpecs.push([7.03, 3, z, 0.34, 6.0, 0.36]);
    portalFrameSpecs.push([3, 6.0, z, 8.42, 0.34, 0.36]);
  }
  addBoxInstances(root, unitBox, ribMaterial, portalFrameSpecs, true, true);
  const portalSlats: BoxSpec[] = [];
  for (let index = 0; index < 5; index++) {
    portalSlats.push([
      3,
      0.72 + index * 1.02,
      -25.04,
      3.8 + (index % 2) * 1.05,
      0.075,
      0.12,
    ]);
  }
  addBoxInstances(root, unitBox, ribMaterial, portalSlats, false, true);

  putBox(wallMaterial, 0.5, 8.05, 34, -17.1, 4.02, -2.5);
  putBox(wallMaterial, 0.55, 3.4, 34, 16.9, 1.7, -2.5);
  const leftPilasters: BoxSpec[] = [];
  for (const [index, z] of [9.8, 4.1, -1.7, -7.4, -13.2].entries()) {
    leftPilasters.push([-16.72, 4.02, z, 0.58, 7.9 - (index % 2) * 0.35, 0.54]);
  }
  addBoxInstances(root, unitBox, ribMaterial, leftPilasters, true, true);
  const leftBands: BoxSpec[] = [
    [-16.83, 1.22, -2.4, 0.12, 0.08, 30.5],
    [-16.83, 3.68, -2.4, 0.1, 0.065, 30.5],
    [-16.83, 6.31, -2.4, 0.11, 0.075, 30.5],
  ];
  addBoxInstances(root, unitBox, steelMaterial, leftBands, false, true);
  putBox(portalGlow, 0.035, 0.035, 22.5, -16.72, 1.31, -3.6, 0, false, false);

  const rightColumns: BoxSpec[] = [
    [16.28, 3.95, 7.4, 0.82, 7.85, 0.92],
    [16.28, 3.95, -1.3, 0.74, 7.85, 0.84],
    [16.28, 3.95, -10.4, 0.9, 7.85, 0.96],
  ];
  addBoxInstances(root, unitBox, ribMaterial, rightColumns, true, true);
  const rightBeams: BoxSpec[] = [
    [13.92, 6.86, 7.4, 4.72, 0.26, 0.52],
    [14.08, 6.58, -1.3, 4.02, 0.22, 0.46],
    [13.72, 7.06, -10.4, 5.15, 0.3, 0.58],
    [13.62, 7.93, -1.8, 0.32, 0.22, 31.5],
  ];
  addBoxInstances(root, unitBox, ribMaterial, rightBeams, true, true);
  putBox(wallInset, 0.18, 2.4, 8.8, 16.58, 2.2, 8.1);
  putBox(wallInset, 0.18, 2.15, 6.4, 16.58, 2.06, -6.3);
  putBox(steelMaterial, 0.12, 0.08, 2.85, 7.4, 6.47, 7.4, 0, false, true);
  putBox(steelMaterial, 0.12, 0.08, 2.55, -1.3, 6.2, -1.3, 0, false, true);

  putBox(ribMaterial, 0.55, 8.05, 2.2, -11.6, 4.02, -15.28);
  putBox(ribMaterial, 0.36, 7.8, 1.35, -6.25, 3.9, -15.62);
  putBox(ribMaterial, 0.72, 7.75, 1.6, 12.6, 3.88, -15.45);
  putBox(wallInset, 2.8, 5.6, 0.16, -11.6, 3.65, -15.72);
  putBox(wallInset, 2.05, 4.85, 0.16, -6.25, 3.3, -15.94);
  putBox(wallInset, 2.35, 5.15, 0.16, 12.6, 3.45, -15.9);

  const ceilingRibs: BoxSpec[] = [
    [-1, 7.86, 11.2, 31.5, 0.16, 0.22],
    [-4.5, 7.86, 6.9, 24.5, 0.14, 0.19],
    [1, 7.86, 2.6, 30, 0.16, 0.2],
    [-1.5, 7.86, -1.8, 33.8, 0.17, 0.24],
    [4, 7.86, -6.4, 23.5, 0.14, 0.18],
    [-2, 7.86, -11, 29, 0.16, 0.22],
    [0.5, 7.86, -15.1, 31, 0.17, 0.24],
  ];
  addBoxInstances(root, unitBox, ribMaterial, ceilingRibs, true, true);
  putBox(ribMaterial, 0.34, 0.26, 31, 10.8, 7.93, -2.2);
  putBox(ribMaterial, 0.3, 0.22, 23.5, -13.2, 7.99, -4.2);

  const coolLights: BoxSpec[] = [
    [-2.5, 7.45, 5.1, 7.2, 0.055, 0.11],
    [2.2, 7.45, -3.9, 6.5, 0.055, 0.11],
    [-1.8, 7.45, -11.8, 8.0, 0.055, 0.11],
  ];
  const warmLights: BoxSpec[] = [
    [4.2, 7.45, 0.6, 4.4, 0.055, 0.11],
    [-5.8, 7.45, -8.0, 5.0, 0.055, 0.11],
  ];
  addBoxInstances(root, unitBox, lightCool, coolLights, false, false);
  addBoxInstances(root, unitBox, lightWarm, warmLights, false, false);
  const lightHousings: BoxSpec[] = [
    ...coolLights.map(
      ([x, y, z, width]) =>
        [x, y + 0.085, z, width + 0.46, 0.14, 0.28] as const,
    ),
    ...warmLights.map(
      ([x, y, z, width]) =>
        [x, y + 0.085, z, width + 0.46, 0.14, 0.28] as const,
    ),
  ];
  addBoxInstances(root, unitBox, ribMaterial, lightHousings, false, true);

  const hangers: BoxSpec[] = [];
  for (const [x, , z, width] of [...coolLights, ...warmLights]) {
    for (const side of [-1, 1]) {
      hangers.push([x + side * (width * 0.38), 7.68, z, 0.045, 0.32, 0.045]);
    }
  }
  addBoxInstances(root, unitBox, steelMaterial, hangers, false, false);

  const hemi = new T.HemisphereLight(0xb9d5d5, 0x070b0c, 0.62);
  hemi.name = "theater-hemisphere";
  const key = new T.DirectionalLight(0xe6ddd0, 0.74);
  key.name = "theater-key";
  key.position.set(5, 11, 8);
  const rim = new T.DirectionalLight(0x66c9c2, 0.3);
  rim.name = "theater-rim";
  rim.position.set(-11, 7.5, -9);
  root.add(hemi, key, rim);
  mergeStaticMeshes(root, undefined, "architecture");
}
