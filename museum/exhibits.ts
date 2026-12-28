import { circuitBench } from "../packages/physics/src/circuit-model";
import { evaluateCircuit } from "../packages/physics/src/circuit";
import physicsExamples from "../packages/physics/examples.json";
import { displayStation } from "../examples/station";
import * as T from "three";
import { createEarthMapTexture } from "../packages/geography/src/earth-texture.ts";
import { experiments } from "../packages/chemistry/src/kernels";
import type { Build } from "../packages/chemistry/src/types";
import { machine } from "../packages/it/src/machine";
import { sortingCycle } from "../packages/it/src/sorting";
import { createOpticsMaterials } from "../packages/physics/src/optics-materials";
import {
  SOURCE_FACE_OFFSET,
  SCREEN_FACE_OFFSET,
  buildBench,
  buildLensAssembly,
  buildScreenAssembly,
  buildSourceAssembly,
} from "../packages/physics/src/optics-parts";
import { computeOpticsModel } from "../packages/physics/src/optics-geometry";
import { evaluateOptics } from "../packages/physics/src/optics";
import { mergeStaticMeshes } from "./stage-kit";
export type MuseumTick = ((sec: number) => void) & {
  setFocalLength?: (value: number) => void;
  getFocalLength?: () => number;
  getImageDistance?: () => number;
  dispose?: () => void;
};

export interface MuseumExhibit {
  name: string;
  tag: string;
  title: string;
  desc: string;
  subject: "it" | "math" | "physics" | "tech" | "chemistry" | "geography";
  mode: "3d" | "2d";
  pos: [number, number];
  display?: "case" | "platform" | "hero" | "floating";
  scale?: number;
  radius?: number;
  build: (g: T.Group, accent: number) => MuseumTick | void;
}

export const SUBJECT_COLOR = {
  it: 0x2dd4bf,
  math: 0x818cf8,
  physics: 0xf5b84b,
  tech: 0x66d7bf,
  chemistry: 0x5cd6d1,
  geography: 0x65c9d4,
};

export const SUBJECT_LABEL = {
  it: "信息科技",
  math: "数学",
  physics: "物理",
  tech: "通用技术",
  chemistry: "化学",
  geography: "地理",
};

export const SUBJECT_CSS = {
  it: "#2dd4bf",
  math: "#818cf8",
  physics: "#f5b84b",
  tech: "#66d7bf",
  chemistry: "#5cd6d1",
  geography: "#65c9d4",
};

export const DARK_METAL = 0x171d20;
const GRAPHITE = 0x22292c;
const STEEL = 0x8e9ba0;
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
export function getContactShadow() {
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

export function addBox(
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

export function addRod(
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
  material?: T.MeshBasicMaterial,
) {
  const dir = b.clone().sub(a);
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radius, radius, dir.length(), 8),
    material ??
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
  const root = new T.Group();
  root.name = "museum-optics-state";
  g.add(root);
  const rayCore = new T.MeshBasicMaterial({
    color: 0xffbd55,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const rayGlow = new T.MeshBasicMaterial({
    color: 0xffbd55,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const photonMaterial = new T.MeshBasicMaterial({ color: 0xffd48a });
  let photons: Array<{ mesh: T.Mesh; points: T.Vector3[]; phase: number }> = [];
  let focalLength = 12;
  let imageDistance = 20;

  const beamUniforms = { uTime: { value: 0 } };
  const makeVolumetricBeamMat = () =>
    new T.ShaderMaterial({
      uniforms: beamUniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vec3 n = normalize(vNormalView);
          vec3 v = normalize(vViewPos);
          float rim = abs(dot(n, v));
          float core = pow(clamp(rim, 0.0, 1.0), 1.35);
          float pulse = 0.85 + 0.15 * sin(vUv.y * 18.0 - uTime * 3.2);
          float edgeFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          vec3 col = mix(vec3(0.96, 0.72, 0.30), vec3(1.0, 0.96, 0.82), core);
          gl_FragColor = vec4(col, core * pulse * edgeFade * 0.24);
        }
      `,
    });

  const rebuild = (nextFocalLength: number) => {
    root.traverse((object) => {
      const mesh = object as T.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
    root.clear();
    photons = [];
    focalLength = nextFocalLength;
    const options = {
      focalLength,
      objectDistance: 20,
      objectHeight: 4,
      occludedHalf: false,
    };
    const result = evaluateOptics(options);
    imageDistance = result.imageDistance ?? 0;
    const model = computeOpticsModel(
      result,
      options.objectDistance,
      options.objectHeight,
      false,
    );

    const bench = buildBench(mats);
    mergeStaticMeshes(bench, undefined, "optics-bench");
    const lensAssembly = buildLensAssembly(mats);
    mergeStaticMeshes(lensAssembly, undefined, "optics-lens");
    root.add(bench, lensAssembly);
    const source = buildSourceAssembly(mats);
    source.root.position.set(model.objectX - SOURCE_FACE_OFFSET, 0, 0);
    source.head.position.y = 1.6 + model.objectHeightWorld / 2;
    source.lampLight.intensity = 1.35;
    mergeStaticMeshes(source.root, undefined, "optics-source");
    root.add(source.root);

    const screen = buildScreenAssembly(mats);
    screen.root.position.set(model.screenX + SCREEN_FACE_OFFSET, 0, 0);
    screen.root.name = "museum-optics-screen";
    const imageHeight = Math.abs(model.imageHeightWorld ?? 0);
    screen.bar.scale.y = Math.max(0.08, imageHeight);
    screen.bar.position.y = -imageHeight / 2;
    screen.arrow.position.y = -imageHeight;
    screen.arrow.rotation.z = Math.PI;
    screen.blur.visible = false;
    screen.glow.visible = false;
    mergeStaticMeshes(screen.root, undefined, "optics-screen");
    root.add(screen.root);

    model.rays.forEach((ray, index) => {
      if (ray.blocked) return;
      const incoming = new T.Vector3(ray.incoming[0].x, ray.incoming[0].y, 0.035);
      const lens = new T.Vector3(ray.incoming[1].x, ray.incoming[1].y, 0.035);
      const outgoing = new T.Vector3(ray.outgoing[1].x, ray.outgoing[1].y, 0.035);
      addBeam(root, incoming, lens, 0.78, 0.007, rayCore);
      addBeam(root, lens, outgoing, 0.78, 0.007, rayCore);
      addBeam(root, incoming, lens, 0.055, 0.022, rayGlow);
      addBeam(root, lens, outgoing, 0.055, 0.022, rayGlow);
      const dot = new T.Mesh(new T.SphereGeometry(0.022, 10, 8), photonMaterial);
      dot.renderOrder = 6;
      root.add(dot);
      photons.push({ mesh: dot, points: [incoming, lens, outgoing], phase: index * 0.31 });
    });

    // Volumetric light cones aligned to real source -> lens -> image ray endpoints
    const addCone = (start: T.Vector3, rStart: number, end: T.Vector3, rEnd: number) => {
      const dir = end.clone().sub(start);
      const len = dir.length();
      if (len < 0.05) return;
      const geo = new T.CylinderGeometry(rEnd, rStart, len, 24, 1, true);
      const mesh = new T.Mesh(geo, makeVolumetricBeamMat());
      mesh.position.copy(start).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
      mesh.userData.noShadow = true;
      mesh.renderOrder = 5;
      root.add(mesh);
    };
    const srcCenter = new T.Vector3(model.objectX, 1.6 + model.objectHeightWorld / 2, 0.035);
    const lensCenter = new T.Vector3(0, 1.6, 0.035);
    const imgCenter = new T.Vector3(model.screenX, 1.6 + (model.imageHeightWorld ?? 0) / 2, 0.035);
    addCone(srcCenter, 0.06, lensCenter, 0.42);
    addCone(lensCenter, 0.42, imgCenter, model.screenX > 0 ? 0.06 : 0.30);
    root.traverse((object) => {
      const mesh = object as T.Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const transparent = materials.some((material) => material.transparent);
      mesh.castShadow = !transparent && !mesh.userData.noShadow;
      mesh.receiveShadow = !transparent;
    });
  };

  const tick: MuseumTick = (sec: number) => {
    beamUniforms.uTime.value = sec;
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
  tick.setFocalLength = (value: number) => {
    if (![10, 12, 15].includes(value) || value === focalLength) return;
    rebuild(value);
  };
  tick.getFocalLength = () => focalLength;
  tick.getImageDistance = () => imageDistance;
  rebuild(focalLength);
  return tick;
}

function buildTruss(g: T.Group) {
  const metal = 0xb7c1bd;
  const joint = 0xf5b84b;
  const truss = new T.Group();
  truss.rotation.z = (-10 * Math.PI) / 180; // Matches edu-tech-structure default tiltDeg: 10
  g.add(truss);
  for (const z of [-0.38, 0.38]) {
    addRod(truss, new T.Vector3(-2, 0.22, z), new T.Vector3(2, 0.22, z), metal, 0.055);
    addRod(truss, new T.Vector3(-1.75, 1.34, z), new T.Vector3(1.75, 1.34, z), metal, 0.045);
    for (let i = 0; i < 4; i++) {
      const x0 = -2 + i;
      const x1 = x0 + 1;
      const top0 = new T.Vector3(x0 + 0.125, 1.34, z);
      const top1 = new T.Vector3(x1 - 0.125, 1.34, z);
      const bottom0 = new T.Vector3(x0, 0.22, z);
      const bottom1 = new T.Vector3(x1, 0.22, z);
      addRod(truss, bottom0, top0, metal, 0.035);
      addRod(truss, top0, top1, metal, 0.035);
      addRod(truss, top1, bottom1, metal, 0.035);
      addRod(truss, i % 2 === 0 ? bottom0 : top0, i % 2 === 0 ? top1 : bottom1, joint, 0.026);
      addBall(truss, 0.075, joint, bottom0.x, bottom0.y, z, 0.04);
    }
  }
  for (const x of [-1.75, 0, 1.75]) {
    addRod(truss, new T.Vector3(x, 1.34, -0.38), new T.Vector3(x, 1.34, 0.38), STEEL, 0.035);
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
    -radius * cosLat * Math.sin(lon),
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
  const earthMap = createEarthMapTexture("dark");
  globe.add(
    new T.Mesh(
      new T.SphereGeometry(1.05, 48, 32),
      new T.MeshStandardMaterial({
        color: earthMap ? 0xffffff : 0x123c48,
        map: earthMap,
        roughness: 0.66,
        metalness: 0.12,
        emissive: 0x071d22,
        emissiveIntensity: earthMap ? 0.08 : 0.2,
        envMapIntensity: 0.34,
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
  globe.rotation.y = Math.PI * 0.92;
  return (sec: number) => {
    globe.rotation.y = Math.PI * 0.92 + sec * 0.08;
  };
}

type ChemName = keyof typeof experiments;
const CHEM_SCENES: Record<ChemName, () => Promise<{ build: Build }>> = {
  "chem-molecule-diffusion": () => import("../packages/chemistry/src/c01-scene"),
  "chem-water-electrolysis": () => import("../packages/chemistry/src/c02-scene"),
  "chem-combustion-conditions": () => import("../packages/chemistry/src/c03-scene"),
  "chem-mass-conservation": () => import("../packages/chemistry/src/c04-scene"),
  "chem-gas-preparation": () => import("../packages/chemistry/src/c05-scene"),
  "chem-metal-activity": () => import("../packages/chemistry/src/c06-scene"),
  "chem-neutralization-indicator": () => import("../packages/chemistry/src/c07-scene"),
  "chem-filtration": () => import("../packages/chemistry/src/c08-scene"),
};
const CHEM_ORDER = Object.keys(experiments) as ChemName[];
export const FEATURE_CHEM: ChemName = "chem-filtration";
const CHEM_BACK_POSITIONS: Array<[number, number]> = [
  [10.8, -10.8],
  [14.2, -10.8],
  [17.4, -9.2],
  [10.8, -6.6],
  [14.6, -6.2],
  [17.6, -4.6],
  [15.4, -1.6],
];

function batchMuseumMachine(root: T.Group) {
  const merge = (name: string, movingGroups: string[] = []) => {
    const group = root.getObjectByName(name);
    if (!group) return;
    const preserved = new Set<T.Object3D>();
    for (const movingName of movingGroups) {
      group.getObjectByName(movingName)?.traverse((object) => preserved.add(object));
    }
    mergeStaticMeshes(group, preserved, `sorter-${name}`);
  };

  merge("robot-cell", ["robot-arm"]);
  merge("robot-arm", ["upper-link"]);
  merge("upper-link", ["elbow-pivot"]);
  merge("elbow-pivot", ["forearm-link"]);
  merge("forearm-link", ["wrist-pivot"]);
  merge("wrist-pivot", ["robot-gripper"]);
  merge("robot-gripper", ["gripper-jaw-left", "gripper-jaw-right"]);
  merge("gripper-jaw-left");
  merge("gripper-jaw-right");
  merge("conveyor-frame");
  root.getObjectByName("end-rollers")?.children.forEach((roller, index) => {
    mergeStaticMeshes(roller, undefined, `sorter-roller-${index}`);
  });
  merge("conveyor-belt");
  merge("parcel");
  merge("output-bin");
  merge("inspection-sensor");
}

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
    pos: featured ? [11.6, 1.4] : CHEM_BACK_POSITIONS[index],
    display: "platform",
    scale: featured ? 0.47 : 0.3,
    radius: featured ? 2.15 : 1.45,
    build: (g) => {
      let paint: ReturnType<Build> | null = null;
      let started=false;
      let disposed=false;
      const tick:MuseumTick=(sec)=>{
        if(!started){
          started=true;
          void CHEM_SCENES[name]().then(module=>{
            if(disposed)return;
            paint=module.build(g,()=>{});
            // A small museum preview does not need to refract the whole room.
            // The full lab retains its optical materials.
            g.traverse(obj=>{
              if(!(obj instanceof T.Mesh))return;
              for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]){
                if(!(mat instanceof T.MeshPhysicalMaterial)||!mat.transmission)continue;
                mat.opacity=Math.max(.15,mat.opacity*(1-mat.transmission));
                mat.transparent=true;
                mat.depthWrite=false;
                mat.transmission=0;
              }
            });
          }).catch(()=>{started=false;});
        }
        if (!paint) return;
        const t = (sec % 9) / 9;
        paint(params, t, experiment.evaluate(params, t).values);
      };
      tick.dispose=()=>{disposed=true;paint=null;};
      return tick;
    },
  };
}

export const MUSEUM_EXHIBITS: MuseumExhibit[] = [
  {
    name: "spacecraft",
    tag: "edu-spacecraft",
    title: "飞船与空间站",
    desc: "观察空间站和停靠在节点舱上的星舟一号。",
    subject: "tech",
    mode: "3d",
    pos: [1.2, 3.0],
    display: "floating",
    build: (stage) => {
      const ship = displayStation();
      ship.name = "floating-spacecraft";
      ship.position.y = 2.95;
      ship.scale.setScalar(0.44);
      ship.rotation.set(0.34, 0, 0, "ZYX");
      ship.userData.noShadow = true;
      stage.add(ship);
    },
  },
  {
    name: "phy-optics",
    tag: "edu-phy-optics",
    title: "光与成像",
    desc: "物理 · 几何光学",
    subject: "physics",
    mode: "3d",
    pos: [11.9, 8.6],
    display: "hero",
    scale: 0.62,
    radius: 2.75,
    build: buildMuseumOptics,
  },
  {
    name: "sorter",
    tag: "edu-sorter",
    title: "智能分拣 3D 站",
    desc: "原生 Three.js 分拣传送带与机械臂实时联动。",
    subject: "it",
    mode: "3d",
    pos: [-9.8, 2.2],
    display: "case",
    scale: 1.28,
    radius: 2.65,
    build: (g) => {
      const model = machine(g as unknown as T.Scene);
      batchMuseumMachine(g);
      const floor = g.getObjectByName("studio-floor");
      if (floor) floor.visible = false;
      const material = { color: "#314956", roughness: 0.43, metalness: 0.12 };
      const tick: MuseumTick = (sec) => {
        const t = sec % 8;
        model.draw(sortingCycle(0.55, 3, t), 0.25, t * 0.55, material);
      };
      tick.dispose = () => model.dispose();
      return tick;
    },
  },
  {
    name: "tech-structure",
    tag: "edu-tech-structure",
    title: "结构受力与稳定性",
    desc: "三角形桁架与连接节点的稳定性展示。",
    subject: "tech",
    mode: "3d",
    pos: [-8.6, -5.8],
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
    pos: [8.6, -7.2],
    display: "case",
    scale: 1.08,
    radius: 1.85,
    build: buildGlobe,
  },
  {
    name: "phy-circuit",
    tag: "edu-phy-circuit",
    title: "闭合电路与最大功率",
    desc: "观察从电源正极经外电阻回到负极的电流方向。",
    subject: "physics",
    mode: "3d",
    pos: [-15.2, -2.4],
    display: "case",
    scale: 1.55,
    radius: 1.35,
    build: (g) => {
      const group=new T.Group();
      group.scale.setScalar(.198);
      group.position.y=.045;
      g.add(group);
      const {emf,internalR,r1,r2}=physicsExamples["edu-phy-circuit"].data;
      const bench=circuitBench(group,"closed",true);
      bench.update(evaluateCircuit({topology:"closed",emf,internalR,r1,r2}),r1,r2);
      return bench.tick;
    },
  },
  {
    name: "phy-kinematics",
    tag: "edu-phy-kinematics",
    title: "运动学三图联动",
    desc: "轨道小车往返行驶。",
    subject: "physics",
    mode: "3d",
    pos: [-15.2, -8.2],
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
        const t = sec % 8;
        // Exact v0=8, a=-2 kinematics: rises to t=4, reverses back to origin at t=8
        car.position.x = ((8 * t - t * t) / 16) * 1.04 - 0.52;
      };
    },
  },
  ...CHEM_ORDER.map((name, index) => chemExhibit(name, FEATURE_CHEM === name ? -1 : index > CHEM_ORDER.indexOf(FEATURE_CHEM) ? index - 1 : index)),
];

export interface SmartboardChannel {
  id: string;
  tag: string;
  title: string;
  subject: string;
  accent: string;
  desc: string;
}

export const SMARTBOARD_CHANNELS: readonly SmartboardChannel[] = [
  {
    id: "signal",
    tag: "edu-signal",
    title: "信号数字化",
    subject: "信息科技",
    accent: "#2dd4bf",
    desc: "正弦波采样点、量化阶梯与混叠重建实时联动",
  },
  {
    id: "math-function",
    tag: "edu-math-function",
    title: "函数变换与切线极值",
    subject: "数学",
    accent: "#818cf8",
    desc: "移动切点 x₀ 实时追踪导数斜率与驻点极值",
  },
  {
    id: "sort-search",
    tag: "edu-sort-search",
    title: "排序与查找步进器",
    subject: "信息科技",
    accent: "#38bdf8",
    desc: "高度柱比较、交换脉冲与二分查找区间收缩",
  },
  {
    id: "math-simpson",
    tag: "edu-math-simpson",
    title: "辛普森悖论",
    subject: "数学",
    accent: "#f59e0b",
    desc: "轻症与重症两组均胜出，合并后方向反转反例",
  },
  {
    id: "sci-heat",
    tag: "edu-sci-heat",
    title: "热传递与热平衡",
    subject: "科学",
    accent: "#fb7185",
    desc: "铜/铝/木同热水升温曲线对比与最终同温平衡",
  },
  {
    id: "geo-climate",
    tag: "edu-geo-climate",
    title: "气温曲线与降水柱状图",
    subject: "地理",
    accent: "#4ade80",
    desc: "以温定带、以水定型，辨识南北半球气候反例",
  },
];
