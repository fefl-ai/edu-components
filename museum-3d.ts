import * as T from "three";

export interface MuseumExhibit {
  name: string;
  tag: string;
  title: string;
  desc: string;
  subject: "it" | "math" | "physics" | "tech";
  pos: [number, number]; // x, z on museum floor
  build: (g: T.Group, accent: number) => ((sec: number) => void) | void;
}

const SUBJECT_COLOR = {
  it: 0x2dd4bf,
  math: 0x818cf8,
  physics: 0xf59e0b,
  tech: 0x34d399,
};

const SUBJECT_LABEL = {
  it: "信息科技",
  math: "数学",
  physics: "物理",
  tech: "通用技术",
};

const SUBJECT_CSS = {
  it: "#2dd4bf",
  math: "#818cf8",
  physics: "#f59e0b",
  tech: "#34d399",
};

function matStd(color: number, emissive = 0, emissiveIntensity = 0, roughness = 0.28, metalness = 0.25) {
  return new T.MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness, metalness });
}

function addBox(g: T.Group, w: number, h: number, d: number, color: number, x: number, y: number, z: number, ei = 0.28) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), matStd(color, color, ei));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function addBall(g: T.Group, r: number, color: number, x: number, y: number, z: number, ei = 0.5) {
  const m = new T.Mesh(new T.SphereGeometry(r, 14, 12), matStd(color, color, ei, 0.2, 0.15));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function addRod(g: T.Group, a: T.Vector3, b: T.Vector3, color: number, r = 0.025) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  const m = new T.Mesh(new T.CylinderGeometry(r, r, len, 8), matStd(color, color, 0.3));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  g.add(m);
  return m;
}

export const MUSEUM_EXHIBITS: MuseumExhibit[] = [
  // 北厅 · 数学（靛紫）
  {
    name: "math-simpson",
    tag: "edu-math-simpson",
    title: "辛普森悖论",
    desc: "轻症/重症玻璃量筒倾倒，人数差 10 倍导致合并结论反转。",
    subject: "math",
    pos: [-4.2, -9.5],
    build: (g, c) => {
      const c1 = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.38, 16, 1, true), new T.MeshPhysicalMaterial({ color: c, transparent: true, opacity: 0.35, side: T.DoubleSide }));
      c1.position.set(-0.48, 0.22, -0.15);
      const c2 = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.95, 16, 1, true), new T.MeshPhysicalMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.35, side: T.DoubleSide }));
      c2.position.set(-0.08, 0.5, -0.15);
      const c3 = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.72, 18, 1, true), new T.MeshPhysicalMaterial({ color: 0xef4444, transparent: true, opacity: 0.32, side: T.DoubleSide }));
      c3.position.set(0.38, 0.38, 0.12);
      g.add(c1, c2, c3);
      const balls: T.Mesh[] = [];
      for (let i = 0; i < 6; i++) balls.push(addBall(g, 0.065, i % 2 === 0 ? c : 0xf59e0b, -0.45 + i * 0.16, 0.25 + (i % 3) * 0.18, 0.1, 0.65));
      return (sec) => balls.forEach((b, i) => { b.position.y = 0.22 + Math.abs(Math.sin(sec * 1.8 + i)) * 0.58; });
    },
  },
  {
    name: "math-sampling",
    tag: "edu-math-sampling",
    title: "大数定律与抽样偏差",
    desc: "频率直方柱塔与真实均值参考幕，偏置抽样明显漂移。",
    subject: "math",
    pos: [0, -10.5],
    build: (g, c) => {
      const bars = [0.3, 0.55, 0.92, 0.75, 0.42].map((h, i) => addBox(g, 0.18, h, 0.24, c, (i - 2) * 0.24, h / 2 + 0.06, 0, 0.3));
      const line = addBox(g, 0.03, 1.05, 0.5, 0x10b981, 0.08, 0.58, 0, 0.55);
      line.material.transparent = true;
      line.material.opacity = 0.6;
      return (sec) => bars.forEach((b, i) => { b.scale.y = 0.75 + Math.sin(sec * 2 + i * 0.8) * 0.25; });
    },
  },
  {
    name: "math-function",
    tag: "edu-math-function",
    title: "函数变换与切线极值",
    desc: "发光曲线管道与滑动切线球，实时呈现斜率与驻点。",
    subject: "math",
    pos: [4.2, -9.5],
    build: (g, c) => {
      const pts = Array.from({ length: 24 }, (_, i) => {
        const t = (i / 23 - 0.5) * 1.4;
        return new T.Vector3(t, 0.35 + t * t * 1.1, 0);
      });
      g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.04, 8, false), matStd(c, c, 0.45)));
      const bead = addBall(g, 0.09, 0xf59e0b, 0, 0.35, 0, 0.85);
      return (sec) => {
        const t = Math.sin(sec * 1.3) * 0.62;
        bead.position.set(t, 0.35 + t * t * 1.1, 0);
      };
    },
  },

  // 西翼 · 物理（琥珀）
  {
    name: "phy-optics",
    tag: "edu-phy-optics",
    title: "透镜成像与半透遮挡",
    desc: "玻璃凸透镜与主光线聚焦于光屏，遮挡半透镜亮度减半。",
    subject: "physics",
    pos: [-11.5, -4.2],
    build: (g, c) => {
      const lens = new T.Mesh(new T.SphereGeometry(0.4, 18, 14), new T.MeshPhysicalMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.42 }));
      lens.scale.set(0.24, 1.0, 0.85);
      lens.position.set(0, 0.52, 0);
      g.add(lens);
      addBox(g, 0.05, 0.48, 0.05, c, -0.58, 0.48, 0, 0.65);
      addBox(g, 0.04, 0.65, 0.52, 0x10b981, 0.58, 0.5, 0, 0.45);
      addRod(g, new T.Vector3(-0.58, 0.72, 0), new T.Vector3(0, 0.72, 0), c, 0.015);
      addRod(g, new T.Vector3(0, 0.72, 0), new T.Vector3(0.58, 0.28, 0), 0x2dd4bf, 0.015);
      addRod(g, new T.Vector3(-0.58, 0.72, 0), new T.Vector3(0.58, 0.28, 0), 0x2dd4bf, 0.015);
    },
  },
  {
    name: "phy-circuit",
    tag: "edu-phy-circuit",
    title: "闭合电路与最大功率",
    desc: "铜线回路与发光电子珠流动，R=r 时输出功率达到极值。",
    subject: "physics",
    pos: [-12.2, 0],
    build: (g, c) => {
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(-0.55, 0.25, 0.42),
        new T.Vector3(-0.55, 0.25, -0.42),
        new T.Vector3(0.55, 0.25, -0.42),
        new T.Vector3(0.55, 0.25, 0.42),
      ], true);
      g.add(new T.Mesh(new T.TubeGeometry(curve, 36, 0.03, 8, true), matStd(0x64748b)));
      addBox(g, 0.28, 0.22, 0.22, c, 0, 0.3, -0.42, 0.65);
      const dots = Array.from({ length: 6 }, () => addBall(g, 0.055, 0x2dd4bf, 0, 0.25, 0, 0.9));
      return (sec) => dots.forEach((d, i) => curve.getPointAt((i / 6 + sec * 0.28) % 1, d.position));
    },
  },
  {
    name: "phy-kinematics",
    tag: "edu-phy-kinematics",
    title: "运动学三图联动",
    desc: "轨道小车往返行驶，折返瞬间速度为零但加速度非零。",
    subject: "physics",
    pos: [-11.5, 4.2],
    build: (g, c) => {
      addBox(g, 1.35, 0.07, 0.35, 0x475569, 0, 0.14, 0, 0.1);
      const car = addBox(g, 0.28, 0.16, 0.22, c, 0, 0.26, 0, 0.6);
      return (sec) => { car.position.x = Math.sin(sec * 1.4) * 0.52; };
    },
  },

  // 东翼 · 信息科技（青色）
  {
    name: "network",
    tag: "edu-network",
    title: "路由器星型拓扑",
    desc: "数据包经路由器中心分片转发至目标节点。",
    subject: "it",
    pos: [11.5, -4.2],
    build: (g, c) => {
      const hub = new T.Vector3(0, 0.45, 0);
      addBox(g, 0.26, 0.18, 0.26, 0x0ea5e9, 0, 0.45, 0, 0.55);
      const nodes = [new T.Vector3(-0.55, 0.42, -0.35), new T.Vector3(0.55, 0.42, -0.35), new T.Vector3(-0.55, 0.42, 0.35), new T.Vector3(0.55, 0.42, 0.35)];
      nodes.forEach((n) => { addRod(g, hub, n, 0x64748b, 0.018); addBall(g, 0.08, c, n.x, n.y, n.z, 0.55); });
      const pkt = addBall(g, 0.055, 0xf59e0b, 0, 0.45, 0, 0.9);
      return (sec) => {
        const i = Math.floor(sec * 0.9) % 4;
        const u = (sec * 0.9) % 1;
        pkt.position.lerpVectors(nodes[i], hub, u < 0.5 ? u * 2 : (1 - u) * 2);
      };
    },
  },
  {
    name: "clustering",
    tag: "edu-clustering",
    title: "K-Means 聚类空间",
    desc: "三簇发光质心环与样本点云动态归属。",
    subject: "it",
    pos: [12.2, 0],
    build: (g, c) => {
      const cols = [c, 0xf59e0b, 0x10b981];
      const pos = [[-0.38, 0.42, -0.15], [0.38, 0.55, -0.1], [0, 0.35, 0.38]];
      pos.forEach(([x, y, z], k) => {
        addBall(g, 0.09, cols[k], x, y, z, 0.85);
        for (let j = 0; j < 4; j++) {
          const a = (j / 4) * Math.PI * 2;
          addBall(g, 0.045, cols[k], x + Math.cos(a) * 0.22, y + Math.sin(j) * 0.08, z + Math.sin(a) * 0.22, 0.4);
        }
      });
      return (sec) => { g.rotation.y = sec * 0.35; };
    },
  },
  {
    name: "binary",
    tag: "edu-binary",
    title: "8 位二进制 LED 灯塔",
    desc: "高亮点亮为 1，低暗熄灭为 0，直观建立位权认知。",
    subject: "it",
    pos: [11.5, 4.2],
    build: (g, c) => {
      const bars = [0, 1, 0, 1, 1, 0, 1, 0].map((b, i) =>
        addBox(g, 0.11, b ? 0.62 : 0.18, 0.18, b ? c : 0x475569, (i - 3.5) * 0.16, (b ? 0.62 : 0.18) / 2 + 0.08, 0, b ? 0.65 : 0.05),
      );
      return (sec) => bars.forEach((b, i) => { b.position.y += Math.sin(sec * 2 + i) * 0.0005; });
    },
  },
  {
    name: "sorter",
    tag: "edu-sorter",
    title: "智能分拣 3D 站",
    desc: "原生 Three.js 分拣传送带与机械臂实时联动。",
    subject: "it",
    pos: [8.4, -7.2],
    build: (g, c) => {
      addBox(g, 1.25, 0.12, 0.42, 0x334155, 0, 0.2, 0, 0.1);
      addBox(g, 0.24, 0.55, 0.14, c, 0, 0.45, -0.18, 0.4);
      const box = addBox(g, 0.22, 0.22, 0.22, 0xf59e0b, -0.4, 0.37, 0, 0.6);
      return (sec) => { box.position.x = ((sec * 0.5) % 1.1) - 0.55; };
    },
  },
  {
    name: "control-loop",
    tag: "edu-control-loop",
    title: "闭环控制反馈环",
    desc: "传感器、控制器与执行器形成实时负反馈回路。",
    subject: "it",
    pos: [8.4, 7.2],
    build: (g, c) => {
      const ring = new T.Mesh(new T.TorusGeometry(0.45, 0.03, 10, 32), matStd(0x64748b));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.42;
      g.add(ring);
      const dot = addBall(g, 0.085, c, 0.45, 0.42, 0, 0.9);
      return (sec) => dot.position.set(Math.cos(sec * 1.6) * 0.45, 0.42, Math.sin(sec * 1.6) * 0.45);
    },
  },
  {
    name: "signal",
    tag: "edu-signal",
    title: "信号数字化采样",
    desc: "连续正弦波与离散采样珠，实时对比采样率。",
    subject: "it",
    pos: [-8.4, -7.2],
    build: (g, c) => {
      const dots = Array.from({ length: 10 }, (_, i) =>
        addBall(g, 0.06, c, (i / 9 - 0.5) * 1.2, 0.5, 0, 0.7),
      );
      return (sec) => dots.forEach((d, i) => { d.position.y = 0.5 + Math.sin(i * 0.7 - sec * 2.5) * 0.28; });
    },
  },
  {
    name: "security",
    tag: "edu-security",
    title: "密码与哈希雪崩",
    desc: "微改一字符引发摘要雪崩与验签失败。",
    subject: "it",
    pos: [-8.4, 7.2],
    build: (g, c) => {
      addBox(g, 0.46, 0.48, 0.34, 0x10b981, 0, 0.36, 0, 0.5);
      const shackle = new T.Mesh(new T.TorusGeometry(0.16, 0.045, 8, 18, Math.PI), matStd(c, c, 0.55));
      shackle.position.set(0, 0.62, 0);
      g.add(shackle);
    },
  },

  // 南厅 · 通用技术（翠绿）
  {
    name: "tech-structure",
    tag: "edu-tech-structure",
    title: "结构受力与稳定性",
    desc: "四边形易剪切变形 vs 三角形桁架稳固抗剪。",
    subject: "tech",
    pos: [-2.8, 9.8],
    build: (g, c) => {
      addRod(g, new T.Vector3(-0.35, 0.12, 0), new T.Vector3(0.35, 0.12, 0), 0x64748b, 0.035);
      addRod(g, new T.Vector3(-0.35, 0.12, 0), new T.Vector3(-0.22, 0.78, 0), c, 0.035);
      addRod(g, new T.Vector3(0.35, 0.12, 0), new T.Vector3(0.48, 0.78, 0), c, 0.035);
      addRod(g, new T.Vector3(-0.22, 0.78, 0), new T.Vector3(0.48, 0.78, 0), c, 0.035);
      addRod(g, new T.Vector3(-0.35, 0.12, 0), new T.Vector3(0.48, 0.78, 0), 0x10b981, 0.025);
    },
  },
  {
    name: "tech-workflow",
    tag: "edu-tech-workflow",
    title: "流程优化与关键路径",
    desc: "立体甘特时间砖块，红色标出零时差关键工序。",
    subject: "tech",
    pos: [2.8, 9.8],
    build: (g, c) => {
      addBox(g, 0.35, 0.2, 0.22, c, -0.35, 0.22, -0.22, 0.35);
      addBox(g, 0.65, 0.28, 0.22, 0xef4444, 0.05, 0.26, 0, 0.55);
      addBox(g, 0.42, 0.2, 0.22, c, 0.32, 0.22, 0.22, 0.35);
    },
  },
];

export interface MuseumCallbacks {
  onSelect?: (exhibit: MuseumExhibit | null) => void;
}

/**
 * 可自由漫游的 3D 科学美术馆：
 * - WASD / 方向键平滑走动，鼠标拖拽环顾四周，滚轮前进/后退；
 * - 点击任意展台平滑飞近检视并弹出展品铭牌；
 * - 四大学科分厅配色与中央全息晶体雕塑。
 */
export class ScienceMuseum3D {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera: T.PerspectiveCamera;
  private overlay: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private ro: ResizeObserver;
  private raycaster = new T.Raycaster();
  private pointer = new T.Vector2();
  private pickables: Array<{ mesh: T.Object3D; exhibit: MuseumExhibit }> = [];
  private ticks: Array<(sec: number) => void> = [];
  private keys = new Set<string>();
  private yaw = 0;
  private pitch = -0.14;
  private pos = new T.Vector3(0, 2.75, 8.8);
  private targetPos: T.Vector3 | null = null;
  private targetYaw: number | null = null;
  private targetPitch: number | null = null;
  private dragging = false;
  private dragMoved = 0;
  private lastX = 0;
  private lastY = 0;
  private rafId = 0;
  private disposed = false;
  private tempVec = new T.Vector3();
  private centerCrystal?: T.Mesh;
  private centerRings: T.Mesh[] = [];
  private onSelect?: (exhibit: MuseumExhibit | null) => void;

  constructor(container: HTMLElement, cb: MuseumCallbacks = {}) {
    this.onSelect = cb.onSelect;
    const width = Math.max(300, container.clientWidth || 960);
    const height = Math.max(300, container.clientHeight || 600);

    this.scene.background = new T.Color(0x050914);
    this.scene.fog = new T.FogExp2(0x050914, 0.028);

    this.renderer = new T.WebGLRenderer({ antialias: true });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;cursor:grab;";
    container.appendChild(this.renderer.domElement);

    this.overlay = document.createElement("canvas");
    this.overlay.width = Math.round(width * dpr);
    this.overlay.height = Math.round(height * dpr);
    this.overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
    container.appendChild(this.overlay);
    this.ctx = this.overlay.getContext("2d");

    this.camera = new T.PerspectiveCamera(58, width / height, 0.1, 80);

    this.buildArchitecture();
    this.buildCenterSculpture();
    this.buildExhibits();

    this.ro = new ResizeObserver(() => this.resize(container));
    this.ro.observe(container);
    this.bindEvents(this.renderer.domElement);

    const loop = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      this.step(performance.now() * 0.001);
      this.renderer.render(this.scene, this.camera);
      this.drawPlaques();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private buildArchitecture() {
    // 大厅光线
    this.scene.add(new T.HemisphereLight(0xdbeafe, 0x0f172a, 0.95));
    const dir = new T.DirectionalLight(0xffffff, 1.0);
    dir.position.set(8, 16, 10);
    this.scene.add(dir);

    // 抛光美术馆地面 + 网格纹理
    const floor = new T.Mesh(
      new T.CylinderGeometry(17.5, 17.5, 0.2, 64),
      new T.MeshStandardMaterial({ color: 0x091122, roughness: 0.35, metalness: 0.45 }),
    );
    floor.position.y = -0.1;
    this.scene.add(floor);
    const grid = new T.GridHelper(32, 32, 0x1e3a4c, 0x0f1d32);
    grid.position.y = 0.01;
    this.scene.add(grid);

    // 四展区地面氛围光环
    const zones: Array<[number, number, number]> = [
      [0, -10, SUBJECT_COLOR.math],
      [-11.5, 0, SUBJECT_COLOR.physics],
      [11.5, 0, SUBJECT_COLOR.it],
      [0, 9.8, SUBJECT_COLOR.tech],
    ];
    zones.forEach(([x, z, color]) => {
      const l = new T.PointLight(color, 18, 16, 1.5);
      l.position.set(x, 4.2, z);
      this.scene.add(l);
      const r = new T.Mesh(
        new T.TorusGeometry(4.2, 0.05, 8, 48),
        matStd(color, color, 0.55),
      );
      r.rotation.x = Math.PI / 2;
      r.position.set(x, 0.02, z);
      this.scene.add(r);
    });

    // 穹顶天窗发光环
    const skylight = new T.Mesh(
      new T.TorusGeometry(9.5, 0.14, 12, 64),
      matStd(0x2dd4bf, 0x2dd4bf, 0.6),
    );
    skylight.rotation.x = Math.PI / 2;
    skylight.position.y = 7.2;
    this.scene.add(skylight);

    // 8 根建筑立柱
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const col = new T.Mesh(
        new T.CylinderGeometry(0.28, 0.34, 7.6, 16),
        matStd(0x132038, 0, 0, 0.5, 0.45),
      );
      col.position.set(Math.cos(a) * 15.2, 3.8, Math.sin(a) * 15.2);
      this.scene.add(col);
    }
  }

  private buildCenterSculpture() {
    const plinth = new T.Mesh(
      new T.CylinderGeometry(1.5, 1.8, 0.55, 32),
      matStd(0x111d35, 0x2dd4bf, 0.1, 0.35, 0.55),
    );
    plinth.position.y = 0.275;
    this.scene.add(plinth);

    const halo = new T.Mesh(
      new T.TorusGeometry(1.68, 0.05, 10, 48),
      matStd(0x2dd4bf, 0x2dd4bf, 0.75),
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.55;
    this.scene.add(halo);

    this.centerCrystal = new T.Mesh(
      new T.OctahedronGeometry(0.75, 0),
      new T.MeshPhysicalMaterial({
        color: 0x2dd4bf,
        emissive: 0x0d9488,
        emissiveIntensity: 0.55,
        roughness: 0.1,
        metalness: 0.3,
        transparent: true,
        opacity: 0.88,
      }),
    );
    this.centerCrystal.position.y = 2.05;
    this.scene.add(this.centerCrystal);

    [0x2dd4bf, 0x818cf8, 0xf59e0b].forEach((c, i) => {
      const ring = new T.Mesh(new T.TorusGeometry(1.15 + i * 0.24, 0.025, 8, 48), matStd(c, c, 0.65));
      ring.position.y = 2.05;
      ring.rotation.x = 0.55 * (i + 1);
      ring.rotation.y = 0.8 * i;
      this.scene.add(ring);
      this.centerRings.push(ring);
    });
  }

  private buildExhibits() {
    for (const ex of MUSEUM_EXHIBITS) {
      const color = SUBJECT_COLOR[ex.subject];
      const root = new T.Group();
      root.position.set(ex.pos[0], 0, ex.pos[1]);
      // 让所有展台面朝大厅中央
      root.lookAt(0, 0, 0);

      const pedestal = new T.Mesh(
        new T.CylinderGeometry(0.95, 1.08, 1.05, 24),
        matStd(0x101c33, 0, 0, 0.4, 0.5),
      );
      pedestal.position.y = 0.525;
      root.add(pedestal);

      const trim = new T.Mesh(
        new T.TorusGeometry(0.97, 0.032, 10, 36),
        matStd(color, color, 0.7),
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 1.05;
      root.add(trim);

      // 透明玻璃展罩
      const glass = new T.Mesh(
        new T.CylinderGeometry(0.9, 0.9, 1.35, 24, 1, true),
        new T.MeshPhysicalMaterial({
          color,
          transparent: true,
          opacity: 0.06,
          roughness: 0.08,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      glass.position.y = 1.72;
      root.add(glass);

      const stage = new T.Group();
      stage.position.y = 1.06;
      root.add(stage);
      const tick = ex.build(stage, color);
      if (tick) this.ticks.push(tick);

      // 柔和顶射光锥
      const beam = new T.Mesh(
        new T.ConeGeometry(1.1, 3.8, 18, 1, true),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.045,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.position.y = 3.2;
      root.add(beam);

      this.scene.add(root);
      this.pickables.push({ mesh: pedestal, exhibit: ex });
      this.pickables.push({ mesh: glass, exhibit: ex });
    }
  }

  private resize(container: HTMLElement) {
    if (this.disposed) return;
    const width = Math.max(200, container.clientWidth || 960);
    const height = Math.max(200, container.clientHeight || 600);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.overlay.width = Math.round(width * dpr);
    this.overlay.height = Math.round(height * dpr);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.key.toLowerCase());
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private bindEvents(dom: HTMLCanvasElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);

    dom.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragMoved = 0;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.targetPos = null;
      dom.style.cursor = "grabbing";
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yaw -= dx * 0.0045;
      this.pitch = Math.max(-0.65, Math.min(0.45, this.pitch - dy * 0.0035));
    });
    window.addEventListener("pointerup", (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      dom.style.cursor = "grab";
      if (this.dragMoved < 6) {
        const rect = dom.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hit = this.raycaster.intersectObjects(this.pickables.map((p) => p.mesh), false)[0];
        if (hit) {
          const found = this.pickables.find((p) => p.mesh === hit.object);
          if (found) this.focusExhibit(found.exhibit);
        }
      }
    });
    dom.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.targetPos = null;
        const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        this.pos.addScaledVector(forward, -e.deltaY * 0.008);
        this.clampPos();
      },
      { passive: false },
    );
  }

  private clampPos() {
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r > 13.8) {
      this.pos.x *= 13.8 / r;
      this.pos.z *= 13.8 / r;
    }
    this.pos.y = 2.35;
  }

  teleportZone(zone: "center" | "it" | "math" | "physics" | "tech") {
    this.onSelect?.(null);
    if (zone === "center") {
      this.targetPos = new T.Vector3(0, 2.75, 8.8);
      this.targetYaw = 0;
      this.targetPitch = -0.15;
    } else if (zone === "math") {
      this.targetPos = new T.Vector3(0, 2.85, -1.8);
      this.targetYaw = 0;
      this.targetPitch = -0.14;
    } else if (zone === "physics") {
      this.targetPos = new T.Vector3(-2.6, 2.85, 0);
      this.targetYaw = Math.PI / 2;
      this.targetPitch = -0.14;
    } else if (zone === "it") {
      this.targetPos = new T.Vector3(2.6, 2.85, 0);
      this.targetYaw = -Math.PI / 2;
      this.targetPitch = -0.14;
    } else {
      this.targetPos = new T.Vector3(0, 2.85, 1.8);
      this.targetYaw = Math.PI;
      this.targetPitch = -0.14;
    }
  }

  focusExhibit(ex: MuseumExhibit) {
    const [exX, exZ] = ex.pos;
    const toCenter = new T.Vector3(-exX, 0, -exZ).normalize();
    this.targetPos = new T.Vector3(exX + toCenter.x * 3.1, 2.25, exZ + toCenter.z * 3.1);
    this.targetYaw = Math.atan2(this.targetPos.x - exX, this.targetPos.z - exZ);
    this.targetPitch = -0.16;
    this.onSelect?.(ex);
  }

  private step(sec: number) {
    if (this.centerCrystal) {
      this.centerCrystal.rotation.y = sec * 0.45;
      this.centerCrystal.position.y = 2.05 + Math.sin(sec * 1.4) * 0.14;
    }
    this.centerRings.forEach((r, i) => {
      r.rotation.z = sec * (0.28 + i * 0.12) * (i % 2 === 0 ? 1 : -1);
    });
    this.ticks.forEach((fn) => fn(sec));

    const speed = 0.14;
    const fwd = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new T.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    let moved = false;
    if (this.keys.has("w") || this.keys.has("arrowup")) { this.pos.addScaledVector(fwd, speed); moved = true; }
    if (this.keys.has("s") || this.keys.has("arrowdown")) { this.pos.addScaledVector(fwd, -speed); moved = true; }
    if (this.keys.has("a") || this.keys.has("arrowleft")) { this.pos.addScaledVector(right, -speed); moved = true; }
    if (this.keys.has("d") || this.keys.has("arrowright")) { this.pos.addScaledVector(right, speed); moved = true; }
    if (moved) {
      this.targetPos = null;
      this.clampPos();
    } else if (this.targetPos) {
      this.pos.lerp(this.targetPos, 0.08);
      if (this.targetYaw !== null) this.yaw += (this.targetYaw - this.yaw) * 0.08;
      if (this.targetPitch !== null) this.pitch += (this.targetPitch - this.pitch) * 0.08;
      if (this.pos.distanceTo(this.targetPos) < 0.05) this.targetPos = null;
    }

    this.camera.position.copy(this.pos);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  private drawPlaques() {
    const ctx = this.ctx;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.overlay.width / dpr;
    const h = this.overlay.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (const ex of MUSEUM_EXHIBITS) {
      const worldPt = this.tempVec.set(ex.pos[0], 2.55, ex.pos[1]);
      const dist = this.pos.distanceTo(worldPt);
      if (dist > 16) continue;
      worldPt.project(this.camera);
      if (worldPt.z > 1 || worldPt.z < -1) continue;
      const sx = (worldPt.x * 0.5 + 0.5) * w;
      const sy = (-worldPt.y * 0.5 + 0.5) * h;
      if (sx < 30 || sx > w - 30 || sy < 30 || sy > h - 30) continue;

      const alpha = Math.max(0.28, Math.min(1, 1 - (dist - 5) / 12));
      ctx.globalAlpha = alpha;
      ctx.font = '700 12px system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
      const tw = ctx.measureText(ex.title).width + 20;
      const bh = 26;
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2, sy - bh / 2, tw, bh, 999);
      ctx.fillStyle = "rgba(6, 11, 22, 0.82)";
      ctx.fill();
      ctx.strokeStyle = SUBJECT_CSS[ex.subject];
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(ex.title, sx, sy);
    }
    ctx.globalAlpha = 1;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.scene.traverse((obj) => {
      if ((obj as T.Mesh).isMesh) {
        const m = obj as T.Mesh;
        m.geometry?.dispose();
        const mat = m.material;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.overlay.remove();
  }
}

export { SUBJECT_LABEL, SUBJECT_CSS };
