import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";
import type { FunctionResult } from "./function.ts";

function signalStandard(params: T.MeshStandardMaterialParameters) {
  const mat = new T.MeshStandardMaterial(params);
  mat.userData.signal = true;
  return mat;
}

function signalBasic(color: number, opacity = 1) {
  const mat = new T.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
    toneMapped: false,
  });
  mat.userData.signal = true;
  return mat;
}

function makeLineSegments(
  points: number[],
  color: number,
  opacity: number,
): T.LineSegments {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const material = new T.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });
  const lines = new T.LineSegments(geometry, material);
  lines.userData.noShadow = true;
  return lines;
}

function makeGridLines(
  width: number,
  height: number,
  cols: number,
  rows: number,
  color: number,
  opacity: number,
): T.LineSegments {
  const points: number[] = [];
  for (let i = 0; i <= cols; i++) {
    const x = -width / 2 + (width * i) / cols;
    points.push(x, -height / 2, 0, x, height / 2, 0);
  }
  for (let i = 0; i <= rows; i++) {
    const y = -height / 2 + (height * i) / rows;
    points.push(-width / 2, y, 0, width / 2, y, 0);
  }
  return makeLineSegments(points, color, opacity);
}

/**
 * 函数变换与导数切线 3D 舞台：
 * - 深色网格绘图板、cream 底座与立柱构成精密绘图仪；
 * - 曲线收细后保留发光信号，切线改为带蚀刻刻度的拉丝金属尺；
 * - 顶部触针滑座随 x₀ 移动，斜率直角三角与曲线始终处于同一坐标面。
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
      hint: "拖拽旋转 · 触针与切线尺随 x₀ 联动",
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
    const zeroY = toY(0);

    const boardColor = this.theme === "dark" ? 0x0c1828 : 0x17283a;
    const boardMat = new T.MeshStandardMaterial({
      color: boardColor,
      roughness: 0.58,
      metalness: 0.18,
      envMapIntensity: 0.3,
    });
    const creamMat = new T.MeshStandardMaterial({
      color: this.theme === "dark" ? 0xd8d0bc : 0xe6dfd0,
      roughness: 0.54,
      metalness: 0.12,
      envMapIntensity: 0.32,
    });
    const brushedMat = new T.MeshPhysicalMaterial({
      color: this.theme === "dark" ? 0xa9b5c1 : 0x8f9dab,
      roughness: 0.43,
      metalness: 0.55,
      clearcoat: 0.04,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.34,
    });
    const darkMetalMat = new T.MeshStandardMaterial({
      color: 0x344455,
      roughness: 0.52,
      metalness: 0.48,
      envMapIntensity: 0.34,
    });
    const gridColor = this.theme === "dark" ? 0x294b67 : 0x3c6682;
    const axisColor = 0x9db5c8;

    // cream 底座、金属嵌条与立柱
    const base = new T.Mesh(new T.BoxGeometry(9.0, 0.26, 1.36), creamMat);
    base.position.set(0, 0.13, 0.02);
    this.world.add(base);

    const baseInlay = new T.Mesh(new T.BoxGeometry(8.25, 0.045, 0.08), brushedMat);
    baseInlay.position.set(0, 0.278, 0.6);
    this.world.add(baseInlay);

    for (const x of [-4.23, 4.23]) {
      const post = new T.Mesh(new T.BoxGeometry(0.2, 3.48, 0.3), creamMat);
      post.position.set(x, 2.06, -0.4);
      this.world.add(post);

      const foot = new T.Mesh(new T.BoxGeometry(0.46, 0.08, 0.72), brushedMat);
      foot.position.set(x, 0.3, 0.02);
      this.world.add(foot);

      const cap = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.08, 24), brushedMat);
      cap.position.set(x, 3.82, -0.4);
      this.world.add(cap);
    }

    // 深色网格绘图板与金属护框
    const board = new T.Mesh(new T.BoxGeometry(8.0, 3.42, 0.12), boardMat);
    board.position.set(0, 2.08, -0.44);
    this.world.add(board);

    const frameParts: Array<[number, number, number, number]> = [
      [0, 3.8, 8.12, 0.09],
      [0, 0.36, 8.12, 0.09],
      [-4.02, 2.08, 0.09, 3.44],
      [4.02, 2.08, 0.09, 3.44],
    ];
    for (const [x, y, w, h] of frameParts) {
      const bar = new T.Mesh(new T.BoxGeometry(w, h, 0.17), brushedMat);
      bar.position.set(x, y, -0.34);
      this.world.add(bar);
    }

    const grid = makeGridLines(7.68, 3.08, 16, 8, gridColor, 0.42);
    grid.position.set(0, 2.06, -0.372);
    this.world.add(grid);

    const axisPoints = [
      -3.82, zeroY, 0, 3.82, zeroY, 0,
      0, 0.46, 0, 0, 3.64, 0,
    ];
    const axes = makeLineSegments(axisPoints, axisColor, 0.8);
    axes.position.z = -0.365;
    this.world.add(axes);

    const axisTickPoints: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const x = -3.8 + i * 0.76;
      const major = i === 0 || i === 5 || i === 10;
      const half = major ? 0.075 : 0.045;
      axisTickPoints.push(x, zeroY - half, 0, x, zeroY + half, 0);
    }
    const axisTicks = makeLineSegments(axisTickPoints, axisColor, 0.86);
    axisTicks.position.z = -0.36;
    this.world.add(axisTicks);

    for (const [x, y] of [
      [-3.86, 3.64],
      [3.86, 3.64],
      [-3.86, 0.52],
      [3.86, 0.52],
    ]) {
      const screw = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.055, 16), brushedMat);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(x, y, -0.27);
      this.world.add(screw);
    }

    // 3D 发光曲线管道
    const vecs = pts.map((q) => new T.Vector3(toX(q.x), toY(q.y), 0));
    const curve = new T.CatmullRomCurve3(vecs);
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, 120, 0.06, 12, false),
      signalStandard({
        color: p.accent,
        emissive: p.accent,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.3,
      }),
    );
    this.world.add(tube);

    // 切点、同面斜率三角与物理切线尺
    const px = toX(res.x0);
    const py = toY(res.y0);
    const slopeWorld = (res.slope * (3.1 / spanY)) / (7.6 / spanX);
    const angle = Math.atan(slopeWorld);
    const stationary = Math.abs(res.slope) < 1e-6;
    const tanColor = stationary ? p.done : res.slope > 0 ? p.warn : p.err;
    const slopeLabel = stationary
      ? "0.00"
      : Math.abs(res.slope) < 0.01
        ? res.slope.toFixed(4)
        : res.slope.toFixed(2);

    const rightRoom = 3.64 - px;
    const leftRoom = px + 3.64;
    const triDir = rightRoom >= leftRoom ? 1 : -1;
    let triDx = Math.min(1.38, triDir > 0 ? rightRoom : leftRoom);
    if (Math.abs(slopeWorld) > 1e-4) {
      const maxDy =
        slopeWorld > 0
          ? Math.max(0.16, 3.46 - py)
          : Math.max(0.16, py - 0.58);
      triDx = Math.min(triDx, maxDy / Math.abs(slopeWorld));
    }
    if (triDx > 0.24) {
      const triEndX = px + triDir * triDx;
      const triDy = slopeWorld * triDir * triDx;
      const triColorMat = signalBasic(tanColor, 0.78);
      const horizontalLeg = new T.Mesh(
        new T.CylinderGeometry(0.016, 0.016, triDx, 8),
        triColorMat,
      );
      horizontalLeg.rotation.z = Math.PI / 2;
      horizontalLeg.position.set((px + triEndX) / 2, py, 0.11);
      this.world.add(horizontalLeg);

      if (Math.abs(triDy) > 0.035) {
        const verticalLeg = new T.Mesh(
          new T.CylinderGeometry(0.016, 0.016, Math.abs(triDy), 8),
          triColorMat,
        );
        verticalLeg.position.set(triEndX, py + triDy / 2, 0.11);
        this.world.add(verticalLeg);
      }
    }

    const bead = new T.Mesh(
      new T.SphereGeometry(0.18, 24, 20),
      signalStandard({
        color: tanColor,
        emissive: tanColor,
        emissiveIntensity: 0.72,
        roughness: 0.15,
      }),
    );
    bead.position.set(px, py, 0.31);
    this.world.add(bead);

    const tangentGroup = new T.Group();
    tangentGroup.position.set(px, py, 0.21);
    tangentGroup.rotation.z = angle;

    const ruler = new T.Mesh(new T.BoxGeometry(3.1, 0.18, 0.08), brushedMat);
    tangentGroup.add(ruler);

    const rulerStripe = new T.Mesh(
      new T.BoxGeometry(3.08, 0.032, 0.018),
      signalStandard({
        color: tanColor,
        emissive: tanColor,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      }),
    );
    rulerStripe.position.z = 0.052;
    tangentGroup.add(rulerStripe);

    for (const x of [-1.57, 1.57]) {
      const endCap = new T.Mesh(new T.BoxGeometry(0.12, 0.2, 0.095), darkMetalMat);
      endCap.position.x = x;
      tangentGroup.add(endCap);
    }

    const rulerTicks: number[] = [];
    for (let i = 0; i <= 24; i++) {
      const x = -1.38 + (2.76 * i) / 24;
      const major = i % 4 === 0;
      const half = major ? 0.058 : 0.034;
      rulerTicks.push(x, half, 0, x, -half, 0);
    }
    const tickLines = makeLineSegments(rulerTicks, 0x142333, 0.88);
    tickLines.position.z = 0.068;
    tangentGroup.add(tickLines);

    const pivot = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.1, 24), darkMetalMat);
    pivot.rotation.x = Math.PI / 2;
    pivot.position.z = 0.02;
    tangentGroup.add(pivot);
    this.world.add(tangentGroup);

    // 顶部导轨、滑动触针与滚花旋钮
    const topRail = new T.Mesh(new T.BoxGeometry(7.55, 0.065, 0.11), brushedMat);
    topRail.position.set(0, 3.79, 0.08);
    this.world.add(topRail);
    for (const x of [-3.72, 3.72]) {
      const mount = new T.Mesh(new T.BoxGeometry(0.1, 0.08, 0.42), darkMetalMat);
      mount.position.set(x, 3.79, -0.13);
      this.world.add(mount);
    }

    const carriage = new T.Mesh(new T.BoxGeometry(0.28, 0.16, 0.25), creamMat);
    carriage.position.set(px, 3.79, 0.13);
    this.world.add(carriage);

    const knob = new T.Mesh(new T.CylinderGeometry(0.105, 0.105, 0.15, 24), brushedMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(px, 3.79, 0.31);
    this.world.add(knob);

    const knobRing = new T.Mesh(new T.TorusGeometry(0.092, 0.018, 8, 24), darkMetalMat);
    knobRing.position.set(px, 3.79, 0.39);
    this.world.add(knobRing);

    const needleTop = 3.71;
    const needleLength = Math.max(0.08, needleTop - py);
    const needle = new T.Mesh(
      new T.CylinderGeometry(0.018, 0.018, needleLength, 10),
      brushedMat,
    );
    needle.position.set(px, (needleTop + py) / 2, 0.3);
    this.world.add(needle);

    // 垂直投影虚柱到 X 轴
    const dropH = Math.abs(py - zeroY);
    if (dropH > 0.08) {
      const drop = new T.Mesh(
        new T.CylinderGeometry(0.02, 0.02, dropH, 8),
        new T.MeshStandardMaterial({
          color: p.muted,
          transparent: true,
          opacity: 0.6,
          roughness: 0.58,
          metalness: 0.08,
          envMapIntensity: 0.28,
          depthWrite: false,
        }),
      );
      drop.position.set(px, (py + zeroY) / 2, 0.05);
      this.world.add(drop);
    }

    // 常函数没有极值点，仅非常函数显示区间极值光环
    if (!res.isConstant) {
      for (const ex of [
        { point: res.minPoint, color: p.accent2 },
        { point: res.maxPoint, color: p.done },
      ]) {
        const ring = new T.Mesh(
          new T.TorusGeometry(0.26, 0.04, 10, 28),
          signalStandard({
            color: ex.color,
            emissive: ex.color,
            emissiveIntensity: 0.65,
          }),
        );
        ring.position.set(toX(ex.point.x), toY(ex.point.y), 0.12);
        this.world.add(ring);
      }
    }

    this.labels = [
      {
        pos: new T.Vector3(px, py + 0.6, 0.34),
        title: `切点 (${res.x0.toFixed(1)}, ${res.y0.toFixed(2)})`,
        sub: res.isConstant
          ? res.trendLabel
          : stationary
            ? `f' = 0.00 · ${res.trendLabel}`
            : `f' = ${res.slope > 0 ? "+" : ""}${slopeLabel} · ${res.slope > 0 ? "正斜率" : "负斜率"}`,
        accent: stationary ? p.doneCss : res.slope > 0 ? p.warnCss : p.errCss,
      },
    ];
  }
}
