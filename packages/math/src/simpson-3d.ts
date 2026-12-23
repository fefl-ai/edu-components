import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { SimpsonResult } from "./simpson.ts";

export type SimpsonTheme = "dark" | "light" | "projector";

interface BallSpec {
  start: T.Vector3;
  control: T.Vector3;
  end: T.Vector3;
  delay: number;
  duration: number;
  color: T.Color;
  srcIdx: number;
  scheme: "A" | "B";
  cured: boolean;
}

interface LabelAnchor {
  pos: T.Vector3;
  title: string;
  sub: string;
  accent: string;
  alert?: boolean;
}

interface CylinderRig {
  group: T.Group;
  restPos: T.Vector3;
  tiltDir: number;
  height: number;
}

const BALL_RADIUS = 0.145;
const SOURCE_RADIUS = 0.72;
const TANK_RADIUS = 1.05;

function signalStandard(params: T.MeshStandardMaterialParameters) {
  const mat = new T.MeshStandardMaterial(params);
  mat.userData.signal = true;
  return mat;
}

function buildEtchGeometry(radius: number, height: number): T.BufferGeometry {
  const points: number[] = [];
  const r = radius + 0.008;
  const levels = Math.max(4, Math.min(9, Math.floor(height / 0.32)));
  const around = 12;
  for (let level = 1; level <= levels; level++) {
    const y = 0.14 + ((height - 0.28) * level) / (levels + 1);
    const halfArc = ((level % 2 === 0 ? 0.1 : 0.055) / Math.max(0.3, radius));
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const a0 = angle - halfArc;
      const a1 = angle + halfArc;
      points.push(
        Math.cos(a0) * r, y, Math.sin(a0) * r,
        Math.cos(a1) * r, y, Math.sin(a1) * r,
      );
    }
  }
  points.push(0, 0.16, r, 0, height - 0.14, r);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  return geometry;
}

const PALETTE = {
  dark: {
    bg: 0x060b16,
    floor: 0x0b1324,
    gridMain: 0x1e3a4c,
    gridSub: 0x102232,
    glassA: 0x2dd4bf,
    glassB: 0xf59e0b,
    curedA: 0x2dd4bf,
    curedB: 0xf59e0b,
    uncured: 0x3b495e,
    rim: 0x64748b,
    metal: 0xaab5c0,
    metalDark: 0x4b5a69,
    etch: 0xc4d2dd,
    alert: 0xef4444,
    labelBg: "rgba(6, 11, 22, 0.84)",
    labelBorder: "rgba(148, 163, 184, 0.28)",
    labelFg: "rgb(241, 245, 249)",
    labelSub: "rgb(148, 163, 184)",
    accentA: "rgb(45, 212, 191)",
    accentB: "rgb(245, 158, 11)",
    accentAlert: "rgb(248, 113, 113)",
  },
  light: {
    bg: 0xf1f5f9,
    floor: 0xe2e8f0,
    gridMain: 0xcbd5e1,
    gridSub: 0xe2e8f0,
    glassA: 0x0d9488,
    glassB: 0xd97706,
    curedA: 0x0d9488,
    curedB: 0xd97706,
    uncured: 0x94a3b8,
    rim: 0x64748b,
    metal: 0x8d9ba9,
    metalDark: 0x465566,
    etch: 0x34495c,
    alert: 0xdc2626,
    labelBg: "rgba(255, 255, 255, 0.92)",
    labelBorder: "rgba(15, 23, 42, 0.16)",
    labelFg: "rgb(15, 23, 42)",
    labelSub: "rgb(71, 85, 105)",
    accentA: "rgb(13, 148, 136)",
    accentB: "rgb(217, 119, 6)",
    accentAlert: "rgb(220, 38, 38)",
  },
  projector: {
    bg: 0xffffff,
    floor: 0xf8fafc,
    gridMain: 0x94a3b8,
    gridSub: 0xe2e8f0,
    glassA: 0x0f766e,
    glassB: 0xb45309,
    curedA: 0x0f766e,
    curedB: 0xb45309,
    uncured: 0x64748b,
    rim: 0x0f172a,
    metal: 0x64748b,
    metalDark: 0x334155,
    etch: 0x1e293b,
    alert: 0xb91c1c,
    labelBg: "rgba(255, 255, 255, 0.96)",
    labelBorder: "rgba(15, 23, 42, 0.65)",
    labelFg: "rgb(9, 13, 22)",
    labelSub: "rgb(30, 41, 59)",
    accentA: "rgb(15, 118, 110)",
    accentB: "rgb(180, 83, 9)",
    accentAlert: "rgb(185, 28, 28)",
  },
};

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** 在圆柱内部按同心环 + 层高紧密排布小球局部坐标（先排底部，后排顶部）。 */
function packSlots(
  count: number,
  radius: number,
  ballR: number,
  baseY: number,
): T.Vector3[] {
  const usableR = Math.max(ballR * 1.2, radius - ballR * 1.18);
  const perLayer: Array<[number, number]> = [];
  const step = ballR * 2.08;
  const maxRing = Math.floor(usableR / step);
  perLayer.push([0, 0]);
  for (let ring = 1; ring <= maxRing; ring++) {
    const r = ring * step;
    const n = Math.max(6, Math.floor((2 * Math.PI * r) / step));
    for (let k = 0; k < n; k++) {
      const angle = (k / n) * Math.PI * 2 + ring * 0.45;
      perLayer.push([Math.cos(angle) * r, Math.sin(angle) * r]);
    }
  }
  const layerStep = ballR * 1.72;
  const slots: T.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const layer = Math.floor(i / perLayer.length);
    const idx = i % perLayer.length;
    const [x, z] = perLayer[idx];
    const twist = layer * 0.31;
    const cos = Math.cos(twist);
    const sin = Math.sin(twist);
    slots.push(
      new T.Vector3(
        x * cos - z * sin,
        baseY + ballR + layer * layerStep,
        x * sin + z * cos,
      ),
    );
  }
  return slots;
}

function cylinderHeight(slots: T.Vector3[], minH: number): number {
  if (!slots.length) return minH;
  const maxY = slots[slots.length - 1].y;
  return Math.max(minH, maxY + BALL_RADIUS * 2.2);
}

/**
 * 辛普森悖论 Three.js 3D 舞台：
 * - 后排 4 个厚口薄壁量筒带环向蚀刻刻度，高度反映样本量；
 * - 前排 2 个合并缸配透明漏斗与多道内部导流隔板，实例化小球沿抛物线汇入；
 * - 比例环、读数标签与 2D 面板共用同一合并结果和动画进度。
 */
export class Simpson3DStage {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera: T.PerspectiveCamera;
  private controls: OrbitControls;
  private world = new T.Group();
  private overlay: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private ro: ResizeObserver;
  private grid?: T.GridHelper;
  private floorMesh?: T.Mesh;
  private balls: BallSpec[] = [];
  private ballMesh?: T.InstancedMesh;
  private srcRigs: CylinderRig[] = [];
  private tankRings: T.Mesh[] = [];
  private labels: LabelAnchor[] = [];
  private tempObj = new T.Object3D();
  private tempVec = new T.Vector3();
  private progress = 0;
  private theme: SimpsonTheme = "dark";
  private disposed = false;
  private rafId = 0;
  private paradox = false;
  private lastResult?: SimpsonResult;
  private tankHeights = { a: 1, b: 1, aRate: 0, bRate: 0 };
  private tankPositions = {
    a: new T.Vector3(-1.65, 0, 2.55),
    b: new T.Vector3(1.65, 0, 2.55),
  };

  constructor(container: HTMLElement, theme: SimpsonTheme = "dark") {
    this.theme = theme;
    const width = Math.max(120, container.clientWidth || 640);
    const height = Math.max(220, container.clientHeight || 390);

    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    container.appendChild(this.renderer.domElement);

    this.overlay = document.createElement("canvas");
    this.overlay.width = width * Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.height = height * Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
    container.appendChild(this.overlay);
    this.ctx = this.overlay.getContext("2d");

    this.camera = new T.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(0, 6.2, 11.4);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 1.35, 0.15);
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 18;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.update();

    const hemi = new T.HemisphereLight(0xffffff, 0x1e293b, 1.05);
    const key = new T.DirectionalLight(0xffffff, 1.35);
    key.position.set(6, 11, 7);
    const rim = new T.DirectionalLight(0x2dd4bf, 0.65);
    rim.position.set(-7, 5, -6);
    this.scene.add(hemi, key, rim, this.world);

    this.applyTheme(theme);

    this.ro = new ResizeObserver(() => this.resize(container));
    this.ro.observe(container);

    const loop = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      this.controls.update();
      this.updatePulse(performance.now() * 0.001);
      this.renderer.render(this.scene, this.camera);
      this.drawLabels();
    };
    loop();
  }

  private resize(container: HTMLElement) {
    if (this.disposed) return;
    const width = Math.max(120, container.clientWidth || 640);
    const height = Math.max(220, container.clientHeight || 390);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.overlay.width = Math.round(width * dpr);
    this.overlay.height = Math.round(height * dpr);
  }

  setTheme(theme: SimpsonTheme) {
    if (this.theme === theme) return;
    this.theme = theme;
    this.applyTheme(theme);
    if (this.lastResult) this.setData(this.lastResult);
    else this.drawLabels();
  }

  private applyTheme(theme: SimpsonTheme) {
    const p = PALETTE[theme];
    this.scene.background = new T.Color(p.bg);
    this.scene.fog = new T.Fog(p.bg, 15, 32);

    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      (this.grid.material as T.Material).dispose();
    }
    this.grid = new T.GridHelper(22, 22, p.gridMain, p.gridSub);
    this.grid.position.y = 0.01;
    this.scene.add(this.grid);

    if (!this.floorMesh) {
      const geo = new T.CircleGeometry(11.5, 48);
      geo.rotateX(-Math.PI / 2);
      this.floorMesh = new T.Mesh(
        geo,
        new T.MeshStandardMaterial({
          color: p.floor,
          roughness: 0.92,
          metalness: 0.05,
          envMapIntensity: 0.3,
        }),
      );
      this.scene.add(this.floorMesh);
    } else {
      (this.floorMesh.material as T.MeshStandardMaterial).color.setHex(p.floor);
    }
  }

  private clearWorld() {
    while (this.world.children.length) {
      const child = this.world.children[0];
      this.world.remove(child);
      child.traverse((obj) => {
        if ((obj as T.Mesh).isMesh || (obj as T.Line).isLine) {
          const renderable = obj as T.Mesh | T.Line;
          renderable.geometry.dispose();
          const mat = renderable.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat.dispose();
        }
      });
    }
    this.srcRigs = [];
    this.tankRings = [];
    this.balls = [];
    this.ballMesh = undefined;
  }

  private glassMaterial(colorHex: number, opacity: number) {
    return new T.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.3,
      metalness: 0,
      transparent: true,
      opacity,
      envMapIntensity: 0.12,
      specularIntensity: 0.1,
      depthWrite: false,
      side: T.DoubleSide,
    });
  }

  private brushedMaterial(color = PALETTE[this.theme].metal) {
    return new T.MeshPhysicalMaterial({
      color,
      roughness: 0.44,
      metalness: 0.56,
      clearcoat: 0.04,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.34,
    });
  }

  private tintedMetal(colorHex: number) {
    return new T.MeshPhysicalMaterial({
      color: colorHex,
      roughness: 0.42,
      metalness: 0.48,
      clearcoat: 0.04,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.34,
      emissive: colorHex,
      emissiveIntensity: 0.08,
    });
  }

  private buildGlassCylinder(
    radius: number,
    height: number,
    colorHex: number,
    rimHex: number,
  ): T.Group {
    const p = PALETTE[this.theme];
    const g = new T.Group();
    const wall = new T.Mesh(
      new T.CylinderGeometry(radius, radius, height, 36, 1, true),
      this.glassMaterial(colorHex, 0.22),
    );
    wall.position.y = height / 2;

    const lipBand = new T.Mesh(
      new T.CylinderGeometry(
        radius * 1.035,
        radius * 1.035,
        0.14,
        36,
        1,
        true,
      ),
      this.glassMaterial(colorHex, 0.3),
    );
    lipBand.position.y = height - 0.07;

    const base = new T.Mesh(
      new T.CylinderGeometry(radius * 1.05, radius * 1.09, 0.14, 36),
      new T.MeshStandardMaterial({
        color: rimHex,
        roughness: 0.48,
        metalness: 0.5,
        envMapIntensity: 0.32,
      }),
    );
    base.position.y = 0.07;

    const topRing = new T.Mesh(
      new T.TorusGeometry(radius * 1.025, 0.052, 12, 44),
      this.tintedMetal(colorHex),
    );
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = height;

    const etchLines = new T.LineSegments(
      buildEtchGeometry(radius, height),
      new T.LineBasicMaterial({
        color: p.etch,
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    etchLines.userData.noShadow = true;

    g.add(wall, lipBand, etchLines, base, topRing);
    return g;
  }

  private buildMergeFunnel(tankHeight: number, colorHex: number): T.Group {
    const p = PALETTE[this.theme];
    const g = new T.Group();
    const funnelH = 0.44;
    const mouthRadius = TANK_RADIUS + 0.38;
    const neckRadius = TANK_RADIUS + 0.04;

    const shell = new T.Mesh(
      new T.CylinderGeometry(mouthRadius, neckRadius, funnelH, 36, 1, true),
      this.glassMaterial(colorHex, 0.2),
    );
    shell.position.y = tankHeight + 0.02 + funnelH / 2;

    const topLip = new T.Mesh(
      new T.TorusGeometry(mouthRadius, 0.045, 10, 48),
      this.tintedMetal(colorHex),
    );
    topLip.rotation.x = Math.PI / 2;
    topLip.position.y = tankHeight + 0.02 + funnelH;

    const neckLip = new T.Mesh(
      new T.TorusGeometry(neckRadius, 0.03, 8, 44),
      this.tintedMetal(colorHex),
    );
    neckLip.rotation.x = Math.PI / 2;
    neckLip.position.y = tankHeight + 0.03;

    g.add(shell, topLip, neckLip);

    const baffleMat = this.brushedMaterial(p.metalDark);
    for (const spec of [
      { x: -0.42, width: 0.03, height: 0.27, depth: 1.08 },
      { x: 0, width: 0.034, height: 0.34, depth: 1.38 },
      { x: 0.42, width: 0.03, height: 0.27, depth: 1.08 },
    ]) {
      const baffle = new T.Mesh(
        new T.BoxGeometry(spec.width, spec.height, spec.depth),
        baffleMat,
      );
      baffle.position.set(spec.x, tankHeight + 0.02 + funnelH * 0.54, 0);
      g.add(baffle);
    }

    return g;
  }

  setData(result: SimpsonResult) {
    this.clearWorld();
    this.lastResult = result;
    const p = PALETTE[this.theme];
    this.paradox = result.paradox;

    // 4 个后排量筒位置（轻症组 A/B 在左，重症组 A/B 在右）
    const srcConfigs = [
      {
        label: result.groups[0].label,
        scheme: "A" as const,
        pos: new T.Vector3(-3.65, 0, -1.95),
        cured: result.groups[0].aSuccess,
        total: result.groups[0].aTotal,
        rate: result.groups[0].aRate,
        winner: result.groups[0].winner,
        glass: p.glassA,
        ball: p.curedA,
        tiltDir: -1,
      },
      {
        label: result.groups[0].label,
        scheme: "B" as const,
        pos: new T.Vector3(-1.65, 0, -1.95),
        cured: result.groups[0].bSuccess,
        total: result.groups[0].bTotal,
        rate: result.groups[0].bRate,
        winner: result.groups[0].winner,
        glass: p.glassB,
        ball: p.curedB,
        tiltDir: -1,
      },
      {
        label: result.groups[1].label,
        scheme: "A" as const,
        pos: new T.Vector3(1.65, 0, -1.95),
        cured: result.groups[1].aSuccess,
        total: result.groups[1].aTotal,
        rate: result.groups[1].aRate,
        winner: result.groups[1].winner,
        glass: p.glassA,
        ball: p.curedA,
        tiltDir: 1,
      },
      {
        label: result.groups[1].label,
        scheme: "B" as const,
        pos: new T.Vector3(3.65, 0, -1.95),
        cured: result.groups[1].bSuccess,
        total: result.groups[1].bTotal,
        rate: result.groups[1].bRate,
        winner: result.groups[1].winner,
        glass: p.glassB,
        ball: p.curedB,
        tiltDir: 1,
      },
    ];

    // 前排合并大缸
    const endSlotsA = packSlots(result.combined.aTotal, TANK_RADIUS, BALL_RADIUS, 0.12);
    const endSlotsB = packSlots(result.combined.bTotal, TANK_RADIUS, BALL_RADIUS, 0.12);
    const tankHeightA = cylinderHeight(endSlotsA, 2.0) + 0.28;
    const tankHeightB = cylinderHeight(endSlotsB, 2.0) + 0.28;
    this.tankHeights = {
      a: tankHeightA,
      b: tankHeightB,
      aRate: result.combined.aRate,
      bRate: result.combined.bRate,
    };

    const tankA = this.buildGlassCylinder(TANK_RADIUS, tankHeightA, p.glassA, p.rim);
    tankA.position.copy(this.tankPositions.a);
    const tankB = this.buildGlassCylinder(TANK_RADIUS, tankHeightB, p.glassB, p.rim);
    tankB.position.copy(this.tankPositions.b);
    const funnelA = this.buildMergeFunnel(tankHeightA, p.glassA);
    funnelA.position.copy(this.tankPositions.a);
    const funnelB = this.buildMergeFunnel(tankHeightB, p.glassB);
    funnelB.position.copy(this.tankPositions.b);

    // 大缸外发光指示环（用于显示最终胜负与反转警示）
    const ringMatA = signalStandard({
      color: p.glassA,
      emissive: p.glassA,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const ringMatB = signalStandard({
      color: result.paradox ? p.alert : p.glassB,
      emissive: result.paradox ? p.alert : p.glassB,
      emissiveIntensity: result.paradox ? 0.9 : 0.45,
      roughness: 0.2,
    });
    const ringA = new T.Mesh(new T.TorusGeometry(TANK_RADIUS + 0.14, 0.045, 12, 48), ringMatA);
    ringA.rotation.x = Math.PI / 2;
    ringA.position.set(this.tankPositions.a.x, 0.12, this.tankPositions.a.z);
    const ringB = new T.Mesh(new T.TorusGeometry(TANK_RADIUS + 0.14, 0.045, 12, 48), ringMatB);
    ringB.rotation.x = Math.PI / 2;
    ringB.position.set(this.tankPositions.b.x, 0.12, this.tankPositions.b.z);

    this.tankRings = [ringA, ringB];
    this.world.add(tankA, tankB, funnelA, funnelB, ringA, ringB);

    // 构建 4 个源量筒与所有小球动画轨迹（合并缸内未治愈排底层、治愈排顶层，便于一眼比色）
    let uncuredCursorA = 0;
    let curedCursorA = result.combined.aTotal - result.combined.aSuccess;
    let uncuredCursorB = 0;
    let curedCursorB = result.combined.bTotal - result.combined.bSuccess;
    const curedColorA = new T.Color(p.curedA);
    const curedColorB = new T.Color(p.curedB);
    const uncuredColor = new T.Color(p.uncured);

    this.labels = [];

    srcConfigs.forEach((cfg, srcIdx) => {
      const slots = packSlots(cfg.total, SOURCE_RADIUS, BALL_RADIUS, 0.12);
      const h = cylinderHeight(slots, 1.0);
      const rig = this.buildGlassCylinder(SOURCE_RADIUS, h, cfg.glass, p.rim);
      rig.position.copy(cfg.pos);
      this.world.add(rig);
      this.srcRigs.push({ group: rig, restPos: cfg.pos.clone(), tiltDir: cfg.tiltDir, height: h });

      const tankPos = cfg.scheme === "A" ? this.tankPositions.a : this.tankPositions.b;
      const tankH = cfg.scheme === "A" ? tankHeightA : tankHeightB;

      // 治愈球放上半部便于一眼看出比例
      for (let i = 0; i < cfg.total; i++) {
        const cured = i >= cfg.total - cfg.cured;
        const start = slots[i].clone().add(cfg.pos);
        const endLocal =
          cfg.scheme === "A"
            ? endSlotsA[cured ? curedCursorA++ : uncuredCursorA++]
            : endSlotsB[cured ? curedCursorB++ : uncuredCursorB++];
        const end = endLocal.clone().add(tankPos);
        const peakY = Math.max(h, tankH) + 1.55 + (i % 5) * 0.16;
        const control = new T.Vector3(
          (start.x + end.x) * 0.5,
          peakY,
          (start.z + end.z) * 0.5,
        );
        const frac = cfg.total > 1 ? i / (cfg.total - 1) : 0;
        const delay = 0.08 + srcIdx * 0.045 + (1 - frac) * 0.34;
        this.balls.push({
          start,
          control,
          end,
          delay,
          duration: 0.36,
          color: cured
            ? cfg.scheme === "A"
              ? curedColorA
              : curedColorB
            : uncuredColor,
          srcIdx,
          scheme: cfg.scheme,
          cured,
        });
      }

      this.labels.push({
        pos: new T.Vector3(cfg.pos.x, h + 0.55, cfg.pos.z),
        title: `${cfg.label} · ${cfg.scheme}${cfg.winner === "tie" ? " 平局" : cfg.winner === cfg.scheme ? " 组内胜" : ""}`,
        sub: `${(cfg.rate * 100).toFixed(1)}% (${cfg.cured}/${cfg.total}人)`,
        accent: cfg.scheme === "A" ? p.accentA : p.accentB,
      });
    });

    const combinedTie = result.combined.winner === "tie";
    const combinedATitle = result.paradox
      ? "合并 A · 反转落后"
      : combinedTie
        ? "合并 A · 平局"
        : result.combined.winner === "A"
          ? "合并 A · 合并胜出"
          : "合并 A 总计";
    const combinedBTitle = result.paradox
      ? "合并 B · 反超"
      : combinedTie
        ? "合并 B · 平局"
        : result.combined.winner === "B"
          ? "合并 B · 合并胜出"
          : "合并 B 总计";
    const reasonPrefix = result.paradox ? "权重倒挂 · " : "";
    this.labels.push({
      pos: new T.Vector3(this.tankPositions.a.x, 0.15, this.tankPositions.a.z + TANK_RADIUS + 0.55),
      title: combinedATitle,
      sub: `${reasonPrefix}${(result.combined.aRate * 100).toFixed(1)}% (${result.combined.aSuccess}/${result.combined.aTotal}人)`,
      accent: p.accentA,
    });
    this.labels.push({
      pos: new T.Vector3(this.tankPositions.b.x, 0.15, this.tankPositions.b.z + TANK_RADIUS + 0.55),
      title: combinedBTitle,
      sub: `${reasonPrefix}${(result.combined.bRate * 100).toFixed(1)}% (${result.combined.bSuccess}/${result.combined.bTotal}人)`,
      accent: result.paradox ? p.accentAlert : p.accentB,
      alert: result.paradox,
    });

    // 所有样本球统一使用 InstancedMesh，参数变化只重建实例数和颜色
    const totalBalls = this.balls.length;
    if (totalBalls > 0) {
      const geo = new T.SphereGeometry(BALL_RADIUS, 16, 14);
      const mat = signalStandard({
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.12,
      });
      this.ballMesh = new T.InstancedMesh(geo, mat, totalBalls);
      this.balls.forEach((b, i) => this.ballMesh!.setColorAt(i, b.color));
      if (this.ballMesh.instanceColor) this.ballMesh.instanceColor.needsUpdate = true;
      this.world.add(this.ballMesh);
    }

    this.setProgress(this.progress);
  }

  setProgress(progress: number) {
    this.progress = Math.max(0, Math.min(1, progress));
    // 后排量筒轻微前倾倾倒
    const tiltEnv =
      this.progress < 0.15
        ? easeOutCubic(this.progress / 0.15)
        : this.progress > 0.78
          ? 1 - easeInOutQuad((this.progress - 0.78) / 0.22)
          : 1;
    this.srcRigs.forEach((rig) => {
      rig.group.rotation.set(tiltEnv * 0.24, 0, rig.tiltDir * tiltEnv * 0.14);
      rig.group.position.set(
        rig.restPos.x,
        rig.restPos.y + tiltEnv * 0.38,
        rig.restPos.z,
      );
    });

    if (!this.ballMesh) return;
    for (let i = 0; i < this.balls.length; i++) {
      const b = this.balls[i];
      const raw = (this.progress - b.delay) / b.duration;
      const t = Math.max(0, Math.min(1, raw));
      if (t <= 0) {
        this.tempObj.position.copy(b.start);
        this.tempObj.position.y += tiltEnv * 0.35;
      } else if (t >= 1) {
        this.tempObj.position.copy(b.end);
      } else {
        const e = easeInOutQuad(t);
        const inv = 1 - e;
        this.tempObj.position.set(
          inv * inv * b.start.x + 2 * inv * e * b.control.x + e * e * b.end.x,
          inv * inv * b.start.y + 2 * inv * e * b.control.y + e * e * b.end.y,
          inv * inv * b.start.z + 2 * inv * e * b.control.z + e * e * b.end.z,
        );
      }
      this.tempObj.scale.setScalar(1);
      this.tempObj.updateMatrix();
      this.ballMesh.setMatrixAt(i, this.tempObj.matrix);
    }
    this.ballMesh.instanceMatrix.needsUpdate = true;
  }

  private updatePulse(sec: number) {
    if (this.tankRings.length < 2) return;
    const settle = Math.max(0, (this.progress - 0.75) / 0.25);
    const matB = this.tankRings[1].material as T.MeshStandardMaterial;
    if (this.paradox) {
      const pulse = 0.55 + Math.sin(sec * 5.2) * 0.4;
      matB.emissiveIntensity = 0.35 + settle * pulse;
      this.tankRings[1].scale.setScalar(1 + settle * Math.sin(sec * 5.2) * 0.035);
    } else {
      matB.emissiveIntensity = 0.45;
      this.tankRings[1].scale.setScalar(1);
    }
    // 比例环沿合并缸高度移动，最终位置直接对应合并成功率
    const hA = 0.12 + settle * (this.tankHeights.a - 0.28) * this.tankHeights.aRate;
    const hB = 0.12 + settle * (this.tankHeights.b - 0.28) * this.tankHeights.bRate;
    this.tankRings[0].position.y = hA;
    this.tankRings[1].position.y = hB;
  }

  private drawLabels() {
    const ctx = this.ctx;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.overlay.width / dpr;
    const h = this.overlay.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const p = PALETTE[this.theme];
    const gap = 6;
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const cards: Array<{
      lb: LabelAnchor;
      sx: number;
      sy: number;
      bx: number;
      by: number;
      bw: number;
      bh: number;
    }> = [];
    for (const lb of this.labels) {
      this.tempVec.copy(lb.pos).project(this.camera);
      if (this.tempVec.z > 1 || this.tempVec.z < -1) continue;
      const sx = (this.tempVec.x * 0.5 + 0.5) * w;
      const sy = (-this.tempVec.y * 0.5 + 0.5) * h;
      if (sx < 10 || sx > w - 10 || sy < 10 || sy > h - 10) continue;

      ctx.font = '700 12px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw1 = ctx.measureText(lb.title).width;
      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      const tw2 = ctx.measureText(lb.sub).width;
      const bw = Math.min(w - 12, Math.max(tw1, tw2) + 18);
      const bh = 38;
      const baseX = Math.max(6, Math.min(w - bw - 6, sx - bw / 2));
      const baseY = Math.max(6, Math.min(h - bh - 6, sy - bh / 2));
      const stepY = bh + gap;
      const candidates: Array<[number, number]> = [
        [0, 0],
        [0, -stepY],
        [0, stepY],
        [-bw - gap, 0],
        [bw + gap, 0],
        [0, -stepY * 2],
        [0, stepY * 2],
        [-bw - gap, -stepY],
        [bw + gap, -stepY],
        [-bw - gap, stepY],
        [bw + gap, stepY],
      ];
      let bx = baseX;
      let by = baseY;
      let bestOverlap = Number.POSITIVE_INFINITY;
      for (const [dx, dy] of candidates) {
        const cx = Math.max(6, Math.min(w - bw - 6, baseX + dx));
        const cy = Math.max(6, Math.min(h - bh - 6, baseY + dy));
        let overlap = 0;
        for (const rect of placed) {
          const ox = Math.max(0, Math.min(cx + bw, rect.x + rect.w) - Math.max(cx, rect.x));
          const oy = Math.max(0, Math.min(cy + bh, rect.y + rect.h) - Math.max(cy, rect.y));
          overlap += ox * oy;
        }
        if (overlap < bestOverlap) {
          bestOverlap = overlap;
          bx = cx;
          by = cy;
          if (overlap === 0) break;
        }
      }
      placed.push({ x: bx, y: by, w: bw, h: bh });
      cards.push({ lb, sx, sy, bx, by, bw, bh });
    }

    for (const { lb, sx, sy, bx, by, bw, bh } of cards) {
      const edgeX = Math.max(bx, Math.min(sx, bx + bw));
      const edgeY = Math.max(by, Math.min(sy, by + bh));
      if (Math.hypot(edgeX - sx, edgeY - sy) > 6) {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(edgeX, edgeY);
        ctx.lineWidth = 1;
        ctx.strokeStyle = lb.alert ? p.accentAlert : p.labelBorder;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = lb.alert ? p.accentAlert : lb.accent;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fillStyle = p.labelBg;
      ctx.fill();
      ctx.lineWidth = lb.alert ? 1.8 : 1;
      ctx.strokeStyle = lb.alert ? p.accentAlert : p.labelBorder;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '700 12px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = lb.accent;
      ctx.fillText(lb.title, bx + bw / 2, by + 13);

      ctx.font = '600 11px ui-monospace, Consolas, monospace';
      ctx.fillStyle = p.labelFg;
      ctx.fillText(lb.sub, bx + bw / 2, by + 27);
    }
  }

  resetCamera() {
    this.camera.position.set(0, 6.2, 11.4);
    this.controls.target.set(0, 1.35, 0.15);
    this.controls.update();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
    this.clearWorld();
    if (this.grid) {
      this.grid.geometry.dispose();
      (this.grid.material as T.Material).dispose();
    }
    if (this.floorMesh) {
      this.floorMesh.geometry.dispose();
      (this.floorMesh.material as T.Material).dispose();
    }
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }
}
