import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Brush, Evaluator, SUBTRACTION } from "three-bvh-csg";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { WorkflowResult } from "./workflow.ts";

interface SurfaceOptions {
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  clearcoat?: number;
  anisotropy?: number;
}

interface TaskAnchor {
  end: T.Vector3;
  start: T.Vector3;
}

interface WorkflowSnapshot {
  criticalPath: string;
  tasks: Map<string, { duration: number; deps: string }>;
  total: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const SCHEDULE_SPAN_X = 8.0;
const RULER_MARGIN_WORLD = 0.14;
const RULER_FACE_WIDTH = SCHEDULE_SPAN_X + RULER_MARGIN_WORLD * 2;

function workflowColors(theme: Edu3DTheme) {
  if (theme === "light") {
    return {
      rail: 0xb9bbb8,
      ruler: 0xc4c4bf,
      trim: 0x4d5862,
    };
  }
  if (theme === "projector") {
    return {
      rail: 0xacb0ad,
      ruler: 0xb9bcb8,
      trim: 0x3f4851,
    };
  }
  return {
    rail: 0xc7c0ae,
    ruler: 0xd1c9b9,
    trim: 0x4b5660,
  };
}

function makeSurface(color: number, options: SurfaceOptions = {}) {
  return new T.MeshPhysicalMaterial({
    color,
    roughness: clamp(options.roughness ?? 0.5, 0.38, 0.6),
    metalness: options.metalness ?? 0.12,
    envMapIntensity: clamp(options.envMapIntensity ?? 0.34, 0.25, 0.5),
    clearcoat: clamp(options.clearcoat ?? 0.03, 0, 0.08),
    clearcoatRoughness: 0.56,
    anisotropy: clamp(options.anisotropy ?? 0.08, 0, 0.3),
  });
}

function makeGlass(tint: number, opacity: number) {
  const mat = new T.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.3,
    metalness: 0,
    transparent: true,
    opacity: clamp(opacity, 0.2, 0.35),
    specularIntensity: 0.1,
    envMapIntensity: 0.12,
    depthWrite: false,
  });
  mat.userData.tamed = true;
  return mat;
}

function makeRulerTexture(total: number, rulerColor: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 192;
  const g = canvas.getContext("2d");
  if (!g) return null;

  const base = new T.Color(rulerColor);
  const gradient = g.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, base.clone().offsetHSL(0, 0, 0.08).getStyle());
  gradient.addColorStop(0.5, base.getStyle());
  gradient.addColorStop(1, base.clone().offsetHSL(0, 0, -0.09).getStyle());
  g.fillStyle = gradient;
  g.fillRect(0, 0, canvas.width, canvas.height);

  let seed = 0x51a7b3;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 180; i++) {
    const y = random() * canvas.height;
    const alpha = 0.018 + random() * 0.05;
    g.fillStyle =
      random() > 0.48
        ? `rgba(255,255,255,${alpha.toFixed(3)})`
        : `rgba(44,50,55,${alpha.toFixed(3)})`;
    g.fillRect(0, y, canvas.width, 1);
  }

  g.fillStyle = "rgba(255,255,255,0.32)";
  g.fillRect(0, 3, canvas.width, 3);
  g.fillStyle = "rgba(27,34,40,0.34)";
  g.fillRect(0, canvas.height - 7, canvas.width, 4);

  const margin = canvas.width * (RULER_MARGIN_WORLD / RULER_FACE_WIDTH);
  const usable = canvas.width - margin * 2;
  const minorStep =
    total <= 40 ? 1 : total <= 120 ? 2 : total <= 300 ? 5 : 10;
  const majorStep =
    total <= 40 ? 5 : total <= 120 ? 10 : total <= 300 ? 30 : 60;
  const majorTimes = new Set<number>([0, total]);
  for (let t = majorStep; t < total; t += majorStep) majorTimes.add(t);
  const tickTimes = new Set<number>(majorTimes);
  for (let t = minorStep; t < total; t += minorStep) tickTimes.add(t);

  const ink = "rgba(24,32,39,0.94)";
  g.strokeStyle = ink;
  g.fillStyle = ink;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "700 92px ui-monospace, Consolas, monospace";
  for (const time of [...tickTimes].sort((a, b) => a - b)) {
    const x = margin + (time / total) * usable;
    const major = majorTimes.has(time);
    const height = major ? 80 : 46;
    g.globalAlpha = major ? 0.96 : 0.62;
    g.lineWidth = major ? 6 : 3;
    g.beginPath();
    g.moveTo(x, 180);
    g.lineTo(x, 180 - height);
    g.stroke();
    if (major) {
      g.globalAlpha = 0.95;
      g.fillText(String(time), x, 50);
    }
  }
  g.globalAlpha = 1;

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = T.ClampToEdgeWrapping;
  texture.wrapT = T.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 流程优化与关键路径 3D 舞台（CSG 槽床 + 拉丝排程尺 + 可伸缩工件）：
 * - 拉丝排程尺底部带按总工期动态蚀刻的时标，CSG 为每道工序开槽；
 * - 按真实前置关系绘制依赖箭头，关键边以玫瑰红信号高亮；
 * - 非关键工序后方延伸无折射半透明玻璃“时差缓冲槽”，并反馈路径变化原因。
 */
export class Workflow3DStage extends Edu3DStage {
  private csg = new Evaluator();
  private previousRun?: WorkflowSnapshot;
  private rulerCache?: { key: string; texture: T.CanvasTexture };

  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 6.6, 12.2],
      target: [0, 0.8, 0],
      gridSize: 18,
      floorRadius: 11,
      hint: "拖拽旋转 · 玫瑰红=关键路径 · 玻璃槽=机动余量",
      views: [
        { label: "俯视", pos: [0, 15.0, 1.0], target: [0, 0.4, 0] },
        { label: "正视", pos: [0, 2.2, 11.2], target: [0, 0.9, 0] },
      ],
    });
  }

  private getRulerTexture(total: number) {
    const key = `${this.theme}:${total}`;
    if (this.rulerCache?.key === key) return this.rulerCache.texture;
    this.rulerCache?.texture.dispose();
    const texture = makeRulerTexture(total, workflowColors(this.theme).ruler);
    this.rulerCache = texture ? { key, texture } : undefined;
    return texture;
  }

  private snapshot(res: WorkflowResult): WorkflowSnapshot {
    return {
      criticalPath: res.criticalIds.join(" → "),
      total: res.totalDuration,
      tasks: new Map(
        res.tasks.map((task) => [
          task.id,
          { duration: task.duration, deps: [...task.deps].sort().join(",") },
        ]),
      ),
    };
  }

  private diffRun(res: WorkflowResult, previous?: WorkflowSnapshot) {
    const current = this.snapshot(res);
    if (!previous) {
      return {
        changed: false,
        changedIds: [] as string[],
        pathChanged: false,
        reason: "",
        totalChanged: false,
      };
    }

    const changes: string[] = [];
    const changedIds: string[] = [];
    for (const task of res.tasks) {
      const old = previous.tasks.get(task.id);
      if (!old) {
        changes.push(`${task.id} 新增`);
        changedIds.push(task.id);
        continue;
      }
      if (old.duration !== task.duration) {
        changes.push(`${task.id} 耗时 ${old.duration}→${task.duration} 分`);
        if (!changedIds.includes(task.id)) changedIds.push(task.id);
      }
      if (old.deps !== current.tasks.get(task.id)!.deps) {
        changes.push(`${task.id} 前置变化`);
        if (!changedIds.includes(task.id)) changedIds.push(task.id);
      }
    }
    for (const oldId of previous.tasks.keys()) {
      if (!current.tasks.has(oldId)) {
        changes.push(`${oldId} 删除`);
        changedIds.push(oldId);
      }
    }

    const reason =
      changes.length > 2 ? `${changes.slice(0, 2).join("、")} 等` : changes.join("、");
    return {
      changed: changes.length > 0,
      changedIds,
      pathChanged: previous.criticalPath !== current.criticalPath,
      reason,
      totalChanged: previous.total !== current.total,
    };
  }

  private addDependencyArc(
    from: T.Vector3,
    to: T.Vector3,
    material: T.Material,
    critical: boolean,
  ) {
    const mid = from.clone().add(to).multiplyScalar(0.5);
    mid.y = Math.max(from.y, to.y) + (critical ? 0.44 : 0.3);
    const curve = new T.CatmullRomCurve3([from, mid, to]);
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, 18, critical ? 0.027 : 0.014, 7, false),
      material,
    );
    tube.userData.noShadow = true;
    tube.renderOrder = critical ? 5 : 3;
    this.world.add(tube);

    const headLength = critical ? 0.16 : 0.11;
    const dir = curve.getTangent(1).normalize();
    const head = new T.Mesh(
      new T.ConeGeometry(critical ? 0.068 : 0.045, headLength, 10),
      material,
    );
    head.position.copy(to).addScaledVector(dir, -headLength / 2);
    head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
    head.userData.noShadow = true;
    head.renderOrder = critical ? 6 : 4;
    this.world.add(head);
  }

  setData(res: WorkflowResult) {
    this.clearWorld();
    const p = this.palette;
    const c = workflowColors(this.theme);
    const previous = this.previousRun;
    const change = this.diffRun(res, previous);
    const total = Math.max(1, res.totalDuration);
    const spanX = SCHEDULE_SPAN_X;
    const toX = (t: number) => (t / total - 0.5) * spanX;
    const rowSpacing = 0.94;
    const startZ = -((res.tasks.length - 1) * rowSpacing) / 2;
    const baseDepth = Math.max(3.1, res.tasks.length * rowSpacing + 1.1);

    const baseMat = makeSurface(c.rail, {
      roughness: 0.5,
      metalness: 0.42,
      envMapIntensity: 0.35,
      clearcoat: 0.02,
      anisotropy: 0.24,
    });
    const trimMat = makeSurface(c.trim, {
      roughness: 0.44,
      metalness: 0.62,
      envMapIntensity: 0.38,
      clearcoat: 0.02,
      anisotropy: 0.25,
    });
    let baseBrush = new Brush(
      new T.BoxGeometry(spanX + 0.8, 0.16, baseDepth),
      baseMat,
    );
    baseBrush.position.y = 0.08;
    baseBrush.updateMatrixWorld();

    // CSG 为每行工序在底板上开出滑槽
    for (let i = 0; i < res.tasks.length; i++) {
      const z = startZ + i * rowSpacing;
      const slot = new Brush(new T.BoxGeometry(spanX + 0.1, 0.06, 0.58), baseMat);
      slot.position.set(0, 0.145, z);
      slot.updateMatrixWorld();
      const next = this.csg.evaluate(baseBrush, slot, SUBTRACTION);
      baseBrush.geometry.dispose();
      slot.geometry.dispose();
      baseBrush = next;
    }
    this.world.add(baseBrush);

    // 拉丝排程尺：实体金属带贴在底床前缘，表面按总工期蚀刻刻线与读数。
    const bandDepth = 0.062;
    const bandHeight = 0.27;
    const bandY = 0.135;
    const bandZ = baseDepth / 2 + bandDepth / 2;
    const bandMat = makeSurface(c.ruler, {
      roughness: 0.46,
      metalness: 0.55,
      envMapIntensity: 0.36,
      clearcoat: 0.02,
      anisotropy: 0.28,
    });
    const band = new T.Mesh(
      new RoundedBoxGeometry(
        RULER_FACE_WIDTH + 0.06,
        bandHeight,
        bandDepth,
        3,
        0.016,
      ),
      bandMat,
    );
    band.position.set(0, bandY, bandZ);
    this.world.add(band);

    const rulerTexture = this.getRulerTexture(total);
    if (rulerTexture) {
      const faceMat = makeSurface(0xffffff, {
        roughness: 0.46,
        metalness: 0.5,
        envMapIntensity: 0.34,
        clearcoat: 0.02,
        anisotropy: 0.28,
      });
      faceMat.map = rulerTexture;
      faceMat.side = T.DoubleSide;
      faceMat.needsUpdate = true;
      const face = new T.Mesh(
        new T.PlaneGeometry(RULER_FACE_WIDTH, 0.235),
        faceMat,
      );
      face.position.set(0, bandY, bandZ + bandDepth / 2 + 0.001);
      face.userData.noShadow = true;
      face.renderOrder = 2;
      this.world.add(face);
    }

    const scaleScrewGeo = new T.CylinderGeometry(0.022, 0.022, 0.02, 12);
    scaleScrewGeo.rotateX(Math.PI / 2);
    for (const side of [-1, 1]) {
      const screw = new T.Mesh(scaleScrewGeo, trimMat);
      screw.position.set(
        side * (RULER_FACE_WIDTH / 2 + 0.005),
        bandY,
        bandZ + bandDepth / 2 + 0.006,
      );
      this.world.add(screw);
    }

    const anchors = new Map<string, TaskAnchor>();
    const critMat = this.matSignal(p.critical);
    let blockMat: T.MeshPhysicalMaterial | undefined;
    let criticalBlockMat: T.MeshPhysicalMaterial | undefined;
    let bufMat: T.MeshPhysicalMaterial | undefined;

    res.tasks.forEach((task, i) => {
      const startX = toX(task.es);
      const endX = toX(task.ef);
      const w = (task.duration / total) * spanX;
      const x = (startX + endX) / 2;
      const z = startZ + i * rowSpacing;
      const h = task.critical ? 0.56 : 0.4;
      const y = 0.12 + h / 2;
      const surface = task.critical
        ? (criticalBlockMat ??= makeSurface(p.critical, {
            roughness: 0.48,
            metalness: 0.16,
            envMapIntensity: 0.32,
            clearcoat: 0.05,
            anisotropy: 0.1,
          }))
        : (blockMat ??= makeSurface(p.object, {
            roughness: 0.52,
            metalness: 0.08,
            envMapIntensity: 0.34,
            clearcoat: 0.03,
            anisotropy: 0.08,
          }));

      const block = new T.Mesh(
        new RoundedBoxGeometry(
          w,
          h,
          0.52,
          3,
          Math.min(0.055, h * 0.2, w * 0.22),
        ),
        surface,
      );
      block.position.set(x, y, z);
      this.world.add(block);

      if (w >= 0.11) {
        const capW = Math.min(0.055, w * 0.18);
        const capGeo = new RoundedBoxGeometry(
          capW,
          h + 0.022,
          0.545,
          2,
          Math.min(0.022, capW * 0.35),
        );
        for (const capX of [startX + capW / 2, endX - capW / 2]) {
          const cap = new T.Mesh(capGeo, trimMat);
          cap.position.set(capX, y, z);
          this.world.add(cap);
        }
      }

      anchors.set(task.id, {
        start: new T.Vector3(startX, 0.12 + h + 0.08, z),
        end: new T.Vector3(endX, 0.12 + h + 0.08, z),
      });

      if (task.critical) {
        const rimW = w + 0.04;
        const rim = new T.Mesh(
          new RoundedBoxGeometry(
            rimW,
            0.05,
            0.58,
            2,
            Math.min(0.02, rimW * 0.2),
          ),
          critMat,
        );
        rim.position.set(x, 0.12 + h + 0.025, z);
        rim.renderOrder = 4;
        this.world.add(rim);
      } else if (task.float > 0) {
        const fw = (task.float / total) * spanX;
        const fx = toX(task.ef) + fw / 2;
        bufMat ??= makeGlass(p.signal, 0.28);
        const buf = new T.Mesh(
          new RoundedBoxGeometry(
            fw,
            0.26,
            0.46,
            2,
            Math.min(0.035, fw * 0.28),
          ),
          bufMat,
        );
        buf.position.set(fx, 0.12 + 0.13, z);
        buf.renderOrder = 1;
        this.world.add(buf);
      }

      this.labels.push({
        pos: new T.Vector3(x, 0.12 + h + 0.42, z),
        title: `${task.id} ${task.label}`,
        sub: task.critical
          ? `关键 · 时差 0 · ${task.es}–${task.ef} 分`
          : `缓冲 ${task.float} 分 · ${task.es}–${task.ef} 分`,
        accent: task.critical ? p.errCss : p.signalCss,
        alert: task.critical,
        level: task.critical ? "primary" : "secondary",
      });
    });

    // 依赖箭头严格按 deps 绘制；只有两端均关键且首尾相接的边才属于关键路径。
    const byId = new Map(res.tasks.map((task) => [task.id, task]));
    let edgeMat: T.MeshBasicMaterial | undefined;
    for (const task of res.tasks) {
      const to = anchors.get(task.id);
      if (!to) continue;
      for (const depId of task.deps) {
        const from = anchors.get(depId);
        const dep = byId.get(depId);
        if (!from || !dep) continue;
        const criticalEdge =
          dep.critical && task.critical && Math.abs(dep.ef - task.es) < 1e-6;
        const material =
          criticalEdge
            ? critMat
            : (edgeMat ??= new T.MeshBasicMaterial({
                color: p.muted,
                transparent: true,
                opacity: 0.58,
                depthWrite: false,
                toneMapped: false,
                fog: false,
              }));
        this.addDependencyArc(
          from.end,
          to.start,
          material,
          criticalEdge,
        );
      }
    }

    const endX = toX(total);
    const gate = new T.Mesh(
      new T.BoxGeometry(0.07, 1.45, Math.max(2.4, res.tasks.length * rowSpacing + 0.6)),
      this.matSignal(p.focus, 0.45),
    );
    gate.position.set(endX, 0.8, 0);
    gate.renderOrder = 2;
    this.world.add(gate);

    const path = res.criticalIds.join(" → ");
    let feedbackTitle = `总工期 ${total} 分`;
    let feedbackSub = `关键路径 ${path}`;
    let feedbackAccent = p.errCss;
    let feedbackLevel: "primary" | "secondary" | "hint" = "secondary";

    if (change.changed && previous) {
      if (change.pathChanged) {
        feedbackTitle = "关键路径已变化";
        feedbackSub = `${change.totalChanged ? `总工期 ${previous.total}→${total} 分 · ` : ""}${path} · ${change.reason}`;
        feedbackAccent = p.warnCss;
        feedbackLevel = "primary";
      } else if (change.totalChanged) {
        feedbackTitle = `总工期 ${previous.total} → ${total} 分`;
        feedbackSub = `关键路径 ${path} · ${change.reason}`;
        feedbackAccent = p.warnCss;
        feedbackLevel = "primary";
      } else {
        const onlyNonCritical =
          change.changedIds.length > 0 &&
          change.changedIds.every((id) => !byId.get(id)?.critical);
        if (onlyNonCritical) {
          feedbackTitle = `总工期不变 · ${total} 分`;
          feedbackSub = `非关键工序变化：${change.reason} · ${path}`;
          feedbackAccent = p.signalCss;
        } else {
          feedbackSub = `关键路径 ${path} · ${change.reason}`;
        }
      }
    }

    this.labels.push({
      pos: new T.Vector3(endX, 1.72, startZ - 0.45),
      title: feedbackTitle,
      sub: feedbackSub,
      accent: feedbackAccent,
      level: feedbackLevel,
    });

    this.previousRun = this.snapshot(res);
  }

  dispose() {
    this.rulerCache?.texture.dispose();
    this.rulerCache = undefined;
    super.dispose();
  }
}
