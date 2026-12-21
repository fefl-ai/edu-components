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
 * - 后排 4 个玻璃量筒（轻症组 A/B、重症组 A/B），高度直观反映样本量差异；
 * - 前排 2 个合并大缸（总计 A/B），进度 0→1 时量筒倾斜、小球沿 3D 抛物线倾倒汇合；
 * - 顶部 2D overlay canvas 绘制高清中文标注，跟随 3D 相机投影。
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
    this.drawLabels();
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
        new T.MeshStandardMaterial({ color: p.floor, roughness: 0.92, metalness: 0.05 }),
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
        if ((obj as T.Mesh).isMesh) {
          const m = obj as T.Mesh;
          m.geometry.dispose();
          const mat = m.material;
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

  private buildGlassCylinder(
    radius: number,
    height: number,
    colorHex: number,
    rimHex: number,
  ): T.Group {
    const g = new T.Group();
    const wall = new T.Mesh(
      new T.CylinderGeometry(radius, radius, height, 32, 1, true),
      new T.MeshPhysicalMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.14,
        roughness: 0.12,
        metalness: 0.05,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    wall.position.y = height / 2;

    const base = new T.Mesh(
      new T.CylinderGeometry(radius * 1.03, radius * 1.06, 0.12, 32),
      new T.MeshStandardMaterial({ color: rimHex, roughness: 0.4, metalness: 0.5 }),
    );
    base.position.y = 0.06;

    const topRing = new T.Mesh(
      new T.TorusGeometry(radius, 0.032, 10, 40),
      new T.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.25,
        metalness: 0.45,
        emissive: colorHex,
        emissiveIntensity: 0.28,
      }),
    );
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = height;

    g.add(wall, base, topRing);
    return g;
  }

  setData(result: SimpsonResult) {
    this.clearWorld();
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

    // 大缸外发光指示环（用于显示最终胜负与反转警示）
    const ringMatA = new T.MeshStandardMaterial({
      color: p.glassA,
      emissive: p.glassA,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const ringMatB = new T.MeshStandardMaterial({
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
    this.world.add(tankA, tankB, ringA, ringB);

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
        title: `${cfg.label} · ${cfg.scheme}`,
        sub: `${(cfg.rate * 100).toFixed(0)}% (${cfg.cured}/${cfg.total})`,
        accent: cfg.scheme === "A" ? p.accentA : p.accentB,
      });
    });

    this.labels.push({
      pos: new T.Vector3(this.tankPositions.a.x, 0.15, this.tankPositions.a.z + TANK_RADIUS + 0.55),
      title: `合并 A 总计`,
      sub: `${(result.combined.aRate * 100).toFixed(1)}% (${result.combined.aSuccess}/${result.combined.aTotal})`,
      accent: p.accentA,
    });
    this.labels.push({
      pos: new T.Vector3(this.tankPositions.b.x, 0.15, this.tankPositions.b.z + TANK_RADIUS + 0.55),
      title: result.paradox ? `合并 B · 反超!` : `合并 B 总计`,
      sub: `${(result.combined.bRate * 100).toFixed(1)}% (${result.combined.bSuccess}/${result.combined.bTotal})`,
      accent: result.paradox ? p.accentAlert : p.accentB,
      alert: result.paradox,
    });

    // InstancedMesh 渲染全部小球（高性能）
    const totalBalls = this.balls.length;
    if (totalBalls > 0) {
      const geo = new T.SphereGeometry(BALL_RADIUS, 16, 14);
      const mat = new T.MeshStandardMaterial({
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
      rig.group.rotation.x = tiltEnv * 0.22;
      rig.group.position.y = tiltEnv * 0.38;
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
    // 根据合并进度轻微抬高大缸底部光环显示实时占比
    const hA = 0.12 + settle * this.tankHeights.a * this.tankHeights.aRate * 0.75;
    const hB = 0.12 + settle * this.tankHeights.b * this.tankHeights.bRate * 0.75;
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
      const bw = Math.max(tw1, tw2) + 18;
      const bh = 38;
      const bx = Math.max(6, Math.min(w - bw - 6, sx - bw / 2));
      const by = Math.max(6, Math.min(h - bh - 6, sy - bh / 2));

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
