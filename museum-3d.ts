import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { experiments } from "./packages/chemistry/src/kernels";
import type { Build } from "./packages/chemistry/src/types";
import { machine } from "./packages/it/src/machine";
import { sortingCycle } from "./packages/it/src/sorting";
import { createOpticsMaterials } from "./packages/physics/src/optics-materials";
import {
  SOURCE_FACE_OFFSET,
  SCREEN_FACE_OFFSET,
  buildBench,
  buildLensAssembly,
  buildScreenAssembly,
  buildSourceAssembly,
} from "./packages/physics/src/optics-parts";
import { computeOpticsModel } from "./packages/physics/src/optics-geometry";
import { evaluateOptics } from "./packages/physics/src/optics";

export interface MuseumExhibit {
  name: string;
  tag: string;
  title: string;
  desc: string;
  subject: "it" | "math" | "physics" | "tech" | "chemistry" | "geography";
  mode: "3d" | "2d";
  pos: [number, number];
  display?: "case" | "platform" | "hero";
  scale?: number;
  radius?: number;
  build: (g: T.Group, accent: number) => ((sec: number) => void) | void;
}

const SUBJECT_COLOR = {
  it: 0x2dd4bf,
  math: 0x818cf8,
  physics: 0xf5b84b,
  tech: 0x66d7bf,
  chemistry: 0x5cd6d1,
  geography: 0x65c9d4,
};

const SUBJECT_LABEL = {
  it: "信息科技",
  math: "数学",
  physics: "物理",
  tech: "通用技术",
  chemistry: "化学",
  geography: "地理",
};

const SUBJECT_CSS = {
  it: "#2dd4bf",
  math: "#818cf8",
  physics: "#f5b84b",
  tech: "#66d7bf",
  chemistry: "#5cd6d1",
  geography: "#65c9d4",
};

const DARK_METAL = 0x171d20;
const GRAPHITE = 0x22292c;
const STEEL = 0x8e9ba0;
const TEAL = 0x2dd4bf;
const AMBER = 0xf5b84b;

/** Offline procedural maps: the museum never requests external textures. */
function makeProceduralTextures() {
  const mk = (
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d")!);
    const tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  };

  const brushedMetal = mk(256, 256, (c) => {
    c.fillStyle = "#667276";
    c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const v = 92 + ((y * 37) % 38);
      c.fillStyle = `rgb(${v},${v + 6},${v + 8})`;
      c.fillRect(0, y, 256, 1);
    }
  });

  const pcb = mk(256, 256, (c) => {
    c.fillStyle = "#092d2c";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "rgba(45,212,191,.46)";
    c.lineWidth = 3;
    for (let i = 16; i < 256; i += 32) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, 128);
      c.lineTo(i + 24, 152);
      c.lineTo(i + 24, 256);
      c.stroke();
    }
    c.fillStyle = "#d4b476";
    for (let i = 16; i < 256; i += 32) {
      for (let j = 24; j < 256; j += 48) {
        c.beginPath();
        c.arc(i, j, 4, 0, Math.PI * 2);
        c.fill();
      }
    }
  });

  const belt = mk(256, 256, (c) => {
    c.fillStyle = "#20282c";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#3c494e";
    for (let x = 0; x < 256; x += 24) c.fillRect(x, 0, 10, 256);
    c.fillStyle = "#f5b84b";
    c.fillRect(0, 0, 256, 12);
    c.fillRect(0, 244, 256, 12);
  });

  const stone = mk(256, 256, (c) => {
    c.fillStyle = "#5a6467";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "rgba(210,225,226,.1)";
    for (let i = 0; i < 14; i++) {
      c.lineWidth = 1 + (i % 2);
      c.beginPath();
      c.moveTo((i * 41) % 256, 0);
      c.bezierCurveTo(60, 80 + i * 7, 190, 140 - i * 5, (i * 73) % 256, 256);
      c.stroke();
    }
  });

  return { brushedMetal, pcb, belt, stone };
}

let TEX_CACHE: ReturnType<typeof makeProceduralTextures> | null = null;
function getTex() {
  if (!TEX_CACHE) TEX_CACHE = makeProceduralTextures();
  return TEX_CACHE;
}

let CONTACT_SHADOW: T.CanvasTexture | null = null;
function getContactShadow() {
  if (CONTACT_SHADOW) return CONTACT_SHADOW;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(128, 128, 24, 128, 128, 126);
  gradient.addColorStop(0, "rgba(0,0,0,.78)");
  gradient.addColorStop(0.55, "rgba(0,0,0,.42)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  CONTACT_SHADOW = new T.CanvasTexture(canvas);
  return CONTACT_SHADOW;
}

function matStd(
  color: number,
  emissive = 0,
  emissiveIntensity = 0,
  roughness = 0.46,
  metalness = 0.24,
) {
  return new T.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness,
    metalness,
    envMapIntensity: 0.42,
  });
}

function matTex(
  map: T.CanvasTexture,
  color = 0xffffff,
  roughness = 0.46,
  metalness = 0.4,
) {
  return new T.MeshStandardMaterial({
    map,
    color,
    roughness,
    metalness,
    envMapIntensity: 0.4,
  });
}

function addBox(
  g: T.Group,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
  emissiveIntensity = 0,
) {
  const mesh = new T.Mesh(
    new T.BoxGeometry(w, h, d),
    matStd(color, color, emissiveIntensity),
  );
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

function addBall(
  g: T.Group,
  r: number,
  color: number,
  x: number,
  y: number,
  z: number,
  emissiveIntensity = 0,
) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(r, 18, 14),
    matStd(color, color, emissiveIntensity, 0.4, 0.18),
  );
  mesh.position.set(x, y, z);
  g.add(mesh);
  return mesh;
}

function addRod(
  g: T.Group | T.Scene,
  a: T.Vector3,
  b: T.Vector3,
  color: number,
  r = 0.025,
  emissiveIntensity = 0,
) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  const mesh = new T.Mesh(
    new T.CylinderGeometry(r, r, len, 10),
    matStd(color, color, emissiveIntensity, 0.42, 0.72),
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  g.add(mesh);
  return mesh;
}

function addBeam(
  g: T.Group,
  a: T.Vector3,
  b: T.Vector3,
  opacity: number,
  radius: number,
) {
  const dir = b.clone().sub(a);
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radius, radius, dir.length(), 8),
    new T.MeshBasicMaterial({
      color: 0xffbd55,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  mesh.renderOrder = 5;
  g.add(mesh);
}

function buildMuseumOptics(g: T.Group) {
  const mats = createOpticsMaterials("dark");
  mats.screenPanel.userData.tamed = true;
  mats.chassis.color.setHex(0x293033);
  mats.chassis.metalness = 0.38;
  mats.chassis.roughness = 0.48;
  mats.chassisInset.color.setHex(0x12191b);
  mats.screenPanel.emissiveIntensity = 0.1;
  mats.screenPanel.color.setHex(0xb9b5a8);
  mats.imageMarker.color.setHex(0x4a2a12);
  mats.imageMarker.opacity = 0.82;
  const options = {
    focalLength: 12,
    objectDistance: 30,
    objectHeight: 5,
    occludedHalf: false,
  };
  const result = evaluateOptics(options);
  const model = computeOpticsModel(
    result,
    options.objectDistance,
    options.objectHeight,
    false,
  );

  g.add(buildBench(mats), buildLensAssembly(mats));
  const source = buildSourceAssembly(mats);
  source.root.position.set(model.objectX - SOURCE_FACE_OFFSET, 0, 0);
  source.head.position.y = 1.6 + model.objectHeightWorld / 2;
  source.lampLight.intensity = 1.35;
  g.add(source.root);

  const screen = buildScreenAssembly(mats);
  screen.root.position.set(model.screenX + SCREEN_FACE_OFFSET, 0, 0);
  const imageHeight = Math.abs(model.imageHeightWorld ?? 0);
  screen.bar.scale.y = Math.max(0.08, imageHeight);
  screen.bar.position.y = -imageHeight / 2;
  screen.arrow.position.y = -imageHeight;
  screen.arrow.rotation.z = Math.PI;
  screen.blur.visible = false;
  screen.glow.visible = false;
  g.add(screen.root);

  const photons: Array<{ mesh: T.Mesh; points: T.Vector3[]; phase: number }> = [];
  model.rays.forEach((ray, index) => {
    if (ray.blocked) return;
    const incoming = new T.Vector3(ray.incoming[0].x, ray.incoming[0].y, 0.035);
    const lens = new T.Vector3(ray.incoming[1].x, ray.incoming[1].y, 0.035);
    const outgoing = new T.Vector3(ray.outgoing[1].x, ray.outgoing[1].y, 0.035);
    addBeam(g, incoming, lens, 0.78, 0.007);
    addBeam(g, lens, outgoing, 0.78, 0.007);
    addBeam(g, incoming, lens, 0.055, 0.022);
    addBeam(g, lens, outgoing, 0.055, 0.022);
    const dot = new T.Mesh(
      new T.SphereGeometry(0.022, 10, 8),
      new T.MeshBasicMaterial({ color: 0xffd48a }),
    );
    dot.renderOrder = 6;
    g.add(dot);
    photons.push({ mesh: dot, points: [incoming, lens, outgoing], phase: index * 0.31 });
  });

  return (sec: number) => {
    for (const photon of photons) {
      const t = (sec * 0.28 + photon.phase) % 1;
      const scaled = t * 2;
      const index = Math.min(1, Math.floor(scaled));
      photon.mesh.position.lerpVectors(
        photon.points[index],
        photon.points[index + 1],
        scaled - index,
      );
    }
  };
}

function buildTruss(g: T.Group) {
  const metal = 0xb7c1bd;
  const joint = 0xf5b84b;
  for (const z of [-0.38, 0.38]) {
    addRod(g, new T.Vector3(-2, 0.22, z), new T.Vector3(2, 0.22, z), metal, 0.055);
    addRod(g, new T.Vector3(-1.75, 1.34, z), new T.Vector3(1.75, 1.34, z), metal, 0.045);
    for (let i = 0; i < 4; i++) {
      const x0 = -2 + i;
      const x1 = x0 + 1;
      const top0 = new T.Vector3(x0 + 0.125, 1.34, z);
      const top1 = new T.Vector3(x1 - 0.125, 1.34, z);
      const bottom0 = new T.Vector3(x0, 0.22, z);
      const bottom1 = new T.Vector3(x1, 0.22, z);
      addRod(g, bottom0, top0, metal, 0.035);
      addRod(g, top0, top1, metal, 0.035);
      addRod(g, top1, bottom1, metal, 0.035);
      addRod(g, i % 2 === 0 ? bottom0 : top0, i % 2 === 0 ? top1 : bottom1, joint, 0.026);
      addBall(g, 0.075, joint, bottom0.x, bottom0.y, z, 0.04);
    }
  }
  for (const x of [-1.75, 0, 1.75]) {
    addRod(g, new T.Vector3(x, 1.34, -0.38), new T.Vector3(x, 1.34, 0.38), STEEL, 0.035);
  }
  addBox(g, 0.62, 0.6, 1.2, GRAPHITE, -1.45, -0.08, 0);
  addBox(g, 0.62, 0.6, 1.2, GRAPHITE, 1.45, -0.08, 0);
}

function geoPoint(latitude: number, longitude: number, radius: number) {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  const cosLat = Math.cos(lat);
  return new T.Vector3(
    radius * cosLat * Math.cos(lon),
    radius * Math.sin(lat),
    radius * cosLat * Math.sin(lon),
  );
}

function buildGlobe(g: T.Group) {
  addBox(g, 0.85, 0.12, 0.85, GRAPHITE, 0, 0.06, 0);
  addRod(g, new T.Vector3(0, 0.12, 0), new T.Vector3(0, 0.62, 0), STEEL, 0.055);
  const tilted = new T.Group();
  tilted.position.y = 1.72;
  tilted.rotation.z = (-23.4 * Math.PI) / 180;
  g.add(tilted);

  const globe = new T.Group();
  tilted.add(globe);
  globe.add(
    new T.Mesh(
      new T.SphereGeometry(1.05, 48, 32),
      new T.MeshStandardMaterial({
        color: 0x123c48,
        roughness: 0.64,
        metalness: 0.18,
        emissive: 0x071d22,
        emissiveIntensity: 0.2,
        envMapIntensity: 0.38,
      }),
    ),
  );

  const vertices: number[] = [];
  const segment = (a: T.Vector3, b: T.Vector3) => vertices.push(a.x, a.y, a.z, b.x, b.y, b.z);
  for (let lat = -60; lat <= 60; lat += 30) {
    for (let i = 0; i < 96; i++) {
      segment(geoPoint(lat, (i / 96) * 360, 1.065), geoPoint(lat, ((i + 1) / 96) * 360, 1.065));
    }
  }
  for (let lon = -180; lon < 180; lon += 30) {
    for (let i = 0; i < 48; i++) {
      segment(geoPoint(-90 + (i / 48) * 180, lon, 1.065), geoPoint(-90 + ((i + 1) / 48) * 180, lon, 1.065));
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  globe.add(
    new T.LineSegments(
      geometry,
      new T.LineBasicMaterial({ color: 0x75e0dc, transparent: true, opacity: 0.62 }),
    ),
  );
  const equator = new T.Mesh(
    new T.TorusGeometry(1.075, 0.012, 8, 96),
    matStd(AMBER, AMBER, 0.3, 0.38, 0.7),
  );
  equator.rotation.x = Math.PI / 2;
  globe.add(equator);

  const orbit = new T.Mesh(
    new T.TorusGeometry(1.38, 0.025, 10, 96),
    matStd(STEEL, 0, 0, 0.38, 0.86),
  );
  orbit.rotation.x = Math.PI / 2;
  tilted.add(orbit);
  addRod(tilted, new T.Vector3(0, -1.38, 0), new T.Vector3(0, 1.38, 0), STEEL, 0.025);
  addBall(tilted, 0.07, AMBER, 0, 1.42, 0, 0.15);
  globe.rotation.y = 0.65;
  return (sec: number) => {
    globe.rotation.y = 0.65 + sec * 0.08;
  };
}

type ChemName = keyof typeof experiments;
const CHEM_SCENES: Record<ChemName, () => Promise<{ build: Build }>> = {
  "chem-molecule-diffusion": () => import("./packages/chemistry/src/c01-scene"),
  "chem-water-electrolysis": () => import("./packages/chemistry/src/c02-scene"),
  "chem-combustion-conditions": () => import("./packages/chemistry/src/c03-scene"),
  "chem-mass-conservation": () => import("./packages/chemistry/src/c04-scene"),
  "chem-gas-preparation": () => import("./packages/chemistry/src/c05-scene"),
  "chem-metal-activity": () => import("./packages/chemistry/src/c06-scene"),
  "chem-neutralization-indicator": () => import("./packages/chemistry/src/c07-scene"),
  "chem-filtration": () => import("./packages/chemistry/src/c08-scene"),
};
const CHEM_ORDER = Object.keys(experiments) as ChemName[];
const FEATURE_CHEM: ChemName = "chem-filtration";
const CHEM_BACK_POSITIONS: Array<[number, number]> = [
  [-9.2, -9.4],
  [-6.2, -10.8],
  [-3.1, -11.6],
  [0, -11.9],
  [3.1, -11.6],
  [6.2, -10.8],
  [9.2, -9.4],
];

function chemExhibit(name: ChemName, index: number): MuseumExhibit {
  const experiment = experiments[name];
  const params = Object.fromEntries(experiment.controls.map((c) => [c.key, c.value]));
  const featured = name === FEATURE_CHEM;
  return {
    name,
    tag: "edu-" + name,
    title: experiment.title,
    desc: experiment.question,
    subject: "chemistry",
    mode: "3d",
    pos: featured ? [7.2, 0.4] : CHEM_BACK_POSITIONS[index],
    display: "platform",
    scale: featured ? 0.47 : 0.3,
    radius: featured ? 2.15 : 1.45,
    build: (g) => {
      let paint: ReturnType<Build> | null = null;
      void CHEM_SCENES[name]()
        .then((module) => {
          paint = module.build(g, () => {});
        })
        .catch(() => {});
      return (sec) => {
        if (!paint) return;
        const t = (sec % 9) / 9;
        paint(params, t, experiment.evaluate(params, t).values);
      };
    },
  };
}

export const MUSEUM_EXHIBITS: MuseumExhibit[] = [
  {
    name: "phy-optics",
    tag: "edu-phy-optics",
    title: "光与成像",
    desc: "物理 · 几何光学",
    subject: "physics",
    mode: "3d",
    pos: [0, 2.4],
    display: "hero",
    scale: 1,
    radius: 4.15,
    build: buildMuseumOptics,
  },
  {
    name: "sorter",
    tag: "edu-sorter",
    title: "智能分拣 3D 站",
    desc: "原生 Three.js 分拣传送带与机械臂实时联动。",
    subject: "it",
    mode: "3d",
    pos: [-6.6, 0.7],
    display: "case",
    scale: 1.28,
    radius: 2.65,
    build: (g) => {
      const model = machine(g as unknown as T.Scene);
      const floor = g.getObjectByName("studio-floor");
      if (floor) floor.visible = false;
      const material = { color: "#314956", roughness: 0.43, metalness: 0.12 };
      return (sec) => {
        const t = sec % 8;
        model.draw(sortingCycle(0.35, 3, t), 0.25, t * 0.35, material);
      };
    },
  },
  {
    name: "tech-structure",
    tag: "edu-tech-structure",
    title: "结构受力与稳定性",
    desc: "三角形桁架与连接节点的稳定性展示。",
    subject: "tech",
    mode: "3d",
    pos: [-5.3, -4.4],
    display: "case",
    scale: 1.16,
    radius: 2.55,
    build: buildTruss,
  },
  {
    name: "geo-graticule",
    tag: "edu-geo-graticule",
    title: "经纬网定位",
    desc: "地理 · 地球与经纬网",
    subject: "geography",
    mode: "3d",
    pos: [5.2, -4.7],
    display: "case",
    scale: 1.08,
    radius: 1.85,
    build: buildGlobe,
  },
  {
    name: "phy-circuit",
    tag: "edu-phy-circuit",
    title: "闭合电路与最大功率",
    desc: "铜线回路与发光电子珠流动。",
    subject: "physics",
    mode: "3d",
    pos: [-10, -2.2],
    display: "case",
    scale: 1.55,
    radius: 1.35,
    build: (g, color) => {
      const board = new T.Mesh(new T.BoxGeometry(1.32, 0.08, 0.98), matTex(getTex().pcb));
      board.position.y = 0.08;
      g.add(board);
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(-0.55, 0.25, 0.42),
        new T.Vector3(-0.55, 0.25, -0.42),
        new T.Vector3(0.55, 0.25, -0.42),
        new T.Vector3(0.55, 0.25, 0.42),
      ], true);
      g.add(new T.Mesh(new T.TubeGeometry(curve, 36, 0.032, 10, true), matTex(getTex().brushedMetal, 0xd4b476, 0.42, 0.85)));
      addBox(g, 0.28, 0.22, 0.22, color, 0, 0.3, -0.42, 0.3);
      const dots = Array.from({ length: 6 }, () => addBall(g, 0.055, TEAL, 0, 0.25, 0, 0.7));
      return (sec) => dots.forEach((dot, i) => curve.getPointAt((i / 6 + sec * 0.2) % 1, dot.position));
    },
  },
  {
    name: "phy-kinematics",
    tag: "edu-phy-kinematics",
    title: "运动学三图联动",
    desc: "轨道小车往返行驶。",
    subject: "physics",
    mode: "3d",
    pos: [-10.2, -6.5],
    display: "case",
    scale: 1.6,
    radius: 1.35,
    build: (g, color) => {
      const rail = new T.Mesh(new T.BoxGeometry(1.38, 0.08, 0.4), matTex(getTex().belt));
      rail.position.y = 0.14;
      g.add(rail);
      const car = new T.Mesh(new T.BoxGeometry(0.3, 0.16, 0.24), matTex(getTex().brushedMetal, color));
      car.position.set(0, 0.26, 0);
      g.add(car);
      return (sec) => {
        car.position.x = Math.sin(sec * 1.1) * 0.52;
      };
    },
  },
  ...CHEM_ORDER.map((name, index) => chemExhibit(name, FEATURE_CHEM === name ? -1 : index > CHEM_ORDER.indexOf(FEATURE_CHEM) ? index - 1 : index)),
];

export interface MuseumCallbacks {
  onSelect?: (exhibit: MuseumExhibit | null) => void;
}

export type MuseumZone = "center" | "it" | "chemistry" | "physics" | "tech" | "geography";

/** Full-viewport dark science museum with real component exhibits. */
export class ScienceMuseum3D {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera: T.PerspectiveCamera;
  private ro: ResizeObserver;
  private raycaster = new T.Raycaster();
  private pointer = new T.Vector2();
  private pickables: Array<{ mesh: T.Object3D; exhibit: MuseumExhibit }> = [];
  private ticks: Array<(sec: number) => void> = [];
  private trims = new Map<MuseumExhibit, T.MeshStandardMaterial>();
  private keys = new Set<string>();
  private yaw = 0;
  private pitch = -0.15;
  private pos = new T.Vector3(0, 2.9, 10.6);
  private targetPos: T.Vector3 | null = null;
  private targetYaw: number | null = null;
  private targetPitch: number | null = null;
  private dragging = false;
  private dragPointerId: number | null = null;
  private dragMoved = 0;
  private lastX = 0;
  private lastY = 0;
  private lastSec = 0;
  private rafId = 0;
  private disposed = false;
  private pmrem?: T.PMREMGenerator;
  private envRT?: T.WebGLRenderTarget;
  private onSelect?: (exhibit: MuseumExhibit | null) => void;
  private selected: MuseumExhibit | null = null;
  private motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  constructor(container: HTMLElement, cb: MuseumCallbacks = {}) {
    this.onSelect = cb.onSelect;
    const width = Math.max(300, container.clientWidth || 960);
    const height = Math.max(300, container.clientHeight || 600);
    this.scene.background = new T.Color(0x05080a);
    this.scene.fog = new T.FogExp2(0x05080a, 0.005);

    this.renderer = new T.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;cursor:grab;touch-action:none;";
    this.renderer.domElement.dataset.museumScene = "dark-tech";
    this.renderer.domElement.dataset.exhibits = String(MUSEUM_EXHIBITS.length);
    container.appendChild(this.renderer.domElement);

    this.pmrem = new T.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(room, 0.04);
    room.traverse((obj) => {
      const mesh = obj as T.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const material = mesh.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    });
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.46;

    this.camera = new T.PerspectiveCamera(52, width / height, 0.1, 90);
    this.buildArchitecture();
    this.buildExhibits();
    this.selected = MUSEUM_EXHIBITS[0];
    this.updateSelection();
    this.moveTo(this.pos, new T.Vector3(0, 1.45, -1.5));

    this.ro = new ResizeObserver(() => this.resize(container));
    this.ro.observe(container);
    this.bindEvents(this.renderer.domElement);
    this.motionQuery.addEventListener("change", this.onMotionChange);

    const loop = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      this.step(performance.now() * 0.001);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private createFloorTextures() {
    const size = 512;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = size;
    colorCanvas.height = size;
    const context = colorCanvas.getContext("2d")!;
    context.fillStyle = "#171d20";
    context.fillRect(0, 0, size, size);
    const roughCanvas = document.createElement("canvas");
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rough = roughCanvas.getContext("2d")!;
    rough.fillStyle = "rgb(158,158,158)";
    rough.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i++) {
      const x = (i * 197) % size;
      const y = (i * 353) % size;
      const shade = 24 + (i % 22);
      context.fillStyle = `rgba(${shade + 10},${shade + 15},${shade + 16},.2)`;
      context.fillRect(x, y, 2, 2);
      const rv = 136 + (i % 56);
      rough.fillStyle = `rgb(${rv},${rv},${rv})`;
      rough.fillRect(x, y, 2, 2);
    }
    context.strokeStyle = "rgba(120,145,146,.18)";
    context.lineWidth = 2;
    context.strokeRect(1, 1, size - 2, size - 2);
    const map = new T.CanvasTexture(colorCanvas);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(8, 8);
    map.colorSpace = T.SRGBColorSpace;
    const roughnessMap = new T.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = roughnessMap.wrapT = T.RepeatWrapping;
    roughnessMap.repeat.set(8, 8);
    return { map, roughnessMap };
  }

  private buildArchitecture() {
    this.scene.add(new T.HemisphereLight(0xc9d7d5, 0x101719, 0.72));
    const key = new T.DirectionalLight(0xf4eee2, 1.35);
    key.position.set(6, 12, 9);
    const rim = new T.DirectionalLight(0x7bded4, 0.55);
    rim.position.set(-10, 7, -8);
    const frontal = new T.DirectionalLight(0xbfd4d4, 0.42);
    frontal.position.set(0, 4, 12);
    this.scene.add(key, rim, frontal);

    const { map, roughnessMap } = this.createFloorTextures();
    const floorMat = new T.MeshStandardMaterial({
      map,
      roughnessMap,
      roughness: 0.52,
      metalness: 0.32,
      envMapIntensity: 0.45,
    });
    floorMat.addEventListener("dispose", () => {
      map.dispose();
      roughnessMap.dispose();
    });
    const floor = new T.Mesh(new T.BoxGeometry(32, 0.2, 32), floorMat);
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wallMat = matStd(0x151b1e, 0, 0, 0.74, 0.18);
    const ceilingMat = matStd(0x0e1416, 0, 0, 0.68, 0.34);
    addBox(this.scene as unknown as T.Group, 32, 0.22, 32, 0x0e1416, 0, 7.5, 0).material = ceilingMat;
    addBox(this.scene as unknown as T.Group, 0.3, 7.4, 30, 0x151b1e, -15.8, 3.65, -1).material = wallMat;
    addBox(this.scene as unknown as T.Group, 0.3, 7.4, 30, 0x151b1e, 15.8, 3.65, -1).material = wallMat;
    addBox(this.scene as unknown as T.Group, 11.5, 7.4, 0.35, 0x151b1e, -10.25, 3.65, -14).material = wallMat;
    addBox(this.scene as unknown as T.Group, 11.5, 7.4, 0.35, 0x151b1e, 10.25, 3.65, -14).material = wallMat;
    addBox(this.scene as unknown as T.Group, 9, 1, 0.35, 0x151b1e, 0, 6.9, -14).material = wallMat;
    addBox(this.scene as unknown as T.Group, 9, 6.4, 0.25, 0x080d0f, 0, 3.2, -20).material = ceilingMat;
    addBox(this.scene as unknown as T.Group, 0.25, 6.4, 6, 0x101719, -4.5, 3.2, -17).material = wallMat;
    addBox(this.scene as unknown as T.Group, 0.25, 6.4, 6, 0x101719, 4.5, 3.2, -17).material = wallMat;

    const ribGeo = new T.BoxGeometry(30.8, 0.1, 0.085);
    const ribMat = matStd(0x273034, 0, 0, 0.42, 0.72);
    const ribs = new T.InstancedMesh(ribGeo, ribMat, 17);
    const matrix = new T.Matrix4();
    for (let i = 0; i < 17; i++) {
      matrix.makeTranslation(0, 7.31, 11 - i * 1.55);
      ribs.setMatrixAt(i, matrix);
    }
    this.scene.add(ribs);

    const slatGeo = new T.BoxGeometry(0.12, 5.8, 0.18);
    const slatMat = matStd(0x4b4538, 0, 0, 0.7, 0.08);
    const slats = new T.InstancedMesh(slatGeo, slatMat, 40);
    for (let i = 0; i < 40; i++) {
      const side = i < 20 ? -1 : 1;
      const local = i % 20;
      matrix.makeTranslation(side * (5.1 + local * 0.43), 3.0, -13.72);
      slats.setMatrixAt(i, matrix);
    }
    this.scene.add(slats);

    for (const x of [-14.6, 14.6]) {
      for (const z of [8, 1, -6, -13]) {
        addBox(this.scene as unknown as T.Group, 0.46, 7.2, 0.58, 0x242d30, x, 3.6, z);
        addBox(this.scene as unknown as T.Group, 0.62, 0.12, 0.74, 0x4d5a5c, x, 0.06, z);
      }
      addBox(this.scene as unknown as T.Group, 0.045, 0.045, 26, TEAL, x * 0.91, 6.95, -1, 0.75);
      addBox(this.scene as unknown as T.Group, 0.055, 0.025, 27, TEAL, x * 0.91, 0.03, -1, 0.62);
    }
    for (const x of [-3.6, 3.6]) {
      addBox(this.scene as unknown as T.Group, 0.035, 5.2, 0.035, TEAL, x, 2.8, -19.75, 0.65);
    }
    for (const z of [-15, -17, -19]) {
      addBox(this.scene as unknown as T.Group, 7.2, 0.035, 0.04, TEAL, 0, 5.6, z, 0.5);
    }
  }

  private addExhibitLight(root: T.Group, color: number, hero: boolean) {
    const spot = new T.SpotLight(0xf2eee5, hero ? 150 : 85, 13, 0.55, 0.72, 2);
    spot.position.set(0, 6.75, 1.3);
    spot.target.position.set(0, 0.6, 0);
    spot.castShadow = hero;
    if (hero) {
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.bias = -0.0002;
      spot.shadow.normalBias = 0.025;
    }
    root.add(spot, spot.target);
    addRod(root, new T.Vector3(0, 7.35, 1.3), new T.Vector3(0, 6.9, 1.3), DARK_METAL, 0.035);
    addBox(root, 0.28, 0.16, 0.28, DARK_METAL, 0, 6.9, 1.3);
    addBox(root, 0.18, 0.025, 0.18, color, 0, 6.8, 1.3, 0.65);
  }

  private buildExhibits() {
    for (const ex of MUSEUM_EXHIBITS) {
      const color = SUBJECT_COLOR[ex.subject];
      const root = new T.Group();
      root.position.set(ex.pos[0], 0, ex.pos[1]);
      root.lookAt(0, 0, 11);
      const hero = ex.display === "hero";
      if (hero) root.rotation.y = 0.28;
      const radius = ex.radius ?? 1.4;
      const height = hero ? 0.76 : ex.display === "platform" ? 0.46 : 0.62;

      const contact = new T.Mesh(
        new T.PlaneGeometry(radius * 2.65, radius * 2.65),
        new T.MeshBasicMaterial({
          map: getContactShadow(),
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      );
      contact.rotation.x = -Math.PI / 2;
      contact.position.y = 0.006;
      if (hero) contact.scale.y = 0.5;
      root.add(contact);

      const pedestal = new T.Mesh(
        new T.CylinderGeometry(radius, radius * 0.97, height, 64),
        matTex(getTex().stone, hero ? 0x8b9699 : 0x758185, 0.42, 0.55),
      );
      pedestal.position.y = height / 2;
      pedestal.receiveShadow = true;
      if (hero) pedestal.scale.z = 0.43;
      root.add(pedestal);

      const cap = new T.Mesh(
        new T.CylinderGeometry(radius * 0.99, radius, 0.065, 64),
        matStd(hero ? 0x495255 : 0x374144, 0, 0, 0.42, 0.7),
      );
      cap.position.y = height + 0.015;
      cap.receiveShadow = true;
      if (hero) cap.scale.z = 0.43;
      root.add(cap);

      const trimMaterial = matStd(color, color, 0.62, 0.4, 0.55);
      const trim = new T.Mesh(new T.TorusGeometry(radius * 0.985, hero ? 0.032 : 0.024, 8, 96), trimMaterial);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = height * 0.83;
      if (hero) trim.scale.y = 0.43;
      root.add(trim);
      this.trims.set(ex, trimMaterial);

      const stage = new T.Group();
      stage.position.y = height + 0.05;
      stage.scale.setScalar(ex.scale ?? 1);
      root.add(stage);
      const tick = ex.build(stage, color);
      if (tick) this.ticks.push(tick);
      stage.traverse((object) => {
        const mesh = object as T.Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const transparent = materials.some((material) => material.transparent);
        mesh.castShadow = !transparent && !mesh.userData.noShadow;
        mesh.receiveShadow = !transparent;
      });

      if (hero || (ex.radius ?? 0) >= 1.8) this.addExhibitLight(root, color, hero);
      this.scene.add(root);
      this.pickables.push({ mesh: pedestal, exhibit: ex }, { mesh: cap, exhibit: ex });
      const pick = new T.Mesh(
        new T.CylinderGeometry(radius, radius, hero ? 3.2 : 3.8, 24),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      pick.position.y = hero ? 1.8 : 2.0;
      if (hero) pick.scale.z = 0.43;
      root.add(pick);
      this.pickables.push({ mesh: pick, exhibit: ex });
    }
  }

  private updateSelection() {
    for (const [exhibit, material] of this.trims) {
      material.emissiveIntensity = exhibit === this.selected ? 1.05 : 0.42;
    }
  }

  private resize(container: HTMLElement) {
    if (this.disposed) return;
    const width = Math.max(200, container.clientWidth || 960);
    const height = Math.max(200, container.clientHeight || 600);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
  }

  private clearCameraTarget() {
    this.targetPos = null;
    this.targetYaw = null;
    this.targetPitch = null;
  }

  private moveTo(position: T.Vector3, lookAt: T.Vector3) {
    this.targetPos = position.clone();
    this.targetYaw = Math.atan2(position.x - lookAt.x, position.z - lookAt.z);
    this.targetPitch = -Math.atan2(position.y - lookAt.y, Math.hypot(position.x - lookAt.x, position.z - lookAt.z));
  }

  private endPointerDrag() {
    const dom = this.renderer.domElement;
    if (this.dragPointerId !== null && dom.hasPointerCapture?.(this.dragPointerId)) {
      dom.releasePointerCapture(this.dragPointerId);
    }
    this.dragging = false;
    this.dragPointerId = null;
    this.dragMoved = 0;
    dom.style.cursor = "grab";
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.disposed || event.defaultPrevented) return;
    const target = event.target instanceof Element ? event.target : null;
    const editing = target?.closest("input, textarea, select, [contenteditable='true']");
    const dialogOpen = document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden])');
    if (editing || dialogOpen) {
      this.keys.clear();
      return;
    }
    const key = event.key.toLowerCase();
    if (!["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) return;
    event.preventDefault();
    this.clearCameraTarget();
    this.keys.add(key);
  };

  private onKeyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase());
  private onWindowBlur = () => {
    this.keys.clear();
    this.endPointerDrag();
  };
  private onVisibilityChange = () => {
    if (document.hidden) this.onWindowBlur();
  };
  private onMotionChange = () => {
    this.lastSec = 0;
  };

  private onPointerDown = (event: PointerEvent) => {
    if (this.disposed || this.dragging || (event.pointerType === "mouse" && event.button !== 0)) return;
    this.clearCameraTarget();
    this.dragging = true;
    this.dragPointerId = event.pointerId;
    this.dragMoved = 0;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.renderer.domElement.setPointerCapture?.(event.pointerId);
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private onPointerMove = (event: PointerEvent) => {
    if (!this.dragging || event.pointerId !== this.dragPointerId) return;
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.yaw = Math.atan2(Math.sin(this.yaw - dx * 0.0045), Math.cos(this.yaw - dx * 0.0045));
    this.pitch = Math.max(-0.65, Math.min(0.45, this.pitch - dy * 0.0035));
  };

  private onPointerUp = (event: PointerEvent) => {
    if (!this.dragging || event.pointerId !== this.dragPointerId) return;
    const dom = this.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    const shouldPick = this.dragMoved < 6 && inside;
    this.endPointerDrag();
    if (!shouldPick) return;
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickables.map((item) => item.mesh), false)[0];
    const found = hit && this.pickables.find((item) => item.mesh === hit.object);
    if (found) this.focusExhibit(found.exhibit);
  };

  private onPointerCancel = (event: PointerEvent) => {
    if (this.dragging && event.pointerId === this.dragPointerId) this.endPointerDrag();
  };

  private onWheel = (event: WheelEvent) => {
    if (this.disposed) return;
    event.preventDefault();
    this.clearCameraTarget();
    const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.pos.addScaledVector(forward, -event.deltaY * 0.008);
    this.clampPos();
  };

  private bindEvents(dom: HTMLCanvasElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerCancel);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    dom.addEventListener("pointerdown", this.onPointerDown);
    dom.addEventListener("wheel", this.onWheel, { passive: false });
  }

  private clampPos() {
    const radius = Math.hypot(this.pos.x, this.pos.z);
    if (radius > 13.8) {
      this.pos.x *= 13.8 / radius;
      this.pos.z *= 13.8 / radius;
    }
    this.pos.y = Math.max(1.9, Math.min(4.2, this.pos.y));
  }

  teleportZone(zone: MuseumZone) {
    if (this.disposed) return;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.onSelect?.(null);
    if (zone === "center") {
      this.moveTo(new T.Vector3(0, 2.9, 10.6), new T.Vector3(0, 1.45, -1.5));
    } else if (zone === "chemistry") {
      this.moveTo(new T.Vector3(7.5, 3.0, 7), new T.Vector3(6.8, 1.0, -2));
    } else if (zone === "physics") {
      this.moveTo(new T.Vector3(-7, 3.0, 7), new T.Vector3(-5, 1.0, -1));
    } else if (zone === "it") {
      this.moveTo(new T.Vector3(-1.5, 3.0, 7), new T.Vector3(-6.2, 1.0, 0.4));
    } else if (zone === "tech") {
      this.moveTo(new T.Vector3(0, 3.0, 5), new T.Vector3(-5.3, 1.0, -4.4));
    } else {
      this.moveTo(new T.Vector3(4.0, 3.1, 1.3), new T.Vector3(5.2, 1.55, -4.7));
    }
  }

  resetView() {
    this.teleportZone("center");
    this.selected = MUSEUM_EXHIBITS[0];
    this.updateSelection();
    this.onSelect?.(this.selected);
  }

  zoomBy(direction: 1 | -1) {
    if (this.disposed) return;
    const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const next = this.pos.clone().addScaledVector(forward, direction * 1.5);
    const radius = Math.hypot(next.x, next.z);
    if (radius > 13.8) next.multiplyScalar(13.8 / radius);
    this.targetPos = next;
    this.targetYaw = this.yaw;
    this.targetPitch = this.pitch;
  }

  focusByName(name: string) {
    const exhibit = MUSEUM_EXHIBITS.find((item) => item.name === name);
    if (exhibit) this.focusExhibit(exhibit);
  }

  focusExhibit(exhibit: MuseumExhibit) {
    if (this.disposed) return;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    const [x, z] = exhibit.pos;
    const direction = new T.Vector3(-x, 0, 11 - z).normalize();
    const distance = exhibit.display === "hero" ? 7.4 : (exhibit.radius ?? 0) >= 2 ? 5.4 : 4.5;
    const position = new T.Vector3(x + direction.x * distance, exhibit.display === "hero" ? 2.8 : 2.55, z + direction.z * distance);
    this.moveTo(position, new T.Vector3(x, exhibit.name === "geo-graticule" ? 1.75 : 1.1, z));
    this.selected = exhibit;
    this.updateSelection();
    this.onSelect?.(exhibit);
  }

  private step(sec: number) {
    const dt = this.lastSec ? Math.min(0.05, sec - this.lastSec) : 1 / 60;
    this.lastSec = sec;
    const motionSec = this.motionQuery.matches ? 0 : sec;
    this.ticks.forEach((tick) => tick(motionSec));

    const speed = 3.1 * dt;
    const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new T.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    let moved = false;
    if (this.keys.has("w") || this.keys.has("arrowup")) { this.pos.addScaledVector(forward, speed); moved = true; }
    if (this.keys.has("s") || this.keys.has("arrowdown")) { this.pos.addScaledVector(forward, -speed); moved = true; }
    if (this.keys.has("a") || this.keys.has("arrowleft")) { this.pos.addScaledVector(right, -speed); moved = true; }
    if (this.keys.has("d") || this.keys.has("arrowright")) { this.pos.addScaledVector(right, speed); moved = true; }
    if (moved) {
      this.clearCameraTarget();
      this.clampPos();
    } else if (this.targetPos) {
      const ease = this.motionQuery.matches ? 1 : 1 - Math.exp(-7 * dt);
      this.pos.lerp(this.targetPos, ease);
      const yawDelta = this.targetYaw === null ? null : Math.atan2(Math.sin(this.targetYaw - this.yaw), Math.cos(this.targetYaw - this.yaw));
      const pitchDelta = this.targetPitch === null ? null : this.targetPitch - this.pitch;
      if (yawDelta !== null) this.yaw = Math.atan2(Math.sin(this.yaw + yawDelta * ease), Math.cos(this.yaw + yawDelta * ease));
      if (pitchDelta !== null) this.pitch += pitchDelta * ease;
      if (this.pos.distanceTo(this.targetPos) < 0.035 && (yawDelta === null || Math.abs(yawDelta) < 0.008) && (pitchDelta === null || Math.abs(pitchDelta) < 0.008)) this.clearCameraTarget();
    }

    this.camera.position.copy(this.pos);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    dom.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.motionQuery.removeEventListener("change", this.onMotionChange);
    this.keys.clear();
    this.scene.traverse((object) => {
      const drawable = object as T.Mesh & { isPoints?: boolean };
      if (!drawable.isMesh && !drawable.isPoints) return;
      drawable.geometry?.dispose();
      const material = drawable.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    });
    this.envRT?.dispose();
    this.pmrem?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    dom.remove();
    this.ticks.length = 0;
    this.pickables.length = 0;
    this.trims.clear();
    this.onSelect = undefined;
  }
}

export { SUBJECT_LABEL, SUBJECT_CSS };
