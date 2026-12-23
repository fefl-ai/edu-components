import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const SORTER_PALETTE = {
  cream: 0xcfc4a9,
  creamShade: 0xa99f8a,
  graphite: 0x24292e,
  graphiteSoft: 0x3a4147,
  rubber: 0x0c0f12,
  belt: 0x314956,
  tread: 0x3d474f,
  steel: 0xa9b1b8,
  steelDark: 0x666e75,
  chrome: 0xd8dee1,
  orange: 0xf07d00,
  orangeDark: 0x9a4a04,
  orangeLight: 0xff9a26,
  blue: 0x2376b7,
  blueDark: 0x155083,
  blueLight: 0x4b9bd3,
  cyan: 0x2dd7c5,
  green: 0x42d69a,
  amber: 0xff9b1f,
  label: 0xf4f1e8,
  floor: 0x101418,
} as const;

export const SORTER_FINISH = {
  cream: {
    color: SORTER_PALETTE.cream,
    roughness: 0.52,
    metalness: 0.05,
    clearcoat: 0.04,
    clearcoatRoughness: 0.62,
    envMapIntensity: 0.34,
    specularIntensity: 0.32,
  },
  creamShade: {
    color: SORTER_PALETTE.creamShade,
    roughness: 0.6,
    metalness: 0.05,
    envMapIntensity: 0.3,
    specularIntensity: 0.28,
  },
  graphite: {
    color: SORTER_PALETTE.graphite,
    roughness: 0.46,
    metalness: 0.3,
    clearcoat: 0.03,
    clearcoatRoughness: 0.65,
    envMapIntensity: 0.34,
    specularIntensity: 0.38,
  },
  graphiteSoft: {
    color: SORTER_PALETTE.graphiteSoft,
    roughness: 0.54,
    metalness: 0.26,
    envMapIntensity: 0.3,
    specularIntensity: 0.32,
  },
  rubber: {
    color: SORTER_PALETTE.rubber,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.28,
    specularIntensity: 0.2,
  },
  tread: {
    color: SORTER_PALETTE.tread,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.3,
    specularIntensity: 0.22,
  },
  steel: {
    color: SORTER_PALETTE.steel,
    roughness: 0.42,
    metalness: 0.92,
    envMapIntensity: 0.42,
    specularIntensity: 0.45,
  },
  steelDark: {
    color: SORTER_PALETTE.steelDark,
    roughness: 0.48,
    metalness: 0.85,
    envMapIntensity: 0.38,
    specularIntensity: 0.4,
  },
  chrome: {
    color: SORTER_PALETTE.chrome,
    roughness: 0.38,
    metalness: 1,
    envMapIntensity: 0.46,
    specularIntensity: 0.5,
  },
  orange: {
    color: SORTER_PALETTE.orange,
    roughness: 0.48,
    metalness: 0.06,
    clearcoat: 0.02,
    clearcoatRoughness: 0.7,
    envMapIntensity: 0.32,
    specularIntensity: 0.38,
  },
  orangePaint: {
    color: SORTER_PALETTE.orange,
    roughness: 0.38,
    metalness: 0.05,
    clearcoat: 0.06,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.38,
    specularIntensity: 0.48,
  },
  orangeDark: {
    color: SORTER_PALETTE.orangeDark,
    roughness: 0.54,
    metalness: 0.08,
    envMapIntensity: 0.3,
    specularIntensity: 0.32,
  },
  orangeLight: {
    color: SORTER_PALETTE.orangeLight,
    roughness: 0.44,
    metalness: 0.06,
    clearcoat: 0.04,
    clearcoatRoughness: 0.6,
    envMapIntensity: 0.36,
    specularIntensity: 0.4,
  },
  blue: {
    color: SORTER_PALETTE.blue,
    roughness: 0.48,
    metalness: 0.05,
    clearcoat: 0.04,
    clearcoatRoughness: 0.62,
    envMapIntensity: 0.34,
    specularIntensity: 0.38,
  },
  blueDark: {
    color: SORTER_PALETTE.blueDark,
    roughness: 0.54,
    metalness: 0.05,
    envMapIntensity: 0.3,
    specularIntensity: 0.32,
  },
  blueLight: {
    color: SORTER_PALETTE.blueLight,
    roughness: 0.42,
    metalness: 0.05,
    clearcoat: 0.06,
    clearcoatRoughness: 0.58,
    envMapIntensity: 0.36,
    specularIntensity: 0.42,
  },
  cyan: {
    color: SORTER_PALETTE.cyan,
    roughness: 0.24,
    metalness: 0.1,
    emissive: SORTER_PALETTE.cyan,
    emissiveIntensity: 0.8,
    envMapIntensity: 0.5,
  },
  green: {
    color: SORTER_PALETTE.green,
    roughness: 0.25,
    metalness: 0.08,
    emissive: SORTER_PALETTE.green,
    emissiveIntensity: 0.75,
    envMapIntensity: 0.5,
  },
  amber: {
    color: SORTER_PALETTE.amber,
    roughness: 0.3,
    metalness: 0.12,
    emissive: SORTER_PALETTE.amber,
    emissiveIntensity: 0.62,
    envMapIntensity: 0.5,
  },
  label: {
    color: SORTER_PALETTE.label,
    roughness: 0.74,
    metalness: 0,
    envMapIntensity: 0.28,
    specularIntensity: 0.22,
  },
  floor: {
    color: SORTER_PALETTE.floor,
    roughness: 0.58,
    metalness: 0.9,
    clearcoat: 0,
    clearcoatRoughness: 0.7,
    envMapIntensity: 0.32,
    specularIntensity: 0.28,
  },
} as const;

export type FinishKey = keyof typeof SORTER_FINISH;
export type FinishSpec = T.MeshPhysicalMaterialParameters;
export type MeshOptions = {
  name?: string;
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
};

export class ModelKit {
  readonly materials = new Map<string, T.Material>();
  private readonly geometries = new Set<T.BufferGeometry>();

  group(
    parent: T.Object3D,
    name?: string,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const value = new T.Group();
    if (name) value.name = name;
    value.position.set(x, y, z);
    parent.add(value);
    return value;
  }

  finish(id: FinishKey) {
    const existing = this.materials.get(id);
    if (existing) return existing as T.MeshPhysicalMaterial;
    return this.material(id, SORTER_FINISH[id]);
  }

  material(id: string, spec: FinishSpec) {
    const existing = this.materials.get(id);
    if (existing) return existing as T.MeshPhysicalMaterial;
    const material = new T.MeshPhysicalMaterial(spec);
    this.materials.set(id, material);
    return material;
  }

  basicMaterial(
    id: string,
    spec: T.MeshBasicMaterialParameters,
  ) {
    const existing = this.materials.get(id);
    if (existing) return existing as T.MeshBasicMaterial;
    const material = new T.MeshBasicMaterial(spec);
    this.materials.set(id, material);
    return material;
  }

  private geometry<G extends T.BufferGeometry>(geometry: G) {
    this.geometries.add(geometry);
    return geometry;
  }

  private place<O extends T.Object3D>(object: O, options: MeshOptions = {}) {
    if (options.name) object.name = options.name;
    object.position.set(options.x ?? 0, options.y ?? 0, options.z ?? 0);
    object.rotation.set(options.rx ?? 0, options.ry ?? 0, options.rz ?? 0);
    if (object instanceof T.Mesh) {
      object.castShadow = options.castShadow ?? true;
      object.receiveShadow = options.receiveShadow ?? true;
    }
    return object;
  }

  mesh<G extends T.BufferGeometry>(
    parent: T.Object3D,
    geometry: G,
    finish: FinishKey | T.Material,
    options: MeshOptions = {},
  ) {
    const material =
      typeof finish === "string"
        ? (this.finish(finish) as T.Material)
        : finish;
    const value = this.place(
      new T.Mesh(this.geometry(geometry), material),
      options,
    );
    value.userData.noShadow = options.castShadow === false;
    parent.add(value);
    return value;
  }

  box(
    parent: T.Object3D,
    finish: FinishKey | T.Material,
    w: number,
    h: number,
    d: number,
    options: MeshOptions = {},
  ) {
    return this.mesh(parent, new T.BoxGeometry(w, h, d), finish, options);
  }

  rounded(
    parent: T.Object3D,
    finish: FinishKey | T.Material,
    w: number,
    h: number,
    d: number,
    radius: number,
    options: MeshOptions = {},
  ) {
    return this.mesh(
      parent,
      new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2, h / 2, d / 2)),
      finish,
      options,
    );
  }

  cylinder(
    parent: T.Object3D,
    finish: FinishKey | T.Material,
    radiusTop: number,
    radiusBottom: number,
    height: number,
    options: MeshOptions & {
      axis?: "x" | "y" | "z";
      segments?: number;
      open?: boolean;
    } = {},
  ) {
    const axis = options.axis ?? "y";
    return this.mesh(
      parent,
      new T.CylinderGeometry(
        radiusTop,
        radiusBottom,
        height,
        options.segments ?? 28,
        1,
        options.open ?? false,
      ),
      finish,
      {
        ...options,
        rx:
          axis === "z"
            ? Math.PI / 2
            : options.rx,
        rz:
          axis === "x"
            ? Math.PI / 2
            : options.rz,
      },
    );
  }

  sphere(
    parent: T.Object3D,
    finish: FinishKey | T.Material,
    radius: number,
    options: MeshOptions & { widthSegments?: number; heightSegments?: number } = {},
  ) {
    return this.mesh(
      parent,
      new T.SphereGeometry(
        radius,
        options.widthSegments ?? 24,
        options.heightSegments ?? 16,
      ),
      finish,
      options,
    );
  }

  torus(
    parent: T.Object3D,
    finish: FinishKey | T.Material,
    radius: number,
    tube: number,
    options: MeshOptions & {
      radialSegments?: number;
      tubularSegments?: number;
      arc?: number;
    } = {},
  ) {
    return this.mesh(
      parent,
      new T.TorusGeometry(
        radius,
        tube,
        options.radialSegments ?? 12,
        options.tubularSegments ?? 32,
        options.arc ?? Math.PI * 2,
      ),
      finish,
      options,
    );
  }

  tube(
    parent: T.Object3D,
    finish: FinishKey | T.Material,
    points: T.Vector3[],
    radius: number,
    options: MeshOptions & {
      segments?: number;
      radialSegments?: number;
      closed?: boolean;
    } = {},
  ) {
    const curve = new T.CatmullRomCurve3(points, options.closed ?? false, "catmullrom", 0.35);
    return this.mesh(
      parent,
      new T.TubeGeometry(
        curve,
        options.segments ?? 28,
        radius,
        options.radialSegments ?? 8,
        options.closed ?? false,
      ),
      finish,
      options,
    );
  }

  ribbedTube(
    parent: T.Object3D,
    finish: FinishKey | T.Material,
    points: T.Vector3[],
    radius: number,
    ribs: number,
    options: MeshOptions = {},
  ) {
    const cable = this.group(parent, options.name, options.x, options.y, options.z);
    this.tube(cable, finish, points, radius, { segments: 34, radialSegments: 8 });
    const curve = new T.CatmullRomCurve3(points, false, "catmullrom", 0.35);
    const ringGeometry = this.geometry(new T.TorusGeometry(radius * 1.18, radius * 0.2, 5, 10));
    const material = this.finish(finish as FinishKey) as T.Material;
    const forward = new T.Vector3(0, 0, 1);
    for (let index = 0; index < ribs; index++) {
      const at = (index + 0.5) / ribs;
      const ring = this.place(new T.Mesh(ringGeometry, material), {
        castShadow: true,
        receiveShadow: true,
      });
      ring.position.copy(curve.getPointAt(at));
      ring.quaternion.setFromUnitVectors(forward, curve.getTangentAt(at).normalize());
      cable.add(ring);
    }
    return cable;
  }

  instanced(
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    finish: FinishKey | T.Material,
    count: number,
    options: MeshOptions = {},
  ) {
    const material =
      typeof finish === "string"
        ? (this.finish(finish) as T.Material)
        : finish;
    const value = this.place(
      new T.InstancedMesh(this.geometry(geometry), material, count),
      options,
    );
    parent.add(value);
    return value;
  }

  bolt(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    radius = 0.011,
    axis: "x" | "y" | "z" = "z",
    finish: FinishKey = "steel",
  ) {
    const bolt = this.group(parent, undefined, x, y, z);
    this.cylinder(bolt, finish, radius, radius, radius * 0.42, {
      axis,
      segments: 18,
    });
    this.cylinder(bolt, "graphite", radius * 0.42, radius * 0.42, radius * 0.5, {
      axis,
      segments: 6,
      castShadow: false,
    });
    return bolt;
  }

  dispose() {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.geometries.clear();
    this.materials.clear();
  }
}
