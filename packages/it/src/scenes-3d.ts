import * as T from "three";
import {
  Edu3DStage,
  type Edu3DOptions,
  type Edu3DTheme,
} from "./core-3d.ts";
import { buildKnn3DScene } from "./knn-3d.ts";
import {
  DEFAULT_BASKET_RECORDS,
  DEFAULT_CLEAN_RECORDS,
  DEFAULT_CLUSTER_CENTERS,
  DEFAULT_CLUSTER_POINTS,
  DEFAULT_FLOW_EDGES,
  DEFAULT_FLOW_NODES,
  DEFAULT_LINKED_RECORDS,
  DEFAULT_PATH_EDGES,
  DEFAULT_PATH_NODES,
  DEFAULT_QA_RULES,
  DEFAULT_SORT_ARRAY,
  DEFAULT_STREAM_EVENTS,
  NET_EDGES,
  NET_NODES,
  analyzeAssociation,
  analyzeRecords,
  assignClusters,
  branch,
  cleanRecords,
  cpuCycleTrace,
  dijkstraTrace,
  evaluateExpression,
  evaluateLogicGate,
  evaluateQaRules,
  flowchartTrace,
  inspectBinary8421,
  inspectBitmap,
  inspectSecurity,
  inspectUtf8,
  loop,
  normalizeBrush,
  sample,
  scenarios,
  simulateControlLoop,
  simulateNetwork,
  simulateStream,
  sequenceTrace,
  sortSearchTrace,
  treeTraversal,
  waveform,
  whileLoop,
} from "./kernels.ts";

/**
 * 信息科技包（@cleverfengliang/it）全部 25 件 2D 组件的配套 Three.js 3D 演示舞台。
 * 独立子路径 `@cleverfengliang/it/scenes-3d` 导出，确保 2D 宿主零 Three.js 依赖。
 */

const SURFACE_ENV = 0.32;
const SURFACE_ROUGHNESS = 0.48;
const CLEARCOAT = 0.04;
const UP = new T.Vector3(0, 1, 0);

function signalMaterial(color: number, opacity = 1) {
  const material = new T.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
    toneMapped: false,
  });
  material.userData.signal = true;
  return material;
}

function surfaceMaterial(color: number, emissiveIntensity = 0.2, opacity = 1) {
  return new T.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: emissiveIntensity * 0.35,
    roughness: SURFACE_ROUGHNESS,
    metalness: 0.12,
    clearcoat: CLEARCOAT,
    clearcoatRoughness: 0.42,
    envMapIntensity: SURFACE_ENV,
    specularIntensity: 0.55,
    transparent: opacity < 1,
    opacity,
  });
}

function linkMaterial(color: number, opacity = 1) {
  return new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.28,
    roughness: SURFACE_ROUGHNESS,
    metalness: 0.06,
    envMapIntensity: 0.3,
    transparent: opacity < 1,
    opacity,
  });
}

function box(
  parent: T.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
  emissiveIntensity = 0.2,
  opacity = 1,
  signal = false,
): T.Mesh {
  const m = new T.Mesh(
    new T.BoxGeometry(w, h, d),
    signal ? signalMaterial(color, opacity) : surfaceMaterial(color, emissiveIntensity, opacity),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function ball(
  parent: T.Object3D,
  r: number,
  color: number,
  x: number,
  y: number,
  z: number,
  emissiveIntensity = 0.45,
  opacity = 1,
  signal = false,
): T.Mesh {
  const m = new T.Mesh(
    new T.SphereGeometry(r, 18, 14),
    signal ? signalMaterial(color, opacity) : surfaceMaterial(color, emissiveIntensity, opacity),
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function link(
  parent: T.Object3D,
  a: T.Vector3,
  b: T.Vector3,
  color: number,
  radius = 0.04,
  signal = false,
): T.Mesh | undefined {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  const m = new T.Mesh(
    new T.CylinderGeometry(radius, radius, len, 10),
    signal ? signalMaterial(color) : linkMaterial(color),
  );
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  parent.add(m);
  return m;
}

function signalBox(
  parent: T.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
  opacity = 1,
): T.Mesh {
  return box(parent, w, h, d, color, x, y, z, 0, opacity, true);
}

function signalBall(
  parent: T.Object3D,
  r: number,
  color: number,
  x: number,
  y: number,
  z: number,
  opacity = 1,
): T.Mesh {
  return ball(parent, r, color, x, y, z, 0, opacity, true);
}

function signalLink(
  parent: T.Object3D,
  a: T.Vector3,
  b: T.Vector3,
  color: number,
  radius = 0.04,
): T.Mesh | undefined {
  return link(parent, a, b, color, radius, true);
}

function unitLink(
  parent: T.Object3D,
  color: number,
  signal = false,
  opacity = 1,
): T.Mesh {
  const material = signal ? signalMaterial(color, opacity) : linkMaterial(color, opacity);
  const mesh = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), material);
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}

function placeLink(mesh: T.Mesh, a: T.Vector3, b: T.Vector3, radius: number) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.scale.set(radius, len, radius);
}

function paint(mesh: T.Mesh, color: number, emissiveIntensity?: number) {
  const material = mesh.material;
  if (Array.isArray(material)) return;
  if (material instanceof T.MeshBasicMaterial) {
    material.color.setHex(color);
    return;
  }
  if (material instanceof T.MeshStandardMaterial) {
    material.color.setHex(color);
    material.emissive.setHex(color);
    if (emissiveIntensity !== undefined) material.emissiveIntensity = emissiveIntensity;
  }
}

function cssColor(color: number) {
  return new T.Color(color).getStyle();
}

function setOpacity(mesh: T.Object3D, opacity: number) {
  const meshObject = mesh as T.Mesh;
  if (!meshObject.isMesh) return;
  const materials = Array.isArray(meshObject.material) ? meshObject.material : [meshObject.material];
  for (const material of materials) {
    if (!(material instanceof T.MeshBasicMaterial) && !(material instanceof T.MeshStandardMaterial)) continue;
    material.transparent = opacity < 0.999 || material.transparent;
    material.opacity = opacity;
    material.depthWrite = opacity > 0.9;
    material.needsUpdate = true;
  }
}

function tuneMaterials(root: T.Object3D) {
  root.traverse((object) => {
    const mesh = object as T.Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!(material instanceof T.MeshStandardMaterial)) continue;
      const env = material.envMapIntensity;
      material.envMapIntensity = env > 0.5 ? 0.34 : env < 0.25 ? 0.25 : env;
      if (material.roughness < 0.4) material.roughness = 0.46;
      if (material instanceof T.MeshPhysicalMaterial && material.clearcoat > 0.08) {
        material.clearcoat = CLEARCOAT;
        material.clearcoatRoughness = Math.max(0.4, material.clearcoatRoughness);
      }
    }
  });
}

function disposeObject(root: T.Object3D) {
  root.traverse((object) => {
    const mesh = object as T.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => material.dispose());
  });
  root.removeFromParent();
}

type StateObject = Record<string, unknown>;
export interface NormalizedIt3DSnapshot {
  mode: "interactive" | "demo";
  frame: number;
  params: StateObject;
  formula: string;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function isObject(value: unknown): value is StateObject {
  return typeof value === "object" && value !== null;
}

function parseState(input: unknown): NormalizedIt3DSnapshot {
  const raw = isObject(input) ? input : {};
  const params = isObject(raw.params) ? raw.params : raw;
  const frame = typeof raw.frame === "number" && Number.isFinite(raw.frame) ? Math.max(0, Math.round(raw.frame)) : 0;
  return {
    mode: raw.mode === "demo" ? "demo" : "interactive",
    frame,
    params,
    formula: typeof raw.formula === "string" ? raw.formula : "a + b * 4",
  };
}

export function normalizeIt3DSnapshot(input: unknown): NormalizedIt3DSnapshot {
  return parseState(input);
}

function paramNumber(params: StateObject, key: string, fallback: number, min = -Infinity, max = Infinity) {
  const value = params[key];
  return typeof value === "number" && Number.isFinite(value) ? clamp(value, min, max) : fallback;
}

function paramBool(params: StateObject, key: string, fallback: boolean) {
  const value = params[key];
  return typeof value === "boolean" ? value : fallback;
}

function paramString(params: StateObject, key: string, fallback: string) {
  const value = params[key];
  return typeof value === "string" ? value : fallback;
}

function shortText(value: string, max = 12) {
  return value.length > max ? value.slice(0, max - 1) + "…" : value;
}

function formatValue(value: unknown) {
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(Number(value.toFixed(3)));
  return JSON.stringify(value);
}

type SortAlgorithm = "bubble" | "selection" | "insertion" | "linear" | "binary";

type ExpressionNode = NonNullable<ReturnType<typeof evaluateExpression>["root"]>;

function layoutExpression(root: ExpressionNode) {
  let leaf = 0;
  const points: { node: ExpressionNode; x: number; y: number }[] = [];
  const links: { from: { node: ExpressionNode; x: number; y: number }; to: { node: ExpressionNode; x: number; y: number } }[] = [];
  const place = (node: ExpressionNode, depth: number) => {
    const children: { node: ExpressionNode; x: number; y: number }[] = node.children.map(
      (child: ExpressionNode): { node: ExpressionNode; x: number; y: number } => place(child, depth + 1),
    );
    const x: number = children.length
      ? children.reduce((sum: number, child: { x: number }) => sum + child.x, 0) / children.length
      : leaf++;
    const point: { node: ExpressionNode; x: number; y: number } = { node, x, y: depth };
    points.push(point);
    children.forEach((child) => links.push({ from: point, to: child }));
    return point;
  };
  place(root, 0);
  return { points, links };
}

function linkedRecordsFrom(params: StateObject) {
  if (!Array.isArray(params.records)) return DEFAULT_LINKED_RECORDS;
  return params.records
    .filter(isObject)
    .filter((item) => typeof item.id === "string" && typeof item.category === "string")
    .filter((item) => typeof item.x === "number" && Number.isFinite(item.x) && typeof item.y === "number" && Number.isFinite(item.y))
    .map((item) => ({
      id: item.id as string,
      category: item.category as string,
      x: item.x as number,
      y: item.y as number,
      ...(typeof item.label === "string" ? { label: item.label } : {}),
    }));
}

export function normalizeIt3DRecords(input: unknown) {
  return linkedRecordsFrom(normalizeIt3DSnapshot(input).params);
}

function basketRecordsFrom(params: StateObject) {
  if (!Array.isArray(params.records)) return DEFAULT_BASKET_RECORDS;
  const records = params.records
    .filter(isObject)
    .filter((item) => typeof item.id === "string")
    .filter((item) => Array.isArray(item.items) && item.items.some((value) => typeof value === "string"))
    .map((item) => ({
      id: item.id as string,
      items: (item.items as unknown[])
        .filter((value): value is string => typeof value === "string")
        .slice(),
      label: typeof item.label === "string" ? item.label : undefined,
    }));
  return records.length ? records : DEFAULT_BASKET_RECORDS;
}

function cleanRecordsFrom(params: StateObject) {
  if (!Array.isArray(params.records)) return DEFAULT_CLEAN_RECORDS;
  const records = params.records
    .filter(isObject)
    .filter((item) =>
      typeof item.id === "string" &&
      typeof item.code === "string" &&
      typeof item.name === "string" &&
      typeof item.phone === "string" &&
      (item.score === null || (typeof item.score === "number" && Number.isFinite(item.score)))
    )
    .map((item) => ({
      id: item.id as string,
      code: item.code as string,
      name: item.name as string,
      phone: item.phone as string,
      score: item.score === null ? null : item.score as number,
    }));
  return records.length ? records : DEFAULT_CLEAN_RECORDS;
}

function pathNodesFrom(params: StateObject) {
  if (!Array.isArray(params.nodes)) return DEFAULT_PATH_NODES;
  const nodes = params.nodes
    .filter(isObject)
    .filter((item) =>
      typeof item.id === "string" &&
      typeof item.label === "string" &&
      typeof item.x === "number" &&
      Number.isFinite(item.x) &&
      typeof item.y === "number" &&
      Number.isFinite(item.y)
    )
    .map((item) => ({
      id: item.id as string,
      label: item.label as string,
      x: item.x as number,
      y: item.y as number,
    }));
  return nodes.length ? nodes : DEFAULT_PATH_NODES;
}

function pathEdgesFrom(params: StateObject) {
  if (!Array.isArray(params.edges)) return DEFAULT_PATH_EDGES;
  const edges = params.edges
    .filter(isObject)
    .filter((item) =>
      typeof item.id === "string" &&
      typeof item.from === "string" &&
      typeof item.to === "string" &&
      (item.weight === null || (typeof item.weight === "number" && Number.isFinite(item.weight) && item.weight >= 0))
    )
    .map((item) => ({
      id: item.id as string,
      from: item.from as string,
      to: item.to as string,
      weight: item.weight === null ? null : item.weight as number,
    }));
  return edges.length ? edges : DEFAULT_PATH_EDGES;
}

function streamEventsFrom(params: StateObject) {
  if (!Array.isArray(params.events)) return DEFAULT_STREAM_EVENTS;
  const events = params.events
    .filter(isObject)
    .filter((item) =>
      typeof item.id === "string" &&
      typeof item.group === "string" &&
      typeof item.value === "number" &&
      Number.isFinite(item.value)
    )
    .map((item) => ({
      id: item.id as string,
      group: item.group as string,
      value: item.value as number,
    }));
  return events.length ? events : DEFAULT_STREAM_EVENTS;
}

function pixelDotsFrom(params: StateObject) {
  if (!Array.isArray(params.dots)) return undefined;
  const dots = params.dots
    .filter((value): value is number => value === 0 || value === 1)
    .slice();
  return dots.length ? dots : undefined;
}

type SceneRuntime = ((sec: number) => void) & {
  update?: (state: unknown) => void;
};
type SceneBuilder = (stage: Edu3DStage) => SceneRuntime | void;

const BUILDERS: Record<string, SceneBuilder> = {
  "edu-signal": (s) => {
    const p = s.palette;
    const shapeNames = ["正弦波", "三角波", "方波"];
    const curvePoints = (hz: number, shape: number) =>
      Array.from({ length: 161 }, (_, i) => {
        const t = i / 160;
        return new T.Vector3((t - 0.5) * 7.3, 1.7 + waveform(t * hz, shape) * 1.1, 0);
      });
    const tube = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(curvePoints(3, 0)), 180, 0.065, 8, false),
      signalMaterial(p.accent),
    );
    tube.userData.noShadow = true;
    s.world.add(tube);
    const sampleDots = Array.from({ length: 64 }, () => signalBall(s.world, 0.135, p.warn, 0, 0, 0.12));
    const sampleStems = Array.from({ length: 64 }, () => unitLink(s.world, p.muted, false, 0.42));
    const cursor = signalBall(s.world, 0.2, p.warn, 0, 0, 0.2);
    const cursorStem = unitLink(s.world, p.warn, true, 0.86);
    const label = {
      pos: new T.Vector3(0, 3.2, 0),
      title: "连续信号与离散采样",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(label);
    let curveKey = "3/0";
    let driven = false;
    let currentFrame = 0;
    let currentParams = { hz: 3, rate: 24, shape: 0, bits: 3 };

    const apply = (frame: number, next: typeof currentParams) => {
      currentParams = next;
      const samples = sample(next.rate, next.bits, next.hz, next.shape);
      const active = clamp(frame, 0, samples.length - 1);
      currentFrame = active;
      const nextCurveKey = `${next.hz}/${next.shape}`;
      if (nextCurveKey !== curveKey) {
        curveKey = nextCurveKey;
        tube.geometry.dispose();
        tube.geometry = new T.TubeGeometry(
          new T.CatmullRomCurve3(curvePoints(next.hz, next.shape)),
          180,
          0.065,
          8,
          false,
        );
      }
      sampleDots.forEach((dot, i) => {
        const point = samples[i];
        const visible = !!point;
        dot.visible = visible;
        sampleStems[i].visible = false;
        if (!point) return;
        const x = (point.t - 0.5) * 7.1;
        const y = 1.7 + point.quantized * 1.1;
        dot.position.set(x, y, 0.12);
        dot.scale.setScalar(i === active ? 1.35 : 0.9);
        placeLink(sampleStems[i], new T.Vector3(x, 0.35, 0), new T.Vector3(x, y, 0.03), 0.018);
        paint(sampleStems[i], i === active ? p.warn : p.muted);
      });
      const point = samples[active];
      const x = (point.t - 0.5) * 7.1;
      const y = 1.7 + point.quantized * 1.1;
      cursor.position.set(x, y, 0.2);
      placeLink(cursorStem, new T.Vector3(x, 0.24, 0), new T.Vector3(x, y, 0.18), 0.028);
      label.sub = `${shapeNames[next.shape]} · ${next.hz}Hz/${next.rate}Hz · ${next.bits}bit`;
      label.accent = next.rate < next.hz * 2 ? p.warnCss : p.accentCss;
    };

    apply(0, currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const hz = Math.round(paramNumber(state.params, "hz", 3, 1, 12));
      const rate = Math.round(paramNumber(state.params, "rate", 24, 4, 64));
      const shape = Math.round(paramNumber(state.params, "shape", 0, 0, 2));
      const bits = Math.round(paramNumber(state.params, "bits", 3, 1, 8));
      apply(state.frame, { hz, rate, shape, bits });
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const frame = Math.floor(sec * 3.2) % currentParams.rate;
        if (frame !== currentFrame) apply(frame, currentParams);
      }
      cursor.scale.setScalar(1 + Math.sin(sec * 3.1) * 0.06);
    };
    return Object.assign(tick, { update });
  },

  "edu-waveform": (s) => {
    const p = s.palette;
    const defaultSamples = Array.from({ length: 32 }, (_, i) => Math.sin((i * Math.PI) / 8));
    const bars = Array.from({ length: 64 }, () => {
      const bar = box(s.world, 0.17, 1, 0.44, p.accent2, 0, 0.4, 0, 0.25);
      bar.visible = false;
      return bar;
    });
    for (let i = 0; i < 17; i++) {
      signalBox(s.world, 0.035, 0.04, 0.22, p.muted, (i / 16 - 0.5) * 7.3, 0.34, 0.27, 0.52);
    }
    signalBox(s.world, 7.45, 0.035, 0.035, p.muted, 0, 0.34, 0.32, 0.5);
    const windowMesh = signalBox(s.world, 0.44, 2.7, 0.8, p.accent, 0, 1.55, 0, 0.17);
    const label = {
      pos: new T.Vector3(0, 3.25, 0),
      title: "波形采样窗口",
      sub: "拖动面板逐点同步",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(label);
    let driven = false;
    let currentFrame = 0;
    let currentSamples = defaultSamples.slice();
    let currentRate = 32;
    const apply = (frame: number, samples: number[], rate: number) => {
      currentSamples = samples;
      currentRate = rate;
      const active = clamp(frame, 0, samples.length - 1);
      currentFrame = active;
      const count = Math.min(bars.length, samples.length);
      const activeBar = count <= 1 ? 0 : Math.round((active / Math.max(1, samples.length - 1)) * (count - 1));
      const peak = Math.max(1e-12, ...samples.map((value) => Math.abs(value)));
      bars.forEach((bar, i) => {
        const exists = i < count;
        bar.visible = exists;
        if (!exists) return;
        const sourceIndex = count === samples.length
          ? i
          : Math.floor((i * (samples.length - 1)) / Math.max(1, count - 1));
        const h = 0.38 + (Math.abs(samples[sourceIndex]) / peak) * 1.85;
        const x = count === 1 ? 0 : (i / (count - 1) - 0.5) * 7.35;
        bar.scale.y = h;
        bar.position.set(x, 0.38 + h / 2, i === activeBar ? 0.16 : 0);
        paint(bar, i === activeBar ? p.warn : p.accent2, i === activeBar ? 0.72 : 0.22);
        setOpacity(bar, Math.abs(i - activeBar) <= 2 ? 1 : 0.38);
        bar.scale.x = i === activeBar ? 1.22 : 1;
      });
      windowMesh.position.x = count <= 1 ? 0 : (activeBar / (count - 1) - 0.5) * 7.35;
      label.sub = `样点 ${active + 1}/${samples.length} · ${rate}Hz`;
    };
    apply(0, defaultSamples, 32);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const rawSamples = Array.isArray(state.params.samples)
        ? state.params.samples.filter((value): value is number => typeof value === "number" && Number.isFinite(value))
        : [];
      const samples = rawSamples.length >= 2 ? rawSamples.slice(0, 1024) : defaultSamples;
      const rawRate = state.params.rate;
      const rate = typeof rawRate === "number" && Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 32;
      apply(state.frame, samples, rate);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const frame = Math.floor(sec * 2.8) % currentSamples.length;
        if (frame !== currentFrame) apply(frame, currentSamples, currentRate);
      }
      windowMesh.scale.y = 1 + Math.sin(sec * 2.4) * 0.025;
    };
    return Object.assign(tick, { update });
  },

  "edu-branch": (s) => {
    const p = s.palette;
    const gate = box(s.world, 0.85, 0.85, 0.85, p.warn, -0.4, 1.2, 0, 0.4);
    gate.rotation.y = Math.PI / 4;
    signalLink(s.world, new T.Vector3(-3.6, 1.2, 0), new T.Vector3(-0.9, 1.2, 0), p.accent, 0.08);
    const outputZ = [-1.45, 0, 1.45];
    const outputColors = [p.done, p.warn, p.err];
    const outputCss = [p.doneCss, p.warnCss, p.errCss];
    const outputPositions = outputZ.map((z) => new T.Vector3(3.35, 1.2, z));
    const outputMeshes = outputPositions.map((pos, i) =>
      box(s.world, 1.1, 0.7, 0.9, outputColors[i], pos.x, pos.y, pos.z, 0.35),
    );
    const armLinks = outputPositions.map((pos, i) => {
      const mesh = unitLink(s.world, outputColors[i], true, 0.55);
      placeLink(mesh, new T.Vector3(0.18, 1.2, 0), new T.Vector3(pos.x - 0.55, pos.y, pos.z), 0.065);
      return mesh;
    });
    const runner = signalBall(s.world, 0.22, p.accent, -3.6, 1.2, 0.18);
    const gateLabel = {
      pos: new T.Vector3(-0.4, 2.28, 0),
      title: "条件判断",
      sub: "",
      accent: p.warnCss,
      level: "primary" as const,
    };
    const outputLabels = outputPositions.map((pos, i) => ({
      pos: new T.Vector3(pos.x, 2.02, pos.z),
      title: "",
      sub: "",
      accent: outputCss[i],
      level: "hint" as const,
    }));
    let driven = false;
    let currentTrace = branch(60, 60, 0);
    let currentScenario = 0;
    let currentFrame = 0;
    const routeFrom = new T.Vector3(-3.6, 1.2, 0.18);
    const routeTo = new T.Vector3(-0.9, 1.2, 0.18);
    let routeActive = false;

    const apply = (x: number, threshold: number, scenario: number, frame: number) => {
      currentScenario = scenario;
      currentTrace = branch(x, threshold, scenario);
      const activeFrame = clamp(frame, 0, currentTrace.length - 1);
      currentFrame = activeFrame;
      const f = currentTrace[activeFrame];
      const outputs = scenarios[scenario].outputs;
      const hit = f.paths.findIndex((status) => status === "命中");
      outputMeshes.forEach((mesh, i) => {
        const exists = i < outputs.length;
        mesh.visible = exists;
        armLinks[i].visible = exists;
        if (!exists) return;
        const status = f.paths[i] ?? "待判断";
        const isHit = status === "命中";
        const skipped = status === "跳过" || status === "未命中";
        paint(mesh, outputColors[i], isHit ? 0.72 : 0.18);
        setOpacity(mesh, isHit ? 1 : skipped ? 0.32 : 0.62);
        mesh.scale.setScalar(isHit ? 1.14 : 1);
        paint(armLinks[i], isHit ? outputColors[i] : p.muted);
        setOpacity(armLinks[i], isHit ? 1 : 0.3);
        outputLabels[i].title = outputs[i] ?? "";
        outputLabels[i].sub = status;
      });
      s.labels.splice(0, s.labels.length, gateLabel, ...outputLabels.slice(0, outputs.length));
      gateLabel.sub = `${scenarios[scenario].name} · 帧 ${activeFrame + 1}/${currentTrace.length}`;
      gateLabel.accent = scenario === 0 ? p.warnCss : p.accentCss;

      routeActive = hit >= 0;
      if (routeActive) {
        const dest = outputPositions[hit];
        routeFrom.set(0.18, 1.2, 0.18);
        routeTo.set(dest.x - 0.58, dest.y, dest.z);
        runner.position.lerpVectors(routeFrom, routeTo, 0.86);
      } else if (f.line === 0) {
        const progress = (activeFrame + 1) / Math.max(1, currentTrace.length);
        routeFrom.set(-3.6, 1.2, 0.18);
        routeTo.set(-0.9, 1.2, 0.18);
        runner.position.lerpVectors(routeFrom, routeTo, progress);
      } else {
        routeFrom.set(-0.4, 1.2, 0.18);
        routeTo.set(-0.02, 1.2, 0.18);
        runner.position.copy(routeFrom);
      }
    };

    apply(60, 60, 0, 0);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const x = Math.round(paramNumber(state.params, "x", 60, 0, 100));
      const threshold = Math.round(paramNumber(state.params, "threshold", 60, 0, 100));
      const scenario = Math.round(paramNumber(state.params, "scenario", 0, 0, scenarios.length - 1));
      apply(x, threshold, scenario, state.frame);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 1.25) % currentTrace.length;
        if (next !== currentFrame) apply(60, 60, currentScenario, next);
      }
      if (routeActive) {
        runner.position.lerpVectors(routeFrom, routeTo, 0.62 + 0.28 * (0.5 + 0.5 * Math.sin(sec * 2.6)));
      }
      runner.scale.setScalar(1 + Math.sin(sec * 3.2) * 0.06);
    };
    return Object.assign(tick, { update });
  },

  "edu-loop": (s) => {
    const p = s.palette;
    const cells = Array.from({ length: 36 }, () => {
      const mesh = signalBox(s.world, 0.58, 0.24, 0.48, p.muted, 0, 0.4, 0, 0.45);
      mesh.visible = false;
      return mesh;
    });
    const runner = signalBall(s.world, 0.2, p.done, 0, 0.75, 0.2);
    const label = {
      pos: new T.Vector3(0, 3.25, 0),
      title: "循环执行轨迹",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(label);
    let driven = false;
    let autoFrame = 0;
    let currentParams = { rows: 3, cols: 4, stop: 2, skip: 0, kind: 0, limit: 5, increment: 1, budget: 8 };

    const cellPosition = (index: number, total: number, next: typeof currentParams) => {
      if (next.kind) return new T.Vector3((index - (total - 1) / 2) * 0.64, 0.42, 0);
      const row = Math.floor(index / next.cols);
      const col = index % next.cols;
      return new T.Vector3((col - (next.cols - 1) / 2) * 0.9, 0.42, (row - (next.rows - 1) / 2) * 0.82);
    };

    const apply = (frame: number, next: typeof currentParams) => {
      currentParams = next;
      const frames = next.kind
        ? whileLoop(next.limit, next.increment, next.budget)
        : loop(next.rows, next.cols, next.stop, next.skip);
      const activeFrame = clamp(frame, 0, frames.length - 1);
      const f = frames[activeFrame];
      let activePosition = new T.Vector3();
      cells.forEach((mesh, i) => {
        const exists = i < f.cells.length;
        mesh.visible = exists;
        if (!exists) return;
        const state = f.cells[i];
        const position = cellPosition(i, f.cells.length, next);
        const isActive = f.cell === i;
        position.y += isActive ? 0.22 : 0;
        mesh.position.copy(position);
        mesh.scale.set(isActive ? 1.16 : state === "pending" ? 0.82 : 1, isActive ? 1.12 : 0.88, 1);
        const color =
          state === "printed"
            ? p.done
            : state === "break" || state === "continue"
              ? p.warn
              : state === "blocked"
                ? p.err
                : p.muted;
        paint(mesh, color);
        setOpacity(mesh, state === "pending" ? 0.38 : 1);
        if (isActive) activePosition = position.clone().add(new T.Vector3(0, 0.42, 0.18));
      });
      const visibleActive = f.cell !== undefined;
      runner.visible = visibleActive;
      if (visibleActive) runner.position.copy(activePosition);
      const status = f.status === "done" ? "结束" : f.status === "limited" ? "保护停止" : "执行中";
      label.sub = `${next.kind ? "while" : "for"} · ${activeFrame + 1}/${frames.length} · ${status}`;
      label.accent = f.status === "limited" ? p.warnCss : p.accentCss;
      return frames.length;
    };

    apply(0, currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const next = {
        rows: Math.round(paramNumber(state.params, "rows", 3, 1, 6)),
        cols: Math.round(paramNumber(state.params, "cols", 4, 1, 6)),
        stop: Math.round(paramNumber(state.params, "stop", 2, 0, 6)),
        skip: Math.round(paramNumber(state.params, "skip", 0, 0, 1)),
        kind: Math.round(paramNumber(state.params, "kind", 0, 0, 1)),
        limit: Math.round(paramNumber(state.params, "limit", 5, 0, 20)),
        increment: Math.round(paramNumber(state.params, "increment", 1, 0,5)),
        budget: Math.round(paramNumber(state.params, "budget", 8, 1, 20)),
      };
      apply(state.frame, next);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const total = apply(autoFrame, currentParams);
        const next = Math.floor(sec * 2.1) % total;
        if (next !== autoFrame) {
          autoFrame = next;
          apply(autoFrame, currentParams);
        }
      }
      if (runner.visible) runner.scale.setScalar(1 + Math.sin(sec * 3.4) * 0.08);
    };
    return Object.assign(tick, { update });
  },

  "edu-expression": (s) => {
    const p = s.palette;
    let treeGroup = new T.Group();
    s.world.add(treeGroup);
    let builtFormula = "";
    let nodes: { mesh: T.Mesh; pos: T.Vector3; node: ExpressionNode }[] = [];
    let driven = false;
    let current = { formula: "a + b * 4", a: 2, b: 3, c: 6, frame: 0 };

    const rebuild = (formula: string) => {
      disposeObject(treeGroup);
      treeGroup = new T.Group();
      s.world.add(treeGroup);
      const evaluation = evaluateExpression(formula, { a: current.a, b: current.b, c: current.c });
      nodes = [];
      if (!evaluation.root) return;
      const layout = layoutExpression(evaluation.root);
      const xs = layout.points.map((point) => point.x);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const span = Math.max(1, maxX - minX);
      const positionMap = new Map<ExpressionNode, T.Vector3>();
      layout.points.forEach((point) => {
        const pos = new T.Vector3(
          ((point.x - (minX + maxX) / 2) / span) * 5.0,
          3.12 - point.y * 0.9,
          0,
        );
        positionMap.set(point.node, pos);
        const mesh = point.node.children.length
          ? box(treeGroup, 0.62, 0.34, 0.14, p.accent, pos.x, pos.y, pos.z, 0.28)
          : ball(treeGroup, 0.25, p.accent2, pos.x, pos.y, pos.z, 0.35);
        nodes.push({ mesh, pos, node: point.node });
      });
      layout.links.forEach(({ from, to }) => {
        const a = positionMap.get(from.node);
        const b = positionMap.get(to.node);
        if (a && b) link(treeGroup, a, b, p.muted, 0.042);
      });
      builtFormula = formula;
    };

    const apply = (frame: number, next: typeof current) => {
      current = next;
      if (next.formula !== builtFormula) rebuild(next.formula);
      const evaluation = evaluateExpression(next.formula, { a: next.a, b: next.b, c: next.c });
      if (!evaluation.root) {
        s.labels.splice(0, s.labels.length, {
          pos: new T.Vector3(0, 3.72, 0),
          title: "表达式求值",
          sub: `错误 ${evaluation.error?.code ?? "SYNTAX"}`,
          accent: p.errCss,
          alert: true,
          level: "primary",
        });
        return;
      }
      const activeFrame = clamp(frame, 0, Math.max(0, evaluation.steps.length - 1));
      const step = evaluation.steps[activeFrame];
      const activeAt = step?.node.at ?? evaluation.error?.at;
      let activePos: T.Vector3 | undefined;
      nodes.forEach(({ mesh, pos, node }) => {
        const active = node.at === activeAt;
        const color = active
          ? p.warn
          : node.children.length
            ? p.accent
            : /^["']/.test(node.token)
              ? p.done
              : p.accent2;
        paint(mesh, color, active ? 0.75 : 0.28);
        mesh.scale.setScalar(active ? 1.36 : 1);
        setOpacity(mesh, active ? 1 : 0.82);
        if (active) activePos = pos;
      });
      const primary = {
        pos: new T.Vector3(0, 3.78, 0),
        title: "表达式求值",
        sub: `${shortText(next.formula, 17)} → ${formatValue(evaluation.value)}`,
        accent: p.warnCss,
        level: "primary" as const,
      };
      const activeLabel = activePos && step
        ? {
            pos: activePos.clone().add(new T.Vector3(0, 0.34, 0)),
            title: `节点 ${shortText(step.node.token, 9)}`,
            sub: `值 ${shortText(formatValue(step.values[activeAt ?? step.node.at]), 14)}`,
            accent: p.accentCss,
            level: "hint" as const,
          }
        : undefined;
      s.labels.splice(0, s.labels.length, primary, ...(activeLabel ? [activeLabel] : []));
    };

    rebuild(current.formula);
    apply(0, current);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const next = {
        formula: state.formula,
        a: paramNumber(state.params, "a", 2, -10, 10),
        b: paramNumber(state.params, "b", 3, -10, 10),
        c: paramNumber(state.params, "c", 6, -10, 10),
        frame: state.frame,
      };
      if (next.a !== current.a || next.b !== current.b || next.c !== current.c) {
        const evaluation = evaluateExpression(next.formula, { a: next.a, b: next.b, c: next.c });
        if (!evaluation.root) return;
      }
      apply(next.frame, next);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const evaluation = evaluateExpression(current.formula, { a: current.a, b: current.b, c: current.c });
        const total = Math.max(1, evaluation.steps.length);
        const next = Math.floor(sec * 1.35) % total;
        if (next !== current.frame) apply(next, { ...current, frame: next });
      }
      nodes.forEach(({ mesh, node }) => {
        if (mesh.scale.x > 1.1) {
          mesh.scale.setScalar(1.32 + Math.sin(sec * 3) * 0.07);
          mesh.position.z = 0.02 + Math.sin(sec * 2) * 0.02;
        } else if (node.children.length) {
          mesh.position.z = 0;
        }
      });
    };
    return Object.assign(tick, { update });
  },

  "edu-scatter": (s) => {
    const p = s.palette;
    box(s.world, 5.95, 3.0, 0.06, p.accent2, 0, 1.62, 0, 0.08, 0.1);
    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      signalBox(s.world, 0.025, 2.72, 0.025, p.muted, -2.65 + u * 5.3, 1.62, 0.045, 0.24);
      signalBox(s.world, 5.4, 0.025, 0.025, p.muted, 0, 0.52 + u * 2.14, 0.045, 0.24);
    }
    signalBox(s.world, 0.035, 2.62, 0.035, p.accent2, -2.72, 1.63, 0.085, 0.62);
    signalBox(s.world, 5.4, 0.035, 0.035, p.accent2, 0, 0.52, 0.085, 0.62);
    const trendLine = unitLink(s.world, p.accent2, false, 0.58);
    const brushMaterial = new T.MeshBasicMaterial({
      color: p.warn,
      wireframe: true,
      transparent: true,
      opacity: 0.78,
      toneMapped: false,
    });
    brushMaterial.userData.signal = true;
    const brushMesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), brushMaterial);
    brushMesh.visible = false;
    s.world.add(brushMesh);
    const projectionX = unitLink(s.world, p.warn, true, 0.62);
    const projectionY = unitLink(s.world, p.warn, true, 0.62);
    const pointMeshes: T.Mesh[] = [];
    const label = {
      pos: new T.Vector3(0, 3.35, 0),
      title: "正交散点与回归线",
      sub: "线性尺度 · 全量数据",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(label);
    let activeMesh: T.Mesh | undefined;

    const apply = (params: StateObject) => {
      const records = linkedRecordsFrom(params);
      let scale: "linear" | "log" = paramString(params, "scale", "linear") === "log" ? "log" : "linear";
      let brush = null as ReturnType<typeof normalizeBrush> | null;
      if (isObject(params.brush)) {
        const raw = params.brush;
        if (
          typeof raw.x0 === "number" &&
          typeof raw.y0 === "number" &&
          typeof raw.x1 === "number" &&
          typeof raw.y1 === "number"
        ) {
          brush = normalizeBrush({ x0: raw.x0, y0: raw.y0, x1: raw.x1, y1: raw.y1 });
        }
      }
      const activeId = typeof params.activeId === "string" ? params.activeId : null;
      let analysis: ReturnType<typeof analyzeRecords>;
      try {
        analysis = analyzeRecords(records, { scale, categories: [], brush, activeId });
      } catch {
        scale = "linear";
        analysis = analyzeRecords(records, { scale, categories: [], brush: null, activeId });
      }
      while (pointMeshes.length < records.length) {
        pointMeshes.push(signalBall(s.world, 0.14, p.accent, 0, 0, 0));
      }
      const matched = new Set(analysis.brushed.map((item) => item.id));
      const worldPoints: { x: number; y: number }[] = [];
      activeMesh = undefined;
      pointMeshes.forEach((mesh, i) => {
        const record = records[i];
        mesh.visible = !!record;
        if (!record) return;
        const x = (analysis.xScale.toUnit(record.x) - 0.5) * 5.2;
        const y = 0.62 + analysis.yScale.toUnit(record.y) * 2.0;
        mesh.position.set(x, y, 0.14);
        worldPoints.push({ x, y });
        const active = analysis.activeId === record.id;
        const visible = matched.has(record.id);
        paint(mesh, active ? p.warn : visible ? p.accent : p.muted);
        setOpacity(mesh, active ? 1 : visible ? 0.86 : 0.28);
        mesh.scale.setScalar(active ? 1.55 : visible ? 1 : 0.72);
        if (active) activeMesh = mesh;
      });
      const count = worldPoints.length;
      if (count) {
        const meanX = worldPoints.reduce((sum, point) => sum + point.x, 0) / count;
        const meanY = worldPoints.reduce((sum, point) => sum + point.y, 0) / count;
        const variance = worldPoints.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0);
        const covariance = worldPoints.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0);
        const slope = variance > 1e-8 ? covariance / variance : 0;
        const leftX = -2.52;
        const rightX = 2.52;
        const leftY = meanY + slope * (leftX - meanX);
        const rightY = meanY + slope * (rightX - meanX);
        placeLink(
          trendLine,
          new T.Vector3(leftX, leftY, 0.08),
          new T.Vector3(rightX, rightY, 0.08),
          0.018,
        );
        paint(trendLine, p.accent2, 0.34);
        setOpacity(trendLine, 0.72);
      } else {
        trendLine.visible = false;
      }
      if (analysis.selection.brush) {
        const boxValue = analysis.selection.brush;
        const x0 = (analysis.xScale.toUnit(boxValue.x0) - 0.5) * 5.2;
        const x1 = (analysis.xScale.toUnit(boxValue.x1) - 0.5) * 5.2;
        const y0 = 0.62 + analysis.yScale.toUnit(boxValue.y0) * 2.0;
        const y1 = 0.62 + analysis.yScale.toUnit(boxValue.y1) * 2.0;
        brushMesh.visible = true;
        brushMesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.18);
        brushMesh.scale.set(Math.max(0.08, Math.abs(x1 - x0)), Math.max(0.08, Math.abs(y1 - y0)), 0.08);
        placeLink(projectionX, new T.Vector3(x0, y0, 0.15), new T.Vector3(x0, 0.52, 0.1), 0.018);
        placeLink(projectionY, new T.Vector3(x0, y0, 0.15), new T.Vector3(-2.72, y0, 0.1), 0.018);
        paint(projectionX, p.warn);
        paint(projectionY, p.warn);
        setOpacity(projectionX, 0.66);
        setOpacity(projectionY, 0.66);
      } else {
        brushMesh.visible = false;
        projectionX.visible = false;
        projectionY.visible = false;
      }
      label.sub = `${scale === "log" ? "对数" : "线性"} · 命中 ${analysis.brushed.length}/${records.length}${analysis.activeId ? ` · ${analysis.activeId}` : ""}`;
      label.accent = analysis.selection.brush ? p.warnCss : p.accentCss;
    };

    const update = (input: unknown) => apply(parseState(input).params);
    const tick = (sec: number) => {
      if (s.reducedMotion || !activeMesh) return;
      activeMesh.scale.setScalar(1.55 * (1 + Math.sin(sec * 3) * 0.06));
    };
    apply({});
    return Object.assign(tick, { update });
  },

  "edu-record-table": (s) => {
    const p = s.palette;
    const fallbackRecords = DEFAULT_LINKED_RECORDS.slice(0, 24);
    let currentRecords = fallbackRecords;
    const cols = 4;
    const rows = 6;
    box(s.world, 4.85, 0.16, 3.7, p.floor, 0, 0.18, -0.04, 0.04);
    box(s.world, 4.65, 0.08, 0.12, p.muted, 0, 0.31, -1.66, 0.08);
    box(s.world, 0.12, 0.08, 3.1, p.muted, -2.08, 0.31, 0, 0.08);
    const drawers = Array.from({ length: rows * cols }, (_, index) => {
      const row = Math.floor(index / cols);
      const col = index % cols;
      const x = (col - 1.5) * 1.02;
      const z = (row - 2.5) * 0.5;
      const body = box(s.world, 0.9, 0.14, 0.4, p.muted, x, 0.34, z, 0.08);
      const face = box(s.world, 0.78, 0.085, 0.045, p.accent2, x, 0.36, z + 0.215, 0.18);
      return { body, face, row, col, home: new T.Vector3(x, 0.34, z) };
    });
    for (let col = 0; col < cols; col++) {
      box(s.world, 0.86, 0.09, 0.18, p.accent, (col - 1.5) * 1.02, 0.42, -1.72, 0.25);
    }
    for (let row = 0; row < rows; row++) {
      signalBox(s.world, 0.09, 0.11, 0.24, p.muted, -2.18, 0.42, (row - 2.5) * 0.5, 0.75);
    }
    const rowMarker = signalBox(s.world, 4.05, 0.045, 0.035, p.warn, 0, 0.49, 0, 0.85);
    rowMarker.visible = false;
    const label = {
      pos: new T.Vector3(0, 2.15, -0.9),
      title: "记录索引抽屉柜",
      sub: "交互：未选中记录",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(label);
    let activeRow = -1;
    let activeFace: T.Mesh | undefined;
    let driven = false;
    let currentFrame = 0;

    const apply = (input: unknown) => {
      const state = parseState(input);
      currentRecords = Array.isArray(state.params.records)
        ? linkedRecordsFrom(state.params)
        : fallbackRecords;
      const activeId = typeof state.params.activeId === "string" ? state.params.activeId : null;
      let fullIndex = activeId ? currentRecords.findIndex((record) => record.id === activeId) : -1;
      if (fullIndex < 0 && state.mode === "demo" && currentRecords.length) {
        fullIndex = state.frame % currentRecords.length;
      }
      const windowSize = rows * cols;
      const windowStart = currentRecords.length <= windowSize
        ? 0
        : clamp(
            (fullIndex >= 0 ? fullIndex : 0) - Math.floor(windowSize / 2),
            0,
            currentRecords.length - windowSize,
          );
      const visibleRecords = currentRecords.slice(windowStart, windowStart + windowSize);
      const index = fullIndex >= 0 ? fullIndex - windowStart : -1;
      const record = index >= 0 ? visibleRecords[index] : undefined;
      activeRow = record ? Math.floor(index / cols) : -1;
      activeFace = undefined;
      drawers.forEach(({ body, face, row, home }, i) => {
        const exists = i < visibleRecords.length;
        body.visible = exists;
        face.visible = exists;
        if (!exists) return;
        const active = i === index;
        const inActiveRow = row === activeRow;
        const pulled = active ? 0.2 : 0;
        body.position.set(home.x, home.y + (active ? 0.065 : 0), home.z + pulled);
        face.position.set(home.x, 0.36 + (active ? 0.065 : 0), home.z + pulled + 0.215);
        paint(body, active ? p.warn : inActiveRow ? p.accent : p.muted, active ? 0.55 : 0.08);
        paint(face, active ? p.done : inActiveRow ? p.warn : p.accent2, active ? 0.75 : 0.18);
        setOpacity(face, active ? 1 : inActiveRow ? 0.92 : 0.55);
        face.scale.x = active ? 1.12 : 1;
        if (active) activeFace = face;
      });
      rowMarker.visible = activeRow >= 0;
      if (activeRow >= 0) rowMarker.position.z = (activeRow - 2.5) * 0.5 + 0.01;
      if (record) {
        label.sub = `${record.id} · 第 ${activeRow + 1} 行 / 第 ${index % cols + 1} 列`;
        label.accent = p.warnCss;
      } else {
        label.sub = currentRecords.length ? "交互：未选中记录" : "暂无记录";
        label.accent = p.accentCss;
      }
    };
    apply({});
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      currentFrame = state.frame;
      apply(state);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const frame = currentRecords.length ? Math.floor(sec * 1.3) % currentRecords.length : 0;
        if (frame !== currentFrame) {
          currentFrame = frame;
          apply({ mode: "demo", frame, params: { records: currentRecords } });
        }
      }
      if (rowMarker.visible) rowMarker.scale.x = 1 + Math.sin(sec * 2.4) * 0.015;
      if (activeFace) activeFace.scale.z = 1 + Math.sin(sec * 3) * 0.08;
    };
    return Object.assign(tick, { update });
  },

  "edu-linked-analysis": (s) => {
    const p = s.palette;
    const records = DEFAULT_LINKED_RECORDS;
    const colors = [p.accent, p.warn, p.done, p.accent2, p.err, p.muted, p.accent, p.warn];
    box(s.world, 5.55, 0.06, 2.7, p.accent2, 0, 1.58, 1.04, 0.12, 0.1);
    box(s.world, 5.4, 0.12, 1.5, p.floor, 0, 0.25, -1.22, 0.04);
    const barBodies = Array.from({ length: 8 }, (_, i) =>
      box(s.world, 0.76, 1, 0.62, colors[i], -2.1 + i * 0.6, 0.42, -1.25, 0.16),
    );
    const barMatched = Array.from({ length: 8 }, (_, i) =>
      signalBox(s.world, 0.56, 1, 0.2, colors[i], -2.1 + i * 0.6, 0.45, -0.86, 0.92),
    );
    const points = records.map(() => signalBall(s.world, 0.12, p.accent2, 0, 0.8, 1.3));
    const brushMaterial = new T.MeshBasicMaterial({
      color: p.warn,
      wireframe: true,
      transparent: true,
      opacity: 0.78,
      toneMapped: false,
    });
    brushMaterial.userData.signal = true;
    const brushMesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), brushMaterial);
    brushMesh.visible = false;
    s.world.add(brushMesh);
    const activeLink = unitLink(s.world, p.warn, true, 0.82);
    const primary = {
      pos: new T.Vector3(0, 3.28, 0.2),
      title: "双面联动分析台",
      sub: "线性 · 匹配 24/24",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(primary);

    const apply = (input: unknown) => {
      const state = parseState(input);
      const params = state.params;
      const scale: "linear" | "log" = paramString(params, "scale", "linear") === "log" ? "log" : "linear";
      const categories = Array.isArray(params.categories)
        ? params.categories.filter((value): value is string => typeof value === "string")
        : [];
      const activeId = typeof params.activeId === "string" ? params.activeId : null;
      let brush = null as ReturnType<typeof normalizeBrush> | null;
      if (isObject(params.brush)) {
        const raw = params.brush;
        if (
          typeof raw.x0 === "number" &&
          typeof raw.y0 === "number" &&
          typeof raw.x1 === "number" &&
          typeof raw.y1 === "number"
        ) {
          brush = normalizeBrush({ x0: raw.x0, y0: raw.y0, x1: raw.x1, y1: raw.y1 });
        }
      }
      let analysis: ReturnType<typeof analyzeRecords>;
      try {
        analysis = analyzeRecords(records, { scale, categories, brush, activeId });
      } catch {
        analysis = analyzeRecords(records, { scale: "linear", categories: [], brush: null, activeId });
      }
      const matchedIds = new Set(analysis.brushed.map((record) => record.id));
      barBodies.forEach((body, i) => {
        const bin = analysis.bins[i];
        const visible = !!bin;
        body.visible = visible;
        barMatched[i].visible = visible;
        if (!bin) return;
        const totalHeight = 0.34 + bin.total * 0.22;
        const matchedHeight = bin.count ? 0.2 + bin.count * 0.26 : 0.05;
        body.scale.y = totalHeight;
        body.position.y = 0.36 + totalHeight / 2;
        barMatched[i].scale.y = matchedHeight;
        barMatched[i].position.y = 0.38 + matchedHeight / 2;
        paint(body, colors[i % colors.length], 0.16);
        setOpacity(body, bin.count ? 0.88 : 0.32);
        paint(barMatched[i], colors[i % colors.length]);
        setOpacity(barMatched[i], bin.count ? 0.96 : 0.2);
        barMatched[i].scale.x = bin.count ? 1 : 0.72;
      });
      let activePoint: T.Vector3 | undefined;
      let activeCategory = "";
      points.forEach((mesh, i) => {
        const record = records[i];
        const x = (analysis.xScale.toUnit(record.x) - 0.5) * 5.1;
        const y = 0.58 + analysis.yScale.toUnit(record.y) * 2.0;
        mesh.position.set(x, y, 1.22);
        const active = analysis.activeId === record.id;
        const matched = matchedIds.has(record.id);
        paint(mesh, active ? p.warn : matched ? colors[i % 4] : p.muted);
        setOpacity(mesh, active ? 1 : matched ? 0.9 : 0.2);
        mesh.scale.setScalar(active ? 1.65 : matched ? 1 : 0.72);
        if (active) {
          activePoint = new T.Vector3(x, y, 1.24);
          activeCategory = record.category;
        }
      });
      if (analysis.selection.brush) {
        const value = analysis.selection.brush;
        const x0 = (analysis.xScale.toUnit(value.x0) - 0.5) * 5.1;
        const x1 = (analysis.xScale.toUnit(value.x1) - 0.5) * 5.1;
        const y0 = 0.58 + analysis.yScale.toUnit(value.y0) * 2.0;
        const y1 = 0.58 + analysis.yScale.toUnit(value.y1) * 2.0;
        brushMesh.visible = true;
        brushMesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, 1.25);
        brushMesh.scale.set(Math.max(0.08, Math.abs(x1 - x0)), Math.max(0.08, Math.abs(y1 - y0)), 0.12);
      } else {
        brushMesh.visible = false;
      }
      if (activePoint) {
        const binIndex = analysis.bins.findIndex((bin) => bin.category === activeCategory);
        const bin = binIndex >= 0 ? analysis.bins[binIndex] : undefined;
        if (bin) {
          const matchedHeight = bin.count ? 0.2 + bin.count * 0.26 : 0.05;
          const target = new T.Vector3(-2.1 + binIndex * 0.6, 0.42 + matchedHeight, -0.86);
          placeLink(activeLink, activePoint, target, 0.024);
          activeLink.visible = true;
        } else {
          activeLink.visible = false;
        }
      } else {
        activeLink.visible = false;
      }
      primary.sub = `${analysis.selection.scale === "log" ? "对数" : "线性"} · 匹配 ${analysis.brushed.length}/${records.length}`;
      primary.accent = analysis.selection.brush || categories.length ? p.warnCss : p.accentCss;
      const categoryLabels = analysis.bins.map((bin, i) => ({
        pos: new T.Vector3(-2.1 + i * 0.6, Math.max(1.15, 0.88 + bin.total * 0.22), -1.25),
        title: bin.category,
        sub: `${bin.count}/${bin.total}`,
        accent: cssColor(colors[i % colors.length]),
        level: "hint" as const,
      }));
      const activeRecord = records.find((record) => record.id === analysis.activeId);
      const activeLabel = activeRecord
        ? {
            pos: new T.Vector3(
              (analysis.xScale.toUnit(activeRecord.x) - 0.5) * 5.1,
              0.82 + analysis.yScale.toUnit(activeRecord.y) * 2.0,
              1.22,
            ),
            title: `${activeRecord.id} · ${shortText(activeRecord.label ?? "", 8)}`,
            accent: p.warnCss,
            level: "hint" as const,
          }
        : undefined;
      s.labels.splice(0, s.labels.length, primary, ...categoryLabels, ...(activeLabel ? [activeLabel] : []));
    };

    apply({});
    const update = (input: unknown) => apply(input);
    const tick = (sec: number) => {
      if (s.reducedMotion || !activeLink.visible) return;
      activeLink.scale.x = 0.024 + Math.sin(sec * 3.4) * 0.005;
    };
    return Object.assign(tick, { update });
  },

  "edu-clustering": (s) => {
    const p = s.palette;
    const colors = [p.accent, p.warn, p.done, p.accent2, p.err];
    box(s.world, 5.9, 0.08, 4.05, p.accent2, 0, 0.36, 0, 0.08, 0.22);
    const points = Array.from({ length: 50 }, () => signalBall(s.world, 0.115, p.accent, 0, 0.62, 0));
    const centerRings: T.Mesh[] = [];
    const centerMarkers: T.Mesh[] = [];
    const trailPools: T.Mesh[][] = [];
    for (let i = 0; i < 5; i++) {
      const material = new T.MeshStandardMaterial({
        color: colors[i],
        emissive: colors[i],
        emissiveIntensity: 0.62,
        roughness: SURFACE_ROUGHNESS,
        metalness: 0.04,
        envMapIntensity: 0.34,
      });
      material.userData.signal = true;
      const ring = new T.Mesh(new T.TorusGeometry(0.42, 0.05, 10, 32), material);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.55;
      ring.visible = false;
      s.world.add(ring);
      centerRings.push(ring);
      const marker = new T.Mesh(new T.OctahedronGeometry(0.19, 0), signalMaterial(colors[i]));
      marker.position.y = 0.8;
      marker.visible = false;
      s.world.add(marker);
      centerMarkers.push(marker);
      const trail = Array.from({ length: 8 }, () => {
        const mesh = signalBall(s.world, 0.045, colors[i], 0, 0.56, 0, 0.4);
        mesh.visible = false;
        return mesh;
      });
      trailPools.push(trail);
    }
    const activeLink = unitLink(s.world, p.warn, true, 0.86);
    const assignmentPulse = signalBall(s.world, 0.07, p.warn, 0, 0.65, 0);
    assignmentPulse.visible = false;
    const label = {
      pos: new T.Vector3(0, 3.05, 0),
      title: "K-Means 聚类实验台",
      sub: "2 簇 · 10 点",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(label);
    let previousCenters: T.Vector3[] = [];
    let activeFrom: T.Vector3 | undefined;
    let activeTo: T.Vector3 | undefined;
    let driven = false;
    let lastKey = "";

    const readPoints = (params: StateObject) => {
      if (!Array.isArray(params.points)) return DEFAULT_CLUSTER_POINTS;
      const parsed = params.points
        .filter(isObject)
        .filter((item) => typeof item.id === "string" && typeof item.x === "number" && typeof item.y === "number")
        .map((item) => ({
          id: item.id as string,
          x: item.x as number,
          y: item.y as number,
          cluster: typeof item.cluster === "number" ? item.cluster : undefined,
        }));
      return parsed.length ? parsed : DEFAULT_CLUSTER_POINTS;
    };
    const readCenters = (params: StateObject) => {
      if (!Array.isArray(params.centers)) return DEFAULT_CLUSTER_CENTERS;
      const parsed = params.centers
        .filter(isObject)
        .filter((item) => typeof item.id === "string" && typeof item.x === "number" && typeof item.y === "number")
        .map((item) => ({
          id: item.id as string,
          x: item.x as number,
          y: item.y as number,
        }));
      return parsed.length ? parsed : DEFAULT_CLUSTER_CENTERS;
    };
    const toWorld = (point: { x: number; y: number }) =>
      new T.Vector3((clamp(point.x, 0, 100) / 100 - 0.5) * 5.2, 0.62, (clamp(point.y, 0, 100) / 100 - 0.5) * 3.25);

    const apply = (input: unknown) => {
      const state = parseState(input);
      const rawPoints = readPoints(state.params);
      const rawCenters = readCenters(state.params);
      const assigned = assignClusters(rawPoints, rawCenters);
      const centerPositions = rawCenters.slice(0, 5).map(toWorld);
      const centerKey = `${state.mode}:${state.frame}:${centerPositions.map((pos) => `${pos.x.toFixed(2)},${pos.z.toFixed(2)}`).join(";")}`;
      if (centerKey !== lastKey && previousCenters.length === centerPositions.length) {
        centerPositions.forEach((pos, i) => {
          const previous = previousCenters[i];
          if (previous && previous.distanceTo(pos) > 0.015 && previous.distanceTo(pos) < 2.6) {
            const pool = trailPools[i];
            for (let t = pool.length - 1; t > 0; t--) {
              pool[t].position.copy(pool[t - 1].position);
              pool[t].visible = pool[t - 1].visible;
            }
            pool[0].position.copy(previous);
            pool[0].position.y = 0.55;
            pool[0].visible = true;
          }
        });
      }
      if (centerKey !== lastKey && centerPositions.length !== previousCenters.length) {
        trailPools.forEach((pool) => pool.forEach((mesh) => (mesh.visible = false)));
      }
      previousCenters = centerPositions.map((pos) => pos.clone());
      lastKey = centerKey;
      centerRings.forEach((ring, i) => {
        const pos = centerPositions[i];
        ring.visible = !!pos;
        centerMarkers[i].visible = !!pos;
        if (pos) {
          ring.position.copy(pos);
          ring.position.y = 0.55;
          ring.rotation.z = state.frame * 0.08 + i * 0.5;
          centerMarkers[i].position.copy(pos);
          centerMarkers[i].position.y = 0.8;
          centerMarkers[i].rotation.y = state.frame * 0.12 + i;
        }
        trailPools[i].forEach((mesh) => {
          if (!mesh.visible) return;
          paint(mesh, colors[i]);
          setOpacity(mesh, 0.36);
        });
      });
      let activeIndex = -1;
      let activeWorld: T.Vector3 | undefined;
      assigned.forEach((point, i) => {
        const mesh = points[i];
        mesh.visible = true;
        const world = toWorld(point);
        mesh.position.copy(world);
        const cluster = point.cluster ?? 0;
        const active = typeof state.params.activeId === "string" && state.params.activeId === point.id;
        paint(mesh, active ? p.warn : colors[cluster % colors.length]);
        setOpacity(mesh, active ? 1 : 0.92);
        mesh.scale.setScalar(active ? 1.55 : 0.96);
        if (active && centerPositions[cluster]) {
          activeIndex = cluster;
          activeWorld = world;
        }
      });
      points.forEach((mesh, i) => {
        if (i >= assigned.length) mesh.visible = false;
      });
      const center = activeIndex >= 0 ? centerPositions[activeIndex] : undefined;
      if (activeWorld && center) {
        activeFrom = activeWorld.clone();
        activeFrom.y = 0.67;
        activeTo = center.clone();
        activeTo.y = 0.67;
        placeLink(activeLink, activeFrom, activeTo, 0.022);
        activeLink.visible = true;
        assignmentPulse.visible = true;
      } else {
        activeLink.visible = false;
        assignmentPulse.visible = false;
        activeFrom = undefined;
        activeTo = undefined;
      }
      label.sub = `${rawCenters.length} 簇 · ${assigned.length} 点 · 第 ${state.frame + 1} 轮`;
      label.accent = state.mode === "demo" ? p.warnCss : p.accentCss;
      const centerLabels = rawCenters.slice(0, 5).map((center, i) => {
        const count = assigned.filter((point) => point.cluster === i).length;
        const pos = centerPositions[i];
        return {
          pos: new T.Vector3(pos.x, 1.0, pos.z),
          title: center.id,
          sub: `${count} 点`,
          accent: cssColor(colors[i]),
          level: "hint" as const,
        };
      });
      s.labels.splice(0, s.labels.length, label, ...centerLabels);
    };

    apply({
      mode: "interactive",
      frame: 0,
      params: { points: DEFAULT_CLUSTER_POINTS, centers: DEFAULT_CLUSTER_CENTERS, activeId: null },
    });
    const update = (input: unknown) => {
      driven = true;
      apply(input);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      centerRings.forEach((ring, i) => {
        if (!ring.visible) return;
        ring.rotation.z = sec * 0.18 + i * 0.7;
      });
      if (driven && activeFrom && activeTo) {
        const t = 0.5 + 0.42 * Math.sin(sec * 3.1);
        assignmentPulse.position.lerpVectors(activeFrom, activeTo, t);
        assignmentPulse.scale.setScalar(0.8 + Math.abs(Math.sin(sec * 3.1)) * 0.45);
      }
    };
    return Object.assign(tick, { update });
  },

  "edu-association": (s) => {
    const p = s.palette;
    const nodeRing = new T.Mesh(
      new T.TorusGeometry(2.0, 0.075, 10, 64),
      new T.MeshStandardMaterial({
        color: p.muted,
        roughness: SURFACE_ROUGHNESS,
        metalness: 0.2,
        envMapIntensity: 0.3,
      }),
    );
    nodeRing.rotation.x = Math.PI / 2;
    nodeRing.position.y = 1.35;
    s.world.add(nodeRing);
    const itemNodes = Array.from({ length: 8 }, () => signalBall(s.world, 0.24, p.muted, 0, 1.35, 0));
    const direction = unitLink(s.world, p.warn, true, 0.6);
    const arrow = new T.Mesh(new T.ConeGeometry(0.13, 0.34, 14), signalMaterial(p.warn));
    arrow.visible = false;
    s.world.add(arrow);
    const directionPulse = signalBall(s.world, 0.1, p.warn, 0, 1.35, 0);
    directionPulse.visible = false;
    box(s.world, 0.34, 2.0, 0.34, p.muted, 3.1, 1.25, -0.2, 0.08);
    const confidenceFill = signalBox(s.world, 0.22, 1, 0.22, p.done, 3.1, 0.25, 0.03, 0.96);
    const recordTokens = Array.from({ length: 10 }, (_, i) =>
      signalBox(s.world, 0.28, 0.14, 0.26, p.muted, (i - 4.5) * 0.42, 0.5, 1.5, 0.75),
    );
    const primary = {
      pos: new T.Vector3(0, 2.85, -0.5),
      title: "项集关联分析",
      sub: "支持度 0% · 置信度 0%",
      accent: p.warnCss,
      level: "primary" as const,
    };
    s.labels.push(primary);
    let currentFrom: T.Vector3 | undefined;
    let currentTo: T.Vector3 | undefined;
    let directionVisible = false;

    const apply = (input: unknown) => {
      const state = parseState(input);
      const records = basketRecordsFrom(state.params);
      const antecedent = paramString(state.params, "antecedent", "甲");
      const consequent = paramString(state.params, "consequent", "乙");
      const rawScope = paramString(state.params, "scope", "all");
      const scope = rawScope === "antecedent" ? "antecedent" as const : rawScope === "both" ? "both" as const : "all" as const;
      const activeId = typeof state.params.activeId === "string" ? state.params.activeId : null;
      let result: ReturnType<typeof analyzeAssociation>;
      try {
        result = analyzeAssociation(records, antecedent, consequent, scope, activeId);
      } catch {
        const fallbackItems = Array.from(new Set(records.flatMap((record) => record.items)));
        const fallbackAntecedent = fallbackItems[0] ?? "甲";
        const fallbackConsequent =
          fallbackItems.find((item) => item !== fallbackAntecedent) ?? "乙";
        result = analyzeAssociation(
          records,
          fallbackAntecedent,
          fallbackConsequent,
          "all",
          null,
        );
      }
      const allItems = Array.from(new Set([
        ...records.flatMap((record) => record.items),
        result.antecedent,
        result.consequent,
      ]));
      const items = [
        result.antecedent,
        result.consequent,
        ...allItems.filter((item) => item !== result.antecedent && item !== result.consequent),
      ].filter((item, index, list) => list.indexOf(item) === index).slice(0, 8);
      const positions = items.map((_, i) => {
        const angle = Math.PI * 0.5 + (i / Math.max(1, items.length)) * Math.PI * 2;
        return new T.Vector3(Math.cos(angle) * 2.0, 1.35, Math.sin(angle) * 2.0);
      });
      const antIndex = items.indexOf(result.antecedent);
      const consIndex = items.indexOf(result.consequent);
      itemNodes.forEach((mesh, i) => {
        const pos = positions[i];
        mesh.visible = !!pos;
        if (!pos) return;
        mesh.position.copy(pos);
        const isAnt = i === antIndex;
        const isCons = i === consIndex;
        paint(mesh, isAnt ? p.warn : isCons ? p.done : p.accent2);
        setOpacity(mesh, isAnt || isCons ? 1 : 0.68);
        mesh.scale.setScalar(isAnt || isCons ? 1.2 : 0.88);
      });
      const shownIds = new Set(result.shownRecords.map((record) => record.id));
      const visibleTokenCount = Math.min(10, records.length);
      const tokenSpacing =
        visibleTokenCount > 1 ? Math.min(0.42, 4.0 / (visibleTokenCount - 1)) : 0.42;
      recordTokens.forEach((token, i) => {
        const record = records[i];
        if (!record) {
          token.visible = false;
          return;
        }
        token.visible = true;
        const hasA = record.items.includes(result.antecedent);
        const hasB = record.items.includes(result.consequent);
        const shown = shownIds.has(record.id);
        const active = result.activeId === record.id;
        const color = hasA && hasB ? p.done : hasA ? p.warn : hasB ? p.accent2 : p.muted;
        paint(token, active ? p.warn : color);
        setOpacity(token, active ? 1 : shown ? 0.84 : 0.2);
        token.position.set(
          (i - (visibleTokenCount - 1) / 2) * tokenSpacing,
          active ? 0.72 : 0.5,
          1.5,
        );
        token.scale.setScalar(active ? 1.25 : 1);
      });
      const from = positions[antIndex];
      const to = positions[consIndex];
      if (from && to) {
        const dir = to.clone().sub(from);
        currentFrom = from.clone();
        currentTo = to.clone();
        currentFrom.y += 0.16;
        currentTo.y += 0.16;
        placeLink(direction, currentFrom, currentTo, 0.03 + result.support * 0.18);
        const normal = dir.clone().normalize();
        arrow.visible = true;
        arrow.position.copy(currentFrom).lerp(currentTo, 0.76);
        arrow.quaternion.setFromUnitVectors(UP, normal);
        directionPulse.visible = result.confidence !== null;
        directionVisible = result.confidence !== null;
      } else {
        direction.visible = false;
        arrow.visible = false;
        directionPulse.visible = false;
        directionVisible = false;
      }
      const confidence = result.confidence ?? 0;
      const fillHeight = Math.max(0.04, confidence * 1.8);
      confidenceFill.visible = result.confidence !== null;
      confidenceFill.scale.y = fillHeight;
      confidenceFill.position.y = 0.25 + fillHeight / 2;
      paint(confidenceFill, confidence >= 0.7 ? p.done : confidence >= 0.4 ? p.warn : p.err);
      primary.sub = `支持度 ${(result.support * 100).toFixed(0)}% · 置信度 ${result.confidence === null ? "--" : (result.confidence * 100).toFixed(0) + "%"}`;
      primary.accent = confidence >= 0.7 ? p.doneCss : p.warnCss;
      const itemLabels = items.map((item, i) => ({
        pos: new T.Vector3(positions[i].x, 1.72, positions[i].z),
        title: item,
        sub: i === antIndex ? "前件" : i === consIndex ? "后件" : undefined,
        accent: cssColor(i === antIndex ? p.warn : i === consIndex ? p.done : p.accent2),
        level: "hint" as const,
      }));
      const confidenceLabel = {
        pos: new T.Vector3(3.1, 2.42, -0.2),
        title: "置信度",
        sub: result.confidence === null ? "--" : `${(result.confidence * 100).toFixed(0)}%`,
        accent: cssColor(confidence >= 0.7 ? p.done : confidence >= 0.4 ? p.warn : p.err),
        level: "hint" as const,
      };
      s.labels.splice(0, s.labels.length, primary, ...itemLabels, confidenceLabel);
    };

    apply({ mode: "interactive", frame: 0, params: { antecedent: "甲", consequent: "乙", scope: "all", activeId: null } });
    const update = (input: unknown) => apply(input);
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (directionVisible && currentFrom && currentTo) {
        const t = (sec * 0.55) % 1;
        directionPulse.position.lerpVectors(currentFrom, currentTo, t);
        directionPulse.scale.setScalar(0.8 + Math.sin(t * Math.PI) * 0.4);
      }
      if (arrow.visible) arrow.scale.setScalar(1 + Math.sin(sec * 3) * 0.05);
    };
    return Object.assign(tick, { update });
  },

  "edu-knn": (s) => {
    return buildKnn3DScene(s);
  },

  "edu-cleaning": (s) => {
    const p = s.palette;
    const fallbackRecords = DEFAULT_CLEAN_RECORDS;
    let currentRecords = fallbackRecords;
    box(s.world, 6.4, 0.16, 3.1, p.floor, 0, 0.2, 0, 0.04);
    const stationXs = [-1.65, -0.3, 2.4];
    const cartridges = stationXs.map((x, i) => {
      const shell = box(s.world, 0.86, 1.05, 1.65, p.accent, x, 0.88, 0, 0.12, 0.22);
      const core = box(s.world, 0.5, 0.72, 1.25, i === 2 ? p.accent2 : p.done, x, 0.9, 0, 0.3);
      return { shell, core };
    });
    const codePlate = box(s.world, 0.24, 0.85, 1.35, p.warn, 1.04, 0.84, 0, 0.18);
    const maskCover = box(s.world, 0.12, 1.2, 1.7, p.accent2, 2.86, 0.9, 0, 0.2, 0.18);
    const discardTray = box(s.world, 1.2, 0.22, 0.7, p.err, -0.3, 0.38, 1.48, 0.15, 0.22);
    const tokens: T.Mesh[] = [];
    const ensureTokens = (count: number) => {
      while (tokens.length < count) {
        tokens.push(signalBall(s.world, 0.16, p.accent, 0, 0.9, 0));
      }
    };
    const label = {
      pos: new T.Vector3(0, 2.65, 0),
      title: "三层数据清洗台",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(label);
    let driven = false;
    let autoStage = 0;

    const apply = (input: unknown) => {
      const state = parseState(input);
      currentRecords = Array.isArray(state.params.records)
        ? cleanRecordsFrom(state.params)
        : fallbackRecords;
      ensureTokens(currentRecords.length);
      const fillMissing = paramBool(state.params, "fillMissing", false);
      const dedupe = paramBool(state.params, "dedupe", false);
      const mask = paramBool(state.params, "mask", false);
      const codeType = paramString(state.params, "codeType", "text") === "number" ? "number" as const : "text" as const;
      const flagStage = Math.max(
        fillMissing ? 1 : 0,
        dedupe ? 2 : 0,
        codeType === "number" ? 3 : 0,
        mask ? 4 : 0,
      );
      const stage = state.mode === "demo" ? clamp(state.frame, 0, 4) : flagStage;
      const seenCodes = new Set<string>();
      let duplicateCount = 0;
      let divertedCount = 0;
      const count = currentRecords.length;
      const zSpan = Math.min(2.6, Math.max(0, (count - 1) * 0.34));
      tokens.forEach((token, i) => {
        const record = currentRecords[i];
        if (!record) {
          token.visible = false;
          return;
        }
        token.visible = true;
        const duplicate = seenCodes.has(record.code);
        seenCodes.add(record.code);
        if (duplicate) duplicateCount++;
        const missing = record.score === null;
        const diverted = duplicate && dedupe && stage >= 2;
        const leadingZero = codeType === "number" && /^0/.test(record.code) && stage >= 3;
        let x: number;
        let z: number;
        if (diverted) {
          const slot = divertedCount++;
          x = -0.3 + ((slot % 3) - 1) * 0.32;
          z = 1.48 + Math.floor(slot / 3) * 0.2;
        } else {
          x = -3.05 + stage * 1.47;
          z = count > 1 ? (i / (count - 1) - 0.5) * zSpan : 0;
        }
        token.position.set(x, diverted ? 0.68 : 1.02, z);
        let color = p.accent;
        if (missing) color = fillMissing && stage >= 1 ? p.done : p.warn;
        if (duplicate) color = dedupe ? p.err : p.warn;
        if (leadingZero) color = p.err;
        if (mask && stage >= 4) color = p.accent2;
        paint(token, color);
        setOpacity(token, diverted ? 0.9 : missing && !fillMissing ? 0.92 : 0.84);
        token.scale.setScalar(leadingZero ? 0.78 : mask && stage >= 4 ? 1.12 : 1);
      });
      paint(cartridges[0].core, fillMissing && stage >= 1 ? p.done : p.muted, fillMissing ? 0.48 : 0.1);
      paint(cartridges[1].core, dedupe && stage >= 2 ? p.done : p.muted, dedupe ? 0.48 : 0.1);
      paint(cartridges[2].core, mask && stage >= 4 ? p.accent2 : p.muted, mask ? 0.48 : 0.1);
      paint(codePlate, codeType === "number" ? p.warn : p.muted, codeType === "number" ? 0.42 : 0.08);
      maskCover.visible = mask;
      setOpacity(maskCover, stage >= 4 ? 0.52 : 0.16);
      paint(discardTray, dedupe && stage >= 2 ? p.err : p.muted, dedupe ? 0.32 : 0.08);
      const result = cleanRecords(currentRecords, { fillMissing, dedupe, codeType, mask });
      label.sub = `${fillMissing ? "补齐" : "保留缺失"} · ${dedupe ? "去重" : "保留重复"} · ${mask ? "脱敏" : "明文"}`;
      label.accent = mask ? p.accentCss : dedupe ? p.warnCss : p.doneCss;
      const discardLabel = {
        pos: new T.Vector3(-0.3, 1.15, 1.62),
        title: "剔除托盘",
        sub: duplicateCount ? `${duplicateCount} 条重复` : "空",
        accent: p.errCss,
        level: "hint" as const,
      };
      const outputLabel = {
        pos: new T.Vector3(2.72, 1.62, 0),
        title: "输出",
        sub: `${result.rows.length} 条`,
        accent: p.doneCss,
        level: "hint" as const,
      };
      s.labels.splice(0, s.labels.length, label, discardLabel, outputLabel);
    };

    apply({ mode: "interactive", frame: 0, params: { fillMissing: false, dedupe: false, codeType: "text", mask: false, activeId: null } });
    const update = (input: unknown) => {
      driven = true;
      apply(input);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 1.1) % 5;
        if (next !== autoStage) {
          autoStage = next;
          apply({
            mode: "demo",
            frame: next,
            params: {
              records: currentRecords,
              fillMissing: next >= 1,
              dedupe: next >= 2,
              codeType: next >= 3 && next < 4 ? "number" : "text",
              mask: next >= 4,
            },
          });
        }
      }
      cartridges.forEach(({ core }, i) => {
        if (core.material instanceof T.MeshStandardMaterial && core.material.emissiveIntensity > 0.2) {
          core.scale.y = 1 + Math.sin(sec * 2.7 + i) * 0.025;
        }
      });
    };
    return Object.assign(tick, { update });
  },

  "edu-stream-sampling": (s) => {
    const p = s.palette;
    box(s.world, 5.15, 0.18, 1.05, p.muted, -1.45, 1.02, 0, 0.08);
    for (let i = 0; i < 19; i++) {
      signalBox(s.world, 0.035, 0.035, 0.12, p.accent2, -3.75 + i * 0.25, 1.14, 0.53, 0.64);
    }
    const gatePosts = [
      signalBox(s.world, 0.11, 2.05, 0.11, p.accent, 0.68, 1.55, -0.55, 0.88),
      signalBox(s.world, 0.11, 2.05, 0.11, p.accent, 0.68, 1.55, 0.55, 0.88),
      signalBox(s.world, 0.11, 0.11, 1.2, p.accent, 0.68, 2.55, 0, 0.88),
    ];
    const gateLamp = signalBall(s.world, 0.1, p.warn, 0.68, 2.68, 0, 0.95);
    const tokens: T.Mesh[] = [];
    const slots = Array.from({ length: 8 }, (_, i) =>
      signalBox(s.world, 0.3, 0.3, 0.16, p.muted, 1.82 + (i % 4) * 0.42, 1.22 + Math.floor(i / 4) * 0.48, 0, 0.82),
    );
    const tray = box(s.world, 5.2, 0.12, 0.55, p.floor, -0.4, 0.42, -0.82, 0.04);
    tray.userData.noShadow = true;
    const label = {
      pos: new T.Vector3(0, 3.02, 0),
      title: "流采样计时走带",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    const cacheLabel = {
      pos: new T.Vector3(2.46, 2.3, 0),
      title: "缓存队列",
      sub: "0/1",
      accent: p.warnCss,
      level: "hint" as const,
    };
    s.labels.push(label, cacheLabel);
    let driven = false;
    let currentFrame = 0;
    let currentParams = {
      events: DEFAULT_STREAM_EVENTS.slice(),
      rate: 3,
      capacity: 1,
      policy: "uniform" as "uniform" | "biased",
    };

    const apply = (frame: number, next: typeof currentParams) => {
      currentParams = next;
      const events = next.events;
      const frames = simulateStream(events, next.rate, next.capacity, next.policy);
      const activeFrame = clamp(frame, 0, frames.length - 1);
      currentFrame = activeFrame;
      const snapshot = frames[activeFrame];
      while (tokens.length < events.length) {
        tokens.push(signalBall(s.world, 0.135, p.muted, 0, 0, 0, 0.4));
      }
      const statusById = new Map(snapshot.eventStates.map((event) => [event.id, event.status]));
      const retainedOrder = new Map(snapshot.retainedIds.map((id, index) => [id, index]));
      const discardedOrder = new Map(snapshot.discardedIds.map((id, index) => [id, index]));
      const keptSpacing = snapshot.retainedIds.length > 1
        ? Math.min(0.34, 4.9 / (snapshot.retainedIds.length - 1))
        : 0.34;
      const droppedSpacing = snapshot.discardedIds.length > 1
        ? Math.min(0.25, 4.8 / (snapshot.discardedIds.length - 1))
        : 0.25;
      events.forEach((event, i) => {
        const token = tokens[i];
        token.visible = true;
        const state = statusById.get(event.id) ?? "unarrived";
        if (state === "retained") {
          const order = retainedOrder.get(event.id) ?? 0;
          token.position.set(-3.15 + order * keptSpacing, 0.68, -0.82);
          paint(token, p.done);
          setOpacity(token, 0.96);
          token.scale.setScalar(0.94);
        } else if (state === "discarded") {
          const order = discardedOrder.get(event.id) ?? 0;
          token.position.set(-3.1 + order * droppedSpacing, 0.44, 1.02 + (order % 2) * 0.12);
          paint(token, p.err);
          setOpacity(token, 0.86);
          token.scale.setScalar(0.86);
        } else if (state === "queued") {
          const order = Math.max(0, snapshot.queuedIds.indexOf(event.id));
          token.position.set(0.25 + order * 0.17, 1.28, (order % 2) * 0.2 - 0.1);
          paint(token, p.warn);
          setOpacity(token, 1);
          token.scale.setScalar(1.04);
        } else {
          const laneX = events.length > 1 ? -3.55 + (i / (events.length - 1)) * 4.0 : -1.55;
          token.position.set(laneX, 1.28, 0);
          paint(token, p.muted);
          setOpacity(token, 0.18);
          token.scale.setScalar(0.72);
        }
      });
      tokens.forEach((token, i) => {
        if (i >= events.length) token.visible = false;
      });
      slots.forEach((slot, i) => {
        const exists = i < next.capacity;
        slot.visible = exists;
        if (!exists) return;
        const eventId = snapshot.queuedIds[i] ?? "";
        slot.userData.eventId = eventId;
        const filled = !!eventId;
        paint(slot, filled ? p.warn : p.muted);
        setOpacity(slot, filled ? 0.98 : 0.26);
        slot.scale.setScalar(filled ? 1.06 : 0.92);
      });
      gatePosts.forEach((post) => paint(post, snapshot.discardedIds.length ? p.err : p.accent));
      label.sub = `${next.policy === "biased" ? "偏置" : "均匀"} · 速率 ${next.rate} · 缓存 ${next.capacity} · 留 ${snapshot.keptCount}/丢 ${snapshot.droppedCount}`;
      label.accent = snapshot.discardedIds.length ? p.warnCss : p.doneCss;
      cacheLabel.sub = snapshot.queuedIds.length
        ? `${shortText(snapshot.queuedIds.join("、"), 13)} · ${snapshot.queuedIds.length}/${next.capacity}`
        : `0/${next.capacity}`;
      cacheLabel.accent = snapshot.queuedIds.length ? p.warnCss : p.accentCss;
    };

    apply(0, currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const next = {
        events: streamEventsFrom(state.params),
        rate: Math.round(paramNumber(state.params, "rate", 3, 1, 8)),
        capacity: Math.round(paramNumber(state.params, "capacity", 1, 1, 8)),
        policy: paramString(state.params, "policy", "uniform") === "biased" ? "biased" as const : "uniform" as const,
      };
      apply(state.frame, next);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const total = simulateStream(
          currentParams.events,
          currentParams.rate,
          currentParams.capacity,
          currentParams.policy,
        ).length;
        const next = Math.floor(sec * 2.3) % total;
        if (next !== currentFrame) apply(next, currentParams);
      }
      gateLamp.scale.setScalar(1 + Math.sin(sec * 4) * 0.09);
      gatePosts[2].scale.y = 1 + Math.sin(sec * 2.3) * 0.02;
    };
    return Object.assign(tick, { update });
  },

  "edu-pathfinding": (s) => {
    const p = s.palette;
    const fallbackNodes = DEFAULT_PATH_NODES;
    let currentNodes = fallbackNodes;
    let nodePos = new Map<string, T.Vector3>();
    const layoutNodes = (nodes: typeof currentNodes) => {
      const xMin = Math.min(...nodes.map((node) => node.x));
      const xMax = Math.max(...nodes.map((node) => node.x));
      const yMin = Math.min(...nodes.map((node) => node.y));
      const yMax = Math.max(...nodes.map((node) => node.y));
      return new Map(nodes.map((node) => [
        node.id,
        new T.Vector3(
          -2.65 + ((node.x - xMin) / Math.max(1, xMax - xMin)) * 5.3,
          2.85 - ((node.y - yMin) / Math.max(1, yMax - yMin)) * 1.8,
          0.28,
        ),
      ]));
    };
    box(s.world, 5.85, 2.95, 0.08, p.accent2, 0, 1.96, 0, 0.1, 0.12);
    const pedestals = Array.from({ length: 20 }, () => {
      const mesh = box(s.world, 0.72, 0.1, 0.72, p.floor, 0, 0, 0.14, 0.06);
      mesh.visible = false;
      return mesh;
    });
    const nodeMeshes = Array.from({ length: 20 }, () => {
      const mesh = signalBall(s.world, 0.27, p.muted, 0, 0, 0.28);
      mesh.visible = false;
      return mesh;
    });
    const edgeMeshes = Array.from({ length: 40 }, () => unitLink(s.world, p.muted, false, 0.62));
    const pulse = signalBall(s.world, 0.11, p.warn, 0, 0, 0.44);
    pulse.visible = false;
    const primary = {
      pos: new T.Vector3(0, 3.55, 0),
      title: "最短路径松弛",
      sub: "",
      accent: p.doneCss,
      level: "primary" as const,
    };
    s.labels.push(primary);
    let pulseRoutes: { from: T.Vector3; to: T.Vector3 }[] = [];
    let driven = false;
    let currentTraceLength = 1;
    let currentFrame = 0;
    let currentEdges = DEFAULT_PATH_EDGES;
    let currentStartId = "A";
    let currentGoalId = "C";
    let selectedEdgeId: string | null = null;

    const apply = (input: unknown) => {
      const state = parseState(input);
      let nodes = pathNodesFrom(state.params);
      let edges = pathEdgesFrom(state.params);
      let startId = paramString(state.params, "startId", nodes[0]?.id ?? "A");
      let goalId = paramString(state.params, "goalId", nodes.at(-1)?.id ?? "C");
      selectedEdgeId = typeof state.params.selectedEdgeId === "string" ? state.params.selectedEdgeId : null;
      let trace: ReturnType<typeof dijkstraTrace>;
      try {
        trace = dijkstraTrace(nodes, edges, startId, goalId);
      } catch {
        nodes = fallbackNodes;
        edges = DEFAULT_PATH_EDGES;
        startId = "A";
        goalId = "C";
        trace = dijkstraTrace(nodes, edges, startId, goalId);
      }
      currentNodes = nodes;
      currentEdges = edges;
      currentStartId = startId;
      currentGoalId = goalId;
      nodePos = layoutNodes(nodes);
      currentTraceLength = trace.length;
      const activeFrame = clamp(state.frame, 0, trace.length - 1);
      currentFrame = activeFrame;
      const f = trace[activeFrame];
      const visited = new Set(f.visited);
      const pathEdges = new Set(f.done ? f.pathEdges : []);
      edgeMeshes.forEach((mesh, i) => {
        const edge = currentEdges[i];
        mesh.visible = false;
        if (!edge) return;
        const from = nodePos.get(edge.from);
        const to = nodePos.get(edge.to);
        if (!from || !to) return;
        const inPath = pathEdges.has(edge.id);
        const active = f.activeEdgeId === edge.id;
        const selected = selectedEdgeId === edge.id;
        const broken = edge.weight === null;
        const radius = inPath || active ? 0.075 : selected ? 0.06 : 0.042;
        placeLink(mesh, from, to, radius);
        paint(
          mesh,
          broken ? p.err : inPath ? p.done : active ? p.warn : selected ? p.accent2 : p.muted,
          inPath || active ? 0.62 : 0.12,
        );
        setOpacity(mesh, broken ? 0.34 : inPath || active ? 1 : selected ? 0.92 : 0.48);
      });
      pedestals.forEach((pedestal, i) => {
        const node = nodes[i];
        pedestal.visible = !!node;
        if (!node) return;
        const pos = nodePos.get(node.id)!;
        pedestal.position.set(pos.x, pos.y - 0.33, 0.14);
      });
      nodeMeshes.forEach((mesh, i) => {
        const node = nodes[i];
        mesh.visible = !!node;
        if (!node) return;
        const pos = nodePos.get(node.id)!;
        mesh.position.copy(pos);
        const current = f.currentNode === node.id;
        const isStart = node.id === startId;
        const isGoal = node.id === goalId;
        paint(
          mesh,
          current ? p.warn : visited.has(node.id) ? p.accent : isStart ? p.accent2 : isGoal && f.reachable ? p.done : p.muted,
          current ? 0.72 : 0.34,
        );
        setOpacity(mesh, current || visited.has(node.id) || isStart ? 1 : 0.68);
        mesh.scale.setScalar(current ? 1.35 : visited.has(node.id) ? 1.12 : 0.92);
        paint(pedestals[i], visited.has(node.id) ? p.accent : p.floor, visited.has(node.id) ? 0.25 : 0.05);
      });
      pulseRoutes = [];
      const edgeById = new Map(currentEdges.map((edge) => [edge.id, edge]));
      if (f.activeEdgeId) {
        const edge = edgeById.get(f.activeEdgeId);
        const from = edge ? nodePos.get(edge.from) : undefined;
        const to = edge ? nodePos.get(edge.to) : undefined;
        if (from && to) pulseRoutes = [{ from: from.clone().setZ(0.46), to: to.clone().setZ(0.46) }];
      } else if (f.done && f.pathEdges.length) {
        pulseRoutes = f.pathEdges.flatMap((edgeId) => {
          const edge = edgeById.get(edgeId);
          const from = edge ? nodePos.get(edge.from) : undefined;
          const to = edge ? nodePos.get(edge.to) : undefined;
          return from && to ? [{ from: from.clone().setZ(0.46), to: to.clone().setZ(0.46) }] : [];
        });
      }
      pulse.visible = pulseRoutes.length > 0;
      primary.title = f.done ? (f.reachable ? "最短路径完成" : "终点不可达") : "最短路径松弛";
      primary.sub = `帧 ${activeFrame + 1}/${trace.length} · 代价 ${f.totalCost ?? "--"}`;
      primary.accent = f.done && !f.reachable ? p.errCss : f.done ? p.doneCss : p.warnCss;
      const labelledNodes = nodes.length <= 8
        ? nodes
        : nodes.filter((node) => node.id === f.currentNode || node.id === startId || node.id === goalId);
      const nodeLabels = labelledNodes.map((node) => {
        const pos = nodePos.get(node.id)!;
        return {
          pos: new T.Vector3(pos.x, pos.y + 0.34, pos.z),
          title: node.id,
          sub: shortText(node.label.replace(node.id, "").trim(), 6) || undefined,
          accent: cssColor(node.id === startId ? p.accent2 : node.id === goalId ? p.done : p.accent),
          level: "hint" as const,
        };
      });
      const selectedEdge = selectedEdgeId ? edgeById.get(selectedEdgeId) : undefined;
      const from = selectedEdge ? nodePos.get(selectedEdge.from) : undefined;
      const to = selectedEdge ? nodePos.get(selectedEdge.to) : undefined;
      const edgeLabel = selectedEdge && from && to
        ? {
            pos: from.clone().lerp(to, 0.5).add(new T.Vector3(0, 0.26, 0.12)),
            title: `${selectedEdge.from}→${selectedEdge.to}`,
            sub: selectedEdge.weight === null ? "断路" : `权重 ${selectedEdge.weight}`,
            accent: selectedEdge.weight === null ? p.errCss : p.warnCss,
            level: "hint" as const,
          }
        : undefined;
      s.labels.splice(0, s.labels.length, primary, ...nodeLabels, ...(edgeLabel ? [edgeLabel] : []));
    };

    apply({
      mode: "interactive",
      frame: 0,
      params: {
        nodes: fallbackNodes,
        edges: DEFAULT_PATH_EDGES,
        startId: "A",
        goalId: "C",
        selectedEdgeId: "E_AC",
      },
    });
    const update = (input: unknown) => {
      driven = true;
      apply(input);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 1.35) % currentTraceLength;
        if (next !== currentFrame) {
          apply({
            mode: "demo",
            frame: next,
            params: {
              nodes: currentNodes,
              edges: currentEdges,
              startId: currentStartId,
              goalId: currentGoalId,
              selectedEdgeId,
            },
          });
        }
      }
      const total = pulseRoutes.reduce((sum, route) => sum + route.from.distanceTo(route.to), 0);
      if (pulseRoutes.length && total > 1e-4) {
        let distance = (sec * 0.55 * Math.max(1, total / 2.5)) % total;
        for (const route of pulseRoutes) {
          const len = route.from.distanceTo(route.to);
          if (distance <= len) {
            pulse.position.lerpVectors(route.from, route.to, distance / Math.max(1e-4, len));
            break;
          }
          distance -= len;
        }
        pulse.scale.setScalar(0.85 + Math.sin(sec * 4) * 0.08);
      }
    };
    return Object.assign(tick, { update });
  },

  "edu-sequence": (s) => {
    const p = s.palette;
    const stationX = [-2.25, -0.75, 0.75, 2.25];
    const trays = stationX.map((x) => box(s.world, 0.98, 0.28, 0.86, p.accent, x, 0.48, 0, 0.14));
    stationX.slice(1).forEach((x, i) => {
      link(s.world, new T.Vector3(stationX[i] + 0.5, 0.62, 0), new T.Vector3(x - 0.5, 0.62, 0), p.muted, 0.035);
    });
    const numberPlates = stationX.map((x) => signalBox(s.world, 0.34, 0.28, 0.18, p.accent2, x, 0.91, 0.31, 0.86));
    const head = signalBall(s.world, 0.17, p.warn, stationX[0], 1.0, 0.2);
    const primary = {
      pos: new T.Vector3(0, 2.35, 0),
      title: "顺序执行流水线",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    const stationNames = ["输入 a", "输入 b", "运算", "输出"];
    const stationLabels = stationX.map((x, i) => ({
      pos: new T.Vector3(x, 1.32, 0),
      title: "①②③④"[i] + " " + stationNames[i],
      sub: "",
      accent: i === 2 ? p.warnCss : p.accentCss,
      level: "hint" as const,
    }));
    s.labels.push(primary, ...stationLabels);
    let driven = false;
    let currentFrame = 0;
    let currentTraceLength = 1;
    let currentParams = { first: "12", second: "3", convertInt: false };

    const apply = (frame: number, next: typeof currentParams) => {
      currentParams = next;
      let trace: ReturnType<typeof sequenceTrace>;
      try {
        trace = sequenceTrace([next.first, next.second], next.convertInt);
      } catch {
        trace = sequenceTrace(["12", "3"], false);
      }
      currentTraceLength = trace.length;
      const activeFrame = clamp(frame, 0, trace.length - 1);
      currentFrame = activeFrame;
      const f = trace[activeFrame];
      const activeStation = f.line === 0
        ? f.consumedCount === 0 ? 0 : 1
        : f.line === 1
          ? 1
          : f.line === 2
            ? 2
            : 3;
      trays.forEach((tray, i) => {
        const failed = !!f.error && i === activeStation;
        const current = i === activeStation;
        const completed = i < activeStation;
        paint(tray, failed ? p.err : current ? p.warn : completed ? p.done : p.muted, current ? 0.52 : completed ? 0.28 : 0.08);
        setOpacity(tray, current || completed ? 1 : 0.58);
        tray.position.y = current ? 0.57 : 0.48;
        paint(numberPlates[i], failed ? p.err : current ? p.warn : completed ? p.done : p.muted);
        setOpacity(numberPlates[i], current || completed ? 0.94 : 0.32);
      });
      head.position.set(stationX[activeStation], f.error ? 0.84 : 1.02, 0.22);
      paint(head, f.error ? p.err : p.warn);
      stationLabels[0].sub = `a="${shortText(next.first, 6)}"`;
      stationLabels[1].sub = `b="${shortText(next.second, 6)}"`;
      stationLabels[2].sub = next.convertInt ? "int 相加" : "字符串拼接";
      const answer = f.error
        ? "类型错误"
        : f.vars.ans !== undefined
          ? String(f.vars.ans)
          : f.out.at(-1) ?? "等待";
      stationLabels[3].sub = shortText(answer, 8);
      primary.sub = `帧 ${activeFrame + 1}/${trace.length} · ${shortText(f.label, 18)}`;
      primary.accent = f.error ? p.errCss : activeStation === 3 ? p.doneCss : p.accentCss;
      primary.title = f.error ? "顺序执行 · 类型错误" : activeStation === 3 ? "顺序执行 · 已输出" : "顺序执行流水线";
    };

    apply(0, currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const next = {
        first: paramString(state.params, "first", "12"),
        second: paramString(state.params, "second", "3"),
        convertInt: paramBool(state.params, "convertInt", false),
      };
      apply(state.frame, next);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 1.7) % currentTraceLength;
        if (next !== currentFrame) apply(next, currentParams);
      }
      head.scale.setScalar(1 + Math.sin(sec * 3.3) * 0.08);
    };
    return Object.assign(tick, { update });
  },

  "edu-flowchart": (s) => {
    const p = s.palette;
    const nodes = DEFAULT_FLOW_NODES;
    const xMin = Math.min(...nodes.map((node) => node.x));
    const xMax = Math.max(...nodes.map((node) => node.x));
    const yMin = Math.min(...nodes.map((node) => node.y));
    const yMax = Math.max(...nodes.map((node) => node.y));
    const nodePos = new Map(nodes.map((node) => [
      node.id,
      new T.Vector3(
        -2.5 + ((node.x - xMin) / Math.max(1, xMax - xMin)) * 5.0,
        2.88 - ((node.y - yMin) / Math.max(1, yMax - yMin)) * 1.95,
        0.24,
      ),
    ]));
    box(s.world, 5.8, 3.08, 0.08, p.floor, 0, 1.9, -0.06, 0.05);
    const nodeMeshes = nodes.map((node) => {
      const pos = nodePos.get(node.id)!;
      if (node.kind === "start" || node.kind === "end") {
        const mesh: T.Mesh = new T.Mesh(
          new T.CylinderGeometry(0.34, 0.34, 0.22, 24),
          surfaceMaterial(node.kind === "start" ? p.done : p.accent2, 0.3),
        );
        mesh.rotation.x = Math.PI / 2;
        mesh.position.copy(pos);
        s.world.add(mesh);
        return mesh;
      }
      if (node.kind === "decision") {
        const mesh = box(s.world, 0.72, 0.72, 0.22, p.warn, pos.x, pos.y, pos.z, 0.32);
        mesh.rotation.z = Math.PI / 4;
        return mesh;
      }
      return box(s.world, 1.0, 0.5, 0.22, node.kind === "output" ? p.accent2 : p.accent, pos.x, pos.y, pos.z, 0.24);
    });
    const edgeSegments = DEFAULT_FLOW_EDGES.map(() => [
      unitLink(s.world, p.muted, false, 0.56),
      unitLink(s.world, p.muted, false, 0.56),
    ]);
    const missingGhost = unitLink(s.world, p.err, true, 0.86);
    const pulse = signalBall(s.world, 0.1, p.warn, 0, 0, 0.42);
    pulse.visible = false;
    const primary = {
      pos: new T.Vector3(0, 3.58, 0),
      title: "流程图执行",
      sub: "",
      accent: p.doneCss,
      level: "primary" as const,
    };
    s.labels.push(primary);
    let pulsePoints: T.Vector3[] = [];
    let driven = false;
    let currentFrame = 0;
    let currentTraceLength = 1;
    let currentParams = { limit: 3, budget: 16, missingFalseBranch: false };

    const routeFor = (from: T.Vector3, to: T.Vector3, edgeId: string) => {
      if (edgeId === "FE4") {
        const outer = new T.Vector3(3.08, (from.y + to.y) / 2, 0.08);
        return [from.clone(), outer, to.clone()];
      }
      return [from.clone(), to.clone()];
    };

    const apply = (frame: number, next: typeof currentParams) => {
      currentParams = next;
      const trace = flowchartTrace(next.limit, next.budget, next.missingFalseBranch);
      currentTraceLength = trace.length;
      const activeFrame = clamp(frame, 0, trace.length - 1);
      currentFrame = activeFrame;
      const f = trace[activeFrame];
      const invalid = f.status === "invalid";
      const traversedEdges = new Set(
        trace.slice(0, activeFrame + 1).map((step) => step.edgeId).filter((value): value is string => !!value),
      );
      const visitedNodes = new Set(trace.slice(0, activeFrame + 1).map((step) => step.nodeId));

      DEFAULT_FLOW_EDGES.forEach((edge, i) => {
        const hidden = edge.id === "FE5" && next.missingFalseBranch;
        const from = nodePos.get(edge.from);
        const to = nodePos.get(edge.to);
        if (hidden || !from || !to) {
          edgeSegments[i].forEach((mesh) => (mesh.visible = false));
          return;
        }
        const points = routeFor(from, to, edge.id);
        edgeSegments[i].forEach((mesh, segmentIndex) => {
          const a = points[segmentIndex];
          const b = points[segmentIndex + 1];
          if (!a || !b) {
            mesh.visible = false;
            return;
          }
          placeLink(mesh, a, b, 0.042);
          const active = f.edgeId === edge.id;
          const traversed = traversedEdges.has(edge.id);
          paint(mesh, active ? p.warn : traversed ? p.done : p.muted, active ? 0.66 : traversed ? 0.42 : 0.1);
          setOpacity(mesh, active ? 1 : traversed ? 0.9 : 0.42);
        });
      });
      if (next.missingFalseBranch) {
        const from = nodePos.get("N3");
        const to = nodePos.get("N5");
        if (from && to) {
          placeLink(missingGhost, from.clone().setZ(0.34), to.clone().setZ(0.34), 0.052);
          missingGhost.visible = true;
        }
      } else {
        missingGhost.visible = false;
      }
      nodeMeshes.forEach((mesh, i) => {
        const node = nodes[i];
        const current = !invalid && f.nodeId === node.id;
        const error = invalid && f.errorNodeId === node.id;
        const visited = visitedNodes.has(node.id);
        const baseColor = node.kind === "decision" ? p.warn : node.kind === "start" ? p.done : p.accent;
        paint(mesh, error ? p.err : current ? p.warn : visited ? p.done : baseColor, error || current ? 0.7 : visited ? 0.4 : 0.16);
        setOpacity(mesh, error || current || visited ? 1 : 0.66);
        mesh.scale.setScalar(error || current ? 1.15 : visited ? 1.04 : 0.94);
      });
      pulsePoints = [];
      if (!invalid && f.edgeId) {
        const edge = DEFAULT_FLOW_EDGES.find((item) => item.id === f.edgeId);
        const from = edge ? nodePos.get(edge.from) : undefined;
        const to = edge ? nodePos.get(edge.to) : undefined;
        if (edge && from && to) {
          pulsePoints = routeFor(from, to, edge.id).map((point) => point.clone().setZ(0.43));
        }
      }
      if (!pulsePoints.length) {
        const currentPos = nodePos.get(invalid ? f.errorNodeId ?? f.nodeId : f.nodeId);
        if (currentPos) pulsePoints = [currentPos.clone().setZ(0.43)];
      }
      pulse.visible = pulsePoints.length > 0;
      const statusText =
        f.status === "done"
          ? "正常结束"
          : f.status === "limited"
            ? "预算保护"
            : f.status === "invalid"
              ? "结构错误"
              : "执行中";
      primary.title = invalid ? "流程图校验失败" : "流程图执行";
      primary.sub = `${statusText} · 帧 ${activeFrame + 1}/${trace.length}`;
      primary.accent = invalid || f.status === "limited" ? p.errCss : f.status === "done" ? p.doneCss : p.accentCss;
      const nodeLabels = nodes.map((node) => {
        const pos = nodePos.get(node.id)!;
        return {
          pos: new T.Vector3(pos.x, pos.y + (node.kind === "decision" ? 0.55 : 0.36), pos.z),
          title: node.id,
          sub: shortText(node.label, 11),
          accent: node.id === f.errorNodeId ? p.errCss : cssColor(node.kind === "decision" ? p.warn : p.accent2),
          level: "hint" as const,
        };
      });
      s.labels.splice(0, s.labels.length, primary, ...nodeLabels);
    };

    apply(0, currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const next = {
        limit: Math.round(paramNumber(state.params, "limit", 3, 0, 10)),
        budget: Math.round(paramNumber(state.params, "budget", 16, 1, 30)),
        missingFalseBranch: paramBool(state.params, "missingFalseBranch", false),
      };
      apply(state.frame, next);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 1.45) % currentTraceLength;
        if (next !== currentFrame) apply(next, currentParams);
      }
      if (pulsePoints.length > 1) {
        const totalSegments = pulsePoints.length - 1;
        const progress = ((sec * 0.75) % totalSegments);
        const index = Math.min(totalSegments - 1, Math.floor(progress));
        pulse.position.lerpVectors(pulsePoints[index], pulsePoints[index + 1], progress - index);
      } else if (pulsePoints.length === 1) {
        pulse.position.copy(pulsePoints[0]);
      }
      if (pulse.visible) pulse.scale.setScalar(0.85 + Math.sin(sec * 3.5) * 0.08);
    };
    return Object.assign(tick, { update });
  },

  "edu-encoding": (s) => {
    const p = s.palette;
    const defaultDots = [1, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1];
    box(s.world, 5.9, 0.12, 2.6, p.floor, 0, 0.26, 0, 0.04);
    box(s.world, 0.08, 2.5, 0.18, p.muted, 0, 1.62, 0, 0.08);
    const drawers = Array.from({ length: 24 }, (_, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = -2.62 + col * 0.72;
      const y = 2.62 - row * 0.28;
      const body = box(s.world, 0.58, 0.19, 0.42, p.accent, x, y, 0, 0.12);
      const front = signalBox(s.world, 0.48, 0.055, 0.025, p.accent2, x, y, 0.224, 0.84);
      return { body, front, home: new T.Vector3(x, y, 0) };
    });
    const selectedBits = Array.from({ length: 8 }, (_, i) =>
      signalBox(s.world, 0.17, 0.2, 0.05, p.muted, -2.55 + i * 0.22, 0.5, 0.28, 0.9),
    );
    const pixels = Array.from({ length: 64 }, (_, i) => {
      const col = i % 8;
      const row = Math.floor(i / 8);
      return signalBox(s.world, 0.23, 0.23, 0.08, p.muted, 0.68 + col * 0.3, 2.52 - row * 0.3, 0.12, 0.9);
    });
    const primary = {
      pos: new T.Vector3(0, 3.25, 0),
      title: "编码模式对照台",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    const byteLabel = {
      pos: new T.Vector3(-1.62, 3.02, 0),
      title: "UTF-8 字节抽屉",
      sub: "",
      accent: p.warnCss,
      level: "hint" as const,
    };
    const bitmapLabel = {
      pos: new T.Vector3(1.7, 3.02, 0),
      title: "位图像素阵列",
      sub: "",
      accent: p.accentCss,
      level: "hint" as const,
    };
    s.labels.push(primary, byteLabel, bitmapLabel);
    let selectedFront: T.Mesh | undefined;
    let driven = false;
    let currentParams = {
      adapter: "utf8" as "utf8" | "bitmap",
      text: "中",
      width: 4,
      height: 4,
      bitDepth: 1 as 1 | 8 | 24,
      selectedByte: 0,
      dots: defaultDots.slice(),
    };

    const apply = (next: typeof currentParams) => {
      currentParams = next;
      let utf8: ReturnType<typeof inspectUtf8>;
      try {
        utf8 = inspectUtf8(next.text, next.selectedByte);
      } catch {
        utf8 = inspectUtf8("中", 0);
      }
      let bitmap: ReturnType<typeof inspectBitmap>;
      try {
        bitmap = inspectBitmap(
          next.width,
          next.height,
          next.bitDepth,
          next.bitDepth === 1 ? next.dots : undefined,
        );
      } catch {
        bitmap = inspectBitmap(4, 4, 1, defaultDots);
      }
      const selectedByte = clamp(next.selectedByte, 0, Math.max(0, utf8.bytes.length - 1));
      selectedFront = undefined;
      drawers.forEach(({ body, front, home }, i) => {
        const exists = i < utf8.bytes.length;
        body.visible = exists;
        front.visible = exists;
        if (!exists) return;
        const selected = i === selectedByte && next.adapter === "utf8";
        const pulled = selected ? 0.14 : 0;
        body.position.set(home.x, home.y, pulled);
        front.position.set(home.x, home.y, pulled + 0.224);
        paint(body, selected ? p.warn : next.adapter === "utf8" ? p.accent : p.muted, selected ? 0.5 : 0.1);
        setOpacity(body, next.adapter === "utf8" ? 1 : 0.38);
        const byte = utf8.bytes[i];
        paint(front, selected ? p.warn : next.adapter === "utf8" && (byte & 0x0f) ? p.accent2 : p.muted);
        setOpacity(front, next.adapter === "utf8" ? 0.94 : 0.28);
        front.scale.x = selected ? 1.08 : 1;
        if (selected) selectedFront = front;
      });
      const selectedHex = utf8.hex[selectedByte] ?? "00";
      selectedBits.forEach((mesh, i) => {
        const exists = next.adapter === "utf8";
        mesh.visible = exists;
        if (!exists) return;
        const bitText = utf8.bits[selectedByte] ?? "00000000";
        const on = bitText[i] === "1";
        paint(mesh, on ? p.accent : p.muted);
        setOpacity(mesh, on ? 0.98 : 0.42);
        mesh.scale.setScalar(on ? 1.05 : 0.82);
      });
      const cols = Math.min(bitmap.width, 8);
      const rows = Math.min(bitmap.height, 8);
      const visiblePixels = Math.min(64, cols * rows);
      pixels.forEach((mesh, i) => {
        const exists = i < visiblePixels;
        mesh.visible = exists;
        if (!exists) return;
        const col = i % cols;
        const row = Math.floor(i / cols);
        mesh.position.set(0.68 + col * 0.3, 2.52 - row * 0.3, 0.12);
        const sample = bitmap.sampleBytes[(row * cols + col) % Math.max(1, bitmap.sampleBytes.length)] ?? 0;
        let on = ((sample >> ((row + col) % 8)) & 1) === 1;
        if (bitmap.bitDepth === 1) {
          const dotIndex = row * cols + col;
          on = dotIndex < next.dots.length
            ? next.dots[dotIndex] === 1
            : col === 0 || col === cols - 1 || row === 0 || row === rows - 1;
        }
        const color =
          next.adapter !== "bitmap"
            ? p.muted
            : bitmap.bitDepth === 1
              ? on ? p.accent : p.muted
              : bitmap.bitDepth === 8
                ? on ? p.accent2 : p.muted
                : [p.warn, p.accent, p.accent2][(row + col) % 3];
        paint(mesh, color);
        setOpacity(mesh, next.adapter === "bitmap" ? on || bitmap.bitDepth === 24 ? 0.94 : 0.32 : 0.2);
        mesh.scale.setScalar(bitmap.bitDepth === 1 && !on ? 0.78 : 1);
      });
      byteLabel.sub = `${utf8.byteCount} 字节 · #${selectedByte} 0x${selectedHex}`;
      byteLabel.accent = next.adapter === "utf8" ? p.warnCss : cssColor(p.muted);
      bitmapLabel.sub = `${bitmap.width}×${bitmap.height} · ${bitmap.bitDepth}bit · ${bitmap.totalBytes}B`;
      bitmapLabel.accent = next.adapter === "bitmap" ? p.accentCss : cssColor(p.muted);
      primary.sub = next.adapter === "utf8" ? "当前模式：UTF-8 字节抽屉" : "当前模式：位图像素阵列";
      primary.accent = next.adapter === "utf8" ? p.warnCss : p.accentCss;
    };

    apply(currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const rawDepth = Math.round(paramNumber(state.params, "bitDepth", 1, 1, 24));
      const bitDepth: 1 | 8 | 24 = rawDepth === 24 ? 24 : rawDepth === 8 ? 8 : 1;
      apply({
        adapter: paramString(state.params, "adapter", "utf8") === "bitmap" ? "bitmap" : "utf8",
        text: paramString(state.params, "text", "中"),
        width: Math.round(paramNumber(state.params, "width", 4, 1, 64)),
        height: Math.round(paramNumber(state.params, "height", 4, 1, 64)),
        bitDepth,
        selectedByte: Math.round(paramNumber(state.params, "selectedByte", 0, 0, 1024)),
        dots: pixelDotsFrom(state.params) ?? currentParams.dots.slice(),
      });
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven && Math.floor(sec / 4) % 2 === 1 && currentParams.adapter === "utf8") {
        apply({ ...currentParams, adapter: "bitmap" });
      } else if (!driven && Math.floor(sec / 4) % 2 === 0 && currentParams.adapter === "bitmap") {
        apply({ ...currentParams, adapter: "utf8" });
      }
      if (selectedFront) selectedFront.scale.z = 1 + Math.sin(sec * 3.4) * 0.1;
    };
    return Object.assign(tick, { update });
  },

  "edu-binary": (s) => {
    const p = s.palette;
    const weights = [128, 64, 32, 16, 8, 4, 2, 1];
    const xs = weights.map((_, i) => (i - 3.5) * 0.84);
    const boardColor = s.theme === "dark" ? 0xe2d9c7 : p.object;
    box(s.world, 7.1, 0.28, 3.0, boardColor, 0, 0.32, 0, 0.12);
    box(s.world, 7.22, 0.1, 0.18, p.muted, 0, 0.3, 1.45, 0.08);
    box(s.world, 7.22, 0.1, 0.18, p.muted, 0, 0.3, -1.45, 0.08);
    box(s.world, 0.18, 0.1, 2.8, p.muted, -3.55, 0.3, 0, 0.08);
    box(s.world, 0.18, 0.1, 2.8, p.muted, 3.55, 0.3, 0, 0.08);
    for (const x of [-3.18, 3.18]) {
      box(s.world, 0.52, 0.16, 0.56, p.muted, x, 0.1, 1.05, 0.05);
      box(s.world, 0.52, 0.16, 0.56, p.muted, x, 0.1, -1.05, 0.05);
    }

    const etchCanvas = document.createElement("canvas");
    etchCanvas.width = 1024;
    etchCanvas.height = 160;
    const etch = etchCanvas.getContext("2d")!;
    const darkTheme = s.theme === "dark";
    etch.clearRect(0, 0, 1024, 160);
    etch.fillStyle = darkTheme ? "rgba(25,36,52,.86)" : "rgba(226,232,240,.9)";
    etch.textAlign = "center";
    etch.font = "700 54px ui-monospace, Consolas, monospace";
    weights.forEach((weight, i) => {
      const planeX = xs[i];
      const px = ((planeX + 3.25) / 6.5) * 1024;
      etch.fillText(String(weight), px, 72);
    });
    etch.font = "600 32px system-ui, sans-serif";
    etch.fillText("8421 位权", 512, 136);
    const etchTexture = new T.CanvasTexture(etchCanvas);
    etchTexture.colorSpace = T.SRGBColorSpace;
    etchTexture.anisotropy = 4;
    const etchMaterial = new T.MeshBasicMaterial({
      map: etchTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    etchMaterial.addEventListener("dispose", () => etchTexture.dispose());
    const etchedPlate = new T.Mesh(new T.PlaneGeometry(6.5, 0.42), etchMaterial);
    etchedPlate.rotation.x = -Math.PI / 2;
    etchedPlate.position.set(0, 0.475, 0.72);
    etchedPlate.userData.noShadow = true;
    s.world.add(etchedPlate);

    const metalMaterial = new T.MeshStandardMaterial({
      color: p.muted,
      roughness: 0.46,
      metalness: 0.78,
      envMapIntensity: 0.34,
    });
    const switches = xs.map((x) => {
      box(s.world, 0.54, 0.07, 0.58, p.muted, x, 0.49, -0.12, 0.08);
      const pivot = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.62, 18), metalMaterial);
      pivot.rotation.x = Math.PI / 2;
      pivot.position.set(x, 0.64, -0.12);
      s.world.add(pivot);
      const lever = new T.Group();
      lever.position.set(x, 0.65, -0.12);
      s.world.add(lever);
      const arm = box(lever, 0.09, 0.55, 0.12, p.accent2, 0, 0.275, 0, 0.18);
      const knob = ball(lever, 0.09, p.muted, 0, 0.56, 0, 0.24);
      return { lever, arm, knob };
    });

    const leds = xs.map((x) => {
      box(s.world, 0.3, 0.2, 0.3, p.muted, x, 0.84, -0.96, 0.08);
      const stem = new T.Mesh(new T.CylinderGeometry(0.065, 0.065, 0.56, 14), metalMaterial);
      stem.position.set(x, 1.18, -0.96);
      s.world.add(stem);
      const hood = new T.Mesh(new T.TorusGeometry(0.14, 0.045, 10, 24), metalMaterial);
      hood.position.set(x, 1.47, -0.94);
      s.world.add(hood);
      const bulb = signalBall(s.world, 0.115, p.muted, x, 1.68, -0.96);
      const haloMaterial = new T.MeshBasicMaterial({
        color: p.err,
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      });
      haloMaterial.userData.signal = true;
      const halo = new T.Mesh(new T.TorusGeometry(0.17, 0.025, 8, 24), haloMaterial);
      halo.position.set(x, 1.68, -0.98);
      halo.visible = false;
      s.world.add(halo);
      const flipDot = signalBall(s.world, 0.06, p.err, x, 1.92, -0.96, 0.96);
      flipDot.visible = false;
      return { bulb, halo, flipDot };
    });

    const traces = xs.map((x) => {
      const points = [
        new T.Vector3(x, 0.56, -0.05),
        new T.Vector3(x, 0.56, -0.42),
        new T.Vector3(x, 1.04, -0.72),
        new T.Vector3(x, 1.38, -0.96),
      ];
      return points.slice(0, 3).map((point, i) => {
        const mesh = unitLink(s.world, p.muted, false, 0.52);
        placeLink(mesh, point, points[i + 1], 0.032);
        return mesh;
      });
    });

    const primary = {
      pos: new T.Vector3(0, 2.78, -0.25),
      title: "8 位 8421 位权板",
      sub: "拨杆=原码 · LED=接收位",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(primary);
    let currentReceived = [0, 0, 0, 0, 0, 0, 0, 0];

    const apply = (input: unknown) => {
      const state = parseState(input);
      const rawBits = Array.isArray(state.params.bits)
        ? state.params.bits.filter((value): value is number => value === 0 || value === 1)
        : [];
      const bits = rawBits.length === 8 ? rawBits : [0, 0, 1, 0, 1, 0, 1, 0];
      const flipped = Array.isArray(state.params.flipped)
        ? [...new Set(state.params.flipped.filter((value): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 8))]
        : [];
      const result = inspectBinary8421(bits, flipped);
      currentReceived = result.receivedBits.slice();
      xs.forEach((_, i) => {
        const original = bits[i];
        const received = result.receivedBits[i];
        switches[i].lever.rotation.x = original ? -0.55 : 0.58;
        paint(switches[i].arm, original ? p.accent2 : p.muted, original ? 0.32 : 0.08);
        paint(switches[i].knob, original ? p.warn : p.muted, original ? 0.22 : 0.06);
        paint(leds[i].bulb, received ? p.done : p.muted);
        setOpacity(leds[i].bulb, received ? 0.98 : 0.34);
        leds[i].bulb.scale.setScalar(received ? 1 : 0.78);
        const isFlipped = flipped.includes(i);
        leds[i].halo.visible = isFlipped;
        leds[i].flipDot.visible = isFlipped;
        traces[i].forEach((segment) => {
          paint(segment, received ? p.warn : p.muted, received ? 0.48 : 0.06);
          setOpacity(segment, received ? 0.96 : 0.36);
        });
      });
      const receivedValue = parseInt(result.receivedBits.join(""), 2);
      const parityText = result.flippedCount === 0 ? "无翻转" : result.parityOk ? "漏检" : "校验报错";
      primary.sub = `十进制 ${result.decimal} · 接收 ${receivedValue} · ${parityText}`;
      primary.accent = result.flippedCount === 0 ? p.accentCss : result.parityOk ? p.warnCss : p.errCss;
      const firstFlip = flipped[0];
      const flipLabel = firstFlip !== undefined
        ? {
            pos: new T.Vector3(xs[firstFlip], 2.15, -0.96),
            title: `位 ${firstFlip} 翻转`,
            sub: `${bits[firstFlip]} → ${result.receivedBits[firstFlip]}`,
            accent: p.errCss,
            level: "hint" as const,
          }
        : undefined;
      s.labels.splice(0, s.labels.length, primary, ...(flipLabel ? [flipLabel] : []));
    };

    apply({ mode: "interactive", frame: 0, params: { bits: [0, 0, 1, 0, 1, 0, 1, 0], flipped: [] } });
    const update = (input: unknown) => apply(input);
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      leds.forEach((led, i) => {
        if (currentReceived[i]) led.bulb.scale.setScalar(1 + Math.sin(sec * 4.1 + i * 0.35) * 0.05);
        if (led.halo.visible) {
          led.halo.rotation.z = sec * 1.6;
          led.flipDot.scale.setScalar(0.9 + Math.sin(sec * 5 + i) * 0.12);
        }
      });
    };
    return Object.assign(tick, { update });
  },

  "edu-sort-search": (s) => {
    const p = s.palette;
    const algoNames: Record<SortAlgorithm, string> = {
      bubble: "冒泡排序",
      selection: "选择排序",
      insertion: "插入排序",
      linear: "顺序查找",
      binary: "二分查找",
    };
    box(s.world, 7.02, 0.16, 0.98, p.muted, 0, 0.3, 0, 0.08);
    for (let i = 0; i < 15; i++) {
      signalBox(s.world, 0.035, 0.045, 0.12, p.accent2, -3.5 + i * 0.5, 0.37, 0.55, 0.62);
    }
    const indexCanvas = document.createElement("canvas");
    indexCanvas.width = 1024;
    indexCanvas.height = 128;
    const indexCtx = indexCanvas.getContext("2d")!;
    const indexTexture = new T.CanvasTexture(indexCanvas);
    indexTexture.colorSpace = T.SRGBColorSpace;
    indexTexture.anisotropy = 4;
    const indexMaterial = new T.MeshBasicMaterial({
      map: indexTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    indexMaterial.addEventListener("dispose", () => indexTexture.dispose());
    const indexPlate = new T.Mesh(new T.PlaneGeometry(6.6, 0.26), indexMaterial);
    indexPlate.rotation.x = -Math.PI / 2;
    indexPlate.position.set(0, 0.405, 0.67);
    indexPlate.userData.noShadow = true;
    s.world.add(indexPlate);
    const bars = Array.from({ length: 12 }, () =>
      box(s.world, 0.5, 1, 0.52, p.accent, 0, 0.85, 0, 0.26),
    );
    const pointerA = new T.Mesh(new T.ConeGeometry(0.09, 0.27, 12), signalMaterial(p.warn));
    const pointerB = new T.Mesh(new T.ConeGeometry(0.09, 0.27, 12), signalMaterial(p.accent2));
    pointerA.rotation.z = Math.PI;
    pointerB.rotation.z = Math.PI;
    pointerA.visible = false;
    pointerB.visible = false;
    s.world.add(pointerA, pointerB);
    const compareLink = unitLink(s.world, p.warn, true, 0.62);
    const comparePulse = signalBall(s.world, 0.075, p.warn, 0, 0, 0.26);
    comparePulse.visible = false;
    const swapArc = new T.Mesh(
      new T.TorusGeometry(1, 0.055, 10, 36, Math.PI),
      signalMaterial(p.err),
    );
    swapArc.visible = false;
    s.world.add(swapArc);
    const swapPulses = [signalBall(s.world, 0.065, p.err, 0, 0, 0.16), signalBall(s.world, 0.065, p.err, 0, 0, 0.16)];
    swapPulses.forEach((mesh) => (mesh.visible = false));
    const rangeMasks = [
      signalBox(s.world, 1, 2.5, 0.05, p.muted, 0, 1.6, 0.3, 0.16),
      signalBox(s.world, 1, 2.5, 0.05, p.muted, 0, 1.6, 0.3, 0.16),
    ];
    rangeMasks.forEach((mask) => (mask.visible = false));
    const primary = {
      pos: new T.Vector3(0, 3.58, 0),
      title: "排序查找工作台",
      sub: "",
      accent: p.warnCss,
      level: "primary" as const,
    };
    s.labels.push(primary);
    let compareFrom: T.Vector3 | undefined;
    let compareTo: T.Vector3 | undefined;
    let arcInfo: { x: number; y: number; half: number; height: number } | undefined;
    let driven = false;
    let currentFrame = 0;
    let currentTraceLength = 1;
    let currentParams: { algo: SortAlgorithm; array: number[]; target: number } = {
      algo: "bubble",
      array: DEFAULT_SORT_ARRAY.slice(),
      target: 7,
    };
    let indexKey = "";

    const apply = (frame: number, next: typeof currentParams) => {
      currentParams = next;
      let trace: ReturnType<typeof sortSearchTrace>;
      try {
        trace = sortSearchTrace(next.array, next.algo, next.target);
      } catch {
        trace = sortSearchTrace(DEFAULT_SORT_ARRAY, "bubble", 7);
      }
      currentTraceLength = trace.length;
      const activeFrame = clamp(frame, 0, trace.length - 1);
      currentFrame = activeFrame;
      const f = trace[activeFrame];
      const n = f.array.length;
      const spacing = n > 8 ? 0.62 : 0.76;
      const xFor = (index: number) => (index - (n - 1) / 2) * spacing;
      const key = `${n}:${spacing}`;
      if (key !== indexKey) {
        indexKey = key;
        indexCtx.clearRect(0, 0, 1024, 128);
        indexCtx.fillStyle = s.theme === "dark" ? "rgba(241,245,249,.9)" : "rgba(15,23,42,.86)";
        indexCtx.textAlign = "center";
        indexCtx.font = "700 58px ui-monospace, Consolas, monospace";
        for (let i = 0; i < n; i++) indexCtx.fillText(String(i), ((xFor(i) + 3.3) / 6.6) * 1024, 88);
        indexTexture.needsUpdate = true;
      }
      const isSearch = next.algo === "linear" || next.algo === "binary";
      const sortDone = !isSearch && activeFrame === trace.length - 1;
      const minValue = Math.min(...f.array);
      const maxValue = Math.max(...f.array);
      const span = Math.max(1e-6, maxValue - minValue);
      const compareSet = new Set(f.compare);
      const swapSet = new Set(f.swap);
      const range = f.range;
      const tops = f.array.map((value, i) => {
        if (i >= bars.length) return 0.42;
        const height = 0.42 + ((value - minValue) / span) * 2.02;
        const bar = bars[i];
        const outside = !!range && (i < range[0] || i > range[1]);
        const compared = compareSet.has(i);
        const swapped = swapSet.has(i);
        const found = f.foundIndex === i;
        const color = found || sortDone ? p.done : swapped ? p.err : compared ? p.warn : outside ? p.muted : p.accent;
        paint(bar, color, found || sortDone ? 0.44 : swapped || compared ? 0.68 : 0.22);
        setOpacity(bar, outside ? 0.2 : 1);
        bar.position.set(xFor(i), 0.4 + height / 2, swapped ? (i === f.swap[0] ? 0.18 : -0.18) : 0);
        bar.scale.set(1, height, 1);
        return 0.4 + height;
      });
      bars.forEach((bar, i) => {
        if (i >= n) bar.visible = false;
        else bar.visible = true;
      });
      const firstCompare = f.compare[0];
      const secondCompare = f.compare[1];
      pointerA.visible = firstCompare !== undefined;
      pointerB.visible = secondCompare !== undefined;
      if (firstCompare !== undefined) {
        pointerA.position.set(xFor(firstCompare), (tops[firstCompare] ?? 0.5) + 0.29, 0.15);
        pointerA.scale.setScalar(1 + Math.sin(activeFrame * 0.9) * 0.04);
      }
      if (secondCompare !== undefined) {
        pointerB.position.set(xFor(secondCompare), (tops[secondCompare] ?? 0.5) + 0.29, 0.15);
        pointerB.scale.setScalar(1 + Math.sin(activeFrame * 0.9 + 1) * 0.04);
      }
      if (range) {
        const leftCount = range[0];
        const rightCount = n - 1 - range[1];
        if (leftCount > 0) {
          rangeMasks[0].visible = true;
          rangeMasks[0].position.set(xFor((leftCount - 1) / 2), 1.55, 0.31);
          rangeMasks[0].scale.set(leftCount * spacing, 1, 1);
        } else {
          rangeMasks[0].visible = false;
        }
        if (rightCount > 0) {
          rangeMasks[1].visible = true;
          rangeMasks[1].position.set(xFor((range[1] + 1 + n - 1) / 2), 1.55, 0.31);
          rangeMasks[1].scale.set(rightCount * spacing, 1, 1);
        } else {
          rangeMasks[1].visible = false;
        }
      } else {
        rangeMasks.forEach((mask) => (mask.visible = false));
      }
      if (firstCompare !== undefined && secondCompare !== undefined && f.swap.length === 0) {
        compareFrom = new T.Vector3(xFor(firstCompare), (tops[firstCompare] ?? 0.5) + 0.16, 0.25);
        compareTo = new T.Vector3(xFor(secondCompare), (tops[secondCompare] ?? 0.5) + 0.16, 0.25);
        placeLink(compareLink, compareFrom, compareTo, 0.022);
        comparePulse.position.copy(compareFrom).lerp(compareTo, 0.5);
        comparePulse.visible = true;
      } else {
        compareLink.visible = false;
        comparePulse.visible = false;
        compareFrom = undefined;
        compareTo = undefined;
      }
      if (f.swap.length === 2) {
        const [leftIndex, rightIndex] = f.swap.slice().sort((a, b) => a - b);
        const x0 = xFor(leftIndex);
        const x1 = xFor(rightIndex);
        const half = Math.max(0.25, Math.abs(x1 - x0) / 2);
        const baseY = Math.max(tops[leftIndex] ?? 0.5, tops[rightIndex] ?? 0.5) + 0.22;
        const archHeight = Math.max(0.34, half * 0.42);
        swapArc.visible = true;
        swapArc.position.set((x0 + x1) / 2, baseY, 0.06);
        swapArc.scale.set(half, archHeight, 1);
        arcInfo = { x: (x0 + x1) / 2, y: baseY, half, height: archHeight };
        swapPulses[0].position.set(x0, baseY, 0.18);
        swapPulses[1].position.set(x1, baseY, 0.18);
        swapPulses.forEach((mesh) => (mesh.visible = true));
      } else {
        swapArc.visible = false;
        swapPulses.forEach((mesh) => (mesh.visible = false));
        arcInfo = undefined;
      }
      primary.title = isSearch ? algoNames[next.algo] : `${algoNames[next.algo]} · 比较 / 交换`;
      primary.sub = `比较 ${f.comparisons} · 交换 ${f.swaps}${isSearch ? ` · 目标 ${next.target}` : ""}`;
      primary.accent = f.foundIndex !== null ? p.doneCss : f.swap.length ? p.errCss : f.compare.length ? p.warnCss : p.accentCss;
      let eventLabel: {
        pos: T.Vector3;
        title: string;
        sub?: string;
        accent: string;
        level: "hint";
      } | undefined;
      if (f.swap.length === 2) {
        const [a, b] = f.swap;
        eventLabel = {
          pos: new T.Vector3((xFor(a) + xFor(b)) / 2, Math.max(tops[a] ?? 0.5, tops[b] ?? 0.5) + 0.74, 0),
          title: `交换 [${a}] ↔ [${b}]`,
          sub: `${f.array[a]} ↔ ${f.array[b]}`,
          accent: p.errCss,
          level: "hint",
        };
      } else if (f.compare.length) {
        const [a, b] = f.compare;
        eventLabel = {
          pos: new T.Vector3(xFor(a), (tops[a] ?? 0.5) + 0.68, 0),
          title: b === undefined ? `比较 [${a}]` : `比较 [${a}] / [${b}]`,
          sub: b === undefined ? `值 ${f.array[a]}` : `${f.array[a]} vs ${f.array[b]}`,
          accent: p.warnCss,
          level: "hint",
        };
      } else if (f.foundIndex !== null) {
        eventLabel = {
          pos: new T.Vector3(xFor(f.foundIndex), (tops[f.foundIndex] ?? 0.5) + 0.68, 0),
          title: `命中 [${f.foundIndex}]`,
          sub: `值 ${f.array[f.foundIndex]}`,
          accent: p.doneCss,
          level: "hint",
        };
      } else if (isSearch && activeFrame === trace.length - 1) {
        eventLabel = {
          pos: new T.Vector3(0, 2.85, 0),
          title: `未找到 ${next.target}`,
          accent: p.errCss,
          level: "hint",
        };
      }
      s.labels.splice(0, s.labels.length, primary, ...(eventLabel ? [eventLabel] : []));
    };

    apply(0, currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const rawArray = Array.isArray(state.params.array)
        ? state.params.array.filter((value): value is number => typeof value === "number" && Number.isFinite(value))
        : [];
      const array = rawArray.length >= 2 && rawArray.length <= 12 ? rawArray : DEFAULT_SORT_ARRAY.slice();
      const rawAlgo = paramString(state.params, "algo", "bubble");
      const algo: SortAlgorithm = rawAlgo in algoNames ? rawAlgo as SortAlgorithm : "bubble";
      apply(state.frame, {
        algo,
        array,
        target: paramNumber(state.params, "target", 7),
      });
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 2.5) % currentTraceLength;
        if (next !== currentFrame) apply(next, currentParams);
      }
      if (swapArc.visible && arcInfo) {
        const arc = arcInfo;
        swapPulses.forEach((mesh, i) => {
          const progress = (sec * 1.35 + i * 0.5) % 1;
          const angle = Math.PI * (i === 0 ? progress : 1 - progress);
          mesh.position.set(
            arc.x + Math.cos(angle) * arc.half,
            arc.y + Math.sin(angle) * arc.height,
            0.18,
          );
          mesh.scale.setScalar(0.85 + Math.sin(angle) * 0.25);
        });
      }
      if (comparePulse.visible && compareFrom && compareTo) {
        const t = 0.5 + 0.46 * Math.sin(sec * 4.2);
        comparePulse.position.lerpVectors(compareFrom, compareTo, t);
        comparePulse.scale.setScalar(0.82 + Math.abs(Math.sin(sec * 4.2)) * 0.4);
      }
    };
    return Object.assign(tick, { update });
  },

  "edu-structures": (s) => {
    const p = s.palette;
    const linearGroup = new T.Group();
    const linkedGroup = new T.Group();
    const treeGroup = new T.Group();
    s.world.add(linearGroup, linkedGroup, treeGroup);
    box(linearGroup, 1.72, 0.14, 1.08, p.floor, 0, 0.36, 0, 0.04);
    const magazineShell = box(linearGroup, 1.35, 1, 1.0, p.accent, 0, 1.1, 0, 0.12, 0.12);
    if (magazineShell.material instanceof T.MeshStandardMaterial) magazineShell.material.depthWrite = false;
    const itemMeshes = Array.from({ length: 10 }, () =>
      box(linearGroup, 0.68, 0.22, 0.56, p.accent, 0, 0.58, 0, 0.16),
    );
    const emptyIndicator = signalBox(linearGroup, 0.76, 0.12, 0.64, p.muted, 0, 0.55, 0, 0.68);
    const linkedPositions = [
      new T.Vector3(-2.28, 1.5, 0.16),
      new T.Vector3(-0.74, 1.5, 0.16),
      new T.Vector3(0.78, 1.5, 0.16),
      new T.Vector3(2.28, 1.5, 0.16),
    ];
    const linkedNodes = linkedPositions.map((pos) => ball(linkedGroup, 0.3, p.accent, pos.x, pos.y, pos.z, 0.42));
    const linkedEdges = Array.from({ length: 3 }, () => unitLink(linkedGroup, p.muted, false, 0.56));
    placeLink(linkedEdges[0], linkedPositions[0], linkedPositions[1], 0.045);
    placeLink(linkedEdges[1], linkedPositions[1], linkedPositions[2], 0.045);
    placeLink(linkedEdges[2], linkedPositions[2], linkedPositions[3], 0.045);
    const gapMarker = signalBox(linkedGroup, 0.1, 0.58, 0.1, p.err, 0.02, 1.5, 0.2, 0.92);
    gapMarker.rotation.z = Math.PI / 4;
    gapMarker.visible = false;
    const linkedRunner = signalBall(linkedGroup, 0.14, p.done, linkedPositions[0].x, linkedPositions[0].y, 0.36);
    const treePositions = [
      new T.Vector3(0, 2.75, 0.16),
      new T.Vector3(-1.0, 1.86, 0.16),
      new T.Vector3(1.0, 1.86, 0.16),
      new T.Vector3(-1.68, 1.0, 0.16),
      new T.Vector3(-0.5, 1.0, 0.16),
      new T.Vector3(0.5, 1.0, 0.16),
      new T.Vector3(1.68, 1.0, 0.16),
    ];
    const treeEdgePairs = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]] as const;
    const treeNodes = treePositions.map((pos) => ball(treeGroup, 0.27, p.muted, pos.x, pos.y, pos.z, 0.38));
    const treeEdges = treeEdgePairs.map(([from, to]) => {
      const mesh = unitLink(treeGroup, p.muted, false, 0.56);
      placeLink(mesh, treePositions[from], treePositions[to], 0.04);
      return mesh;
    });
    const orderBlocks = Array.from({ length: 7 }, (_, i) =>
      signalBox(treeGroup, 0.24, 0.12, 0.2, p.muted, (i - 3) * 0.38, 0.46, 0.36, 0.86),
    );
    const treeIds = ["A", "B", "C", "D", "E", "F", "G"];
    let driven = false;
    let currentKind = "stack";
    let currentFrame = 0;
    let activeItemMesh: T.Mesh | undefined;
    let activeTreeNode: T.Mesh | undefined;
    let linkedPath: T.Vector3[] = [];

    const apply = (input: unknown) => {
      const state = parseState(input);
      const rawKind = paramString(state.params, "kind", "stack");
      const kind = rawKind === "queue" || rawKind === "linked-list" || rawKind === "binary-tree" ? rawKind : "stack";
      currentKind = kind;
      currentFrame = state.frame;
      linearGroup.visible = kind === "stack" || kind === "queue";
      linkedGroup.visible = kind === "linked-list";
      treeGroup.visible = kind === "binary-tree";
      activeItemMesh = undefined;
      activeTreeNode = undefined;
      linkedPath = [];
      const labels: {
        pos: T.Vector3;
        title: string;
        sub?: string;
        accent?: string;
        level?: "primary" | "hint";
      }[] = [];

      if (kind === "stack" || kind === "queue") {
        const rawItems = Array.isArray(state.params.items)
          ? state.params.items.filter((value): value is string => typeof value === "string").slice(0, 10)
          : [];
        const items = Array.isArray(state.params.items) ? rawItems : ["A", "B"];
        const empty = items.length === 0;
        emptyIndicator.visible = empty;
        magazineShell.visible = kind === "stack" && !empty;
        if (magazineShell.visible) {
          const shellHeight = Math.max(0.72, items.length * 0.29 + 0.38);
          magazineShell.scale.y = shellHeight;
          magazineShell.position.y = 0.45 + shellHeight / 2;
        }
        itemMeshes.forEach((mesh, i) => {
          const exists = i < items.length;
          mesh.visible = exists;
          if (!exists) return;
          const active = kind === "stack" ? i === items.length - 1 : i === 0;
          const position = kind === "stack"
            ? new T.Vector3(0, 0.58 + i * 0.28, 0.12)
            : new T.Vector3(-2.65 + i * 0.57, 0.72, 0);
          mesh.position.copy(position);
          paint(mesh, active ? p.warn : kind === "queue" ? p.accent2 : p.accent, active ? 0.5 : 0.22);
          setOpacity(mesh, active ? 1 : 0.86);
          mesh.scale.x = active ? 1.08 : 1;
          if (active) activeItemMesh = mesh;
        });
        const activeIndex = kind === "stack" ? items.length - 1 : 0;
        labels.push({
          pos: new T.Vector3(0, kind === "stack" ? 3.42 : 2.6, 0),
          title: kind === "stack" ? "栈 · 后进先出" : "队列 · 先进先出",
          sub: empty
            ? "空边界"
            : kind === "stack"
              ? `${items.length} 项 · 栈顶 ${shortText(items[activeIndex], 8)}`
              : `${items.length} 项 · 队首 ${shortText(items[activeIndex], 8)}`,
          accent: kind === "stack" ? p.warnCss : p.accentCss,
          level: "primary",
        });
        const activeMesh = activeItemMesh as T.Mesh | undefined;
        if (!empty && activeMesh) {
          labels.push({
            pos: activeMesh.position.clone().add(new T.Vector3(0, 0.35, 0)),
            title: kind === "stack" ? "栈顶" : "队首",
            sub: shortText(items[activeIndex], 8),
            accent: p.warnCss,
            level: "hint",
          });
        } else if (empty) {
          labels.push({
            pos: new T.Vector3(0, 1.05, 0),
            title: "空",
            sub: kind === "stack" ? "不可出栈" : "不可出队",
            accent: p.errCss,
            level: "hint",
          });
        }
      } else if (kind === "linked-list") {
        const wrongOrder = paramBool(state.params, "wrongOrder", false);
        const reachableIndexes = wrongOrder ? [0, 1] : [0, 1, 2, 3];
        const reachableSet = new Set(reachableIndexes);
        linkedNodes.forEach((mesh, i) => {
          const reachable = reachableSet.has(i);
          paint(mesh, reachable ? i === 0 ? p.accent2 : p.done : p.err, reachable ? 0.42 : 0.2);
          setOpacity(mesh, reachable ? 1 : 0.38);
          mesh.scale.setScalar(reachable ? 1 : 0.84);
        });
        linkedEdges[0].visible = true;
        linkedEdges[1].visible = !wrongOrder;
        linkedEdges[2].visible = true;
        paint(linkedEdges[0], p.done, 0.42);
        paint(linkedEdges[2], wrongOrder ? p.err : p.done, wrongOrder ? 0.18 : 0.42);
        setOpacity(linkedEdges[2], wrongOrder ? 0.28 : 0.9);
        gapMarker.visible = wrongOrder;
        linkedPath = reachableIndexes.map((index) => linkedPositions[index].clone().setZ(0.38));
        linkedRunner.position.copy(linkedPath[0]);
        linkedRunner.visible = true;
        labels.push({
          pos: new T.Vector3(0, 2.72, 0),
          title: "链表节点架",
          sub: wrongOrder ? "断链：B、C 丢失" : "重连完成：A → X → B → C",
          accent: wrongOrder ? p.errCss : p.doneCss,
          level: "primary",
        });
        treeIds.slice(0, 4).forEach((id, i) => {
          labels.push({
            pos: linkedPositions[i].clone().add(new T.Vector3(0, 0.38, 0)),
            title: id,
            sub: reachableSet.has(i) ? "可达" : "丢失",
            accent: cssColor(reachableSet.has(i) ? p.done : p.err),
            level: "hint",
          });
        });
      } else {
        const rawOrder = paramString(state.params, "treeOrder", "preorder");
        const treeOrder = rawOrder === "inorder" || rawOrder === "postorder" || rawOrder === "levelorder" ? rawOrder : "preorder";
        const order = treeTraversal(treeOrder);
        const activeFrame = clamp(state.frame, 0, order.length - 1);
        currentFrame = activeFrame;
        const visited = new Set(order.slice(0, activeFrame + 1));
        const currentId = order[activeFrame];
        treeNodes.forEach((mesh, i) => {
          const id = treeIds[i];
          const current = id === currentId;
          const seen = visited.has(id);
          paint(mesh, current ? p.warn : seen ? p.done : p.muted, current ? 0.66 : seen ? 0.34 : 0.08);
          setOpacity(mesh, current || seen ? 1 : 0.48);
          mesh.scale.setScalar(current ? 1.28 : seen ? 1 : 0.85);
          if (current) activeTreeNode = mesh;
        });
        treeEdgePairs.forEach(([, to], i) => {
          const childId = treeIds[to];
          const current = childId === currentId;
          const seen = visited.has(childId);
          paint(treeEdges[i], current ? p.warn : seen ? p.done : p.muted, current ? 0.56 : seen ? 0.32 : 0.06);
          setOpacity(treeEdges[i], current || seen ? 0.94 : 0.34);
        });
        orderBlocks.forEach((block, i) => {
          const exists = i < order.length;
          block.visible = exists;
          if (!exists) return;
          block.position.x = (i - (order.length - 1) / 2) * 0.38;
          const current = i === activeFrame;
          const seen = i <= activeFrame;
          paint(block, current ? p.warn : seen ? p.done : p.muted);
          setOpacity(block, current ? 1 : seen ? 0.86 : 0.28);
          block.scale.setScalar(current ? 1.18 : 1);
        });
        const orderNames: Record<string, string> = {
          preorder: "先序",
          inorder: "中序",
          postorder: "后序",
          levelorder: "层序",
        };
        labels.push({
          pos: new T.Vector3(0, 3.35, 0),
          title: "二叉树遍历",
          sub: `${orderNames[treeOrder]} · 第 ${activeFrame + 1}/${order.length} 步`,
          accent: p.doneCss,
          level: "primary",
        });
        treeNodes.forEach((_, i) => {
          const id = treeIds[i];
          const seen = visited.has(id);
          labels.push({
            pos: treePositions[i].clone().add(new T.Vector3(0, 0.38, 0)),
            title: id,
            sub: id === currentId ? "当前" : seen ? "已访问" : "待访问",
            accent: cssColor(id === currentId ? p.warn : seen ? p.done : p.muted),
            level: "hint",
          });
        });
      }
      s.labels.splice(0, s.labels.length, ...labels);
    };

    apply({ mode: "interactive", frame: 0, params: { kind: "stack", items: ["A", "B"], wrongOrder: false, treeOrder: "preorder" } });
    const update = (input: unknown) => {
      driven = true;
      apply(input);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven && currentKind === "binary-tree") {
        const next = Math.floor(sec * 1.6) % 7;
        if (next !== currentFrame) {
          apply({ mode: "interactive", frame: next, params: { kind: "binary-tree", treeOrder: "preorder" } });
        }
      }
      if (currentKind === "linked-list" && linkedPath.length) {
        linkedRunner.visible = true;
        const total = Math.max(1, linkedPath.length - 1);
        const progress = (sec * 0.45) % total;
        const index = Math.min(total - 1, Math.floor(progress));
        linkedRunner.position.lerpVectors(linkedPath[index], linkedPath[index + 1] ?? linkedPath[index], progress - index);
        linkedRunner.scale.setScalar(0.9 + Math.sin(sec * 4) * 0.08);
      } else {
        linkedRunner.visible = false;
      }
      if (gapMarker.visible) {
        gapMarker.scale.setScalar(0.9 + Math.sin(sec * 4.4) * 0.12);
      }
      if (activeItemMesh) activeItemMesh.scale.x = 1.08 + Math.sin(sec * 3) * 0.03;
      if (activeTreeNode) activeTreeNode.scale.setScalar(1.28 + Math.sin(sec * 3.2) * 0.06);
    };
    return Object.assign(tick, { update });
  },

  "edu-network": (s) => {
    const p = s.palette;
    const deviceX = [-2.78, -0.92, 0.94, 2.78];
    const deviceIds = NET_NODES.map((node) => node.id);
    const deviceNames = ["本机", "网关 R1", "核心 R2", "服务器"];
    const deviceBodies = deviceX.map((x, i) => {
      box(s.world, 1.0, 0.18, 0.9, p.floor, x, 0.42, 0, 0.04);
      box(s.world, 0.84, 0.12, 0.7, p.muted, x, 0.6, 0, 0.06);
      if (i === 0) return box(s.world, 0.92, 0.66, 0.46, p.accent2, x, 1.45, 0.12, 0.18);
      if (i === 3) return box(s.world, 0.74, 1.08, 0.52, p.done, x, 1.56, 0.06, 0.2);
      return box(s.world, 1.02, 0.58, 0.68, p.muted, x, 1.42, 0.08, 0.16);
    });
    const portMeshes = deviceX.map((x, i) =>
      Array.from({ length: 3 }, (_, port) => {
        const top = i === 3 ? 1.88 : i === 0 ? 1.62 : 1.47;
        return signalBox(s.world, 0.12, 0.08, 0.045, p.muted, x - 0.24 + port * 0.24, top, i === 3 ? 0.34 : 0.38, 0.72);
      }),
    );
    const deviceLamps = deviceX.map((x, i) =>
      signalBall(s.world, 0.055, p.muted, x + (i === 0 ? 0.32 : i === 3 ? 0.25 : 0.38), i === 3 ? 2.04 : i === 0 ? 1.67 : 1.56, 0.42, 0.9),
    );
    const cableCurves: T.CatmullRomCurve3[] = [];
    const cableMeshes: T.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const a = new T.Vector3(deviceX[i] + (i === 0 ? 0.46 : 0.5), 1.26, 0.1);
      const b = new T.Vector3(deviceX[i + 1] - 0.5, 1.26, 0.1);
      const mid = a.clone().lerp(b, 0.5);
      const curve = new T.CatmullRomCurve3([
        a,
        a.clone().lerp(b, 0.25).add(new T.Vector3(0, -0.25, 0)),
        mid.clone().add(new T.Vector3(0, -0.38, 0)),
        a.clone().lerp(b, 0.75).add(new T.Vector3(0, -0.25, 0)),
        b,
      ]);
      cableCurves.push(curve);
      const mesh: T.Mesh = new T.Mesh(new T.TubeGeometry(curve, 36, 0.045, 8, false), linkMaterial(p.muted));
      s.world.add(mesh);
      cableMeshes.push(mesh);
    }
    const brokenCrossA = signalBox(s.world, 0.42, 0.07, 0.06, p.err, 0.02, 1.02, 0.2, 0.94);
    const brokenCrossB = signalBox(s.world, 0.42, 0.07, 0.06, p.err, 0.02, 1.02, 0.2, 0.94);
    brokenCrossA.rotation.z = Math.PI / 4;
    brokenCrossB.rotation.z = -Math.PI / 4;
    const flyingGroup = new T.Group();
    s.world.add(flyingGroup);
    const flyingCubes = [0, 1, 2].map((i) =>
      signalBox(flyingGroup, 0.11, 0.11, 0.11, p.warn, (i - 1) * 0.13, Math.abs(i - 1) * -0.04, 0),
    );
    const fragmentMeshes = Array.from({ length: 30 }, () =>
      signalBox(s.world, 0.16, 0.12, 0.32, p.accent2, 0, 0.38, 0.94, 0.9),
    );
    const ttlFlags = Array.from({ length: 8 }, (_, i) =>
      signalBox(s.world, 0.2, 0.12, 0.06, p.accent2, -3.72, 1.0 + i * 0.17, 0.32, 0.86),
    );
    box(s.world, 0.05, 1.55, 0.05, p.muted, -3.86, 1.6, 0.32, 0.08);
    const primary = {
      pos: new T.Vector3(0, 2.86, 0),
      title: "交换设备与路由转发",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    const deviceLabels = deviceX.map((x, i) => ({
      pos: new T.Vector3(x, i === 3 ? 2.35 : 2.03, 0.06),
      title: deviceNames[i],
      sub: deviceIds[i],
      accent: cssColor(i === 0 ? p.accent2 : i === 3 ? p.done : p.accent),
      level: "hint" as const,
    }));
    const ttlLabel = {
      pos: new T.Vector3(-3.55, 2.62, 0.32),
      title: "TTL",
      sub: "4/4",
      accent: p.warnCss,
      level: "hint" as const,
    };
    const packetLabel = {
      pos: new T.Vector3(deviceX[0], 1.95, 0.2),
      title: "数据包",
      sub: "",
      accent: p.warnCss,
      level: "hint" as const,
    };
    s.labels.push(primary, ...deviceLabels, ttlLabel, packetLabel);
    let activeCable = -1;
    const packetAnchor = new T.Vector3(deviceX[0], 1.45, 0.45);
    let packetState = "dns";
    let driven = false;
    let currentFrame = 4;
    let stepCount = 1;
    let currentParams = { dataBytes: 1500, mtu: 600, ttl: 4, linkBroken: false };

    const apply = (input: unknown) => {
      const state = parseState(input);
      const dataBytes = Math.round(paramNumber(state.params, "dataBytes", 1500, 100, 6000));
      const mtu = Math.round(paramNumber(state.params, "mtu", 600, 200, 1500));
      const ttl = Math.round(paramNumber(state.params, "ttl", 4, 1, 8));
      const linkBroken = paramBool(state.params, "linkBroken", false);
      currentParams = { dataBytes, mtu, ttl, linkBroken };
      const result = simulateNetwork({ dataBytes, mtu, ttl, linkBroken });
      stepCount = result.steps.length;
      const activeFrame = clamp(state.frame, 0, result.steps.length - 1);
      currentFrame = activeFrame;
      const f = result.steps[activeFrame];
      packetState = f.status;
      const nodeIndex = deviceIds.indexOf(f.nodeId);
      const currentX = nodeIndex >= 0 ? deviceX[nodeIndex] : 0;
      const traversedEdges = new Set(
        result.steps.slice(0, activeFrame + 1).map((step) => step.edgeId).filter((value): value is string => !!value),
      );
      deviceBodies.forEach((mesh, i) => {
        const current = deviceIds[i] === f.nodeId;
        const color = current
          ? f.status === "dropped" ? p.err : f.status === "delivered" ? p.done : p.warn
          : i === 0 ? p.accent2 : i === 3 ? p.done : p.muted;
        paint(mesh, color, current ? 0.52 : 0.14);
        mesh.scale.setScalar(current ? 1.05 : 1);
        portMeshes[i].forEach((port, portIndex) => {
          const lit = current && (portIndex === 1 || (i === 0 && portIndex === 2) || (i === 3 && portIndex === 0));
          paint(port, lit ? f.status === "dropped" ? p.err : f.status === "delivered" ? p.done : p.warn : p.muted);
          setOpacity(port, lit ? 1 : 0.34);
        });
        paint(deviceLamps[i], current ? f.status === "dropped" ? p.err : p.accent : p.muted);
        setOpacity(deviceLamps[i], current ? 1 : 0.3);
      });
      cableMeshes.forEach((mesh, i) => {
        const edge = NET_EDGES[i];
        const broken = linkBroken && edge.id === "NE2";
        const active = f.edgeId === edge.id;
        const traversed = traversedEdges.has(edge.id);
        paint(mesh, broken ? p.err : active ? p.warn : traversed ? p.done : p.muted, active ? 0.64 : traversed ? 0.34 : 0.08);
        setOpacity(mesh, broken ? 0.48 : active || traversed ? 0.98 : 0.55);
      });
      brokenCrossA.visible = linkBroken;
      brokenCrossB.visible = linkBroken;
      activeCable = f.edgeId ? NET_EDGES.findIndex((edge) => edge.id === f.edgeId) : -1;
      if (f.status === "dropped" || activeCable < 0) {
        packetAnchor.set(currentX, nodeIndex === 3 ? 1.86 : 1.72, 0.46);
      }
      const packetColor = f.status === "dropped" ? p.err : f.status === "delivered" ? p.done : p.warn;
      flyingCubes.forEach((cube) => paint(cube, packetColor));
      flyingCubes.forEach((cube, i) => (cube.position.y = Math.abs(i - 1) * -0.04));
      packetLabel.accent = cssColor(packetColor);
      packetLabel.title = `数据包 #${Math.min(result.packetCount, Math.max(1, f.step))}/${result.packetCount}`;
      packetLabel.sub = f.status === "dns" ? "解析" : f.status === "dropped" ? "丢弃" : f.status === "delivered" ? "重组" : `TTL ${f.ttlLeft}`;
      if (activeCable >= 0 && f.status !== "dropped") {
        flyingGroup.position.copy(cableCurves[activeCable].getPoint(f.status === "delivered" ? 1 : 0.08));
      } else {
        flyingGroup.position.copy(packetAnchor);
      }
      packetLabel.pos.copy(flyingGroup.position).add(new T.Vector3(0, 0.34, 0.16));

      const count = Math.min(30, result.packetCount);
      const spacing = Math.min(0.22, 5.7 / Math.max(1, count));
      const lastSize = result.dataBytes - (result.packetCount - 1) * result.mtu;
      const fragmentColor = f.status === "dropped" ? p.err : f.status === "delivered" ? p.done : p.accent2;
      fragmentMeshes.forEach((mesh, i) => {
        const exists = i < count;
        mesh.visible = exists;
        if (!exists) return;
        const ratio = i === count - 1 ? Math.max(0.15, lastSize / result.mtu) : 1;
        mesh.position.set((i - (count - 1) / 2) * spacing, 0.44, 0.94);
        mesh.scale.set(Math.max(0.04, spacing * 0.7 * ratio), 1, 1);
        paint(mesh, fragmentColor);
        setOpacity(mesh, 0.9);
      });
      ttlFlags.forEach((flag, i) => {
        const exists = i < ttl;
        flag.visible = exists;
        if (!exists) return;
        const left = i < f.ttlLeft;
        paint(flag, left ? p.done : p.muted);
        setOpacity(flag, left ? 0.94 : 0.22);
        flag.scale.x = left ? 1 : 0.72;
      });
      primary.title =
        f.status === "dropped"
          ? "丢包：链路断开或 TTL 归零"
          : f.status === "delivered"
            ? "传输完成：分片重组"
            : "交换设备与路由转发";
      primary.sub = `帧 ${activeFrame + 1}/${result.steps.length} · 分片 ${result.packetCount} · TTL ${f.ttlLeft}/${ttl}`;
      primary.accent = f.status === "dropped" ? p.errCss : f.status === "delivered" ? p.doneCss : p.accentCss;
      ttlLabel.sub = `${f.ttlLeft}/${ttl}`;
      ttlLabel.accent = f.ttlLeft <= 1 ? p.errCss : p.warnCss;
      deviceLabels.forEach((label, i) => {
        label.accent = cssColor(deviceIds[i] === f.nodeId ? (f.status === "dropped" ? p.err : f.status === "delivered" ? p.done : p.warn) : i === 0 ? p.accent2 : i === 3 ? p.done : p.accent);
      });
    };

    apply({
      mode: "interactive",
      frame: 4,
      params: { dataBytes: 1500, mtu: 600, ttl: 4, linkBroken: false },
    });
    const update = (input: unknown) => {
      driven = true;
      apply(input);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 1.15) % stepCount;
        if (next !== currentFrame) {
          apply({ mode: "demo", frame: next, params: currentParams });
        }
      }
      if (activeCable >= 0 && packetState !== "dropped") {
        const curve = cableCurves[activeCable];
        const progress = packetState === "delivered" ? 1 : (sec * 0.7) % 1;
        flyingGroup.position.copy(curve.getPoint(progress));
      } else {
        flyingGroup.position.copy(packetAnchor);
      }
      flyingCubes.forEach((cube, i) => {
        cube.position.y = (i - 1) * 0.02 + Math.sin(sec * 5 + i) * 0.025;
      });
      packetLabel.pos.copy(flyingGroup.position).add(new T.Vector3(0, 0.34, 0.16));
      brokenCrossA.rotation.z = Math.PI / 4 + Math.sin(sec * 3) * 0.08;
      brokenCrossB.rotation.z = -Math.PI / 4 - Math.sin(sec * 3) * 0.08;
      deviceLamps.forEach((lamp, i) => {
        const lit = lamp.material instanceof T.MeshBasicMaterial && lamp.material.opacity > 0.5;
        lamp.scale.setScalar(lit ? 1 + Math.sin(sec * 4 + i) * 0.08 : 1);
      });
    };
    return Object.assign(tick, { update });
  },

  "edu-control-loop": (s) => {
    const p = s.palette;
    box(s.world, 6.1, 0.16, 3.8, p.floor, 0, 0.25, 0, 0.04);
    const arcCurve = (from: number, to: number) =>
      new T.CatmullRomCurve3(
        Array.from({ length: 17 }, (_, i) => {
          const angle = from + ((to - from) * i) / 16;
          return new T.Vector3(Math.cos(angle) * 2.0, 0.9, Math.sin(angle) * 2.0);
        }),
      );
    const forwardCurve = arcCurve(Math.PI, Math.PI * 2);
    const feedbackCurve = arcCurve(0, Math.PI);
    const forwardWire: T.Mesh = new T.Mesh(new T.TubeGeometry(forwardCurve, 40, 0.055, 8, false), linkMaterial(p.muted));
    const feedbackWire: T.Mesh = new T.Mesh(new T.TubeGeometry(feedbackCurve, 40, 0.06, 8, false), linkMaterial(p.accent2));
    s.world.add(forwardWire, feedbackWire);

    const sensorBody = box(s.world, 0.78, 0.34, 0.74, p.object, -2.0, 0.95, 0, 0.16);
    box(s.world, 0.18, 0.66, 0.18, p.muted, -2.0, 1.2, 0, 0.08);
    const sensorHead = box(s.world, 0.52, 0.34, 0.46, p.accent, -2.0, 1.56, 0, 0.3);
    const sensorLens = signalBall(s.world, 0.11, p.accent, -1.7, 1.56, 0.12);

    const controllerBody = box(s.world, 1.04, 0.66, 0.46, p.muted, 0, 0.94, -2.0, 0.16);
    const controllerScreen = signalBox(s.world, 0.72, 0.38, 0.04, p.accent2, 0, 1.08, -1.75, 0.82);
    const dialBack = new T.Mesh(
      new T.CircleGeometry(0.5, 32),
      new T.MeshBasicMaterial({ color: p.muted, transparent: true, opacity: 0.28, toneMapped: false, depthWrite: false }),
    );
    dialBack.position.set(0, 1.93, -1.74);
    s.world.add(dialBack);
    const targetNeedleGroup = new T.Group();
    const currentNeedleGroup = new T.Group();
    targetNeedleGroup.position.set(0, 1.93, -1.7);
    currentNeedleGroup.position.set(0, 1.93, -1.68);
    s.world.add(targetNeedleGroup, currentNeedleGroup);
    signalBox(targetNeedleGroup, 0.045, 0.46, 0.03, p.done, 0, 0.22, 0, 0.96);
    signalBox(currentNeedleGroup, 0.045, 0.46, 0.03, p.warn, 0, 0.22, 0, 0.96);
    for (let i = 0; i < 5; i++) {
      const angle = Math.PI * 0.8 - (i / 4) * Math.PI * 0.6;
      signalBox(s.world, 0.04, 0.09, 0.025, p.muted, Math.cos(angle) * 0.44, 1.93 + Math.sin(angle) * 0.44, -1.72, 0.58);
    }

    box(s.world, 0.84, 0.46, 0.82, p.object, 2.0, 0.92, 0, 0.15);
    const heaterFins = Array.from({ length: 4 }, (_, i) =>
      box(s.world, 0.12, 0.62, 0.54, p.warn, 1.68 + i * 0.21, 1.32, 0, 0.2),
    );
    const heaterLamp = signalBall(s.world, 0.12, p.done, 2.0, 1.72, 0.08);
    const pulse = signalBall(s.world, 0.16, p.accent2, -2.0, 0.98, 0.18);

    const primary = {
      pos: new T.Vector3(0, 2.92, 0),
      title: "闭环温度控制",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    const componentLabels = [
      { pos: new T.Vector3(-2.0, 2.02, 0), title: "传感器", sub: "实测温度", accent: p.accentCss, level: "hint" as const },
      { pos: new T.Vector3(0, 2.63, -1.8), title: "控制器", sub: "设定 / 实测双针", accent: p.warnCss, level: "hint" as const },
      { pos: new T.Vector3(2.0, 2.08, 0), title: "执行器", sub: "加热器", accent: p.doneCss, level: "hint" as const },
    ];
    s.labels.push(primary, ...componentLabels);
    let currentFrame = 0;
    let driven = false;
    let modeClosed = true;
    let heaterOn = true;
    let currentParams: { controlMode: "open" | "closed"; target: number; hysteresis: number } = {
      controlMode: "closed",
      target: 25,
      hysteresis: 0,
    };

    const apply = (frame: number, next: typeof currentParams) => {
      currentParams = next;
      const result = simulateControlLoop(next.controlMode, next.target, next.hysteresis);
      const activeFrame = clamp(frame, 0, result.points.length - 1);
      currentFrame = activeFrame;
      const point = result.points[activeFrame];
      modeClosed = next.controlMode === "closed";
      heaterOn = point.heaterOn;
      feedbackWire.visible = modeClosed;
      paint(forwardWire, p.muted, 0.12);
      paint(feedbackWire, modeClosed ? p.accent2 : p.muted, modeClosed ? 0.52 : 0.06);
      const low = next.target - next.hysteresis;
      const high = next.target + next.hysteresis;
      const sensorColor = point.temp < low ? p.warn : point.temp > high ? p.accent2 : p.done;
      paint(sensorBody, sensorColor, 0.2);
      paint(sensorHead, sensorColor, 0.42);
      paint(sensorLens, sensorColor);
      const controllerColor = modeClosed ? p.warn : p.accent2;
      paint(controllerBody, controllerColor, 0.16);
      paint(controllerScreen, controllerColor);
      paint(heaterLamp, heaterOn ? p.done : p.muted);
      setOpacity(heaterLamp, heaterOn ? 1 : 0.35);
      heaterFins.forEach((fin) => {
        paint(fin, heaterOn ? p.warn : p.muted, heaterOn ? 0.46 : 0.06);
        setOpacity(fin, heaterOn ? 1 : 0.48);
      });
      const targetAngle = 1.05 - ((next.target - 15) / 20) * 2.1;
      const currentAngle = 1.05 - ((clamp(point.temp, 15, 35) - 15) / 20) * 2.1;
      targetNeedleGroup.rotation.z = targetAngle;
      currentNeedleGroup.rotation.z = currentAngle;
      paint(pulse, heaterOn ? p.warn : p.accent2);
      primary.title = modeClosed ? "闭环温度控制" : "开环定时控制";
      primary.sub = `目标 ${next.target}℃ · 当前 ${point.temp}℃ · ${heaterOn ? "加热" : "停热"}`;
      primary.accent = modeClosed ? p.accentCss : p.warnCss;
      componentLabels[0].sub = `${point.temp}℃`;
      componentLabels[1].sub = `设定 ${next.target}℃`;
      componentLabels[2].sub = heaterOn ? "加热中" : "停止";
    };

    apply(0, currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      const next = {
        controlMode: paramString(state.params, "controlMode", "closed") === "open" ? "open" as const : "closed" as const,
        target: paramNumber(state.params, "target", 25, 15, 35),
        hysteresis: paramNumber(state.params, "hysteresis", 0, 0, 5),
      };
      apply(state.frame, next);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven) {
        const next = Math.floor(sec * 1.5) % 20;
        if (next !== currentFrame) apply(next, currentParams);
      }
      if (modeClosed) {
        const progress = (sec * 0.28) % 1;
        if (progress < 0.5) pulse.position.copy(forwardCurve.getPoint(progress * 2));
        else pulse.position.copy(feedbackCurve.getPoint((progress - 0.5) * 2));
      } else {
        pulse.position.copy(forwardCurve.getPoint((sec * 0.32) % 1));
      }
      pulse.scale.setScalar(0.88 + Math.sin(sec * 4) * 0.08);
      if (heaterOn) heaterLamp.scale.setScalar(1 + Math.sin(sec * 4.5) * 0.09);
      sensorLens.scale.setScalar(1 + Math.sin(sec * 3.2) * 0.06);
    };
    return Object.assign(tick, { update });
  },

  "edu-security": (s) => {
    const p = s.palette;
    box(s.world, 4.35, 2.42, 0.1, p.floor, -1.32, 1.58, 0, 0.05);
    box(s.world, 3.95, 0.1, 0.52, p.muted, -1.32, 0.58, 0.08, 0.06);
    const originalBlocks = Array.from({ length: 8 }, (_, i) =>
      signalBox(s.world, 0.34, 1, 0.12, p.accent, -3.0 + i * 0.48, 2.2, 0.14, 0.94),
    );
    const receivedBlocks = Array.from({ length: 8 }, (_, i) =>
      signalBox(s.world, 0.34, 1, 0.12, p.muted, -3.0 + i * 0.48, 1.05, 0.15, 0.94),
    );
    const digestTicks = Array.from({ length: 8 }, (_, i) =>
      signalBox(s.world, 0.1, 0.06, 0.06, p.muted, -3.0 + i * 0.48, 0.56, 0.2, 0.8),
    );
    box(s.world, 0.94, 0.22, 0.94, p.floor, 2.32, 0.74, 0, 0.04);
    const lockBody = box(s.world, 1.0, 0.92, 0.48, p.done, 2.32, 1.43, 0, 0.24, 0.94);
    const shackleMaterial = new T.MeshStandardMaterial({
      color: p.warn,
      emissive: p.warn,
      emissiveIntensity: 0.45,
      roughness: SURFACE_ROUGHNESS,
      metalness: 0.3,
      envMapIntensity: 0.34,
    });
    shackleMaterial.userData.signal = true;
    const shackle: T.Mesh = new T.Mesh(new T.TorusGeometry(0.4, 0.1, 12, 28, Math.PI), shackleMaterial);
    shackle.position.set(2.32, 2.08, 0);
    s.world.add(shackle);
    signalBox(s.world, 0.13, 0.25, 0.05, p.floor, 2.32, 1.45, 0.27, 0.94);
    const keyholeDot = signalBall(s.world, 0.07, p.warn, 2.32, 1.63, 0.29);
    const strengthBars = Array.from({ length: 5 }, (_, i) =>
      signalBox(s.world, 0.12, 0.24, 0.04, p.muted, 1.91 + i * 0.21, 2.05, 0.28, 0.86),
    );
    const primary = {
      pos: new T.Vector3(0.05, 3.3, 0),
      title: "摘要差异与加密示意",
      sub: "",
      accent: p.doneCss,
      level: "primary" as const,
    };
    const originalLabel = {
      pos: new T.Vector3(-3.88, 2.08, 0.12),
      title: "原文摘要",
      sub: "FNV-1A",
      accent: p.accentCss,
      level: "hint" as const,
    };
    const receivedLabel = {
      pos: new T.Vector3(-3.88, 1.05, 0.12),
      title: "接收摘要",
      sub: "",
      accent: p.doneCss,
      level: "hint" as const,
    };
    const lockLabel = {
      pos: new T.Vector3(2.32, 2.92, 0),
      title: "加密锁示意",
      sub: "",
      accent: p.warnCss,
      level: "hint" as const,
    };
    s.labels.push(primary, originalLabel, receivedLabel, lockLabel);
    let differing: boolean[] = [];
    let shackleOpen = false;
    let driven = false;
    let currentParams = { plaintext: "Hello", shift: 3, tampered: false, password: "Abc@2026" };

    const apply = (next: typeof currentParams) => {
      currentParams = next;
      let result: ReturnType<typeof inspectSecurity>;
      try {
        result = inspectSecurity(next.plaintext, next.shift, next.tampered, next.password);
      } catch {
        result = inspectSecurity("Hello", 3, false, "Abc@2026");
      }
      const originalChars = result.digestHex.split("");
      const receivedChars = result.tamperedDigestHex.split("");
      differing = originalChars.map((char, i) => char !== receivedChars[i]);
      originalBlocks.forEach((mesh, i) => {
        const nibble = parseInt(originalChars[i] ?? "0", 16);
        const height = 0.22 + (nibble / 15) * 0.78;
        mesh.scale.set(1.04, height, 1);
        mesh.position.set(-3.0 + i * 0.48, 1.78 + height / 2, 0.14);
        paint(mesh, p.accent);
        setOpacity(mesh, 0.92);
      });
      receivedBlocks.forEach((mesh, i) => {
        const nibble = parseInt(receivedChars[i] ?? "0", 16);
        const height = 0.22 + (nibble / 15) * 0.78;
        const diff = differing[i];
        mesh.scale.set(diff ? 1.12 : 1, height, 1);
        mesh.position.set(-3.0 + i * 0.48, 0.68 + height / 2, 0.15);
        paint(mesh, diff ? p.err : p.done);
        setOpacity(mesh, diff ? 1 : 0.62);
        paint(digestTicks[i], diff ? p.err : p.muted);
        setOpacity(digestTicks[i], diff ? 1 : 0.28);
      });
      const strengthColor = result.strengthLabel === "强" ? p.done : result.strengthLabel === "中" ? p.warn : p.err;
      const strengthCss = result.strengthLabel === "强" ? p.doneCss : result.strengthLabel === "中" ? p.warnCss : p.errCss;
      const strengthLevel = clamp(Math.ceil(result.strengthBits / 20), 1, 5);
      paint(lockBody, strengthColor, 0.24);
      shackleOpen = !result.signatureValid;
      shackle.position.y = shackleOpen ? 2.2 : 2.08;
      shackle.rotation.z = shackleOpen ? -0.43 : 0;
      paint(shackle, shackleOpen ? p.err : p.warn, 0.46);
      paint(keyholeDot, shackleOpen ? p.err : p.warn);
      strengthBars.forEach((bar, i) => {
        const active = i < strengthLevel;
        paint(bar, active ? strengthColor : p.muted);
        setOpacity(bar, active ? 0.98 : 0.22);
        bar.scale.y = active ? 0.7 + i * 0.13 : 0.55;
      });
      primary.sub = `摘要 ${result.digestHex} · ${result.signatureValid ? "一致" : "不一致"}`;
      primary.accent = result.signatureValid ? p.doneCss : p.errCss;
      originalLabel.sub = result.digestHex;
      receivedLabel.sub = result.tamperedDigestHex;
      receivedLabel.accent = result.signatureValid ? p.doneCss : p.errCss;
      lockLabel.title = `加密锁 · 密码${result.strengthLabel} ${result.strengthBits}bit`;
      lockLabel.sub = `移位 ${next.shift} · 密文 ${shortText(result.caesarCipher, 8)}`;
      lockLabel.accent = strengthCss;
    };

    apply(currentParams);
    const update = (input: unknown) => {
      driven = true;
      const state = parseState(input);
      apply({
        plaintext: paramString(state.params, "plaintext", "Hello"),
        shift: Math.round(paramNumber(state.params, "shift", 3, 0, 25)),
        tampered: paramBool(state.params, "tampered", false),
        password: paramString(state.params, "password", "Abc@2026"),
      });
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven && Math.floor(sec / 3) % 2 === 1 && !currentParams.tampered) {
        apply({ ...currentParams, tampered: true });
      } else if (!driven && Math.floor(sec / 3) % 2 === 0 && currentParams.tampered) {
        apply({ ...currentParams, tampered: false });
      }
      receivedBlocks.forEach((mesh, i) => {
        if (differing[i]) mesh.scale.x = 1.12 + Math.sin(sec * 4 + i * 0.4) * 0.08;
      });
      if (shackleOpen) {
        shackle.rotation.z = -0.43 + Math.sin(sec * 3.2) * 0.06;
        keyholeDot.scale.setScalar(1 + Math.sin(sec * 5) * 0.09);
      }
    };
    return Object.assign(tick, { update });
  },

  "edu-qa-rules": (s) => {
    const p = s.palette;
    box(s.world, 6.35, 0.14, 2.9, p.floor, 0, 0.25, 0, 0.04);
    const queryPos = new T.Vector3(-2.55, 1.58, 0.28);
    const queryOrb = signalBall(s.world, 0.26, p.accent2, queryPos.x, queryPos.y, queryPos.z);
    const ruleXs = [-0.45, 0.84, 2.13];
    const rulePanels = ruleXs.map((x) => box(s.world, 0.94, 1.5, 0.26, p.muted, x, 1.15, 0, 0.12));
    const keywordSlots = DEFAULT_QA_RULES.map((rule, i) =>
      Array.from({ length: 2 }, (_, slot) => {
        const mesh = signalBox(s.world, 0.32, 0.18, 0.08, p.muted, ruleXs[i] - 0.2 + slot * 0.4, 1.43, 0.2, 0.86);
        mesh.visible = slot < rule.keywords.length;
        return mesh;
      }),
    );
    const ruleLinks = ruleXs.map((x) => {
      const mesh = unitLink(s.world, p.muted, false, 0.52);
      placeLink(mesh, queryPos, new T.Vector3(x - 0.48, 1.35, 0.12), 0.036);
      return mesh;
    });
    const evidenceBars = ruleXs.map((x) => {
      const mesh = signalBox(s.world, 0.28, 0.1, 0.24, p.warn, x, 2.03, 0.18, 0.94);
      mesh.visible = false;
      return mesh;
    });
    const crossA = ruleXs.map((x) => {
      const mesh = signalBox(s.world, 0.52, 0.08, 0.07, p.err, x, 1.43, 0.25, 0.94);
      mesh.rotation.z = Math.PI / 4;
      mesh.visible = false;
      return mesh;
    });
    const crossB = ruleXs.map((x) => {
      const mesh = signalBox(s.world, 0.52, 0.08, 0.07, p.err, x, 1.43, 0.25, 0.94);
      mesh.rotation.z = -Math.PI / 4;
      mesh.visible = false;
      return mesh;
    });
    const primary = {
      pos: new T.Vector3(0, 2.96, 0),
      title: "规则匹配与拒答",
      sub: "",
      accent: p.doneCss,
      level: "primary" as const,
    };
    const queryLabel = {
      pos: new T.Vector3(queryPos.x, 2.08, queryPos.z),
      title: "问句",
      sub: "",
      accent: p.accentCss,
      level: "hint" as const,
    };
    const ruleLabels = ruleXs.map((x, i) => ({
      pos: new T.Vector3(x, 2.32, 0),
      title: DEFAULT_QA_RULES[i].id,
      sub: "未触发",
      accent: cssColor(p.muted),
      level: "hint" as const,
    }));
    s.labels.push(primary, queryLabel, ...ruleLabels);
    let matchedIndexes: number[] = [];
    let counterexampleActive = false;

    const apply = (input: unknown) => {
      const state = parseState(input);
      const query = paramString(state.params, "query", "空调不制冷且指示灯闪烁");
      const counterexample = paramBool(state.params, "counterexample", false);
      const result = evaluateQaRules(query, counterexample);
      const hitsByRule = new Map(result.hits.map((hit) => [hit.ruleId, hit]));
      matchedIndexes = DEFAULT_QA_RULES.flatMap((rule, index) =>
        hitsByRule.has(rule.id) ? [index] : [],
      );
      counterexampleActive = counterexample;
      const matchedColor = counterexample ? p.err : p.done;
      paint(
        queryOrb,
        result.refused ? (matchedIndexes.length ? p.err : p.warn) : p.done,
        0.46,
      );
      queryOrb.scale.setScalar(result.refused ? 0.92 : 1.08);
      DEFAULT_QA_RULES.forEach((rule, i) => {
        const hit = hitsByRule.get(rule.id);
        const matched = !!hit;
        paint(rulePanels[i], matched ? matchedColor : p.muted, matched ? 0.42 : 0.08);
        setOpacity(rulePanels[i], matched ? 1 : 0.72);
        rule.keywords.forEach((keyword, slot) => {
          const mesh = keywordSlots[i][slot];
          mesh.visible = slot < rule.keywords.length;
          if (!mesh.visible) return;
          const lit = !!hit && hit.matchedSlots.includes(slot);
          paint(mesh, lit ? matchedColor : p.muted);
          setOpacity(mesh, lit ? 1 : 0.32);
        });
        paint(ruleLinks[i], matched ? matchedColor : p.muted, matched ? 0.5 : 0.06);
        setOpacity(ruleLinks[i], matched ? 0.94 : 0.28);
        evidenceBars[i].visible = matched;
        paint(evidenceBars[i], matchedColor);
        evidenceBars[i].position.z = matched ? 0.34 : 0.18;
        crossA[i].visible = matched && counterexample;
        crossB[i].visible = matched && counterexample;
        ruleLabels[i].sub = hit
          ? `槽 ${hit.matchedSlots.join(",")} ${counterexample ? "失效" : "命中"}`
          : result.refused && !result.hits.length
            ? "未命中"
            : "未触发";
        ruleLabels[i].accent = cssColor(matched ? matchedColor : p.muted);
      });
      primary.title = result.refused ? "规则拒答" : "规则命中";
      primary.sub = `命中 ${result.hits.map((hit) => hit.ruleId).join("+") || "无"} · ${result.refused ? "拒答" : "回答"}`;
      primary.accent = result.refused ? (result.hits.length ? p.errCss : p.warnCss) : p.doneCss;
      queryLabel.sub = shortText(query || "空问句", 11);
      queryLabel.accent = result.refused ? p.warnCss : p.doneCss;
    };

    apply({ mode: "interactive", frame: 0, params: { query: "空调不制冷且指示灯闪烁", counterexample: false } });
    const update = (input: unknown) => apply(input);
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      queryOrb.scale.setScalar((matchedIndexes.length && !counterexampleActive ? 1.08 : 0.92) + Math.sin(sec * 3.5) * 0.06);
      matchedIndexes.forEach((index) => {
        evidenceBars[index].position.z = 0.34 + Math.sin(sec * 3 + index * 0.7) * 0.04;
        if (counterexampleActive) {
          crossA[index].rotation.z = Math.PI / 4 + Math.sin(sec * 4 + index * 0.5) * 0.08;
          crossB[index].rotation.z = -Math.PI / 4 - Math.sin(sec * 4 + index * 0.5) * 0.08;
        }
      });
    };
    return Object.assign(tick, { update });
  },

  "edu-logic-cpu": (s) => {
    const p = s.palette;
    box(s.world, 6.45, 0.18, 3.8, p.floor, 0, 0.28, 0, 0.06);
    box(s.world, 6.08, 0.06, 3.45, p.done, 0, 0.4, 0, 0.08, 0.45);
    const metal = new T.MeshStandardMaterial({
      color: p.muted,
      roughness: 0.46,
      metalness: 0.76,
      envMapIntensity: 0.34,
    });
    for (const x of [-2.92, 2.92]) {
      for (const z of [-1.66, 1.66]) {
        const screw = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.08, 16), metal);
        screw.position.set(x, 0.47, z);
        s.world.add(screw);
      }
    }
    for (let i = 0; i < 18; i++) {
      const x = -2.72 + i * 0.32;
      box(s.world, 0.075, 0.1, 0.22, p.warn, x, 0.47, 1.58, 0.1);
      box(s.world, 0.075, 0.1, 0.22, p.warn, x, 0.47, -1.58, 0.1);
    }
    box(s.world, 0.38, 0.12, 0.3, p.muted, -2.65, 0.53, 1.15, 0.08);
    const clockLamp = signalBall(s.world, 0.075, p.warn, -2.65, 0.66, 1.15);

    const gateGroup = new T.Group();
    const cpuGroup = new T.Group();
    s.world.add(gateGroup, cpuGroup);
    box(gateGroup, 2.28, 0.22, 1.7, p.muted, 0, 0.57, -0.15, 0.08);
    const gateLid = box(gateGroup, 1.82, 0.07, 1.26, p.warn, 0, 0.72, -0.15, 0.24);
    for (let i = 0; i < 6; i++) {
      const x = -0.85 + i * 0.34;
      box(gateGroup, 0.075, 0.06, 0.28, p.warn, x, 0.49, 0.83, 0.08);
      box(gateGroup, 0.075, 0.06, 0.28, p.warn, x, 0.49, -1.13, 0.08);
    }
    const gateInPositions = [new T.Vector3(-2.52, 0.63, -0.7), new T.Vector3(-2.52, 0.63, 0.45)];
    const gateOutPositions = [new T.Vector3(2.52, 0.63, -0.7), new T.Vector3(2.52, 0.63, 0.45)];
    const gateInputNodes = gateInPositions.map((pos) => signalBox(gateGroup, 0.4, 0.3, 0.4, p.muted, pos.x, pos.y, pos.z, 0.94));
    const gateOutputNodes = gateOutPositions.map((pos) => signalBox(gateGroup, 0.4, 0.3, 0.4, p.muted, pos.x, pos.y, pos.z, 0.94));
    const gateWirePairs = [
      [gateInPositions[0].clone().add(new T.Vector3(0.25, 0, 0)), new T.Vector3(-1.15, 0.63, -0.5)],
      [gateInPositions[1].clone().add(new T.Vector3(0.25, 0, 0)), new T.Vector3(-1.15, 0.63, 0.3)],
      [new T.Vector3(1.15, 0.63, -0.5), gateOutPositions[0].clone().add(new T.Vector3(-0.25, 0, 0))],
      [new T.Vector3(1.15, 0.63, 0.3), gateOutPositions[1].clone().add(new T.Vector3(-0.25, 0, 0))],
    ] as const;
    const gateWires = gateWirePairs.map(([from, to]) => {
      const mesh = unitLink(gateGroup, p.muted, true, 0.86);
      placeLink(mesh, from, to, 0.032);
      return mesh;
    });
    const gatePulse = signalBall(gateGroup, 0.075, p.warn, 0, 0, 0);
    gatePulse.visible = false;

    const chipXs = [-1.85, 0, 1.85];
    const chipColors = [p.accent, p.warn, p.done];
    const cpuChips = chipXs.map((x, i) => {
      const packageMesh = box(cpuGroup, 1.18, 0.2, 1.32, p.muted, x, 0.57, -0.35, 0.08);
      const lid = box(cpuGroup, 0.92, 0.08, 0.98, chipColors[i], x, 0.72, -0.35, 0.22);
      const pins: T.Mesh[] = [];
      for (let k = 0; k < 4; k++) {
        pins.push(box(cpuGroup, 0.075, 0.055, 0.23, p.warn, x - 0.36 + k * 0.24, 0.49, 0.42, 0.08));
        pins.push(box(cpuGroup, 0.075, 0.055, 0.23, p.warn, x - 0.36 + k * 0.24, 0.49, -1.12, 0.08));
      }
      return { packageMesh, lid, pins };
    });
    const pathPoints = {
      fetch: [
        new T.Vector3(-2.48, 0.67, 1.15),
        new T.Vector3(-1.85, 0.67, 1.15),
        new T.Vector3(-1.85, 0.67, 0.36),
      ],
      decode: [
        new T.Vector3(-1.45, 0.67, 0.62),
        new T.Vector3(0, 0.67, 0.62),
        new T.Vector3(0, 0.67, 0.36),
      ],
      execute: [
        new T.Vector3(0.45, 0.67, 0.62),
        new T.Vector3(1.85, 0.67, 0.62),
        new T.Vector3(1.85, 0.67, 0.36),
      ],
      writeback: [
        new T.Vector3(1.85, 0.67, 0.36),
        new T.Vector3(1.85, 0.67, 1.58),
        new T.Vector3(-1.85, 0.67, 1.58),
        new T.Vector3(-1.85, 0.67, 0.36),
      ],
    };
    const makeBusPath = (points: T.Vector3[]) =>
      points.slice(0, -1).map((from, i) => {
        const mesh = unitLink(cpuGroup, p.muted, true, 0.52);
        placeLink(mesh, from, points[i + 1], 0.03);
        return mesh;
      });
    const busPaths = {
      fetch: makeBusPath(pathPoints.fetch),
      decode: makeBusPath(pathPoints.decode),
      execute: makeBusPath(pathPoints.execute),
      writeback: makeBusPath(pathPoints.writeback),
    };
    const clockPulse = signalBall(cpuGroup, 0.075, p.warn, 0, 0, 0);
    clockPulse.visible = false;

    const primary = {
      pos: new T.Vector3(0, 2.72, -0.2),
      title: "逻辑门视图",
      sub: "",
      accent: p.accentCss,
      level: "primary" as const,
    };
    s.labels.push(primary);
    let activeGatePulse: [T.Vector3, T.Vector3] | undefined;
    let activeCpuPath: { points: T.Vector3[]; meshes: T.Mesh[] } | undefined;
    let activeTab: "gates" | "cpu" = "gates";
    let currentCpuFrame = 0;
    let driven = false;

    const samplePolyline = (points: T.Vector3[], progress: number) => {
      if (points.length < 2) return { point: points[0] ?? new T.Vector3(), direction: UP.clone() };
      const lengths = points.slice(0, -1).map((point, i) => point.distanceTo(points[i + 1]));
      const total = lengths.reduce((sum, length) => sum + length, 0);
      let distance = ((progress % 1) + 1) % 1 * total;
      for (let i = 0; i < lengths.length; i++) {
        const length = lengths[i];
        if (distance <= length || i === lengths.length - 1) {
          const t = length > 1e-5 ? distance / length : 0;
          return {
            point: points[i].clone().lerp(points[i + 1], t),
            direction: points[i + 1].clone().sub(points[i]).normalize(),
          };
        }
        distance -= length;
      }
      return { point: points[0].clone(), direction: UP.clone() };
    };

    const apply = (input: unknown) => {
      const state = parseState(input);
      const tab = paramString(state.params, "tab", "gates") === "cpu" ? "cpu" : "gates";
      activeTab = tab;
      gateGroup.visible = tab === "gates";
      cpuGroup.visible = tab === "cpu";
      activeGatePulse = undefined;
      activeCpuPath = undefined;
      if (tab === "gates") {
        const rawGate = paramString(state.params, "gate", "HALF_ADDER");
        const gate = rawGate === "AND" || rawGate === "OR" || rawGate === "NOT" || rawGate === "XOR" ? rawGate : "HALF_ADDER";
        const a: 0 | 1 = paramNumber(state.params, "a", 1, 0, 1) >= 0.5 ? 1 : 0;
        const b: 0 | 1 = paramNumber(state.params, "b", 1, 0, 1) >= 0.5 ? 1 : 0;
        const result = evaluateLogicGate(gate, a, b);
        const inputValues: (0 | 1)[] = [a, b];
        const outputValues: (0 | 1)[] = [result.out, result.carry];
        gateLid.scale.set(gate === "HALF_ADDER" ? 1.06 : 1, 1, 1);
        paint(gateLid, p.warn, 0.36);
        gateInputNodes.forEach((node, i) => {
          const exists = !(gate === "NOT" && i === 1);
          node.visible = exists;
          if (!exists) return;
          const high = inputValues[i] === 1;
          paint(node, high ? p.accent : p.muted);
          setOpacity(node, high ? 0.98 : 0.42);
          node.scale.setScalar(high ? 1.08 : 0.9);
          const wire = gateWires[i];
          wire.visible = exists;
          paint(wire, high ? p.accent : p.muted);
          setOpacity(wire, high ? 0.98 : 0.3);
        });
        gateOutputNodes.forEach((node, i) => {
          const exists = i === 0 || gate === "HALF_ADDER";
          node.visible = exists;
          const wire = gateWires[i + 2];
          wire.visible = exists;
          if (!exists) return;
          const high = outputValues[i] === 1;
          paint(node, high ? (i === 0 ? p.done : p.warn) : p.muted);
          setOpacity(node, high ? 0.98 : 0.4);
          node.scale.setScalar(high ? 1.1 : 0.88);
          paint(wire, high ? (i === 0 ? p.done : p.warn) : p.muted);
          setOpacity(wire, high ? 0.98 : 0.28);
        });
        if (result.carry === 1) {
          activeGatePulse = [gateWirePairs[3][0].clone(), gateWirePairs[3][1].clone()];
        } else if (result.out === 1) {
          activeGatePulse = [gateWirePairs[2][0].clone(), gateWirePairs[2][1].clone()];
        } else if (a === 1) {
          activeGatePulse = [gateWirePairs[0][0].clone(), gateWirePairs[0][1].clone()];
        }
        gatePulse.visible = !!activeGatePulse;
        primary.title = `门级视图 · ${gate}`;
        primary.sub = `A=${a} · B=${b} → Y=${result.out}${gate === "HALF_ADDER" ? ` / C=${result.carry}` : ""}`;
        primary.accent = result.out ? p.doneCss : p.accentCss;
        const gateLabel = {
          pos: new T.Vector3(0, 1.28, -0.15),
          title: gate,
          sub: "组合逻辑芯片",
          accent: p.warnCss,
          level: "hint" as const,
        };
        const nodeLabels = [
          { pos: new T.Vector3(-2.52, 1.02, -0.7), title: "输入 A", sub: String(a), accent: p.accentCss, level: "hint" as const },
          {
            pos: new T.Vector3(-2.52, 1.02, 0.45),
            title: gate === "NOT" ? "输入 B（未用）" : "输入 B",
            sub: gate === "NOT" ? "—" : String(b),
            accent: cssColor(gate === "NOT" ? p.muted : p.accent),
            level: "hint" as const,
          },
          { pos: new T.Vector3(2.52, 1.02, -0.7), title: "输出 Y", sub: String(result.out), accent: p.doneCss, level: "hint" as const },
          ...(gate === "HALF_ADDER"
            ? [{ pos: new T.Vector3(2.52, 1.02, 0.45), title: "进位 C", sub: String(result.carry), accent: p.warnCss, level: "hint" as const }]
            : []),
        ];
        s.labels.splice(0, s.labels.length, primary, gateLabel, ...nodeLabels);
      } else {
        const trace = cpuCycleTrace();
        const activeFrame = clamp(state.frame, 0, trace.length - 1);
        currentCpuFrame = activeFrame;
        const step = trace[activeFrame];
        const activeChip = step.phase === "fetch" ? 0 : step.phase === "decode" ? 1 : 2;
        cpuChips.forEach((chip, i) => {
          const active = i === activeChip;
          paint(chip.lid, active ? chipColors[i] : p.muted, active ? 0.62 : 0.08);
          setOpacity(chip.lid, active ? 1 : 0.48);
          chip.lid.scale.set(active ? 1.08 : 1, 1, active ? 1.08 : 1);
          chip.pins.forEach((pin) => {
            paint(pin, active ? p.warn : p.muted, active ? 0.3 : 0.05);
            setOpacity(pin, active ? 0.94 : 0.34);
          });
        });
        const highlightKeys: ("fetch" | "decode" | "execute" | "writeback")[] =
          step.phase === "fetch"
            ? ["fetch"]
            : step.phase === "decode"
              ? ["decode"]
              : ["execute", "writeback"];
        (Object.keys(busPaths) as ("fetch" | "decode" | "execute" | "writeback")[]).forEach((key) => {
          const active = highlightKeys.includes(key);
          const color = key === "writeback" ? p.done : step.phase === "execute" ? p.warn : p.accent;
          busPaths[key].forEach((mesh) => {
            paint(mesh, active ? color : p.muted);
            setOpacity(mesh, active ? 0.96 : 0.16);
          });
        });
        const activeKey = step.phase === "fetch" ? "fetch" : step.phase === "decode" ? "decode" : "execute";
        activeCpuPath = { points: pathPoints[activeKey], meshes: busPaths[activeKey] };
        clockPulse.visible = true;
        paint(clockPulse, step.phase === "execute" ? p.done : p.warn);
        paint(clockLamp, step.phase === "execute" ? p.done : p.warn);
        const phaseName = step.phase === "fetch" ? "取指" : step.phase === "decode" ? "译码" : "执行";
        primary.title = "CPU · 寄存器视图";
        primary.sub = `${phaseName} · PC ${step.pc} · R1 ${step.r1}`;
        primary.accent = step.phase === "execute" ? p.doneCss : p.warnCss;
        const chipLabels = [
          {
            pos: new T.Vector3(-1.85, 1.34, -0.35),
            title: "PC / IR",
            sub: `${step.pc} · ${shortText(step.ir, 9)}`,
            accent: p.accentCss,
            level: "hint" as const,
          },
          {
            pos: new T.Vector3(0, 1.34, -0.35),
            title: "控制器 CU",
            sub: step.phase === "decode" ? "译码" : "待机",
            accent: p.warnCss,
            level: "hint" as const,
          },
          {
            pos: new T.Vector3(1.85, 1.34, -0.35),
            title: "ALU / 寄存器",
            sub: `R1 ${step.r1} · R2 ${step.r2}`,
            accent: p.doneCss,
            level: "hint" as const,
          },
          {
            pos: new T.Vector3(-2.65, 1.08, 1.15),
            title: "CLK",
            sub: phaseName,
            accent: p.warnCss,
            level: "hint" as const,
          },
        ];
        s.labels.splice(0, s.labels.length, primary, ...chipLabels);
      }
    };

    apply({ mode: "interactive", frame: 0, params: { tab: "gates", gate: "HALF_ADDER", a: 1, b: 1 } });
    const update = (input: unknown) => {
      driven = true;
      apply(input);
    };
    const tick = (sec: number) => {
      if (s.reducedMotion) return;
      if (!driven && activeTab === "cpu") {
        const next = Math.floor(sec * 1.4) % 3;
        if (next !== currentCpuFrame) {
          apply({ mode: "interactive", frame: next, params: { tab: "cpu" } });
        }
      }
      if (gateGroup.visible && activeGatePulse) {
        const t = (sec * 1.2) % 1;
        gatePulse.position.lerpVectors(activeGatePulse[0], activeGatePulse[1], t);
        gatePulse.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.35);
      }
      if (cpuGroup.visible && activeCpuPath) {
        const sampled = samplePolyline(activeCpuPath.points, sec * 0.58);
        clockPulse.position.copy(sampled.point).add(new T.Vector3(0, 0.07, 0));
        clockPulse.scale.setScalar(0.85 + Math.sin(sec * 6) * 0.12);
        clockLamp.scale.setScalar(1 + Math.abs(Math.sin(sec * 5.5)) * 0.2);
      }
    };
    return Object.assign(tick, { update });
  },
};

export const IT_3D_TAGS = Object.keys(BUILDERS);

type SnapshotSource = EventTarget & {
  snapshot?: () => unknown;
  viewSnapshot?: () => unknown;
  addController?: (controller: { hostUpdated(): void }) => void;
  removeController?: (controller: { hostUpdated(): void }) => void;
};

function resolveSnapshotSource(
  container: HTMLElement,
  tag: string,
  explicit: SnapshotSource | null | undefined,
) {
  if (explicit !== undefined) return explicit;
  const scope =
    container.closest<HTMLElement>(".it-split-grid") ??
    container.parentElement?.parentElement ??
    container.parentElement;
  const candidate = scope?.querySelector<HTMLElement>(tag);
  if (candidate && typeof (candidate as SnapshotSource).snapshot === "function") {
    return candidate as SnapshotSource;
  }
  return null;
}

/**
 * 挂载指定信息科技组件的 Three.js 3D 演示舞台；返回控制句柄（用于复位视角、切主题与销毁）。
 * 传入或自动发现同屏 2D 组件节点时，按面板快照与演示帧更新对应 3D 教具。
 */
export function mountIt3DStage(
  container: HTMLElement,
  tag: string,
  theme: Edu3DTheme = "dark",
  source?: SnapshotSource | null,
) {
  const builder = BUILDERS[tag];
  if (!builder) return null;
  const panelSource = resolveSnapshotSource(container, tag, source);
  const tickBox: { fn?: (sec: number) => void } = {};
  const isKnn = tag === "edu-knn";
  const options: Edu3DOptions = isKnn
    ? {
        theme,
        fov: 38,
        cameraPos: [1.1, 3.14, 8.85],
        target: [0, 2.06, 0],
        floorRadius: 9,
        gridSize: 16,
        views: [
          { label: "正视", pos: [0, 2.1, 9.1], target: [0, 2.1, 0] },
          { label: "斜视", pos: [5.1, 3.65, 7.45], target: [0, 2.08, 0] },
          { label: "近观", pos: [0.85, 2.55, 5.25], target: [-0.08, 2.32, 0] },
        ],
        hint: "拖拽旋转 · 滚轮缩放 · 白球为待测点",
        onTick: (sec) => tickBox.fn?.(sec),
      }
    : {
        theme,
        cameraPos: [0, 5.2, 11.8],
        target: [0, 1.2, 0],
        views: [
          { label: "俯视", pos: [0, 10.5, 1.2], target: [0, 0.5, 0] },
          { label: "正视", pos: [0, 2.0, 11.2], target: [0, 1.2, 0] },
        ],
        onTick: (sec) => tickBox.fn?.(sec),
      };
  const stage = new Edu3DStage(container, options);
  if (isKnn) {
    // 仪表面板内容只在正面，限制方位角避免转到背面后屏幕读不出数据。
    stage.controls.minAzimuthAngle = -Math.PI * 0.42;
    stage.controls.maxAzimuthAngle = Math.PI * 0.42;
  }
  let activeRuntime: SceneRuntime | undefined;
  let disposed = false;
  let latestState: unknown;
  let hasLatestState = false;
  let tunedKnnSamples = 0;

  const buildRuntime = () => {
    const runtime = builder(stage) ?? undefined;
    if (!runtime) {
      activeRuntime = undefined;
      tickBox.fn = undefined;
      return;
    }
    const update = runtime.update;
    if (update) {
      runtime.update = (state: unknown) => {
        update(state);
        if (isKnn && isObject(state)) {
          const params = isObject(state.params) ? state.params : state;
          const sampleCount = Array.isArray(params.samples) ? params.samples.length : 0;
          if (sampleCount > tunedKnnSamples) {
            tuneMaterials(stage.world);
            tunedKnnSamples = sampleCount;
          }
        }
        stage.invalidate(3);
      };
    }
    activeRuntime = runtime;
    tickBox.fn = runtime;
    tuneMaterials(stage.world);
    tunedKnnSamples = isKnn ? 10 : 0;
    stage.invalidate(2);
  };

  const applyState = (state: unknown) => {
    latestState = state;
    hasLatestState = true;
    activeRuntime?.update?.(state);
  };

  buildRuntime();
  const fit = () => {
    const labels = container.querySelector<HTMLElement>(".e3d-labels");
    if (labels) labels.hidden = container.clientWidth < 680;
    if (isKnn) {
      const aspect = container.clientWidth / Math.max(1, container.clientHeight);
      if (!aspect) return;
      stage.camera.zoom = Math.min(1, aspect / 1.55);
      stage.camera.updateProjectionMatrix();
    }
    stage.invalidate();
  };
  const resize = new ResizeObserver(fit);
  resize.observe(container);
  fit();

  const forward = (event: Event) => {
    const payload = (event as CustomEvent<{ payload?: unknown }>).detail?.payload;
    if (payload !== undefined) applyState(payload);
  };
  const observer = {
    hostUpdated: () => {
      const next = panelSource?.viewSnapshot?.() ?? panelSource?.snapshot?.();
      if (next !== undefined) applyState(next);
    },
  };
  const reactive = !!(
    panelSource?.addController &&
    panelSource?.removeController &&
    panelSource?.snapshot
  );
  if (reactive) panelSource?.addController?.(observer);
  const events = reactive ? [] : ["edu:ready", "edu:change"];
  events.forEach((name) => panelSource?.addEventListener(name, forward));
  const initial = panelSource?.viewSnapshot?.() ?? panelSource?.snapshot?.();
  if (initial !== undefined) applyState(initial);

  const baseSetTheme = stage.setTheme.bind(stage);
  stage.setTheme = (nextTheme: Edu3DTheme) => {
    if (disposed || stage.theme === nextTheme) return;
    baseSetTheme(nextTheme);
    stage.clearWorld();
    buildRuntime();
    if (hasLatestState) activeRuntime?.update?.(latestState);
    stage.invalidate(4);
  };

  const baseDispose = stage.dispose.bind(stage);
  stage.dispose = () => {
    if (disposed) return;
    disposed = true;
    resize.disconnect();
    if (reactive) panelSource?.removeController?.(observer);
    events.forEach((name) => panelSource?.removeEventListener(name, forward));
    tickBox.fn = undefined;
    activeRuntime = undefined;
    delete container.dataset.knnK;
    delete container.dataset.knnPrediction;
    baseDispose();
  };
  return stage;
}
