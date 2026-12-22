import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { KinematicsResult } from "./kinematics.ts";

/**
 * 运动学 3D 舞台：
 * - 地面铺设 3D 直线轨道，小车随时刻 t 在轨道上移动并留下立体轨迹丝带；
 * - 小车上方箭头表示瞬时速度 v（方向/长度随正负变化）；
 * - 后方竖立 x-t 立体曲线墙，实时同步折返点（v=0 但 a≠0）。
 */
export class Kinematics3DStage extends Edu3DStage {
  constructor(container: HTMLElement, theme: Edu3DTheme = "dark", on2D?: () => void) {
    super(container, {
      theme,
      on2D,
      cameraPos: [0, 4.6, 9.6],
      target: [0, 1.2, 0],
      gridSize: 18,
      floorRadius: 10,
      hint: "拖拽旋转 · 滚轮缩放",
      views: [
        { label: "正视", pos: [0, 1.5, 9.2], target: [0, 1.0, 0] },
        { label: "俯视", pos: [0, 8.2, 1.0], target: [0, 0.5, 0] },
      ],
    });
  }

  setData(res: KinematicsResult) {
    this.clearWorld();
    const p = this.palette;
    const xs = res.series.map((s) => s.x);
    const minX = Math.min(...xs, 0);
    const maxX = Math.max(...xs, 1);
    const spanX = Math.max(4, maxX - minX);
    const toX = (x: number) => ((x - minX) / spanX - 0.5) * 7.8;

    // 3D 轨道
    const rail = new T.Mesh(
      new T.BoxGeometry(8.6, 0.14, 1.1),
      new T.MeshStandardMaterial({ color: p.muted, roughness: 0.45, metalness: 0.5 }),
    );
    rail.position.set(0, 0.07, 1.1);
    this.world.add(rail);

    // 原点标记柱
    const origin = new T.Mesh(
      new T.CylinderGeometry(0.05, 0.05, 0.9, 12),
      new T.MeshStandardMaterial({ color: p.done, emissive: p.done, emissiveIntensity: 0.45 }),
    );
    origin.position.set(toX(0), 0.45, 0.5);
    this.world.add(origin);

    // 立体小车
    const carX = toX(res.displacement);
    const car = new T.Group();
    const body = new T.Mesh(
      new T.BoxGeometry(0.85, 0.38, 0.58),
      new T.MeshStandardMaterial({
        color: p.accent,
        emissive: p.accent,
        emissiveIntensity: 0.28,
        roughness: 0.22,
        metalness: 0.35,
      }),
    );
    body.position.y = 0.32;
    const cabin = new T.Mesh(
      new T.BoxGeometry(0.45, 0.22, 0.48),
      new T.MeshStandardMaterial({ color: p.accent2, roughness: 0.2, metalness: 0.5 }),
    );
    cabin.position.set(0, 0.58, 0);
    car.add(body, cabin);
    car.position.set(carX, 0.14, 1.1);
    this.world.add(car);

    // 瞬时速度 3D 箭头
    if (Math.abs(res.velocity) > 0.15) {
      const dir = new T.Vector3(res.velocity > 0 ? 1 : -1, 0, 0);
      const len = Math.min(2.2, Math.max(0.45, Math.abs(res.velocity) * 0.18));
      const arrow = new T.ArrowHelper(
        dir,
        new T.Vector3(carX, 1.05, 1.1),
        len,
        p.warn,
        0.32,
        0.2,
      );
      this.world.add(arrow);
    }

    // 后方 x-t 立体轨迹墙
    const dur = Math.max(1e-6, res.series[res.series.length - 1]?.t ?? 1);
    const pts = res.series.map(
      (s) => new T.Vector3((s.t / dur - 0.5) * 7.8, 0.8 + ((s.x - minX) / spanX) * 2.4, -1.6),
    );
    if (pts.length >= 2) {
      const curve = new T.CatmullRomCurve3(pts);
      const tube = new T.Mesh(
        new T.TubeGeometry(curve, 64, 0.06, 10, false),
        new T.MeshStandardMaterial({ color: p.accent2, emissive: p.accent2, emissiveIntensity: 0.32 }),
      );
      this.world.add(tube);
    }

    const tNorm = res.t / dur;
    const tMarker = new T.Mesh(
      new T.SphereGeometry(0.18, 18, 14),
      new T.MeshStandardMaterial({ color: p.warn, emissive: p.warn, emissiveIntensity: 0.68 }),
    );
    tMarker.position.set((tNorm - 0.5) * 7.8, 0.8 + ((res.displacement - minX) / spanX) * 2.4, -1.6);
    this.world.add(tMarker);

    const isTurn = Math.abs(res.velocity) < 0.25 && Math.abs(res.a) > 0.1;
    this.labels = [
      {
        pos: new T.Vector3(carX, 1.55, 1.1),
        title: isTurn ? `折返点 v=0, a≠0!` : `小车 t=${res.t.toFixed(1)}s`,
        sub: `x=${res.displacement.toFixed(1)}m · v=${res.velocity.toFixed(1)}m/s`,
        accent: isTurn ? p.errCss : p.accentCss,
        alert: isTurn,
      },
      {
        pos: new T.Vector3(0, 3.65, -1.6),
        title: `位置-时间 (x-t) 轨迹`,
        sub: `路程 ${res.distance.toFixed(1)}m`,
        accent: p.accentCss,
      },
    ];
  }
}
