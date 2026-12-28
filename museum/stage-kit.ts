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

export interface GlowControl {
  material: T.MeshStandardMaterial;
  idle: number;
  active: number;
}

export interface StageKit {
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

export type BoxSpec = readonly [
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  rotationY?: number,
];

export const UP = new T.Vector3(0, 1, 0);
export const Y_AXIS = new T.Vector3(0, 1, 0);

export function standard(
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

export function glowMaterial(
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

export function addGlow(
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

export function createStageKit(accent: number): StageKit {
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

export interface MergeBucket {
  material: T.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  meshes: T.Mesh[];
}

export function prepareStaticGeometry(mesh: T.Mesh, matrix: T.Matrix4) {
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

export function pruneEmptyGroups(root: T.Object3D) {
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

export function finishStage(kit: StageKit, surfaceY: number): TheaterStage {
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

export function addBox(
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

export function addRound(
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

export function addCylinder(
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

export function addRod(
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

export function addRing(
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

export function addTube(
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

export function addBoxInstances(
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

export function addFeet(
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
