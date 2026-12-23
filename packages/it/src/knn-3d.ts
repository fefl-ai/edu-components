import * as T from "three";
import type { Edu3DStage } from "./core-3d.ts";
import {
  DEFAULT_KNN_QUERY,
  DEFAULT_KNN_SAMPLES,
  classifyKnn,
  type KnnPrediction,
  type KnnSample,
} from "./knn.ts";

export interface Knn3DState {
  k?: number;
  query?: { x: number; y: number };
  samples?: KnnSample[];
  activeId?: string | null;
  mode?: "interactive" | "demo";
  frame?: number;
  params?: {
    k?: number;
    query?: { x: number; y: number };
    samples?: KnnSample[];
    activeId?: string | null;
  };
}

export interface NormalizedKnn3DState {
  k: number;
  query: { x: number; y: number };
  samples: KnnSample[];
  activeId: string | null;
  prediction: KnnPrediction;
  mode: "interactive" | "demo";
  frame: number;
}

export interface Knn3DController {
  (sec: number): void;
  update(state: unknown): void;
}

export const KNN_BOARD_BOUNDS = {
  left: -1.34,
  right: 1.34,
  bottom: 1.06,
  top: 3.74,
  z: 0.11,
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
function colorForLabel(label: string) {
  if (label === "甲") return 0x21d4c4;
  if (label === "乙") return 0xffa41c;
  let hash = 0;
  for (const ch of label) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return new T.Color().setHSL(hash / 360, 0.76, 0.55).getHex();
}
const cssForLabel = (label: string) => new T.Color(colorForLabel(label)).getStyle();

/** 将 0..100 的课堂数据坐标投影到实体实验板；Y 轴向上，50 对应板心。 */
export function knnToBoardPoint(pt: { x: number; y: number }) {
  const x = clamp(pt.x, 0, 100) / 100;
  const y = clamp(pt.y, 0, 100) / 100;
  return {
    x: KNN_BOARD_BOUNDS.left + x * (KNN_BOARD_BOUNDS.right - KNN_BOARD_BOUNDS.left),
    y: KNN_BOARD_BOUNDS.bottom + y * (KNN_BOARD_BOUNDS.top - KNN_BOARD_BOUNDS.bottom),
    z: KNN_BOARD_BOUNDS.z,
  };
}

/** 统一来自 2D 面板快照、事件或演示帧的状态，并在越界时安全夹取 k。 */
export function normalizeKnnState(input: unknown = {}): NormalizedKnn3DState {
  const raw = (input && typeof input === "object" ? input : {}) as Knn3DState;
  const params = raw.params ?? raw;
  const samples =
    Array.isArray(params.samples) && params.samples.length
      ? params.samples.map((s) => ({ ...s }))
      : DEFAULT_KNN_SAMPLES.map((s) => ({ ...s }));
  const query =
    params.query && Number.isFinite(params.query.x) && Number.isFinite(params.query.y)
      ? { x: params.query.x, y: params.query.y }
      : { ...DEFAULT_KNN_QUERY };
  const requestedK = Number.isFinite(params.k) ? Math.round(params.k as number) : 3;
  const k = clamp(requestedK, 1, samples.length);
  const prediction = classifyKnn(samples, query, k);
  return {
    k,
    query,
    samples,
    activeId: params.activeId ?? null,
    prediction,
    mode: raw.mode === "demo" ? "demo" : "interactive",
    frame: Number.isFinite(raw.frame) ? Math.max(0, Math.round(raw.frame as number)) : 0,
  };
}

function roundedRectShape(w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  const shape = new T.Shape();
  shape.moveTo(x + rr, y);
  shape.lineTo(x + w - rr, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + rr);
  shape.lineTo(x + w, y + h - rr);
  shape.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  shape.lineTo(x + rr, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - rr);
  shape.lineTo(x, y + rr);
  shape.quadraticCurveTo(x, y, x + rr, y);
  return shape;
}

function roundedRectGeometry(w: number, h: number, r: number, depth: number, bevel = 0.025) {
  const geo = new T.ExtrudeGeometry(roundedRectShape(w, h, r), {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** 圆角环：用作玻璃板抛光亮边（亚克力导光边）。 */
function roundedRingGeometry(w: number, h: number, r: number, wall: number, depth: number, bevel = 0.012) {
  const outer = roundedRectShape(w, h, r);
  outer.holes.push(roundedRectShape(w - 2 * wall, h - 2 * wall, Math.max(0.02, r - wall)));
  const geo = new T.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function roundedPlate(
  parent: T.Object3D,
  name: string,
  w: number,
  h: number,
  r: number,
  depth: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  bevel = 0.025,
) {
  const mesh = new T.Mesh(roundedRectGeometry(w, h, r, depth, bevel), material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function cylinder(
  parent: T.Object3D,
  name: string,
  radius: number,
  depth: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
  axis: "x" | "y" | "z" = "y",
  segments = 24,
) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, depth, segments), material);
  mesh.name = name;
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  if (axis === "x") mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addMesh(
  parent: T.Object3D,
  name: string,
  geo: T.BufferGeometry,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(geo, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function addBar(
  parent: T.Object3D,
  name: string,
  w: number,
  h: number,
  d: number,
  material: T.Material,
  x: number,
  y: number,
  z: number,
) {
  return addMesh(parent, name, new T.BoxGeometry(w, h, d), material, x, y, z);
}

function addSupport(
  parent: T.Object3D,
  name: string,
  x: number,
  cream: T.Material,
  dark: T.Material,
  steel: T.Material,
  rubber: T.Material,
) {
  const shape = new T.Shape();
  shape.moveTo(-0.43, 0);
  shape.lineTo(0.43, 0);
  shape.lineTo(0.34, 0.26);
  shape.lineTo(0.19, 1.72);
  shape.quadraticCurveTo(0.17, 1.91, 0, 1.91);
  shape.quadraticCurveTo(-0.17, 1.91, -0.19, 1.72);
  shape.lineTo(-0.34, 0.26);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.58,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.035,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.29);
  const support = addMesh(parent, name, geo, cream, x, 0.49, 0.02);
  support.castShadow = true;

  roundedPlate(parent, `${name}-foot`, 0.98, 0.68, 0.12, 0.11, rubber, x, 0.49, 0.04, 0.02);
  cylinder(parent, `${name}-pivot`, 0.205, 0.12, steel, x, 2.35, 0.36, "z", 32);
  cylinder(parent, `${name}-pivot-inset`, 0.12, 0.135, dark, x, 2.35, 0.37, "z", 24);
  cylinder(parent, `${name}-bolt`, 0.065, 0.155, steel, x, 2.35, 0.38, "z", 20);
  cylinder(parent, `${name}-lower-bolt`, 0.075, 0.07, steel, x, 0.71, 0.345, "z", 18);
  addBar(parent, `${name}-pad`, 0.72, 0.04, 0.12, rubber, x, 0.535, 0.345);
}

function addBolt(
  parent: T.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  steel: T.Material,
  dark: T.Material,
) {
  cylinder(parent, `${name}-rim`, 0.072, 0.05, steel, x, y, z, "z", 24);
  cylinder(parent, `${name}-socket`, 0.034, 0.058, dark, x, y, z + 0.006, "z", 6);
}

/**
 * 参照 docs/model-audit/target.png 左下教具：米白金属底座、实体支架、深色玻璃网格板、
 * 两类高光球样本、白色待测球与金色近邻光线。所有部件均为程序化几何，离线可用。
 */
export function buildKnn3DScene(stage: Edu3DStage): Knn3DController {
  const root = new T.Group();
  root.name = "knn-root";
  stage.world.add(root);

  const cloth = document.createElement("canvas");
  cloth.width = cloth.height = 1024;
  const paint = cloth.getContext("2d")!;
  const falloff = paint.createRadialGradient(512, 512, 0, 512, 512, 336);
  falloff.addColorStop(0, "rgb(62,65,70)");
  falloff.addColorStop(1, "rgb(10,13,20)");
  paint.fillStyle = falloff;
  paint.fillRect(0, 0, 1024, 1024);
  paint.fillStyle = "rgba(0,0,0,0.96)";
  paint.filter = "blur(5px)";
  paint.fillRect(442, 493, 140, 38);
  const baseMap = new T.CanvasTexture(cloth);
  baseMap.colorSpace = T.SRGBColorSpace;
  const surface = new T.MeshBasicMaterial({map: baseMap, toneMapped: false});
  surface.addEventListener("dispose", () => baseMap.dispose());
  const desk = addMesh(root, "knn-desk", new T.PlaneGeometry(54, 54), surface, 0, 0.006, 0);
  desk.rotation.x = -Math.PI / 2;
  desk.userData.noShadow = true;
  const cream = new T.MeshPhysicalMaterial({
    color: 0xe8e0cf,
    roughness: 0.42,
    metalness: 0.16,
    clearcoat: 0.04,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.32,
    specularIntensity: 0.58,
  });
  const creamEdge = new T.MeshPhysicalMaterial({
    color: 0xf5f0e4,
    roughness: 0.4,
    metalness: 0.2,
    clearcoat: 0.06,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.36,
    specularIntensity: 0.62,
  });
  const graphite = new T.MeshStandardMaterial({
    color: 0x141a20,
    roughness: 0.46,
    metalness: 0.5,
    envMapIntensity: 0.28,
  });
  const dark = new T.MeshStandardMaterial({
    color: 0x080c11,
    roughness: 0.62,
    metalness: 0.28,
    envMapIntensity: 0.25,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x0e1216,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.25,
  });
  const steel = new T.MeshStandardMaterial({
    color: 0xaeb8c2,
    roughness: 0.46,
    metalness: 0.9,
    envMapIntensity: 0.34,
  });
  const steelDark = new T.MeshStandardMaterial({
    color: 0x39434d,
    roughness: 0.44,
    metalness: 0.78,
    envMapIntensity: 0.3,
  });
  const orange = new T.MeshStandardMaterial({
    color: 0xff7a1a,
    emissive: 0xff5a00,
    emissiveIntensity: 1.05,
    roughness: 0.28,
    metalness: 0.2,
    envMapIntensity: 0.28,
  });
  const rulerMat = new T.MeshStandardMaterial({
    color: 0xc9c4b8,
    roughness: 0.45,
    metalness: 0.52,
    envMapIntensity: 0.32,
  });

  // —— 底座、支脚与橙色状态条 ——
  const skid = roundedPlate(root, "knn-rail-skid", 7.7, 1.62, 0.2, 0.15, dark, 0, 0.08, 0, 0.035);
  skid.rotation.x = -Math.PI / 2;

  const rail = roundedPlate(root, "knn-rail", 7.56, 1.52, 0.17, 0.4, cream, 0, 0.315, 0, 0.045);
  rail.rotation.x = -Math.PI / 2;
  addBar(root, "knn-rail-top-trim", 7.08, 0.025, 0.035, steel, 0, 0.525, 0.64);
  addBar(root, "knn-rail-front-trim", 6.95, 0.035, 0.035, creamEdge, 0, 0.17, 0.785);

  for (const x of [-3.32, 3.32]) {
    addBar(root, `knn-bumper-${x < 0 ? "left" : "right"}`, 0.15, 0.42, 1.64, graphite, x, 0.3, 0);
    addBar(root, `knn-bumper-slot-${x < 0 ? "left" : "right"}`, 0.025, 0.22, 0.055, orange, x + (x < 0 ? -0.085 : 0.085), 0.3, 0.81);
  }
  for (const x of [-3.12, 3.12]) {
    for (const z of [-0.55, 0.55]) {
      cylinder(root, `knn-foot-${x}-${z}`, 0.15, 0.095, rubber, x, 0.04, z, "y", 20);
    }
  }

  roundedPlate(root, "knn-indicator-bezel", 0.98, 0.135, 0.055, 0.026, graphite, 0, 0.245, 0.808, 0.008);
  roundedPlate(root, "knn-indicator", 0.78, 0.07, 0.03, 0.03, orange, 0, 0.245, 0.822, 0.006);

  // —— 前缘刻度尺：实体刻线保证近看仍有机械精度 ——
  const ruler = roundedPlate(root, "knn-ruler", 6.28, 0.175, 0.02, 0.022, rulerMat, 0, 0.39, 0.813, 0.006);
  ruler.rotation.x = 0;
  // 高分辨率刻度面板：主/中/次刻线 + 数字，任意视距均清晰（各向异性过滤）。
  const rulerCanvas = document.createElement("canvas");
  rulerCanvas.width = 2048;
  rulerCanvas.height = 128;
  const rc = rulerCanvas.getContext("2d")!;
  const faceGrad = rc.createLinearGradient(0, 0, 0, 128);
  faceGrad.addColorStop(0, new T.Color(0xd8d3c6).getStyle());
  faceGrad.addColorStop(0.5, new T.Color(0xc9c4b8).getStyle());
  faceGrad.addColorStop(1, new T.Color(0xb4afa3).getStyle());
  rc.fillStyle = faceGrad;
  rc.fillRect(0, 0, 2048, 128);
  rc.strokeStyle = new T.Color(0x23272c).getStyle();
  rc.fillStyle = new T.Color(0x23272c).getStyle();
  rc.textAlign = "center";
  rc.font = "600 42px system-ui, sans-serif";
  const rulerSpan = 60;
  const rulerPad = 48;
  const rulerUsable = 2048 - rulerPad * 2;
  for (let i = 0; i <= rulerSpan; i++) {
    const x = rulerPad + (i / rulerSpan) * rulerUsable;
    const major = i % 10 === 0;
    const mid = i % 5 === 0;
    const h = major ? 60 : mid ? 42 : 26;
    rc.lineWidth = major ? 5 : mid ? 3.5 : 2;
    rc.beginPath();
    rc.moveTo(x, 100);
    rc.lineTo(x, 100 - h);
    rc.stroke();
    if (major) rc.fillText(String(i), x, 46);
  }
  const rulerTex = new T.CanvasTexture(rulerCanvas);
  rulerTex.colorSpace = T.SRGBColorSpace;
  rulerTex.anisotropy = 8;
  const rulerFaceMat = new T.MeshBasicMaterial({ map: rulerTex, toneMapped: false });
  rulerFaceMat.addEventListener("dispose", () => rulerTex.dispose());
  const rulerFace = addMesh(root, "knn-ruler-face", new T.PlaneGeometry(6.2, 0.15), rulerFaceMat, 0, 0.39, 0.837);
  rulerFace.userData.noShadow = true;
  for (const x of [-3.02, 3.02]) {
    cylinder(root, `knn-ruler-rivet-${x}`, 0.035, 0.03, steel, x, 0.39, 0.836, "z", 16);
  }

  // —— 双支架、玻璃板与网格 ——
  addSupport(root, "knn-support-left", -3.02, cream, graphite, steel, rubber);
  addSupport(root, "knn-support-right", 3.02, cream, graphite, steel, rubber);

  // 烟色玻璃基板：半透明无折射配方，保留烟色与导光边身份，
  // 避免 software WebGL 下 transmission 采样产生白色 smear。
  const boardGlassMat = new T.MeshPhysicalMaterial({
    color: 0x0e1a22,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.16,
    specularIntensity: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const board = roundedPlate(root, "knn-board", 5.76, 3.34, 0.16, 0.14, boardGlassMat, 0, 2.4, -0.22, 0.035);
  board.castShadow = true;
  // 抛光亮边：亚克力导光边，捕捉环境光形成淡青绿高光轮廓（概念图的玻璃边缘）。
  const edgeMat = new T.MeshPhysicalMaterial({
    color: 0xcdeee2,
    emissive: new T.Color(0x79dcc0),
    emissiveIntensity: 0.3,
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.36,
    specularIntensity: 0.56,
    transparent: true,
    opacity: 0.95,
  });
  const edge = addMesh(root, "knn-glass-edge", roundedRingGeometry(5.76, 3.34, 0.16, 0.075, 0.16), edgeMat, 0, 2.4, -0.2);
  edge.userData.noShadow = true;

  // 四角螺钉：固定玻璃基板
  (["tl", "tr", "bl", "br"] as const).forEach((key, i) => {
    addBolt(root, `knn-board-bolt-${key}`, i % 2 === 0 ? -2.64 : 2.64, i < 2 ? 3.88 : 0.92, 0.025, steel, dark);
  });

  // A square metric plot flanked by the live query and vote counters.
  const dial = document.createElement("canvas");
  dial.width = 1200;
  dial.height = 660;
  const ink = dial.getContext("2d")!;
  const face = new T.CanvasTexture(dial);
  face.colorSpace = T.SRGBColorSpace;
  face.anisotropy = 4;
  const display = new T.MeshBasicMaterial({
    map: face, transparent: true, depthWrite: false, toneMapped: false,
  });
  display.addEventListener("dispose", () => face.dispose());
  const plate = addMesh(root, "knn-grid", new T.PlaneGeometry(5.4, 2.97), display, 0, 2.4, 0.006);
  plate.userData.noShadow = true;
  function paintDisplay(state: NormalizedKnn3DState, extent: number) {
    const size = 2.68 / 5.4 * dial.width;
    const x0 = (dial.width - size) / 2;
    const y0 = (dial.height - size) / 2;
    ink.clearRect(0, 0, dial.width, dial.height);
    ink.save();
    ink.translate(x0, y0);
    for (let i = 0; i <= 20; i++) {
      ink.strokeStyle = steel.color.getStyle();
      ink.globalAlpha = i % 5 ? 0.30 : 0.56;
      ink.lineWidth = i % 5 ? 1.6 : 2.6;
      ink.beginPath();
      const a = i * size / 20;
      ink.moveTo(a, 0); ink.lineTo(a, size);
      ink.moveTo(0, a); ink.lineTo(size, a);
      ink.stroke();
    }
    ink.restore();
    ink.textAlign = "center";
    function print(x: number, y: number, px: number, color: string, label: string) {
      ink.font = "600 " + px + "px system-ui, sans-serif";
      ink.fillStyle = color;
      ink.fillText(label, x, y, 235);
    }
    const dim = steel.color.getStyle(), white = cream.color.getStyle();
    ink.save();
    ink.translate(x0, y0);
    ink.fillStyle = dim;
    ink.globalAlpha = 0.92;
    ink.font = "600 21px system-ui, sans-serif";
    ink.textAlign = "center";
    for (const v of [0, 25, 50, 75, 100]) {
      ink.fillText(String(Number((50 + (v / 50 - 1) * extent).toPrecision(4))), (v / 100) * size, size + 22);
    }
    ink.textAlign = "right";
    for (const v of [0, 25, 50, 75, 100]) {
      ink.fillText(String(Number((50 + (v / 50 - 1) * extent).toPrecision(4))), -10, size - (v / 100) * size + 7);
    }
    ink.restore();
    ink.textAlign = "center";
    print(150, 154, 34, dim, "近邻数 K");
    print(150, 270, 100, white, String(state.k));
    print(150, 424, 34, dim, "待测点");
    print(150, 500, 44, white, [state.query.x, state.query.y].map(v => +v.toFixed(1)).join(" , "));
    const result = state.prediction;
    const voteEntries = Object.entries(result.votes).sort(
      ([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, "zh-CN"),
    );
    print(1050, 154, 32, dim, result.tied ? "平票 → 最近邻" : "投票预测");
    print(1050, 270, 94, cssForLabel(result.predicted), result.predicted);
    for (const [i, [key, count]] of voteEntries.slice(0, 2).entries()) {
      print(1050, 425 + i * 72, 42, cssForLabel(key), `${key}  ${count} 票`);
    }
    if (voteEntries.length > 2) {
      const rest = voteEntries.slice(2).map(([key, count]) => `${key}${count}票`).join("、");
      print(1050, 578, 24, dim, `其余：${rest}`);
    }
    face.needsUpdate = true;
    const host = stage.renderer.domElement.parentElement;
    if (host) {
      host.dataset.knnK = String(state.k);
      host.dataset.knnPrediction = result.predicted;
    }
  }
  const gridH = KNN_BOARD_BOUNDS.top - KNN_BOARD_BOUNDS.bottom;
  const gridCy = (KNN_BOARD_BOUNDS.top + KNN_BOARD_BOUNDS.bottom) / 2;

  // —— 发光坐标轴与刻度 ——
  const axisMat = new T.MeshBasicMaterial({ color: 0xfff4dd, toneMapped: false });
  const axisX = new T.Group();
  axisX.name = "knn-axis-x";
  root.add(axisX);
  const xLen = KNN_BOARD_BOUNDS.right - KNN_BOARD_BOUNDS.left;
  addBar(axisX, "knn-axis-x-rail", xLen - 0.08, 0.028, 0.026, axisMat, 0, KNN_BOARD_BOUNDS.bottom, 0.022);
  const xTip = addMesh(axisX, "knn-axis-x-tip", new T.ConeGeometry(0.07, 0.19, 20), axisMat, KNN_BOARD_BOUNDS.right + 0.03, KNN_BOARD_BOUNDS.bottom, 0.022);
  xTip.rotation.z = -Math.PI / 2;

  const axisY = new T.Group();
  axisY.name = "knn-axis-y";
  root.add(axisY);
  addBar(axisY, "knn-axis-y-rail", 0.028, gridH - 0.06, 0.026, axisMat, KNN_BOARD_BOUNDS.left, gridCy, 0.022);
  addMesh(axisY, "knn-axis-y-tip", new T.ConeGeometry(0.07, 0.19, 20), axisMat, KNN_BOARD_BOUNDS.left, KNN_BOARD_BOUNDS.top + 0.055, 0.022);
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const major = i % 5 === 0;
    const len = major ? 0.095 : 0.05;
    const w = major ? 0.018 : 0.012;
    addBar(axisX, `knn-axis-x-tick-${i}`, w, len, 0.014, axisMat, KNN_BOARD_BOUNDS.left + u * xLen, KNN_BOARD_BOUNDS.bottom + len / 2 + 0.004, 0.025);
    addBar(axisY, `knn-axis-y-tick-${i}`, len, w, 0.014, axisMat, KNN_BOARD_BOUNDS.left + len / 2 + 0.004, KNN_BOARD_BOUNDS.bottom + u * gridH, 0.025);
  }
  axisX.traverse((o) => (o.userData.noShadow = true));
  axisY.traverse((o) => (o.userData.noShadow = true));

  // —— 样本球：每个都有稳定名称、插槽、外环与标签材质 ——
  interface SampleVisual {
    group: T.Group;
    sphere: T.Mesh<T.SphereGeometry, T.MeshPhysicalMaterial>;
    halo: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>;
    select: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>;
  }
  const sampleVisuals: SampleVisual[] = [];
  const socketMat = new T.MeshStandardMaterial({
    color: 0x252d34,
    roughness: 0.46,
    metalness: 0.86,
    envMapIntensity: 0.3,
  });
  function ensureSample(sample: KnnSample, index: number) {
    if (sampleVisuals[index]) return;
    const group = new T.Group();
    group.name = `knn-sample-${sample.id}`;
    root.add(group);

    const socket = cylinder(group, `knn-sample-${sample.id}-socket`, 0.2, 0.045, socketMat, 0, 0, -0.085, "z", 28);
    socket.userData.noShadow = false;
    const col = colorForLabel(sample.label);
    const sphereMat = new T.MeshPhysicalMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.5,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      transmission: 0.5,
      ior: 1.5,
      thickness: 0.25,
      attenuationColor: new T.Color(col),
      attenuationDistance: 0.4,
      envMapIntensity: 1.2,
      specularIntensity: 1,
    });
    const sphere = addMesh(group, `knn-sample-${sample.id}-sphere`, new T.SphereGeometry(0.155, 28, 20), sphereMat, 0, 0, 0.065) as T.Mesh<T.SphereGeometry, T.MeshPhysicalMaterial>;
    const haloMat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.86, toneMapped: false });
    const halo = addMesh(group, `knn-sample-${sample.id}-halo`, new T.TorusGeometry(0.225, 0.018, 8, 36), haloMat, 0, 0, -0.035) as T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>;
    halo.visible = false;
    halo.userData.noShadow = true;
    const selectMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, toneMapped: false });
    const select = addMesh(group, `knn-sample-${sample.id}-selected`, new T.TorusGeometry(0.285, 0.016, 8, 40), selectMat, 0, 0, -0.04) as T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>;
    select.visible = false;
    select.userData.noShadow = true;
    sampleVisuals.push({ group, sphere, halo, select });
  }

  // —— 待测点 ——
  const queryGroup = new T.Group();
  queryGroup.name = "knn-query";
  root.add(queryGroup);
  queryGroup.scale.setScalar(0.50);
  const querySocket = cylinder(queryGroup, "knn-query-socket", 0.225, 0.05, steelDark, 0, 0, -0.085, "z", 28);
  querySocket.userData.noShadow = false;
  const queryMat = new T.MeshPhysicalMaterial({
    color: 0xf7f9ff,
    emissive: 0xbfe5ff,
    emissiveIntensity: 0.46,
    roughness: 0.08,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transmission: 0.6,
    ior: 1.5,
    thickness: 0.3,
    envMapIntensity: 1.2,
    specularIntensity: 1,
  });
  addMesh(queryGroup, "knn-query-sphere", new T.SphereGeometry(0.18, 32, 24), queryMat, 0, 0, 0.075);
  const queryRingMat = new T.MeshBasicMaterial({ color: 0xffe0a3, transparent: true, opacity: 0.88, toneMapped: false });
  const queryRing = addMesh(
    queryGroup,
    "knn-query-ring",
    new T.TorusGeometry(0.275, 0.02, 8, 44),
    queryRingMat,
    0,
    0,
    -0.02,
  ) as T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>;
  queryRing.userData.noShadow = true;

  // —— 可更新金色近邻连线与行进光点 ——
  interface NeighborLine {
    line: T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial>;
    pulse: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>;
    from: T.Vector3;
    to: T.Vector3;
  }
  const lineGeo = new T.CylinderGeometry(0.015, 0.015, 1, 10);
  const pulseGeo = new T.SphereGeometry(0.04, 14, 10);
  const upAxis = new T.Vector3(0, 1, 0);
  const lineDir = new T.Vector3();
  const neighborGlow = new T.Color(0xffe2a8);
  const neighborLines: NeighborLine[] = [];
  function addNeighbor(i: number) {
    const lineMat = new T.MeshBasicMaterial({
      color: new T.Color(0xffd28a).multiplyScalar(1.35),
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
      depthWrite: false,
    });
    const line = addMesh(root, `knn-neighbor-line-${i + 1}`, lineGeo, lineMat, 0, 0, 0.23) as T.Mesh<T.CylinderGeometry, T.MeshBasicMaterial>;
    line.visible = false;
    line.userData.noShadow = true;
    const pulseMat = new T.MeshBasicMaterial({
      color: new T.Color(0xffe4af).multiplyScalar(1.5),
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const pulse = addMesh(root, `knn-neighbor-pulse-${i + 1}`, pulseGeo, pulseMat, 0, 0, 0.26) as T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>;
    pulse.visible = false;
    pulse.userData.noShadow = true;
    neighborLines.push({ line, pulse, from: new T.Vector3(), to: new T.Vector3() });
  }

  const titleLabel = {
    pos: new T.Vector3(0, 4.43, 0),
    title: "K 近邻分类实验板",
    sub: "k = 3 · 预测：甲",
    accent: cssForLabel("甲"),
    level: "primary" as const,
  };
  stage.labels.push(titleLabel);

  const orientLine = (line: T.Mesh, from: T.Vector3, to: T.Vector3) => {
    const dir = lineDir.copy(to).sub(from);
    const len = dir.length();
    if (len < 1e-5) {
      line.visible = false;
      return;
    }
    line.position.copy(from).add(to).multiplyScalar(0.5);
    line.quaternion.setFromUnitVectors(upAxis, dir.normalize());
    line.scale.set(1, len, 1);
  };

  const update = (input: unknown) => {
    const state = normalizeKnnState(input);

    const extent = Math.max(50, ...[...state.samples, state.query].map(
      p => Math.max(Math.abs(p.x - 50), Math.abs(p.y - 50)),
    ));
    paintDisplay(state, extent);
    const project = (p: { x: number; y: number }) => knnToBoardPoint({
      x: 50 + ((p.x - 50) / extent) * 50,
      y: 50 + ((p.y - 50) / extent) * 50,
    });

    state.samples.forEach(ensureSample);
    while (neighborLines.length < state.k) addNeighbor(neighborLines.length);
    for (const [index, visual] of sampleVisuals.entries()) {
      const sample = state.samples[index];
      visual.group.visible = !!sample;
      if (!sample) continue;
      const id = sample.id;
      visual.group.name = `knn-sample-${id}`;
      const p = project(sample);
      visual.group.position.set(p.x, p.y, p.z);
      const active = state.activeId === id;
      const rank = state.prediction.neighbors.findIndex((n) => n.sample.id === id);
      const nextScale = active ? 0.58 : rank >= 0 ? 0.50 : 0.47;
      visual.group.scale.setScalar(nextScale);
      const col = colorForLabel(sample.label);
      visual.sphere.material.color.setHex(col);
      visual.sphere.material.emissive.setHex(col);
      visual.sphere.material.attenuationColor.setHex(col);
      visual.halo.material.color.setHex(col);
      visual.halo.visible = rank >= 0;
      visual.select.visible = active;
      visual.halo.scale.setScalar(rank === 0 ? 1.12 : 1);
    }

    const qp = project(state.query);
    queryGroup.position.set(qp.x, qp.y, qp.z);
    const predColor = colorForLabel(state.prediction.predicted);
    queryRingMat.color.setHex(predColor);
    queryRingMat.opacity = state.prediction.tied ? 0.58 : 0.9;

    neighborLines.forEach((entry, i) => {
      const neighbor = state.prediction.neighbors[i];
      if (!neighbor) {
        entry.line.visible = false;
        entry.pulse.visible = false;
        return;
      }
      const np = project(neighbor.sample);
      entry.from.set(qp.x, qp.y, 0.135);
      entry.to.set(np.x, np.y, 0.135);
      entry.line.visible = true;
      orientLine(entry.line, entry.from, entry.to);
      entry.line.material.color.setHex(colorForLabel(neighbor.sample.label)).lerp(neighborGlow, 0.55);
      entry.pulse.visible = entry.line.visible;
      entry.pulse.position.copy(entry.from);
    });

    titleLabel.title = state.mode === "demo" ? "K 近邻分类实验板 · 演示" : "K 近邻分类实验板";
    const voteSummary = Object.entries(state.prediction.votes)
      .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, "zh-CN"))
      .map(([label, count]) => `${label} ${count} 票`)
      .join("、");
    const nearestId = state.prediction.neighbors[0]?.sample.id ?? "—";
    const outcome = state.prediction.tied
      ? `平票取最近邻 ${nearestId}（${state.prediction.predicted}）`
      : `预测 ${state.prediction.predicted}`;
    titleLabel.sub = `k=${state.k} · ${voteSummary} · ${outcome}`;
    titleLabel.accent = state.prediction.tied ? stage.palette.focusCss : cssForLabel(state.prediction.predicted);
    stage.invalidate(3);
  };

  const tick = (sec: number) => {
    if (stage.reducedMotion) return;
    queryRing.rotation.z = sec * 0.32;
    queryRing.scale.setScalar(1 + Math.sin(sec * 2.1) * 0.012);
    neighborLines.forEach((entry, i) => {
      if (!entry.pulse.visible) return;
      const t = (sec * 0.42 + i * 0.2) % 1;
      const eased = t * t * (3 - 2 * t);
      entry.pulse.position.lerpVectors(entry.to, entry.from, eased);
      const scale = 0.8 + Math.sin(eased * Math.PI) * 0.65;
      entry.pulse.scale.setScalar(scale);
    });
  };

  root.traverse((obj) => {
    const mesh = obj as T.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const solid = mats.every((mat) => !mat.transparent || mat.opacity > 0.9);
    mesh.castShadow = solid && mesh.userData.noShadow !== true;
    mesh.receiveShadow = true;
  });

  const controller = Object.assign((sec: number) => tick(sec), {
    update,
  }) as Knn3DController;
  update({});
  return controller;
}
