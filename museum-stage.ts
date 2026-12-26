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

function createSideScreenPainter(kind: "periodic" | "formulas"): {
  texture: T.CanvasTexture;
  draw: (sec: number) => void;
} {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 320;
  const c = cv.getContext("2d")!;
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;

  const highlights: Array<[number, number, string, string]> = [
    [0, 0, "1 H", "氢 · 1.008"],
    [1, 13, "6 C", "碳 · 12.01"],
    [1, 15, "8 O", "氧 · 16.00"],
    [2, 0, "11 Na", "钠 · 22.99"],
    [2, 16, "17 Cl", "氯 · 35.45"],
    [3, 7, "26 Fe", "铁 · 55.85"],
    [3, 10, "29 Cu", "铜 · 63.55"],
  ];

  const draw = (sec: number) => {
    c.fillStyle = "#141e24";
    c.fillRect(0, 0, 512, 320);
    c.strokeStyle = "rgba(92,214,209,0.28)";
    c.lineWidth = 3;
    c.strokeRect(8, 8, 496, 304);

    if (kind === "periodic") {
      c.fillStyle = "#dce8ea";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("元素周期表 · LIVE ORBITAL", 24, 38);
      const activeIdx = Math.floor(sec / 1.4) % highlights.length;
      const [hRow, hCol, hSym, hLabel] = highlights[activeIdx];
      const palette = ["#e07a5f", "#f2cc8f", "#5cd6d1", "#81b29a", "#7ea8f8", "#c8a2e8"];
      const cellW = 24;
      const cellH = 26;
      const startX = 24;
      const startY = 58;
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 18; col++) {
          if (row === 0 && col > 0 && col < 17) continue;
          if ((row === 1 || row === 2) && col > 1 && col < 12) continue;
          const x = startX + col * (cellW + 2);
          const y = startY + row * (cellH + 3);
          const isHot = row === hRow && col === hCol;
          const color =
            col === 0 ? palette[0]
            : col === 1 ? palette[1]
            : col >= 12 && col <= 16 ? palette[3]
            : col === 17 ? palette[5]
            : palette[2];
          c.fillStyle = color;
          c.globalAlpha = isHot ? 0.65 : 0.22;
          c.fillRect(x, y, cellW, cellH);
          c.globalAlpha = isHot ? 1 : 0.8;
          c.strokeStyle = isHot ? "#ffffff" : color;
          c.lineWidth = isHot ? 2 : 1.1;
          c.strokeRect(x, y, cellW, cellH);
          c.fillStyle = "#eef6f6";
          c.font = "600 9px monospace";
          c.fillText(String(row * 18 + col + 1).slice(0, 2), x + 4, y + 15);
        }
      }
      c.globalAlpha = 1;
      // Animated Bohr orbital in the upper-middle periodic gap
      const cx = 205;
      const cy = 96;
      c.fillStyle = "#5cd6d1";
      c.beginPath();
      c.arc(cx, cy, 5, 0, Math.PI * 2);
      c.fill();
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rx = 22 + rIdx * 14;
        const ry = 10 + rIdx * 6;
        c.save();
        c.translate(cx, cy);
        c.rotate(rIdx === 0 ? 0.45 : -0.45);
        c.strokeStyle = "rgba(92,214,209,0.45)";
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        c.stroke();
        const a = sec * (2.6 - rIdx * 0.7) + rIdx * 2.1;
        c.fillStyle = rIdx === 0 ? "#f5b84b" : "#7ea8f8";
        c.beginPath();
        c.arc(Math.cos(a) * rx, Math.sin(a) * ry, 3.5, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.fillStyle = "#eef6f6";
      c.font = "700 14px monospace";
      c.fillText(`${hSym} (${hLabel})`, 270, 92);
      c.fillStyle = "rgba(180,210,215,0.6)";
      c.font = "12px monospace";
      c.fillText("LIVE ATOMIC TELEMETRY · 电子轨道实时演练", 24, 294);
    } else {
      c.fillStyle = "#dce8ea";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("核心科学定律 · LIVE WAVES", 24, 38);
      const items = [
        ["1/u + 1/v = 1/f", "几何光学 · 薄凸透镜成像", "#f5b84b"],
        ["P = I²R = E²R / (R + r)²", "闭合电路与最大输出功率", "#5cd6d1"],
        ["F浮 = ρ液 · g · V排", "阿基米德浮力原理", "#7ea8f8"],
        ["f'(x₀) = lim Δy / Δx", "导数切线与函数极值", "#c8a2e8"],
      ];
      const activeLaw = Math.floor(sec / 2.2) % items.length;
      items.forEach(([eq, sub, col], idx) => {
        const y = 60 + idx * 54;
        const hot = idx === activeLaw;
        c.fillStyle = hot ? "rgba(92,214,209,0.12)" : "rgba(255,255,255,0.04)";
        c.fillRect(24, y, 326, 46);
        c.fillStyle = col;
        c.fillRect(24, y, hot ? 6 : 4, 46);
        c.font = "700 16px Consolas, monospace";
        c.fillText(eq, 38, y + 21);
        c.fillStyle = hot ? "#dce8ea" : "#9cb2b8";
        c.font = "12px system-ui, sans-serif";
        c.fillText(sub, 38, y + 38);
      });
      // Live animated phase wave + rotating vector on the right side
      c.strokeStyle = "rgba(92,214,209,0.22)";
      c.lineWidth = 1;
      c.strokeRect(364, 60, 124, 208);
      const vcx = 426;
      const vcy = 114;
      const vr = 34;
      c.strokeStyle = "rgba(180,210,215,0.35)";
      c.beginPath();
      c.arc(vcx, vcy, vr, 0, Math.PI * 2);
      c.stroke();
      const ang = sec * 2.2;
      c.strokeStyle = "#f5b84b";
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(vcx, vcy);
      c.lineTo(vcx + Math.cos(ang) * vr, vcy + Math.sin(ang) * vr);
      c.stroke();
      c.strokeStyle = "#5cd6d1";
      c.lineWidth = 2;
      c.beginPath();
      for (let px = 0; px <= 104; px += 4) {
        const wy = 216 + Math.sin(px * 0.11 - sec * 3.2) * 24;
        if (px === 0) c.moveTo(374 + px, wy);
        else c.lineTo(374 + px, wy);
      }
      c.stroke();
      c.fillStyle = "rgba(180,210,215,0.6)";
      c.font = "12px monospace";
      c.fillText("PHASE & HARMONIC MONITOR", 24, 294);
    }
    tex.needsUpdate = true;
  };

  draw(0);
  return { texture: tex, draw };
}

interface HallPortrait {
  name: string;
  line: string;
  sky: [string, string];
  accent: string;
  skin: string;
  hair: string;
  coat: string;
  shirt: string;
  hairstyle: "short" | "bun" | "crop" | "side" | "long" | "hat";
  glasses?: boolean;
}

const HALL_PORTRAITS: HallPortrait[] = [
  {
    name: "张桂梅",
    line: "点亮大山女孩的梦",
    sky: ["#174a45", "#0b1d22"],
    accent: "#5eead4",
    skin: "#e8bb9a",
    hair: "#252b2e",
    coat: "#3f3738",
    shirt: "#e9e3d5",
    hairstyle: "short",
    glasses: true,
  },
  {
    name: "袁隆平",
    line: "一粒种子改变世界",
    sky: ["#6d5a24", "#16211f"],
    accent: "#f0c96a",
    skin: "#d9a377",
    hair: "#aab0ad",
    coat: "#4b5c54",
    shirt: "#e8e2d3",
    hairstyle: "hat",
  },
  {
    name: "屠呦呦",
    line: "青蒿一握，济世苍生",
    sky: ["#1d4a3a", "#0b1c1b"],
    accent: "#6ee7b7",
    skin: "#e6b593",
    hair: "#2b2a2c",
    coat: "#255e57",
    shirt: "#f0eadc",
    hairstyle: "bun",
    glasses: true,
  },
  {
    name: "钟南山",
    line: "逆行出征的医者",
    sky: ["#1d3a54", "#0b1720"],
    accent: "#7dd3fc",
    skin: "#dfb08e",
    hair: "#b3b9b8",
    coat: "#e6e6df",
    shirt: "#3a7ca5",
    hairstyle: "side",
    glasses: true,
  },
  {
    name: "黄文秀",
    line: "把青春献给扶贫路",
    sky: ["#59402c", "#1a1918"],
    accent: "#f6c177",
    skin: "#e8bb9a",
    hair: "#2e2a29",
    coat: "#4f6b5b",
    shirt: "#f1eadb",
    hairstyle: "long",
  },
];

function drawStar(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  color: string,
) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function createHallPortraitTexture(p: HallPortrait): T.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 720;
  const c = cv.getContext("2d")!;
  const sans = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif';

  const bg = c.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, p.sky[0]);
  bg.addColorStop(1, p.sky[1]);
  c.fillStyle = bg;
  c.fillRect(0, 0, 512, 720);
  const halo = c.createRadialGradient(256, 220, 20, 256, 230, 280);
  halo.addColorStop(0, "rgba(255,255,255,0.2)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, 512, 540);
  c.strokeStyle = "rgba(255,255,255,0.07)";
  c.lineWidth = 2;
  for (let r = 88; r <= 230; r += 46) {
    c.beginPath();
    c.arc(446, 64, r, 0, Math.PI * 2);
    c.stroke();
  }

  if (p.hairstyle === "bun") {
    c.fillStyle = p.hair;
    c.beginPath();
    c.arc(256, 108, 30, 0, Math.PI * 2);
    c.fill();
  }
  if (p.hairstyle === "long") {
    c.fillStyle = p.hair;
    c.beginPath();
    c.moveTo(184, 210);
    c.bezierCurveTo(162, 306, 164, 414, 182, 470);
    c.lineTo(330, 470);
    c.bezierCurveTo(348, 414, 350, 306, 328, 210);
    c.closePath();
    c.fill();
  }

  c.fillStyle = p.shirt;
  c.beginPath();
  c.moveTo(188, 350);
  c.lineTo(324, 350);
  c.lineTo(344, 540);
  c.lineTo(168, 540);
  c.closePath();
  c.fill();

  const neck = c.createLinearGradient(0, 292, 0, 382);
  neck.addColorStop(0, p.skin);
  neck.addColorStop(1, "rgba(0,0,0,0.18)");
  c.fillStyle = p.skin;
  c.fillRect(226, 292, 60, 76);
  c.fillStyle = neck;
  c.fillRect(226, 292, 60, 76);

  c.fillStyle = p.coat;
  c.beginPath();
  c.moveTo(46, 540);
  c.bezierCurveTo(54, 432, 112, 372, 202, 346);
  c.lineTo(238, 372);
  c.lineTo(256, 454);
  c.lineTo(238, 540);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(466, 540);
  c.bezierCurveTo(458, 432, 400, 372, 310, 346);
  c.lineTo(274, 372);
  c.lineTo(256, 454);
  c.lineTo(274, 540);
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(0,0,0,0.22)";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(238, 372);
  c.lineTo(256, 454);
  c.lineTo(274, 372);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.08)";
  c.beginPath();
  c.moveTo(150, 420);
  c.quadraticCurveTo(176, 470, 184, 540);
  c.moveTo(362, 420);
  c.quadraticCurveTo(336, 470, 328, 540);
  c.stroke();

  c.fillStyle = p.skin;
  c.beginPath();
  c.ellipse(188, 238, 12, 20, 0, 0, Math.PI * 2);
  c.ellipse(324, 238, 12, 20, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = p.skin;
  c.beginPath();
  c.ellipse(256, 232, 68, 84, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(120,70,50,0.1)";
  c.beginPath();
  c.ellipse(256, 292, 42, 18, 0, 0, Math.PI * 2);
  c.fill();

  const hair = (): void => {
    c.fillStyle = p.hair;
    if (p.hairstyle === "crop" || p.hairstyle === "hat") {
      c.beginPath();
      c.moveTo(188, 222);
      c.bezierCurveTo(184, 168, 212, 134, 256, 132);
      c.bezierCurveTo(302, 130, 330, 164, 324, 218);
      c.bezierCurveTo(312, 186, 288, 170, 256, 170);
      c.bezierCurveTo(222, 170, 200, 184, 188, 222);
      c.closePath();
    } else if (p.hairstyle === "side") {
      c.beginPath();
      c.moveTo(184, 230);
      c.bezierCurveTo(176, 162, 212, 120, 272, 122);
      c.bezierCurveTo(318, 124, 342, 164, 330, 226);
      c.bezierCurveTo(322, 190, 306, 178, 282, 162);
      c.bezierCurveTo(252, 182, 218, 190, 184, 230);
      c.closePath();
    } else {
      c.beginPath();
      c.moveTo(182, 236);
      c.bezierCurveTo(174, 166, 204, 122, 256, 122);
      c.bezierCurveTo(310, 120, 340, 164, 330, 236);
      c.bezierCurveTo(322, 194, 300, 170, 256, 168);
      c.bezierCurveTo(212, 168, 192, 192, 182, 236);
      c.closePath();
    }
    c.fill();
  };
  hair();

  if (p.hairstyle === "hat") {
    c.fillStyle = "#d8b264";
    c.beginPath();
    c.ellipse(256, 174, 126, 26, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#e7c77d";
    c.beginPath();
    c.moveTo(194, 172);
    c.bezierCurveTo(194, 122, 214, 102, 256, 102);
    c.bezierCurveTo(298, 102, 318, 122, 318, 172);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(110,80,35,0.3)";
    c.lineWidth = 2;
    for (const y of [124, 140, 156]) {
      c.beginPath();
      c.moveTo(200 + (y - 124) * 0.5, y);
      c.quadraticCurveTo(256, y + 9, 312 - (y - 124) * 0.5, y);
      c.stroke();
    }
    c.fillStyle = "#8e6744";
    c.beginPath();
    c.ellipse(256, 168, 62, 9, 0, 0, Math.PI * 2);
    c.fill();
  }

  c.strokeStyle = p.hair;
  c.lineWidth = 4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(210, 214);
  c.quadraticCurveTo(226, 205, 243, 212);
  c.moveTo(302, 214);
  c.quadraticCurveTo(286, 205, 269, 212);
  c.stroke();
  for (const ex of [226, 286]) {
    c.fillStyle = "#f7f1e8";
    c.beginPath();
    c.ellipse(ex, 238, 14, 8.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#2b2421";
    c.beginPath();
    c.arc(ex + (ex < 256 ? 2 : -2), 238, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.beginPath();
    c.arc(ex + (ex < 256 ? 0 : -4), 236, 2, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = "rgba(140,88,68,0.55)";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(256, 244);
  c.quadraticCurveTo(249, 262, 260, 264);
  c.stroke();
  c.strokeStyle = "#a86052";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(234, 282);
  c.quadraticCurveTo(256, 298, 278, 282);
  c.stroke();
  c.fillStyle = "rgba(214,120,100,0.18)";
  c.beginPath();
  c.ellipse(202, 266, 22, 12, 0, 0, Math.PI * 2);
  c.ellipse(310, 266, 22, 12, 0, 0, Math.PI * 2);
  c.fill();

  if (p.glasses) {
    c.strokeStyle = p.hairstyle === "short" ? "#c9a45c" : "#3c4042";
    c.lineWidth = 4;
    for (const ex of [226, 286]) {
      c.beginPath();
      c.arc(ex, 238, 23, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.06)";
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.moveTo(249, 236);
    c.lineTo(263, 236);
    c.moveTo(203, 234);
    c.lineTo(188, 232);
    c.moveTo(309, 234);
    c.lineTo(324, 232);
    c.stroke();
  }

  c.fillStyle = "rgba(240,201,106,0.92)";
  c.beginPath();
  c.arc(342, 440, 17, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#6b4e22";
  drawStar(c, 342, 440, 9, 4, "#6b4e22");

  const band = c.createLinearGradient(0, 520, 0, 720);
  band.addColorStop(0, "rgba(7,15,19,0)");
  band.addColorStop(0.2, "rgba(7,15,19,0.9)");
  band.addColorStop(1, "#071014");
  c.fillStyle = band;
  c.fillRect(0, 520, 512, 200);
  c.fillStyle = p.accent;
  c.fillRect(40, 556, 44, 4);
  c.font = `600 20px ${sans}`;
  c.textAlign = "left";
  c.fillStyle = p.accent;
  c.fillText("感动中国人物", 96, 565);
  c.font = `700 48px ${sans}`;
  c.fillStyle = "#f7f4ec";
  c.fillText(p.name, 40, 636);
  c.font = `500 22px ${sans}`;
  c.fillStyle = "#c9d9d8";
  c.fillText(p.line, 40, 682);
  c.strokeStyle = "rgba(240,201,106,0.72)";
  c.lineWidth = 2;
  c.strokeRect(432, 600, 42, 60);
  c.font = `600 18px ${sans}`;
  c.textAlign = "center";
  c.fillStyle = "rgba(240,201,106,0.92)";
  c.fillText("榜", 453, 626);
  c.fillText("样", 453, 650);
  c.textAlign = "left";

  c.strokeStyle = "rgba(245,243,235,0.22)";
  c.lineWidth = 2;
  c.strokeRect(10, 10, 492, 700);

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

type SpacePosterKind = "station" | "moon" | "mars";

interface SpacePosterSpec {
  kind: SpacePosterKind;
  title: string;
  subtitle: string;
  tag: string;
  sky: [string, string];
  accent: string;
}

const SPACE_POSTERS: SpacePosterSpec[] = [
  {
    kind: "station",
    title: "天宫空间站",
    subtitle: "长期驻留 · 在轨科学实验",
    tag: "载人航天",
    sky: ["#123f45", "#07161b"],
    accent: "#5eead4",
  },
  {
    kind: "moon",
    title: "嫦娥探月",
    subtitle: "月面采样 · 深空回传",
    tag: "月球探测",
    sky: ["#1b3048", "#0a121c"],
    accent: "#9ecfe8",
  },
  {
    kind: "mars",
    title: "天问一号",
    subtitle: "绕、落、巡一次完成",
    tag: "火星探测",
    sky: ["#45291f", "#160f0f"],
    accent: "#f0a36a",
  },
];

function createSpacePosterTexture(p: SpacePosterSpec): T.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 720;
  cv.height = 800;
  const c = cv.getContext("2d")!;
  const sans = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  const cream = "#f5f3eb";

  const bg = c.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, p.sky[0]);
  bg.addColorStop(1, p.sky[1]);
  c.fillStyle = bg;
  c.fillRect(0, 0, 720, 800);
  const halo = c.createRadialGradient(360, 420, 30, 360, 430, 360);
  halo.addColorStop(0, "rgba(255,255,255,0.16)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, 720, 700);
  for (let i = 0; i < 70; i++) {
    const x = (i * 197 + 53) % 720;
    const y = (i * 113 + 31) % 560 + 20;
    const r = 0.7 + (i % 4) * 0.45;
    c.fillStyle = `rgba(245,243,235,${0.18 + (i % 5) * 0.09})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = "rgba(255,255,255,0.07)";
  c.lineWidth = 2;
  for (let r = 120; r <= 340; r += 70) {
    c.beginPath();
    c.arc(650, 70, r, 0, Math.PI * 2);
    c.stroke();
  }

  c.fillStyle = p.accent;
  c.fillRect(52, 64, 36, 4);
  c.font = `600 19px ${sans}`;
  c.fillText(`${p.tag} · 航天探索`, 100, 73);
  c.font = `700 56px ${sans}`;
  c.fillStyle = cream;
  c.fillText(p.title, 50, 146);
  c.font = `500 23px ${sans}`;
  c.fillStyle = "rgba(224,240,238,0.82)";
  c.fillText(p.subtitle, 52, 188);

  const wing = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    rot: number,
    dark: string,
  ): void => {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.fillStyle = dark;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = "rgba(94,234,212,0.6)";
    c.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(-w / 2 + (w * i) / 4, -h / 2);
      c.lineTo(-w / 2 + (w * i) / 4, h / 2);
      c.stroke();
    }
    for (let j = 1; j < 6; j++) {
      c.beginPath();
      c.moveTo(-w / 2, -h / 2 + (h * j) / 6);
      c.lineTo(w / 2, -h / 2 + (h * j) / 6);
      c.stroke();
    }
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.strokeRect(-w / 2, -h / 2, w, h);
    c.restore();
  };

  if (p.kind === "station") {
    c.save();
    c.strokeStyle = "rgba(94,234,212,0.32)";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(360, 435, 305, 92, -0.22, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    const earth = c.createLinearGradient(0, 585, 0, 760);
    earth.addColorStop(0, "#1d6d74");
    earth.addColorStop(1, "#0b222a");
    c.fillStyle = earth;
    c.beginPath();
    c.arc(360, 810, 280, Math.PI, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(94,234,212,0.42)";
    c.lineWidth = 2;
    for (const rx of [120, 220]) {
      c.beginPath();
      c.ellipse(360, 610, rx, rx * 0.24, 0, Math.PI, Math.PI * 2);
      c.stroke();
    }
    wing(194, 315, 86, 118, -0.2, "#14565a");
    wing(526, 315, 86, 118, 0.2, "#14565a");
    wing(194, 508, 86, 104, 0.16, "#14565a");
    wing(526, 508, 86, 104, -0.16, "#14565a");
    c.fillStyle = cream;
    c.beginPath();
    c.roundRect(196, 406, 166, 52, 18);
    c.roundRect(358, 406, 166, 52, 18);
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#2dd4bf";
    for (const x of [226, 246, 292, 318, 396, 422, 468, 494]) {
      c.fillRect(x, 409, 5, 46);
    }
    c.fillStyle = cream;
    c.beginPath();
    c.arc(360, 432, 54, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#26454a";
    c.beginPath();
    c.arc(360, 432, 26, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.roundRect(342, 484, 36, 74, 14);
    c.fillStyle = cream;
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = "#f0c96a";
    c.fillRect(336, 550, 48, 10);
    c.beginPath();
    c.moveTo(348, 580);
    c.lineTo(372, 580);
    c.lineTo(378, 612);
    c.lineTo(342, 612);
    c.closePath();
    c.fillStyle = "#d4d9d6";
    c.fill();
  } else if (p.kind === "moon") {
    c.save();
    c.strokeStyle = "rgba(158,207,232,0.36)";
    c.lineWidth = 2;
    c.setLineDash([8, 8]);
    c.beginPath();
    c.ellipse(360, 425, 300, 96, -0.28, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    const moonGrad = c.createRadialGradient(322, 374, 24, 360, 430, 172);
    moonGrad.addColorStop(0, "#f3f6f4");
    moonGrad.addColorStop(1, "#8c9da6");
    c.fillStyle = moonGrad;
    c.beginPath();
    c.arc(360, 430, 158, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(70,92,104,0.24)";
    for (const [cx, cy, r] of [
      [306, 376, 30],
      [404, 350, 18],
      [436, 442, 34],
      [354, 472, 22],
      [286, 462, 14],
      [390, 524, 12],
    ] as const) {
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(96, 304);
    c.quadraticCurveTo(280, 180, 360, 612);
    c.stroke();
    c.fillStyle = cream;
    c.beginPath();
    c.roundRect(322, 604, 76, 52, 8);
    c.fill();
    c.fillStyle = "#f0c96a";
    c.fillRect(334, 614, 52, 14);
    c.strokeStyle = cream;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(330, 654);
    c.lineTo(300, 680);
    c.moveTo(390, 654);
    c.lineTo(420, 680);
    c.moveTo(360, 656);
    c.lineTo(360, 690);
    c.stroke();
    c.beginPath();
    c.ellipse(300, 684, 22, 7, -0.2, 0, Math.PI * 2);
    c.ellipse(420, 684, 22, 7, 0.2, 0, Math.PI * 2);
    c.ellipse(360, 694, 18, 6, 0, 0, Math.PI * 2);
    c.fillStyle = "#d9e3e4";
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(370, 604);
    c.lineTo(380, 576);
    c.stroke();
    c.beginPath();
    c.arc(382, 570, 8, 0, Math.PI * 2);
    c.fillStyle = "#f0c96a";
    c.fill();
  } else {
    c.save();
    c.strokeStyle = "rgba(240,163,106,0.38)";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(360, 420, 300, 88, 0.2, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    const marsGrad = c.createRadialGradient(318, 368, 24, 360, 420, 152);
    marsGrad.addColorStop(0, "#f2b07c");
    marsGrad.addColorStop(0.62, "#c35f3a");
    marsGrad.addColorStop(1, "#6d2a1e");
    c.fillStyle = marsGrad;
    c.beginPath();
    c.arc(360, 420, 144, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(80,32,22,0.34)";
    c.lineWidth = 8;
    for (const [yy, ww] of [
      [374, 120],
      [430, 180],
      [486, 96],
    ] as const) {
      c.beginPath();
      c.ellipse(360, yy, ww, 12, -0.12, 0, Math.PI);
      c.stroke();
    }
    c.fillStyle = "rgba(255,240,220,0.28)";
    c.beginPath();
    c.ellipse(320, 368, 54, 24, -0.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(245,243,235,0.75)";
    c.beginPath();
    c.arc(584, 300, 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.setLineDash([7, 8]);
    c.beginPath();
    c.moveTo(66, 338);
    c.quadraticCurveTo(210, 250, 324, 630);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#d7ddda";
    c.beginPath();
    c.roundRect(292, 612, 136, 38, 8);
    c.fill();
    c.fillStyle = "#2dd4bf";
    c.beginPath();
    c.moveTo(302, 608);
    c.lineTo(402, 598);
    c.lineTo(408, 612);
    c.lineTo(306, 622);
    c.closePath();
    c.fill();
    c.fillStyle = "#1f2a2f";
    for (const x of [306, 340, 382, 418]) {
      c.beginPath();
      c.arc(x, 654, 15, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = cream;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(360, 608);
    c.lineTo(360, 570);
    c.stroke();
    c.fillStyle = cream;
    c.beginPath();
    c.roundRect(346, 552, 32, 20, 5);
    c.fill();
    c.fillStyle = "#1f2a2f";
    c.beginPath();
    c.arc(362, 562, 6, 0, Math.PI * 2);
    c.fill();
  }

  c.strokeStyle = "rgba(245,243,235,0.24)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(52, 690);
  c.lineTo(668, 690);
  c.stroke();
  c.font = `600 22px ${sans}`;
  c.fillStyle = cream;
  c.fillText(p.subtitle, 52, 730);
  c.font = `500 17px ${sans}`;
  c.fillStyle = "rgba(210,228,226,0.72)";
  const footers: Record<SpacePosterKind, string> = {
    station: "中国空间站 · 国家太空实验室",
    moon: "嫦娥探月工程 · 月球样品研究",
    mars: "天问一号 · 祝融号火星车",
  };
  c.fillText(footers[p.kind], 52, 762);
  drawStar(c, 652, 738, 14, 6, p.accent);
  c.strokeStyle = "rgba(245,243,235,0.2)";
  c.lineWidth = 2;
  c.strokeRect(12, 12, 696, 776);

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildTheaterArchitecture(scene: T.Scene): (sec: number) => void {
  const root = new T.Group();
  root.name = "theater-architecture";
  scene.add(root);

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const unitCyl = new T.CylinderGeometry(0.5, 0.5, 1, 16);

  // Warm modern science classroom palette (slate + warm oak wood + light ceramic benchtops)
  const floorMaterial = standard(0x1b2328, 0.44, 0.22, 0.48);
  const floorTrim = standard(0x28333a, 0.36, 0.3, 0.52);
  const wallSlate = standard(0x202a30, 0.78, 0.14, 0.28);
  const wallLight = standard(0x2a363d, 0.72, 0.14, 0.32);
  const woodWarm = standard(0x8e6744, 0.62, 0.08, 0.34);
  const woodDark = standard(0x5e432d, 0.66, 0.08, 0.28);
  const benchWhite = standard(0xcfd8d8, 0.45, 0.12, 0.46);
  const metalDark = standard(0x1f282d, 0.38, 0.72, 0.56);
  const metalSilver = standard(0x8a9aa0, 0.28, 0.84, 0.62);
  const warmLightMat = glowMaterial(0xfff1d6, 1.15, 0.28, 0.15);
  const screenBackGlow = glowMaterial(0x5cd6d1, 0.45, 0.4, 0.2);

  const putBox = (
    material: T.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    castShadow = false,
    receiveShadow = true,
  ) => {
    const mesh = new T.Mesh(unitBox, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    return mesh;
  };

  const unitSphere = new T.SphereGeometry(0.5, 10, 8);
  const unitCone = new T.ConeGeometry(0.5, 1, 12);
  const leafGeo = new T.SphereGeometry(0.5, 8, 6);
  const toyTeal = standard(0x2dd4bf, 0.34, 0.32, 0.5);
  const toyCream = standard(0xe9e2cf, 0.55, 0.08, 0.35);
  const toyInk = standard(0x1d2a2f, 0.42, 0.4, 0.42);
  const toyGold = standard(0xd6a653, 0.32, 0.75, 0.55);
  const toyCoral = standard(0xd97757, 0.48, 0.12, 0.3);
  const toySky = standard(0x5fa8c7, 0.38, 0.2, 0.38);
  const pageMat = standard(0xf1ebd9, 0.82, 0.02, 0.2);
  const planterMat = standard(0xc9bc9f, 0.58, 0.06, 0.28);
  const soilMat = standard(0x2b2118, 0.9, 0.0, 0.1);
  const leafMat = standard(0x1f7a5c, 0.7, 0.04, 0.2);
  const leafLight = standard(0x35a67f, 0.62, 0.04, 0.22);

  const putPart = (
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };

  const toyRocket = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, toyInk, x, y + 0.03 * s, z, 0.2 * s, 0.06 * s, 0.2 * s);
    putPart(unitCyl, toyCream, x, y + 0.28 * s, z, 0.2 * s, 0.42 * s, 0.2 * s);
    putPart(unitCyl, toyTeal, x, y + 0.5 * s, z, 0.24 * s, 0.05 * s, 0.24 * s);
    putPart(unitCone, toyCoral, x, y + 0.69 * s, z, 0.24 * s, 0.3 * s, 0.24 * s);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.35;
      putPart(
        unitBox,
        toyTeal,
        x + Math.cos(a) * 0.14 * s,
        y + 0.17 * s,
        z + Math.sin(a) * 0.14 * s,
        0.045 * s,
        0.26 * s,
        0.16 * s,
        0,
        -a + Math.PI / 2,
        0,
      );
    }
    putPart(
      unitCyl,
      toySky,
      x - 0.105 * s,
      y + 0.36 * s,
      z,
      0.055 * s,
      0.02 * s,
      0.055 * s,
      0,
      0,
      Math.PI / 2,
    );
  };

  const toyRobot = (x: number, y: number, z: number, s = 1) => {
    putPart(unitBox, toyInk, x, y + 0.035 * s, z, 0.3 * s, 0.07 * s, 0.24 * s);
    for (const dz of [-0.075, 0.075])
      putPart(unitBox, toyInk, x, y + 0.11 * s, z + dz * s, 0.09 * s, 0.12 * s, 0.07 * s);
    putPart(unitBox, toyCream, x, y + 0.28 * s, z, 0.25 * s, 0.24 * s, 0.2 * s);
    putPart(
      unitBox,
      toyTeal,
      x - 0.128 * s,
      y + 0.28 * s,
      z,
      0.016 * s,
      0.12 * s,
      0.1 * s,
    );
    putPart(unitBox, toyInk, x, y + 0.48 * s, z, 0.24 * s, 0.17 * s, 0.2 * s);
    for (const dz of [-0.05, 0.05])
      putPart(
        unitBox,
        toySky,
        x - 0.124 * s,
        y + 0.49 * s,
        z + dz * s,
        0.014 * s,
        0.05 * s,
        0.045 * s,
      );
    putPart(unitCyl, metalSilver, x, y + 0.61 * s, z, 0.025 * s, 0.12 * s, 0.025 * s);
    putPart(unitSphere, toyCoral, x, y + 0.68 * s, z, 0.06 * s, 0.06 * s, 0.06 * s);
    for (const sign of [-1, 1]) {
      putPart(unitBox, toyCream, x, y + 0.3 * s, z + sign * 0.14 * s, 0.08 * s, 0.18 * s, 0.08 * s);
      putPart(unitBox, toyTeal, x, y + 0.19 * s, z + sign * 0.14 * s, 0.09 * s, 0.09 * s, 0.09 * s);
    }
  };

  const toyRover = (x: number, y: number, z: number, s = 1) => {
    putPart(unitBox, toyTeal, x, y + 0.16 * s, z, 0.24 * s, 0.1 * s, 0.38 * s);
    putPart(unitBox, toyCream, x, y + 0.27 * s, z, 0.2 * s, 0.12 * s, 0.18 * s);
    putPart(unitBox, toySky, x - 0.102 * s, y + 0.28 * s, z, 0.012 * s, 0.06 * s, 0.11 * s);
    putPart(unitBox, toyGold, x, y + 0.15 * s, z - 0.19 * s, 0.2 * s, 0.05 * s, 0.03 * s);
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        putPart(
          unitCyl,
          toyInk,
          x + dx * 0.14 * s,
          y + 0.08 * s,
          z + dz * 0.12 * s,
          0.14 * s,
          0.06 * s,
          0.14 * s,
          0,
          0,
          Math.PI / 2,
        );
        putPart(
          unitCyl,
          toyGold,
          x + dx * 0.172 * s,
          y + 0.08 * s,
          z + dz * 0.12 * s,
          0.06 * s,
          0.02 * s,
          0.06 * s,
          0,
          0,
          Math.PI / 2,
        );
      }
    putPart(unitCyl, metalSilver, x, y + 0.38 * s, z + 0.05 * s, 0.018 * s, 0.16 * s, 0.018 * s);
    putPart(unitSphere, toyCoral, x, y + 0.47 * s, z + 0.05 * s, 0.05 * s, 0.05 * s, 0.05 * s);
  };

  const toyBooks = (x: number, y: number, z: number, s = 1) => {
    const covers = [toyCoral, toyTeal, toySky, toyGold];
    let yy = y;
    for (let i = 0; i < 4; i++) {
      const h = (0.07 + (i % 2) * 0.02) * s;
      const ry = i === 2 ? 0.14 : -0.06;
      putPart(unitBox, pageMat, x, yy + h / 2, z, 0.2 * s, h * 0.74, 0.28 * s, 0, ry, 0);
      putPart(unitBox, covers[i], x, yy + h * 0.065, z, 0.26 * s, h * 0.13, 0.34 * s, 0, ry, 0);
      putPart(unitBox, covers[i], x, yy + h * 0.935, z, 0.26 * s, h * 0.13, 0.34 * s, 0, ry, 0);
      putPart(
        unitBox,
        covers[i],
        x - 0.115 * s * Math.cos(ry),
        yy + h / 2,
        z + 0.115 * s * Math.sin(ry),
        0.035 * s,
        h,
        0.34 * s,
        0,
        ry,
        0,
      );
      yy += h;
    }
    putPart(unitCyl, planterMat, x, yy + 0.05 * s, z, 0.14 * s, 0.1 * s, 0.14 * s);
    putPart(unitCyl, soilMat, x, yy + 0.105 * s, z, 0.115 * s, 0.02 * s, 0.115 * s);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      putPart(
        leafGeo,
        k % 2 ? leafLight : leafMat,
        x + Math.cos(a) * 0.06 * s,
        yy + 0.14 * s,
        z + Math.sin(a) * 0.06 * s,
        0.07 * s,
        0.16 * s,
        0.06 * s,
        0.35 * Math.sin(a),
        a,
        0.35 * Math.cos(a),
      );
    }
  };

  const toyGyro = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, toyInk, x, y + 0.03 * s, z, 0.28 * s, 0.06 * s, 0.28 * s);
    putPart(unitCyl, toyGold, x, y + 0.16 * s, z, 0.055 * s, 0.26 * s, 0.055 * s);
    const ringGeo = new T.TorusGeometry(0.14 * s, 0.017 * s, 8, 24);
    putPart(ringGeo, toyTeal, x, y + 0.3 * s, z, 1, 1, 1, 0.9, 0, 0.25);
    putPart(ringGeo, toySky, x, y + 0.3 * s, z, 1, 1, 1, 0.3, 0.8, -0.35);
    putPart(unitSphere, toyGold, x, y + 0.3 * s, z, 0.12 * s, 0.12 * s, 0.12 * s);
    putPart(unitCyl, toyCoral, x, y + 0.47 * s, z, 0.04 * s, 0.14 * s, 0.04 * s);
    putPart(unitCyl, toyCream, x, y + 0.56 * s, z, 0.1 * s, 0.045 * s, 0.1 * s);
  };

  const toyGlobe = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, woodDark, x, y + 0.045 * s, z, 0.24 * s, 0.09 * s, 0.24 * s);
    putPart(unitCyl, toyGold, x, y + 0.14 * s, z, 0.032 * s, 0.16 * s, 0.032 * s);
    putPart(unitSphere, toySky, x, y + 0.34 * s, z, 0.26 * s, 0.26 * s, 0.26 * s);
    putPart(unitSphere, toyTeal, x - 0.035 * s, y + 0.37 * s, z - 0.02 * s, 0.12 * s, 0.16 * s, 0.22 * s, 0, 0, 0.4);
    const ringGeo = new T.TorusGeometry(0.15 * s, 0.012 * s, 6, 28);
    putPart(ringGeo, toyGold, x, y + 0.34 * s, z, 1, 1, 1, 0.35, 0, 0.45);
  };

  const toyTrophy = (x: number, y: number, z: number, s = 1) => {
    putPart(unitBox, toyInk, x, y + 0.035 * s, z, 0.26 * s, 0.07 * s, 0.26 * s);
    putPart(unitCyl, toyGold, x, y + 0.14 * s, z, 0.07 * s, 0.16 * s, 0.07 * s);
    const cup = new T.CylinderGeometry(0.16 * s, 0.085 * s, 0.24 * s, 12);
    putPart(cup, toyGold, x, y + 0.35 * s, z, 1, 1, 1);
    const handleGeo = new T.TorusGeometry(0.065 * s, 0.015 * s, 6, 14);
    putPart(handleGeo, toyGold, x, y + 0.35 * s, z - 0.155 * s, 1, 1, 1, 0, Math.PI / 2, 0);
    putPart(handleGeo, toyGold, x, y + 0.35 * s, z + 0.155 * s, 1, 1, 1, 0, Math.PI / 2, 0);
    putPart(new T.OctahedronGeometry(0.055 * s), toyCoral, x, y + 0.52 * s, z, 1, 1.2, 1);
  };

  const toyPlant = (x: number, y: number, z: number, s = 1) => {
    putPart(unitCyl, planterMat, x, y + 0.11 * s, z, 0.22 * s, 0.22 * s, 0.22 * s);
    putPart(unitCyl, soilMat, x, y + 0.23 * s, z, 0.19 * s, 0.03 * s, 0.19 * s);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.3;
      const tilt = 0.45 + (k % 3) * 0.16;
      putPart(
        leafGeo,
        k % 2 ? leafLight : leafMat,
        x + Math.cos(a) * 0.1 * s,
        y + (0.36 + (k % 2) * 0.06) * s,
        z + Math.sin(a) * 0.1 * s,
        0.095 * s,
        0.34 * s,
        0.06 * s,
        Math.cos(a) * tilt,
        a,
        Math.sin(a) * tilt,
      );
    }
  };

  // 1. Spacious classroom floor & subtle lab tile grid (56m x 48m) + restrained central slate reflection sheen
  const floorGlaze = new T.MeshStandardMaterial({
    color: 0x1c252b,
    roughness: 0.25,
    metalness: 0.22,
  });
  putBox(floorGlaze, 28, 0.012, 22, 0.4, 0.002, -4.5, false, true);
  putBox(floorMaterial, 56, 0.24, 48, 0, -0.125, -2, false, true);
  // Subtle projected light-reflection pools in front of Smartboard and side screens
  const poolMat = new T.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.06,
    depthWrite: false,
  });
  putBox(poolMat, 9.2, 0.004, 3.6, 0.4, 0.007, -11.4, false, false);
  putBox(poolMat, 3.8, 0.004, 2.2, -11.6, 0.007, -12.0, false, false);
  putBox(poolMat, 3.8, 0.004, 2.2, 12.2, 0.007, -12.0, false, false);
  const gridSpecs: BoxSpec[] = [];
  for (let x = -22; x <= 22; x += 2) {
    gridSpecs.push([x, 0.004, -2, 0.02, 0.008, 40]);
  }
  for (let z = -16; z <= 14; z += 2) {
    gridSpecs.push([0, 0.004, z, 44, 0.008, 0.02]);
  }
  addBoxInstances(root, unitBox, floorTrim, gridSpecs, false, false);

  // Subtle warm wood floor inlay framing the teaching stage
  putBox(woodDark, 18.4, 0.014, 0.14, 0.4, 0.007, -10.8, false, true);
  putBox(woodDark, 18.4, 0.014, 0.14, 0.4, 0.007, 6.2, false, true);

  // Subject floor guide strips connecting aisles to each discipline cluster
  const guidePairs: Array<[number, number, number, number, number, number]> = [
    [0x2dd4bf, 0.4, -5.6, 0.06, 8.8, 0.01],   // Central aisle -> Smartboard
    [0x38bdf8, -4.8, 2.2, 6.4, 0.06, 0.01],   // Optical aisle -> IT Sorter
    [0x10b981, -4.5, -5.8, 5.4, 0.06, 0.01],  // Center -> Tech Truss
    [0x22c55e, 4.6, -7.2, 5.2, 0.06, 0.01],   // Center -> Geography Globe
    [0x14b8a6, 7.6, -1.6, 5.2, 0.06, 0.01],   // Right aisle -> Chemistry Bench
    [0xf59e0b, -11.4, -4.8, 5.8, 0.06, 0.01], // Left aisle -> Physics stations
  ];
  for (const [col, gx, gz, gw, gd, gh] of guidePairs) {
    putBox(glowMaterial(col, 0.35, 0.55, 0.2), gw, gh, gd, gx, 0.009, gz, false, false);
  }

  // 2. Front Teaching Wall (z = -14.8) — spacious depth & zero clutter
  putBox(wallSlate, 46, 9.6, 0.4, 0, 4.8, -14.8, false, true);
  // Warm wood acoustic slat panels flanking the central smartboard
  const slatSpecs: BoxSpec[] = [];
  for (let i = 0; i < 20; i++) {
    slatSpecs.push([-14.8 + i * 0.42, 4.4, -14.52, 0.18, 8.2, 0.12]);
    slatSpecs.push([6.8 + i * 0.42, 4.4, -14.52, 0.18, 8.2, 0.12]);
  }
  addBoxInstances(root, unitBox, woodWarm, slatSpecs, false, true);
  // Baseboard trim
  putBox(woodDark, 46, 0.24, 0.16, 0, 0.12, -14.54, false, true);

  // 3. Central Teaching Platform / Lectern & Smartboard Cabinet (under Smartboard at x=0.4, z=-14.34)
  putBox(woodWarm, 11.4, 0.22, 2.4, 0.4, 0.11, -13.4, true, true);
  putBox(metalDark, 11.5, 0.04, 2.46, 0.4, 0.22, -13.4, false, true);
  // Low media credenza beneath the smartboard
  putBox(wallLight, 9.0, 0.82, 0.72, 0.4, 0.63, -14.12, true, true);
  putBox(benchWhite, 9.16, 0.06, 0.8, 0.4, 1.07, -14.12, false, true);
  // Subtle ambient LED strip behind the smartboard frame
  putBox(screenBackGlow, 9.6, 0.06, 0.05, 0.4, 6.62, -14.48, false, false);
  putBox(screenBackGlow, 9.6, 0.06, 0.05, 0.4, 1.72, -14.48, false, false);

  // Teacher's Smart Lectern (slightly to the left of the board)
  putBox(woodWarm, 1.35, 1.06, 0.72, -5.2, 0.75, -12.85, true, true);
  putBox(benchWhite, 1.44, 0.06, 0.82, -5.2, 1.31, -12.85, false, true);
  putBox(metalDark, 0.62, 0.05, 0.42, -5.2, 1.37, -12.82, false, true);

  // 4. Left & Right Science Cabinets + Educational Wall Posters
  putBox(woodDark, 4.2, 1.28, 0.72, -11.6, 0.64, -14.05, true, true);
  putBox(benchWhite, 4.32, 0.06, 0.8, -11.6, 1.31, -14.05, false, true);
  putBox(woodDark, 4.2, 1.28, 0.72, 12.2, 0.64, -14.05, true, true);
  putBox(benchWhite, 4.32, 0.06, 0.8, 12.2, 1.31, -14.05, false, true);

  // Colored reagent bottles & glassware silhouettes on the left/right lab cabinets
  const bottleColors = [0x2dd4bf, 0xf59e0b, 0x38bdf8, 0xfb7185, 0x34d399];
  for (let i = 0; i < 5; i++) {
    const mat = new T.MeshStandardMaterial({
      color: bottleColors[i],
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    });
    const bx = -12.8 + i * 0.58;
    const body = new T.Mesh(unitCyl, mat);
    body.position.set(bx, 1.56, -14.0);
    body.scale.set(0.2, 0.44, 0.2);
    root.add(body);
    const cap = new T.Mesh(unitCyl, metalDark);
    cap.position.set(bx, 1.82, -14.0);
    cap.scale.set(0.11, 0.1, 0.11);
    root.add(cap);
  }
  // Books / teaching binders on right cabinet
  const bookColors = [0x0d9488, 0xd97706, 0x4f46e5, 0x0891b2, 0x059669, 0xe11d48];
  for (let i = 0; i < 6; i++) {
    putBox(
      standard(bookColors[i], 0.7, 0.08, 0.2),
      0.16,
      0.46 + (i % 3) * 0.06,
      0.34,
      10.9 + i * 0.22,
      1.56 + (i % 3) * 0.03,
      -14.0,
      false,
      true,
    );
  }

  // Educational Live Side Screens (Periodic Table Orbital + Core Laws Harmonic Wave)
  const periodicPainter = createSideScreenPainter("periodic");
  const periodicBoard = new T.Mesh(
    new T.PlaneGeometry(3.8, 2.38),
    new T.MeshBasicMaterial({ map: periodicPainter.texture }),
  );
  periodicBoard.position.set(-11.6, 3.85, -14.42);
  putBox(metalDark, 3.94, 2.52, 0.08, -11.6, 3.85, -14.48, false, false);

  const formulaPainter = createSideScreenPainter("formulas");
  const formulaBoard = new T.Mesh(
    new T.PlaneGeometry(3.8, 2.38),
    new T.MeshBasicMaterial({ map: formulaPainter.texture }),
  );
  formulaBoard.position.set(12.2, 3.85, -14.42);
  putBox(metalDark, 3.94, 2.52, 0.08, 12.2, 3.85, -14.48, false, false);

  // 5. Left & Right Classroom Side Walls (x = ±22.4)
  putBox(wallSlate, 0.4, 9.6, 38, -22.4, 4.8, -2, false, true);
  putBox(wallSlate, 0.4, 9.6, 38, 22.4, 4.8, -2, false, true);

  // Left wall space-exploration poster gallery in the old window bays
  const posterFrames = SPACE_POSTERS.map((spec, i) => ({
    spec,
    z: [-9.5, -3.5, 2.5][i],
  }));
  for (const f of posterFrames) {
    putBox(metalDark, 0.14, 4.52, 4.12, -22.09, 4.5, f.z, false, false);
    putBox(woodWarm, 0.05, 4.24, 0.07, -22.02, 4.5, f.z - 1.96, false, false);
    putBox(woodWarm, 0.05, 4.24, 0.07, -22.02, 4.5, f.z + 1.96, false, false);
  }
  // Right wall warm wood shelving strips with curated miniature toys and books
  for (const y of [2.4, 3.8, 5.2]) {
    putBox(woodWarm, 0.46, 0.08, 22, 21.95, y, -3.5, false, true);
  }
  const shelfX = 21.92;
  toyRover(shelfX, 2.44, -12.0, 1.1);
  toyRobot(shelfX, 2.44, -8.8, 1.02);
  toyRocket(shelfX, 2.44, -5.4, 1.0);
  toyGlobe(shelfX, 2.44, -1.8, 1.12);
  toyPlant(shelfX, 2.44, 2.0, 1.1);
  toyTrophy(shelfX, 2.44, 5.0, 1.1);
  toyBooks(shelfX, 3.84, -11.2, 1.15);
  toyGyro(shelfX, 3.84, -7.6, 1.05);
  toyRover(shelfX, 3.84, -4.0, 1.0);
  toyRobot(shelfX, 3.84, -0.4, 1.0);
  toyBooks(shelfX, 3.84, 3.2, 1.1);
  toyPlant(shelfX, 3.84, 6.0, 1.0);
  toyBooks(shelfX, 5.24, -12.8, 0.85);
  toyGyro(shelfX, 5.24, -2.2, 0.9);
  toyPlant(shelfX, 5.24, 1.3, 0.95);
  toyBooks(shelfX, 5.24, 4.7, 0.9);

  // Corner greenery in tapered ceramic planters with layered broad leaves
  for (const px of [-18.8, 18.8]) {
    const pot = new T.CylinderGeometry(0.52, 0.38, 0.78, 10);
    putPart(pot, planterMat, px, 0.45, -13.4);
    const rim = new T.TorusGeometry(0.5, 0.045, 8, 20);
    putPart(rim, planterMat, px, 0.84, -13.4, 1, 1, 1, Math.PI / 2);
    putPart(unitCyl, soilMat, px, 0.83, -13.4, 0.92, 0.04, 0.92);
    for (let k = 0; k < 11; k++) {
      const a = k * 2.39996;
      const r = 0.14 + (k % 3) * 0.09;
      const h = 0.95 + (k % 4) * 0.13;
      const tilt = 0.5 + (k % 3) * 0.12;
      putPart(
        unitCyl,
        leafMat,
        px + Math.cos(a) * r * 0.5,
        h - 0.12,
        -13.4 + Math.sin(a) * r * 0.5,
        0.028,
        0.55 + (k % 3) * 0.08,
        0.028,
        Math.cos(a) * 0.25,
        0,
        Math.sin(a) * 0.25,
      );
      putPart(
        leafGeo,
        k % 2 ? leafLight : leafMat,
        px + Math.cos(a) * (r + 0.22),
        h + 0.08,
        -13.4 + Math.sin(a) * (r + 0.22),
        0.2,
        0.72,
        0.12,
        Math.cos(a) * tilt,
        a,
        Math.sin(a) * tilt,
      );
    }
  }

  // Framed "感动中国人物" portrait cards flanking the smartboard and on the right wall
  const portraitFrames: Array<{
    spec: HallPortrait;
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    wall: "front" | "right";
  }> = [
    { spec: HALL_PORTRAITS[0], x: -5.57, y: 5.25, z: -14.5, w: 1.08, h: 1.52, wall: "front" },
    { spec: HALL_PORTRAITS[1], x: 5.96, y: 5.25, z: -14.5, w: 1.08, h: 1.52, wall: "front" },
    { spec: HALL_PORTRAITS[2], x: 22.15, y: 6.75, z: -10.6, w: 1.48, h: 2.08, wall: "right" },
    { spec: HALL_PORTRAITS[3], x: 22.15, y: 6.75, z: -7.7, w: 1.48, h: 2.08, wall: "right" },
    { spec: HALL_PORTRAITS[4], x: 22.15, y: 6.75, z: -4.8, w: 1.48, h: 2.08, wall: "right" },
  ];
  for (const f of portraitFrames) {
    if (f.wall === "front") {
      putBox(woodDark, f.w + 0.14, f.h + 0.14, 0.08, f.x, f.y, f.z, false, false);
    } else {
      putBox(woodDark, 0.08, f.h + 0.14, f.w + 0.14, f.x, f.y, f.z, false, false);
    }
  }

  // 6. Ceiling Acoustic Baffles & Modern Linear Classroom Pendant Lamps
  const baffleSpecs: BoxSpec[] = [];
  for (let z = -12; z <= 12; z += 4) {
    baffleSpecs.push([0, 8.85, z, 40, 0.24, 0.14]);
  }
  addBoxInstances(root, unitBox, woodDark, baffleSpecs, false, false);

  const lampSpecs: BoxSpec[] = [
    [0.4, 7.95, -8.8, 9.6, 0.07, 0.22],
    [0.4, 7.95, 2.2, 9.6, 0.07, 0.22],
    [-10.4, 7.95, -3.2, 6.2, 0.07, 0.22],
    [10.8, 7.95, -3.2, 6.2, 0.07, 0.22],
  ];
  addBoxInstances(root, unitBox, warmLightMat, lampSpecs, false, false);
  const lampHousingSpecs: BoxSpec[] = lampSpecs.map(
    ([x, y, z, w]) => [x, y + 0.07, z, w + 0.2, 0.09, 0.28] as const,
  );
  addBoxInstances(root, unitBox, metalDark, lampHousingSpecs, false, false);
  const rodSpecs: BoxSpec[] = [];
  for (const [x, y, z, w] of lampSpecs) {
    rodSpecs.push([x - w * 0.36, y + 0.42, z, 0.03, 0.64, 0.03]);
    rodSpecs.push([x + w * 0.36, y + 0.42, z, 0.03, 0.64, 0.03]);
  }
  addBoxInstances(root, unitBox, metalSilver, rodSpecs, false, false);

  // Merge all static architectural meshes for crisp 60fps performance
  mergeStaticMeshes(root, undefined, "architecture");
  // Add textured posters after merge so their maps stay intact
  root.add(periodicBoard, formulaBoard);
  for (const f of portraitFrames) {
    const board = new T.Mesh(
      new T.PlaneGeometry(f.w, f.h),
      new T.MeshBasicMaterial({ map: createHallPortraitTexture(f.spec) }),
    );
    if (f.wall === "front") {
      board.position.set(f.x, f.y, f.z + 0.045);
    } else {
      board.position.set(f.x - 0.045, f.y, f.z);
      board.rotation.y = -Math.PI / 2;
    }
    root.add(board);
  }
  for (const f of posterFrames) {
    const board = new T.Mesh(
      new T.PlaneGeometry(3.78, 4.2),
      new T.MeshBasicMaterial({ map: createSpacePosterTexture(f.spec) }),
    );
    board.position.set(-21.99, 4.5, f.z);
    board.rotation.y = Math.PI / 2;
    root.add(board);
  }

  // 7. Warm Modern Classroom 3-Point + Ambient Lighting
  const hemi = new T.HemisphereLight(0xeef5f7, 0x2a241e, 1.05);
  hemi.name = "theater-hemisphere";
  const key = new T.DirectionalLight(0xfff4e2, 1.15);
  key.name = "theater-key";
  key.position.set(5, 11, 9);
  const rim = new T.DirectionalLight(0x88d8d4, 0.42);
  rim.name = "theater-rim";
  rim.position.set(-12, 7.5, -5);
  root.add(hemi, key, rim);

  let lastDraw = -1;
  return (sec: number) => {
    if (sec - lastDraw < 0.08) return;
    lastDraw = sec;
    periodicPainter.draw(sec);
    formulaPainter.draw(sec);
  };
}
