import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { FunctionResult } from "./function.ts";

/**
 * 函数变换与导数切线 3D 舞台：
 * - 将函数曲线挤出为发光立体导轨；
 * - 切点 x₀ 处放置发光球体与 3D 切线棒，直观展示斜率正负与驻点水平切线；
 * - 极值点以绿环标记。
 */
export class Function3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 4.2, 8.8],
      target: [0, 1.35, 0],
      gridSize: 16,
      floorRadius: 9,
      hint: "拖拽旋转 · 切线随参数平滑过渡",
      views: [
        { label: "正视", pos: [0, 1.8, 9.5], target: [0, 1.2, 0] },
        { label: "俯视", pos: [0, 8.5, 1.0], target: [0, 0.5, 0] },
      ],
    });
  }

  setData(res: FunctionResult) {
    this.clearWorld();
    const p = this.palette;
    const pts = res.curve;
    if (!pts.length) return;

    const minX = pts[0].x;
    const maxX = pts[pts.length - 1].x;
    const ys = pts.map((q) => q.y);
    const minY = Math.min(...ys, 0);
    const maxY = Math.max(...ys, 1);
    const spanX = Math.max(1e-6, maxX - minX);
    const spanY = Math.max(1e-6, maxY - minY);

    const toX = (x: number) => ((x - minX) / spanX - 0.5) * 7.6;
    const toY = (y: number) => 0.45 + ((y - minY) / spanY) * 3.1;

    // 坐标参考背板
    const board = new T.Mesh(
      new T.BoxGeometry(8.2, 3.8, 0.08),
      new T.MeshStandardMaterial({
        color: p.floor,
        transparent: true,
        opacity: 0.45,
        roughness: 0.7,
      }),
    );
    board.position.set(0, 1.95, -0.35);
    this.world.add(board);

    // X 轴零线
    const zeroY = toY(0);
    const xAxis = new T.Mesh(
      new T.CylinderGeometry(0.03, 0.03, 8.0, 10),
      new T.MeshStandardMaterial({ color: p.muted }),
    );
    xAxis.rotation.z = Math.PI / 2;
    xAxis.position.set(0, zeroY, 0);
    this.world.add(xAxis);

    // 3D 发光曲线管道
    const vecs = pts.map((q) => new T.Vector3(toX(q.x), toY(q.y), 0));
    const curve = new T.CatmullRomCurve3(vecs);
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, 96, 0.095, 14, false),
      new T.MeshStandardMaterial({
        color: p.accent,
        emissive: p.accent,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.3,
      }),
    );
    this.world.add(tube);

    // 切点球体与 3D 切线棒
    const px = toX(res.x0);
    const py = toY(res.y0);
    const slopeWorld = (res.slope * (3.1 / spanY)) / (7.6 / spanX);
    const angle = Math.atan(slopeWorld);
    const tanColor = Math.abs(res.slope) < 0.05 ? p.done : res.slope > 0 ? p.warn : p.err;

    const bead = new T.Mesh(
      new T.SphereGeometry(0.24, 24, 20),
      new T.MeshStandardMaterial({
        color: tanColor,
        emissive: tanColor,
        emissiveIntensity: 0.72,
        roughness: 0.15,
      }),
    );
    bead.position.set(px, py, 0.05);
    this.world.add(bead);

    const tangent = new T.Mesh(
      new T.CylinderGeometry(0.055, 0.055, 3.0, 14),
      new T.MeshStandardMaterial({
        color: tanColor,
        emissive: tanColor,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      }),
    );
    tangent.rotation.z = Math.PI / 2 - angle;
    tangent.position.set(px, py, 0.05);
    this.world.add(tangent);

    // 垂直投影虚柱到 X 轴
    const dropH = Math.abs(py - zeroY);
    if (dropH > 0.08) {
      const drop = new T.Mesh(
        new T.CylinderGeometry(0.02, 0.02, dropH, 8),
        new T.MeshStandardMaterial({ color: p.muted, transparent: true, opacity: 0.6 }),
      );
      drop.position.set(px, (py + zeroY) / 2, 0);
      this.world.add(drop);
    }

    // 极值点光环
    for (const ex of [res.minPoint, res.maxPoint]) {
      const ring = new T.Mesh(
        new T.TorusGeometry(0.26, 0.04, 10, 28),
        new T.MeshStandardMaterial({
          color: p.done,
          emissive: p.done,
          emissiveIntensity: 0.65,
        }),
      );
      ring.position.set(toX(ex.x), toY(ex.y), 0.12);
      this.world.add(ring);
    }

    this.labels = [
      {
        pos: new T.Vector3(px, py + 0.62, 0.1),
        title: `切点 (${res.x0.toFixed(1)}, ${res.y0.toFixed(2)})`,
        sub: `斜率 f' = ${res.slope.toFixed(2)}`,
        accent: Math.abs(res.slope) < 0.05 ? p.doneCss : res.slope > 0 ? p.warnCss : p.errCss,
      },
    ];
  }
}
