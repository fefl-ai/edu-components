import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "@cleverfengliang/core/3d";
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
      new T.MeshStandardMaterial({ color: p.muted, roughness: 0.52, metalness: 0.45, envMapIntensity: 0.4 }),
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
        roughness: 0.45,
        metalness: 0.3,
        envMapIntensity: 0.35,
      }),
    );
    body.position.y = 0.32;
    const cabin = new T.Mesh(
      new T.BoxGeometry(0.45, 0.22, 0.48),
      new T.MeshStandardMaterial({ color: p.accent2, roughness: 0.45, metalness: 0.45, envMapIntensity: 0.4 }),
    );
    cabin.position.set(0, 0.58, 0);
    const wheelMat = new T.MeshStandardMaterial({ color: 0x14161a, roughness: 0.85, metalness: 0.05 });
    const hubMat = new T.MeshStandardMaterial({ color: p.muted, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.4 });
    for (const wx of [-0.3, 0.3]) {
      for (const wz of [-0.3, 0.3]) {
        const wheel = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.1, 18), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.14, wz);
        const hub = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.12, 12), hubMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.14, wz);
        car.add(wheel, hub);
      }
    }
    car.add(body, cabin);
    car.position.set(carX, 0.14, 1.1);
    this.world.add(car);

    // 光电门：门架跨轨，内侧琥珀传感点，与原点标记柱区分。
    const gateMat = new T.MeshStandardMaterial({ color: p.muted, roughness: 0.52, metalness: 0.45, envMapIntensity: 0.4 });
    const gateX = 1.7;
    for (const gz of [0.62, 1.58]) {
      const post = new T.Mesh(new T.BoxGeometry(0.08, 0.95, 0.08), gateMat);
      post.position.set(gateX, 0.6, gz);
      this.world.add(post);
    }
    const gateTop = new T.Mesh(new T.BoxGeometry(0.1, 0.1, 1.06), gateMat);
    gateTop.position.set(gateX, 1.1, 1.1);
    this.world.add(gateTop);
    const gateEye = new T.Mesh(
      new T.SphereGeometry(0.045, 12, 10),
      new T.MeshStandardMaterial({ color: p.warn, emissive: p.warn, emissiveIntensity: 0.68 }),
    );
    gateEye.position.set(gateX, 0.62, 0.68);
    this.world.add(gateEye);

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
    // 背板网格让轨迹读作图表墙而非悬空曲线（抛体误读反例）。
    const wall = new T.Mesh(
      new T.PlaneGeometry(8.4, 3.2),
      new T.MeshStandardMaterial({
        map: xtGridTexture(
          new T.Color(p.bgBottom).getStyle(),
          new T.Color(p.gridLine).getStyle(),
        ),
        roughness: 0.7,
        metalness: 0.05,
        envMapIntensity: 0.25,
      }),
    );
    wall.position.set(0, 2.0, -1.75);
    wall.userData.noShadow = true;
    this.world.add(wall);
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

let xtGridTex: T.CanvasTexture | null = null;
let xtGridKey = "";
function xtGridTexture(base: string, line: string) {
  const key = base + "|" + line;
  if (xtGridTex && xtGridKey === key) return xtGridTex;
  xtGridKey = key;
  xtGridTex?.dispose();
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = line;
  g.globalAlpha = 0.28;
  g.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    g.beginPath();
    g.moveTo((512 / 8) * i, 0);
    g.lineTo((512 / 8) * i, 256);
    g.stroke();
  }
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(0, (256 / 4) * i);
    g.lineTo(512, (256 / 4) * i);
    g.stroke();
  }
  g.globalAlpha = 0.5;
  g.strokeRect(1, 1, 510, 254);
  g.globalAlpha = 1;
  xtGridTex = new T.CanvasTexture(canvas);
  xtGridTex.colorSpace = T.SRGBColorSpace;
  return xtGridTex;
}
