import { circuitBench } from "./packages/physics/src/circuit-model";
import { evaluateCircuit } from "./packages/physics/src/circuit";
import physicsExamples from "./packages/physics/examples.json";
import { displayStation } from "./examples/station";
import * as T from "three";
import { createEarthMapTexture } from "./packages/geography/src/earth-texture.ts";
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
import {
  buildTheaterArchitecture,
  createTheaterStage,
  mergeStaticMeshes,
} from "./museum-stage";
import type { TheaterStage, TheaterStageKind } from "./museum-stage";
import { ScienceAvatar } from "./museum-avatar";
import { MuseumSpatialAudio } from "./museum-audio";

type MuseumTick = ((sec: number) => void) & {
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

export interface MuseumNearbyTarget {
  name: string;
  title: string;
  isSmartboard?: boolean;
}

export interface MuseumCallbacks {
  onSelect?: (exhibit: MuseumExhibit | null) => void;
  onTourChange?: (playing: boolean) => void;
  onScreenChange?: (channel: SmartboardChannel, focused: boolean) => void;
  onNearbyChange?: (nearby: MuseumNearbyTarget | null) => void;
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
  private ticks: Array<{ exhibit: MuseumExhibit; tick: MuseumTick; sec: number; activity: number }> = [];
  private stages = new Map<MuseumExhibit, TheaterStage>();
  private exhibitRoots = new Map<MuseumExhibit, T.Group>();
  private exhibitLights = new Map<MuseumExhibit, T.SpotLight>();
  private disposers: Array<() => void> = [];
  private keys = new Set<string>();
  private viewMode: "curated" | "roam" = "curated";
  private yaw = 0;
  private pitch = -0.06;
  private pos = new T.Vector3(1.2, 4.6, 19.6);
  private lookAt = new T.Vector3(1.2, 3.22, -3.5);
  private targetPos: T.Vector3 | null = null;
  private targetYaw: number | null = null;
  private targetPitch: number | null = null;
  private orbitCenter = new T.Spherical();
  private dragging = false;
  private dragPointerId: number | null = null;
  private dragMoved = 0;
  private lastX = 0;
  private lastY = 0;
  private lastSec = 0;
  private rafId = 0;
  private covered=false;
  private frameFence: WebGLSync | null = null;
  private pixelLimit=2;
  private slowFrames=0;
  setCovered(covered:boolean) {
    this.covered=covered;
    if(covered)this.keys.clear();
  }
  private disposed = false;
  private pmrem?: T.PMREMGenerator;
  private envRT?: T.WebGLRenderTarget;
  private onSelect?: (exhibit: MuseumExhibit | null) => void;
  private onTourChange?: (playing: boolean) => void;
  private onScreenChange?: (channel: SmartboardChannel, focused: boolean) => void;
  private onNearbyChange?: (nearby: MuseumNearbyTarget | null) => void;
  private nearbyKey = "";
  private floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private selected: MuseumExhibit | null = null;
  private opticsTick?: MuseumTick;
  private floatingShip: { node: T.Object3D; baseY: number } | null = null;
  private bobPhase = 0;
  private tourPlaying = false;
  private tourElapsed = 0;
  private motionPlaying = true;
  private motionRate = 1;
  private motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  private screenMesh?: T.Mesh;
  private screenCanvas?: HTMLCanvasElement;
  private screenCtx?: CanvasRenderingContext2D;
  private screenTex?: T.CanvasTexture;
  private screenChannelIndex = 0;
  private screenAutoCycle = true;
  private screenCycleElapsed = 0;
  private screenLastDraw = -1;
  private screenFocused = false;
  private avatar: ScienceAvatar;
  private audio = new MuseumSpatialAudio();
  private roamDistance = 3.6;
  private archTick?: (sec: number) => void;

  constructor(container: HTMLElement, cb: MuseumCallbacks = {}) {
    this.onSelect = cb.onSelect;
    this.onTourChange = cb.onTourChange;
    this.onScreenChange = cb.onScreenChange;
    this.onNearbyChange = cb.onNearbyChange;
    const width = Math.max(300, container.clientWidth || 960);
    const height = Math.max(300, container.clientHeight || 600);
    const compact = Math.min(width, height) <= 520;
    this.pixelLimit = compact ? 1.25 : 2;
    this.scene.background = new T.Color(0x161f24);
    this.scene.fog = new T.FogExp2(0x161f24, 0.011);

    this.renderer = new T.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelLimit));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = !compact;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;cursor:grab;touch-action:none;";
    this.renderer.domElement.dataset.museumScene = "dark-tech";
    this.renderer.domElement.dataset.exhibits = String(MUSEUM_EXHIBITS.length);
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.renderer.domElement.dataset.tourPlaying = "false";
    this.renderer.domElement.dataset.motionPlaying = "true";
    this.renderer.domElement.dataset.focalLength = "12";
    this.renderer.domElement.dataset.imageDistance = "20";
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
    this.scene.environmentIntensity = 0.68;

    this.camera = new T.PerspectiveCamera(this.cameraFov(width, height), width / height, 0.1, 120);
    this.buildArchitecture();
    this.buildSmartboard();
    this.buildExhibits();
    this.avatar = new ScienceAvatar();
    this.scene.add(this.avatar.root);
    this.selected = MUSEUM_EXHIBITS[0];
    this.updateSelection();
    this.moveTo(this.pos, this.lookAt);

    this.ro = new ResizeObserver(() => this.resize(container));
    this.ro.observe(container);
    this.bindEvents(this.renderer.domElement);
    this.motionQuery.addEventListener("change", this.onMotionChange);

    // Keep input responsive on projection PCs. Never queue another costly museum
    // frame while the GPU is still drawing the last one.
    const gl=this.renderer.getContext() as WebGL2RenderingContext;
    this.renderer.transmissionResolutionScale=.5;
    let previous=0;
    const loop = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      if(this.covered || document.hidden){ previous=0;return; }
      if(this.frameFence){
        if(gl.clientWaitSync(this.frameFence,0,0)===gl.TIMEOUT_EXPIRED)return;
        gl.deleteSync(this.frameFence);
        this.frameFence=null;
      }
      const now=performance.now();
      if(previous && now-previous>120 && this.pixelLimit>.65){
        if(++this.slowFrames>=3){
          this.pixelLimit=Math.max(.65,Math.min(window.devicePixelRatio||1,this.pixelLimit)*.7);
          this.renderer.setPixelRatio(this.pixelLimit);
          this.slowFrames=0;
        }
      }else this.slowFrames=0;
      previous=now;
      this.step(now*.001);
      this.renderer.render(this.scene, this.camera);
      this.frameFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      gl.flush();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private buildArchitecture() {
    this.archTick = buildTheaterArchitecture(this.scene);
  }

  private buildSmartboard() {
    const group = new T.Group();
    group.name = "classroom-smartboard";
    group.position.set(0.4, 4.18, -14.34);

    // Sleek dark anodized aluminum bezel
    const bezelMat = new T.MeshStandardMaterial({
      color: 0x161d22,
      roughness: 0.32,
      metalness: 0.78,
    });
    const trimMat = new T.MeshStandardMaterial({
      color: 0x7c8d94,
      roughness: 0.28,
      metalness: 0.85,
    });
    const bezel = new T.Mesh(new T.BoxGeometry(9.64, 5.04, 0.14), bezelMat);
    bezel.position.z = -0.05;
    group.add(bezel);

    // Bottom pen & eraser ledge
    const tray = new T.Mesh(new T.BoxGeometry(9.64, 0.1, 0.24), trimMat);
    tray.position.set(0, -2.54, 0.06);
    group.add(tray);
    for (const [sx, col] of [[-1.6, 0x2dd4bf], [-1.15, 0xf59e0b]] as const) {
      const pen = new T.Mesh(
        new T.CylinderGeometry(0.028, 0.028, 0.32, 10),
        new T.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.4 }),
      );
      pen.rotation.z = Math.PI / 2;
      pen.position.set(sx, -2.47, 0.12);
      group.add(pen);
    }
    // Top classroom camera bar
    const camBar = new T.Mesh(new T.BoxGeometry(0.9, 0.12, 0.16), bezelMat);
    camBar.position.set(0, 2.58, 0.04);
    group.add(camBar);

    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 540;
    const ctx = canvas.getContext("2d")!;
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;

    const screenMat = new T.MeshBasicMaterial({ map: tex });
    const screen = new T.Mesh(new T.PlaneGeometry(9.36, 4.78), screenMat);
    screen.position.z = 0.03;
    screen.name = "smartboard-screen";
    group.add(screen);

    this.scene.add(group);
    this.screenMesh = screen;
    this.screenCanvas = canvas;
    this.screenCtx = ctx;
    this.screenTex = tex;
    this.drawSmartboard(0);
  }

  private drawSmartboard(sec: number) {
    const c = this.screenCtx;
    const cv = this.screenCanvas;
    if (!c || !cv || !this.screenTex) return;
    const W = cv.width;
    const H = cv.height;
    const ch = SMARTBOARD_CHANNELS[this.screenChannelIndex] ?? SMARTBOARD_CHANNELS[0];

    // Deep crisp classroom smartboard background
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0b1419");
    bg.addColorStop(1, "#0f1c22");
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    // Subtle coordinate grid
    c.strokeStyle = "rgba(180, 215, 220, 0.06)";
    c.lineWidth = 1;
    for (let x = 48; x < W; x += 48) {
      c.beginPath();
      c.moveTo(x, 78);
      c.lineTo(x, H - 54);
      c.stroke();
    }
    for (let y = 96; y < H - 54; y += 48) {
      c.beginPath();
      c.moveTo(36, y);
      c.lineTo(W - 36, y);
      c.stroke();
    }

    // Header bar
    c.fillStyle = "rgba(255,255,255,0.04)";
    c.fillRect(0, 0, W, 68);
    c.fillStyle = ch.accent;
    c.fillRect(0, 66, W, 2);

    // Subject pill
    c.fillStyle = ch.accent;
    c.globalAlpha = 0.18;
    c.fillRect(28, 18, 96, 32);
    c.globalAlpha = 1;
    c.fillStyle = ch.accent;
    c.font = "700 17px system-ui, sans-serif";
    c.fillText(ch.subject, 44, 40);

    // Component title & tag
    c.fillStyle = "#f2f7f6";
    c.font = "700 24px system-ui, sans-serif";
    c.fillText(ch.title, 142, 42);
    c.fillStyle = "rgba(200,224,228,0.65)";
    c.font = "600 16px Consolas, monospace";
    c.fillText(`<${ch.tag}>`, 450, 41);
    c.fillStyle = ch.accent;
    c.font = "600 15px Consolas, monospace";
    c.fillText("EduKit 2D 智慧大屏 · LIVE", W - 248, 41);

    // Main live 2D visualization area
    const px = 48;
    const py = 96;
    const pw = W - 96;
    const ph = H - 170;

    if (ch.id === "signal") {
      // Live sine wave + quantization staircase + sample dots
      const midY = py + ph * 0.52;
      const amp = ph * 0.36;
      const samples = 16;
      c.strokeStyle = "rgba(148, 163, 184, 0.25)";
      c.beginPath();
      c.moveTo(px, midY);
      c.lineTo(px + pw, midY);
      c.stroke();

      // Continuous wave
      c.strokeStyle = "#38bdf8";
      c.lineWidth = 3.5;
      c.beginPath();
      for (let i = 0; i <= 160; i++) {
        const u = i / 160;
        const x = px + u * pw;
        const y = midY - Math.sin(u * Math.PI * 4 + sec * 1.4) * amp;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Quantized staircase + sample points
      c.strokeStyle = "#f59e0b";
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < samples; i++) {
        const u = i / samples;
        const nextU = (i + 1) / samples;
        const val = Math.sin(u * Math.PI * 4 + sec * 1.4);
        const q = Math.round(val * 3.5) / 3.5;
        const x0 = px + u * pw;
        const x1 = px + nextU * pw;
        const yq = midY - q * amp;
        if (i === 0) c.moveTo(x0, yq);
        else c.lineTo(x0, yq);
        c.lineTo(x1, yq);
      }
      c.stroke();

      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const x = px + u * pw;
        const y = midY - Math.sin(u * Math.PI * 4 + sec * 1.4) * amp;
        c.fillStyle = "#2dd4bf";
        c.beginPath();
        c.arc(x, y, 6, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#9fd8d2";
      c.font = "600 18px Consolas, monospace";
      c.fillText("采样率 16 Hz · 3-bit 量化 · 实时码字: 101 110 111 100 010", px, py + ph + 16);
    } else if (ch.id === "math-function") {
      // Parabola + moving tangent line
      const cx = px + pw * 0.5;
      const cy = py + ph * 0.72;
      c.strokeStyle = "rgba(180,210,220,0.3)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(px, cy);
      c.lineTo(px + pw, cy);
      c.moveTo(cx, py);
      c.lineTo(cx, py + ph);
      c.stroke();

      const toX = (v: number) => cx + v * 95;
      const toY = (v: number) => cy - v * 42;
      c.strokeStyle = "#818cf8";
      c.lineWidth = 4;
      c.beginPath();
      for (let i = -40; i <= 40; i++) {
        const xv = i * 0.1;
        const yv = 0.55 * xv * xv - 0.6;
        if (i === -40) c.moveTo(toX(xv), toY(yv));
        else c.lineTo(toX(xv), toY(yv));
      }
      c.stroke();

      const x0 = Math.sin(sec * 0.85) * 2.2;
      const y0 = 0.55 * x0 * x0 - 0.6;
      const slope = 1.1 * x0;
      c.strokeStyle = "#f59e0b";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(toX(x0 - 1.6), toY(y0 - slope * 1.6));
      c.lineTo(toX(x0 + 1.6), toY(y0 + slope * 1.6));
      c.stroke();

      c.fillStyle = "#f59e0b";
      c.beginPath();
      c.arc(toX(x0), toY(y0), 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#c7d2fe";
      c.font = "600 18px Consolas, monospace";
      c.fillText(`f(x) = 0.55x² - 0.6   |   x₀ = ${x0.toFixed(2)}   f'(x₀) = ${slope.toFixed(2)}`, px, py + ph + 16);
    } else if (ch.id === "sort-search") {
      // Animated sorting height bars
      const vals = [38, 72, 26, 88, 54, 66, 18, 94, 46, 78, 32, 62];
      const active = Math.floor(sec * 2.2) % (vals.length - 1);
      const barW = (pw - 24) / vals.length;
      vals.forEach((v, i) => {
        const h = (v / 100) * (ph - 30);
        const x = px + 12 + i * barW;
        const y = py + ph - h - 10;
        const isHi = i === active || i === active + 1;
        c.fillStyle = isHi ? "#f59e0b" : "#38bdf8";
        c.globalAlpha = isHi ? 1 : 0.72;
        c.fillRect(x + 6, y, barW - 14, h);
        c.globalAlpha = 1;
        c.fillStyle = "#e2f1f8";
        c.font = "600 15px Consolas, monospace";
        c.fillText(String(v), x + 16, y - 8);
      });
      c.fillStyle = "#7dd3fc";
      c.font = "600 18px Consolas, monospace";
      c.fillText(`冒泡排序步进对比 · 当前比较索引 [${active}, ${active + 1}]`, px, py + ph + 16);
    } else if (ch.id === "math-simpson") {
      // Simpson's paradox grouped vs merged bars
      const groups = [
        { label: "轻症组", a: 0.8, b: 0.75 },
        { label: "重症组", a: 0.4, b: 0.3 },
        { label: "合并总计 (反转!)", a: 0.44, b: 0.71 },
      ];
      const pulse = 0.8 + 0.2 * Math.sin(sec * 3);
      groups.forEach((g, idx) => {
        const gx = px + 36 + idx * 305;
        const ha = g.a * (ph - 60);
        const hb = g.b * (ph - 60);
        c.fillStyle = idx === 2 ? `rgba(245, 158, 11, ${pulse})` : "#2dd4bf";
        c.fillRect(gx, py + ph - 30 - ha, 82, ha);
        c.fillStyle = idx === 2 ? "#fb7185" : "#64748b";
        c.fillRect(gx + 98, py + ph - 30 - hb, 82, hb);
        c.fillStyle = "#f1f5f9";
        c.font = "700 17px system-ui, sans-serif";
        c.fillText(g.label, gx + 14, py + ph - 4);
        c.font = "700 16px Consolas, monospace";
        c.fillText(`${Math.round(g.a * 100)}%`, gx + 18, py + ph - 38 - ha);
        c.fillText(`${Math.round(g.b * 100)}%`, gx + 116, py + ph - 38 - hb);
      });
      c.fillStyle = "#fde68a";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("分组均是方案 A 胜出，但样本权重差异导致合并后方案 B 反超", px, py + ph + 20);
    } else if (ch.id === "sci-heat") {
      // 3 exponential heating curves converging to 80°C
      const mats = [
        { name: "铜块 (升温最快)", k: 0.22, col: "#fb7185" },
        { name: "铝块 (次之)", k: 0.13, col: "#38bdf8" },
        { name: "木块 (最慢)", k: 0.055, col: "#fbbf24" },
      ];
      const prog = ((sec * 0.18) % 1) * 0.85 + 0.15;
      c.strokeStyle = "rgba(255,255,255,0.28)";
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(px, py + 36);
      c.lineTo(px + pw, py + 36);
      c.stroke();
      c.setLineDash([]);
      mats.forEach((m, idx) => {
        c.strokeStyle = m.col;
        c.lineWidth = 4;
        c.beginPath();
        for (let i = 0; i <= 80; i++) {
          const u = (i / 80) * prog;
          const t = u * 30;
          const temp = 20 + 60 * (1 - Math.exp(-m.k * t));
          const x = px + u * pw;
          const y = py + ph - 20 - ((temp - 20) / 60) * (ph - 56);
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = m.col;
        c.font = "600 16px system-ui, sans-serif";
        c.fillText(m.name, px + 18 + idx * 210, py + 24);
      });
      c.fillStyle = "#fda4af";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("不同导热材料升温快慢不同，但充分长时间后都趋近同一环境温度 80°C", px, py + ph + 16);
    } else {
      // Climate chart: 12 monthly precipitation bars + red temperature curve
      const rain = [25, 32, 48, 72, 120, 185, 220, 195, 110, 62, 38, 22];
      const temp = [4, 6, 11, 17, 22, 26, 29, 28, 23, 17, 11, 6];
      const step = pw / 12;
      const hiMonth = Math.floor(sec * 1.4) % 12;
      rain.forEach((r, i) => {
        const h = (r / 240) * (ph - 40);
        const x = px + i * step + 14;
        c.fillStyle = i === hiMonth ? "#4ade80" : "rgba(56, 189, 248, 0.55)";
        c.fillRect(x, py + ph - 26 - h, step - 28, h);
        c.fillStyle = "#94a3b8";
        c.font = "600 14px Consolas, monospace";
        c.fillText(`${i + 1}月`, x + 6, py + ph - 4);
      });
      c.strokeStyle = "#fb7185";
      c.lineWidth = 4;
      c.beginPath();
      temp.forEach((t, i) => {
        const x = px + i * step + step * 0.5;
        const y = py + ph - 30 - (t / 34) * (ph - 50);
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      });
      c.stroke();
      c.fillStyle = "#86efac";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText(`当前月: ${hiMonth + 1}月 · 气温 ${temp[hiMonth]}°C · 降水 ${rain[hiMonth]} mm`, px, py + ph + 16);
    }

    // Bottom channel indicator bar
    c.fillStyle = "rgba(255,255,255,0.04)";
    c.fillRect(0, H - 44, W, 44);
    const shortLabels = ["信号数字化", "函数与切线", "排序与查找", "辛普森悖论", "热平衡曲线", "气温降水图"];
    SMARTBOARD_CHANNELS.forEach((item, idx) => {
      const active = idx === this.screenChannelIndex;
      const ix = 28 + idx * 162;
      c.fillStyle = active ? item.accent : "rgba(180,210,215,0.48)";
      c.font = active ? "700 14px system-ui, sans-serif" : "500 14px system-ui, sans-serif";
      c.fillText(`${idx + 1}. ${shortLabels[idx] ?? item.title}`, ix, H - 17);
    });

    this.screenTex.needsUpdate = true;
  }

  setScreenChannel(id: string, focus = false) {
    const idx = SMARTBOARD_CHANNELS.findIndex((c) => c.id === id);
    if (idx < 0) return;
    this.screenChannelIndex = idx;
    this.screenAutoCycle = false;
    this.screenCycleElapsed = 0;
    this.drawSmartboard(this.lastSec);
    if (focus) this.focusSmartboard();
    else this.onScreenChange?.(SMARTBOARD_CHANNELS[idx], this.screenFocused);
  }

  focusSmartboard() {
    if (this.disposed) return;
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.screenFocused = true;
    this.avatar.walkTo(-3.4, -10.2, 0.4, -14.34);
    this.audio.playFocus(0.4, -14.34);
    this.moveTo(new T.Vector3(0.4, 4.1, -2.2), new T.Vector3(0.4, 4.12, -14.34));
    this.onScreenChange?.(SMARTBOARD_CHANNELS[this.screenChannelIndex], true);
  }

  private addExhibitLight(root: T.Group, color: number, hero: boolean, exhibit: MuseumExhibit) {
    const spot = new T.SpotLight(0xf2eee5, hero ? 150 : 85, 13, 0.55, 0.72, 2);
    spot.userData.baseIntensity = spot.intensity;
    this.exhibitLights.set(exhibit, spot);
    spot.position.set(0, 6.75, 1.3);
    spot.target.position.set(0, 0.6, 0);
    spot.castShadow = hero;
    if (hero) {
      spot.shadow.mapSize.set(512, 512);
      spot.shadow.bias = -0.0002;
      spot.shadow.normalBias = 0.025;
    }
    root.add(spot, spot.target);
    addRod(root, new T.Vector3(0, 7.35, 1.3), new T.Vector3(0, 6.9, 1.3), DARK_METAL, 0.035);
    addBox(root, 0.28, 0.16, 0.28, DARK_METAL, 0, 6.9, 1.3);
    addBox(root, 0.18, 0.025, 0.18, color, 0, 6.8, 1.3, 0.65);
  }

  private stageKind(exhibit: MuseumExhibit): TheaterStageKind {
    if (exhibit.name === "phy-optics") return "optics";
    if (exhibit.name === "sorter") return "sorter";
    if (exhibit.name === "tech-structure") return "truss";
    if (exhibit.name === "geo-graticule") return "globe";
    if (exhibit.name === "phy-circuit") return "circuit";
    if (exhibit.name === "phy-kinematics") return "kinematics";
    return "chemistry";
  }

  private buildExhibits() {
    for (const ex of MUSEUM_EXHIBITS) {
      const color = SUBJECT_COLOR[ex.subject];
      const root = new T.Group();
      root.name = `exhibit:${ex.name}`;
      this.exhibitRoots.set(ex, root);
      root.position.set(ex.pos[0], 0, ex.pos[1]);
      if (ex.display === "floating") {
        // Pick the actual silhouette so the board remains clickable through the gaps.
        ex.build(root, color);
        root.traverse((mesh) => {
          if (mesh instanceof T.Mesh) this.pickables.push({ mesh, exhibit: ex });
        });
        const ship = root.getObjectByName("floating-spacecraft");
        if (ship) this.floatingShip = { node: ship, baseY: ship.position.y };
        this.scene.add(root);
        continue;
      }
      root.lookAt(0, 0, 11);
      const hero = ex.display === "hero";
      if (hero) root.rotation.y = 0;
      const radius = ex.radius ?? 1.4;
      const theaterStage = createTheaterStage(this.stageKind(ex), color);
      root.add(theaterStage.root);
      this.stages.set(ex, theaterStage);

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

      const stage = new T.Group();
      stage.position.y = theaterStage.surfaceY + 0.02;
      stage.scale.setScalar(ex.scale ?? 1);
      root.add(stage);
      const tick = ex.build(stage, color);
      if (tick) {
        this.ticks.push({ exhibit: ex, tick, sec: 0, activity: 0.18 });
        if (tick.dispose) this.disposers.push(tick.dispose);
        if (ex.name === "phy-optics") this.opticsTick = tick;
      }
      stage.traverse((object) => {
        const mesh = object as T.Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const transparent = materials.some((material) => material.transparent);
        const isBgChem = ex.subject === "chemistry" && ex.name !== FEATURE_CHEM;
        mesh.castShadow = !isBgChem && !transparent && !mesh.userData.noShadow;
        mesh.receiveShadow = !transparent;
      });

      if (hero || (ex.radius ?? 0) >= 1.8) this.addExhibitLight(root, color, hero, ex);
      this.scene.add(root);
      for (const mesh of theaterStage.pickMeshes) this.pickables.push({ mesh, exhibit: ex });
      const pick = new T.Mesh(
        new T.CylinderGeometry(radius, radius, hero ? 3.2 : 3.8, 24),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      pick.position.y = theaterStage.surfaceY + 1.35;
      if (hero) pick.scale.z = 0.35;
      root.add(pick);
      this.pickables.push({ mesh: pick, exhibit: ex });
    }
  }

  private updateSelection() {
    if (this.selected) this.renderer.domElement.dataset.selectedExhibit = this.selected.name;
    for (const [exhibit, stage] of this.stages) {
      const root = this.exhibitRoots.get(exhibit);
      if (root) {
        root.visible =
          exhibit.subject !== "chemistry" ||
          exhibit.name === FEATURE_CHEM ||
          this.selected?.subject === "chemistry";
      }
      stage.setSelected(exhibit === this.selected);
      const light = this.exhibitLights.get(exhibit);
      if (light) {
        light.intensity = Number(light.userData.baseIntensity) * (exhibit === this.selected ? 1 : 0.38);
      }
    }
  }

  private resize(container: HTMLElement) {
    if (this.disposed) return;
    const width = Math.max(200, container.clientWidth || 960);
    const height = Math.max(200, container.clientHeight || 600);
    this.camera.fov = this.cameraFov(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelLimit));
    this.renderer.setSize(width, height);
  }

  private cameraFov(width: number, height: number) {
    return width <= 720 && height > width ? 64 : 54;
  }

  private clearCameraTarget() {
    this.targetPos = null;
    this.targetYaw = null;
    this.targetPitch = null;
  }

  private syncCameraAngles(position: T.Vector3, lookAt: T.Vector3) {
    this.yaw = Math.atan2(position.x - lookAt.x, position.z - lookAt.z);
    this.pitch = -Math.atan2(
      position.y - lookAt.y,
      Math.hypot(position.x - lookAt.x, position.z - lookAt.z),
    );
  }

  private moveTo(position: T.Vector3, lookAt: T.Vector3) {
    this.lookAt.copy(lookAt);
    this.targetPos = position.clone();
    this.targetYaw = Math.atan2(position.x - lookAt.x, position.z - lookAt.z);
    this.targetPitch = -Math.atan2(
      position.y - lookAt.y,
      Math.hypot(position.x - lookAt.x, position.z - lookAt.z),
    );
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
    this.audio.unlock();
    if (this.disposed || event.defaultPrevented || this.viewMode !== "roam") {
      this.keys.clear();
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    const editing = target?.closest("input, textarea, select, [contenteditable='true']");
    const dialogOpen = document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden])');
    if (editing || dialogOpen) {
      this.keys.clear();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === "e" && this.viewMode === "roam" && this.nearbyKey) {
      event.preventDefault();
      if (this.nearbyKey === "__smartboard__") {
        this.focusSmartboard();
      } else {
        const target = MUSEUM_EXHIBITS.find((ex) => ex.name === this.nearbyKey);
        if (target) this.focusExhibit(target);
      }
      return;
    }
    if (!["w", "a", "s", "d", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) return;
    event.preventDefault();
    this.setTourPlaying(false);
    this.clearCameraTarget();
    this.keys.add(key);
  };

  private onKeyUp = (event: KeyboardEvent) => this.keys.delete(event.key.toLowerCase());
  private onWindowBlur = () => {
    this.keys.clear();
    this.endPointerDrag();
  };
  private onVisibilityChange = () => {
    if (document.hidden) {
      this.onWindowBlur();
      this.setTourPlaying(false);
    }
  };
  private onMotionChange = () => {
    this.lastSec = 0;
  };

  private onPointerDown = (event: PointerEvent) => {
    this.audio.unlock();
    if (this.disposed || this.dragging || (event.pointerType === "mouse" && event.button !== 0)) return;
    this.setTourPlaying(false);
    this.clearCameraTarget();
    this.orbitCenter.setFromVector3(this.pos.clone().sub(this.lookAt));
    this.dragging = true;
    this.dragPointerId = event.pointerId;
    this.dragMoved = 0;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.renderer.domElement.setPointerCapture?.(event.pointerId);
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.disposed) return;
    if (!this.dragging || event.pointerId !== this.dragPointerId) {
      if (event.target === this.renderer.domElement && event.pointerType === "mouse") {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.set(
          ((event.clientX - rect.left) / rect.width) * 2 - 1,
          -((event.clientY - rect.top) / rect.height) * 2 + 1,
        );
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const targets = [
          ...this.pickables.map((item) => item.mesh),
          ...(this.screenMesh ? [this.screenMesh] : []),
          ...this.avatar.pickMeshes,
        ];
        const hit = this.raycaster.intersectObjects(targets, false)[0];
        this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
      }
      return;
    }
    const dx = event.clientX - this.lastX;
    const dy = event.clientY - this.lastY;
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    if (this.viewMode === "curated") {
      const orbit = new T.Spherical().setFromVector3(this.pos.clone().sub(this.lookAt));
      orbit.theta = T.MathUtils.clamp(
        orbit.theta - dx * 0.0032,
        this.orbitCenter.theta - 0.48,
        this.orbitCenter.theta + 0.48,
      );
      orbit.phi = T.MathUtils.clamp(orbit.phi - dy * 0.0024, 0.55, 1.45);
      this.pos.copy(new T.Vector3().setFromSpherical(orbit).add(this.lookAt));
      this.syncCameraAngles(this.pos, this.lookAt);
    } else {
      this.yaw = Math.atan2(Math.sin(this.yaw - dx * 0.0045), Math.cos(this.yaw - dx * 0.0045));
      this.pitch = Math.max(-0.65, Math.min(0.45, this.pitch - dy * 0.0035));
    }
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
    const targets = [
      ...this.pickables.map((item) => item.mesh),
      ...(this.screenMesh ? [this.screenMesh] : []),
      ...this.avatar.pickMeshes,
    ];
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    if (hit && this.avatar.pickMeshes.includes(hit.object)) {
      this.avatar.triggerWave();
      return;
    }
    if (hit && hit.object === this.screenMesh) {
      this.focusSmartboard();
      return;
    }
    const found = hit && this.pickables.find((item) => item.mesh === hit.object);
    if (found) {
      this.focusExhibit(found.exhibit);
      return;
    }
    if (this.viewMode === "roam") {
      const pt = new T.Vector3();
      if (this.raycaster.ray.intersectPlane(this.floorPlane, pt)) {
        this.avatar.walkTo(pt.x, pt.z, pt.x, pt.z);
      }
    }
  };

  private onPointerCancel = (event: PointerEvent) => {
    if (this.dragging && event.pointerId === this.dragPointerId) this.endPointerDrag();
  };

  private onWheel = (event: WheelEvent) => {
    if (this.disposed) return;
    event.preventDefault();
    this.setTourPlaying(false);
    this.clearCameraTarget();
    if (this.viewMode === "curated") {
      const offset = this.pos.clone().sub(this.lookAt);
      const distance = T.MathUtils.clamp(offset.length() * (1 + event.deltaY * 0.001), 2.2, 24);
      this.pos.copy(this.lookAt).add(offset.normalize().multiplyScalar(distance));
      this.syncCameraAngles(this.pos, this.lookAt);
    } else {
      this.roamDistance = T.MathUtils.clamp(this.roamDistance * (1 + event.deltaY * 0.0008), 0.15, 7.5);
    }
  };

  private onWindowUnlockAudio = () => {
    this.audio.unlock();
  };

  private bindEvents(dom: HTMLCanvasElement) {
    window.addEventListener("pointerdown", this.onWindowUnlockAudio, { once: true });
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
    if (radius > 16.2) {
      this.pos.x *= 16.2 / radius;
      this.pos.z *= 16.2 / radius;
    }
    this.pos.y = Math.max(1.9, Math.min(5.4, this.pos.y));
  }

  setViewMode(mode: "curated" | "roam") {
    if (this.disposed || mode === this.viewMode) return;
    this.setTourPlaying(false);
    this.viewMode = mode;
    this.renderer.domElement.dataset.viewMode = mode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    if (mode === "roam") {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      this.yaw = 0.12;
      this.pitch = -0.16;
      this.avatar.triggerWave();
    } else {
      this.avatar.endManual();
      this.avatar.root.visible = true;
      if (this.nearbyKey) {
        this.nearbyKey = "";
        delete this.renderer.domElement.dataset.nearbyExhibit;
        this.onNearbyChange?.(null);
      }
      if (this.selected) this.presentExhibit(this.selected);
    }
  }

  setTourPlaying(playing: boolean) {
    if (this.disposed || playing === this.tourPlaying) return;
    if (playing) this.audio.unlock();
    if (playing && this.viewMode !== "curated") this.setViewMode("curated");
    this.tourPlaying = playing;
    this.tourElapsed = 0;
    this.renderer.domElement.dataset.tourPlaying = String(playing);
    this.onTourChange?.(playing);
    if (playing) {
      this.clearCameraTarget();
      this.avatar.endManual();
      this.avatar.root.visible = false;
    } else if (this.viewMode !== "roam" || this.roamDistance >= 0.85) {
      this.avatar.root.visible = true;
    }
  }

  setMotionPlaying(playing: boolean) {
    if (this.disposed) return;
    this.motionPlaying = playing;
    this.renderer.domElement.dataset.motionPlaying = String(playing);
  }

  setMotionRate(rate: number) {
    if (this.disposed || !Number.isFinite(rate)) return;
    this.motionRate = T.MathUtils.clamp(rate, 0.25, 3);
    this.renderer.domElement.dataset.motionRate = String(this.motionRate);
  }

  setSoundEnabled(enabled: boolean) {
    if (this.disposed) return;
    this.audio.setEnabled(enabled);
    this.renderer.domElement.dataset.soundEnabled = String(enabled);
  }

  setFocalLength(value: number) {
    if (this.disposed || !this.opticsTick) return;
    this.opticsTick.setFocalLength?.(value);
    this.audio.playOpticsClick();
    this.renderer.shadowMap.needsUpdate = true;
    const focalLength = this.opticsTick.getFocalLength?.() ?? 12;
    this.renderer.domElement.dataset.focalLength = String(focalLength);
    this.renderer.domElement.dataset.imageDistance = String(
      this.opticsTick.getImageDistance?.() ?? 20,
    );
  }

  teleportZone(zone: MuseumZone) {
    if (this.disposed) return;
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    if (zone !== "center") {
      const target = MUSEUM_EXHIBITS.find((exhibit) => exhibit.subject === zone);
      if (target) {
        this.presentExhibit(target);
        return;
      }
    }
    this.screenFocused = false;
    this.onSelect?.(this.selected);
    this.moveTo(new T.Vector3(1.2, 4.6, 19.6), new T.Vector3(1.2, 3.22, -3.5));
  }

  resetView() {
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.screenFocused = false;
    this.moveTo(new T.Vector3(1.2, 4.6, 19.6), new T.Vector3(1.2, 3.22, -3.5));
    this.selected = MUSEUM_EXHIBITS[0];
    this.updateSelection();
    this.onSelect?.(this.selected);
  }

  zoomBy(direction: 1 | -1) {
    if (this.disposed) return;
    this.setTourPlaying(false);
    if (this.viewMode === "curated") {
      const offset = this.pos.clone().sub(this.lookAt);
      const factor = direction === 1 ? 0.84 : 1.19;
      const distance = T.MathUtils.clamp(offset.length() * factor, 2.2, 24);
      const next = this.lookAt.clone().add(offset.normalize().multiplyScalar(distance));
      this.moveTo(next, this.lookAt);
    } else {
      const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const next = this.pos.clone().addScaledVector(forward, direction * 1.5);
      const radius = Math.hypot(next.x, next.z);
      if (radius > 16.2) next.multiplyScalar(16.2 / radius);
      this.targetPos = next;
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
    }
  }

  focusByName(name: string) {
    const exhibit = MUSEUM_EXHIBITS.find((item) => item.name === name);
    if (exhibit) this.focusExhibit(exhibit);
  }

  focusExhibit(exhibit: MuseumExhibit) {
    if (this.disposed) return;
    this.setTourPlaying(false);
    this.viewMode = "curated";
    this.renderer.domElement.dataset.viewMode = this.viewMode;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.presentExhibit(exhibit);
  }

  private presentExhibit(exhibit: MuseumExhibit) {
    this.tourElapsed = 0;
    this.screenFocused = false;
    this.audio.playFocus(exhibit.pos[0], exhibit.pos[1]);
    const [x, z] = exhibit.pos;
    const offsets: Record<string, [number, number, number]> = {
      "phy-optics": [-0.4, 2.05, 4.4],
      spacecraft: [0.18, 4.02, 8.4],
      sorter: [2.85, 2.15, 4.45],
      "tech-structure": [2.85, 2.0, 4.25],
      "geo-graticule": [-1.75, 1.85, 3.05],
      "chem-filtration": [-2.45, 1.95, 3.85],
    };
    const offset = offsets[exhibit.name];
    const position = offset
      ? new T.Vector3(x + offset[0], offset[1], z + offset[2])
      : new T.Vector3(x - 1.95, 2.35, z + 3.75);
    this.moveTo(
      position,
      new T.Vector3(x, exhibit.name === "spacecraft" ? 2.95 : exhibit.name === "geo-graticule" ? 1.65 : 1.15, z),
    );
    this.selected = exhibit;
    this.updateSelection();
    this.onSelect?.(exhibit);
  }

  private step(sec: number) {
    const dt = this.lastSec ? Math.min(0.05, sec - this.lastSec) : 1 / 60;
    this.lastSec = sec;
    if (this.floatingShip) {
      const reduced = this.motionQuery.matches;
      if (this.motionPlaying && !reduced) this.bobPhase += dt * 0.95;
      this.floatingShip.node.position.y =
        this.floatingShip.baseY + (reduced ? 0 : Math.sin(this.bobPhase) * 0.12);
    }
    const activityEase = 1 - Math.exp(-3 * dt);
    for (const state of this.ticks) {
      if (this.exhibitRoots.get(state.exhibit)?.visible === false) continue;
      const targetActivity = state.exhibit === this.selected ? 1 : 0.16;
      state.activity += (targetActivity - state.activity) * activityEase;
      if (this.motionPlaying && !this.motionQuery.matches) state.sec += dt * state.activity * this.motionRate;
      state.tick(state.sec);
    }

    if (this.motionPlaying && !this.motionQuery.matches) {
      if (this.screenAutoCycle) {
        this.screenCycleElapsed += dt;
        if (this.screenCycleElapsed >= 8) {
          this.screenCycleElapsed = 0;
          this.screenChannelIndex = (this.screenChannelIndex + 1) % SMARTBOARD_CHANNELS.length;
          this.onScreenChange?.(SMARTBOARD_CHANNELS[this.screenChannelIndex], this.screenFocused);
        }
      }
      if (sec - this.screenLastDraw >= 0.05) {
        this.screenLastDraw = sec;
        this.drawSmartboard(sec * this.motionRate);
      } else {
        this.archTick?.(sec * this.motionRate);
      }
    }

    const speed = (this.keys.has("shift") ? 5.2 : 2.8) * dt;
    const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new T.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (this.viewMode === "roam") {
      let mx = 0;
      let mz = 0;
      if (this.keys.has("w") || this.keys.has("arrowup")) { mx += forward.x * speed; mz += forward.z * speed; }
      if (this.keys.has("s") || this.keys.has("arrowdown")) { mx -= forward.x * speed; mz -= forward.z * speed; }
      if (this.keys.has("a") || this.keys.has("arrowleft")) { mx -= right.x * speed; mz -= right.z * speed; }
      if (this.keys.has("d") || this.keys.has("arrowright")) { mx += right.x * speed; mz += right.z * speed; }
      this.avatar.moveManual(mx, mz, dt);
      this.avatar.update(dt, this.motionPlaying && !this.motionQuery.matches);
      const ap = this.avatar.getPosition();
      const firstPerson = this.roamDistance < 0.85;
      this.avatar.root.visible = !firstPerson;
      const desiredCam = firstPerson
        ? new T.Vector3(ap.x, 1.68, ap.z)
        : new T.Vector3(
            ap.x + Math.sin(this.yaw) * this.roamDistance,
            1.95 - this.pitch * 1.35,
            ap.z + Math.cos(this.yaw) * this.roamDistance,
          );
      desiredCam.x = T.MathUtils.clamp(desiredCam.x, -20.5, 20.5);
      desiredCam.z = T.MathUtils.clamp(desiredCam.z, -13.2, 14.5);
      desiredCam.y = T.MathUtils.clamp(desiredCam.y, 1.45, 5.6);
      const ease = this.motionQuery.matches ? 1 : 1 - Math.exp(-8 * dt);
      this.pos.lerp(desiredCam, ease);

      // Proximity check for nearby exhibit or smartboard (press E to focus)
      let nextNearby: MuseumNearbyTarget | null = null;
      let bestDist = Infinity;
      const boardDist = Math.hypot(ap.x - 0.4, ap.z - -13.0);
      if (boardDist <= 4.6) {
        bestDist = boardDist;
        nextNearby = { name: "__smartboard__", title: "2D 智慧大屏", isSmartboard: true };
      }
      for (const ex of MUSEUM_EXHIBITS) {
        if (this.exhibitRoots.get(ex)?.visible === false) continue;
        const d = Math.hypot(ap.x - ex.pos[0], ap.z - ex.pos[1]);
        if (d <= 3.8 && d < bestDist) {
          bestDist = d;
          nextNearby = { name: ex.name, title: ex.title };
        }
      }
      const nextKey = nextNearby ? nextNearby.name : "";
      if (nextKey !== this.nearbyKey) {
        this.nearbyKey = nextKey;
        if (nextKey) this.renderer.domElement.dataset.nearbyExhibit = nextKey;
        else delete this.renderer.domElement.dataset.nearbyExhibit;
        this.onNearbyChange?.(nextNearby);
      }
    } else if (this.tourPlaying) {
      this.avatar.update(dt * this.motionRate, this.motionPlaying && !this.motionQuery.matches);
      const ap = this.avatar.getPosition();
      const eyePos = new T.Vector3(ap.x, 1.48, ap.z);
      const posEase = this.motionQuery.matches ? 1 : 1 - Math.exp(-4.2 * dt);
      const rotEase = this.motionQuery.matches ? 1 : 1 - Math.exp(-3.0 * dt);
      this.pos.lerp(eyePos, posEase);
      const desiredYaw = this.avatar.getFacing() + Math.PI;
      const yawDelta = Math.atan2(Math.sin(desiredYaw - this.yaw), Math.cos(desiredYaw - this.yaw));
      this.yaw = Math.atan2(Math.sin(this.yaw + yawDelta * rotEase), Math.cos(this.yaw + yawDelta * rotEase));
      this.pitch += (-0.05 - this.pitch) * rotEase;
      if (this.avatar.isPausedAtStop()) {
        const [lx, lz] = this.avatar.getCurrentLookAt();
        const target = MUSEUM_EXHIBITS.find(
          (ex) => this.exhibitRoots.get(ex)?.visible !== false && Math.hypot(ex.pos[0] - lx, ex.pos[1] - lz) < 2.5,
        );
        if (target && target !== this.selected) {
          this.selected = target;
          this.updateSelection();
          this.onSelect?.(target);
          this.audio.playFocus(target.pos[0], target.pos[1]);
          this.avatar.triggerSpeak(3.4);
          this.audio.speakCue(`${target.title}。${target.desc}`);
        }
      }
    } else {
      this.avatar.update(dt * this.motionRate, this.motionPlaying && !this.motionQuery.matches);
      if (this.targetPos) {
        const ease = this.motionQuery.matches ? 1 : 1 - Math.exp(-7 * dt);
        this.pos.lerp(this.targetPos, ease);
        const yawDelta = this.targetYaw === null ? null : Math.atan2(Math.sin(this.targetYaw - this.yaw), Math.cos(this.targetYaw - this.yaw));
        const pitchDelta = this.targetPitch === null ? null : this.targetPitch - this.pitch;
        if (yawDelta !== null) this.yaw = Math.atan2(Math.sin(this.yaw + yawDelta * ease), Math.cos(this.yaw + yawDelta * ease));
        if (pitchDelta !== null) this.pitch += pitchDelta * ease;
        if (this.pos.distanceTo(this.targetPos) < 0.035 && (yawDelta === null || Math.abs(yawDelta) < 0.008) && (pitchDelta === null || Math.abs(pitchDelta) < 0.008)) this.clearCameraTarget();
      }
    }

    this.camera.position.copy(this.pos);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
    this.audio.updateListener(this.pos.x, this.pos.y, this.pos.z, this.yaw);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if(this.frameFence)(this.renderer.getContext() as WebGL2RenderingContext).deleteSync(this.frameFence);
    this.ro.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    dom.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("pointerdown", this.onWindowUnlockAudio);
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
      const mirror = object as T.Object3D & { getRenderTarget?: () => T.WebGLRenderTarget };
      mirror.getRenderTarget?.().dispose();
      const drawable = object as T.Mesh & { isPoints?: boolean };
      if (!drawable.isMesh && !drawable.isPoints) return;
      drawable.geometry?.dispose();
      const material = drawable.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    });
    this.audio.dispose();
    this.envRT?.dispose();
    this.pmrem?.dispose();
    this.disposers.forEach((dispose) => dispose());
    this.disposers.length = 0;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    dom.remove();
    this.ticks.length = 0;
    this.pickables.length = 0;
    this.stages.clear();
    this.exhibitRoots.clear();
    this.exhibitLights.clear();
    this.onSelect = undefined;
    this.onTourChange = undefined;
  }
}

export { SUBJECT_LABEL, SUBJECT_CSS };
