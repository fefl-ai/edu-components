import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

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

/** 生成离线程序化 PBR 纹理集合（零外部请求，全部 CanvasTexture）。 */
function makeProceduralTextures() {
  const mk = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    draw(cv.getContext("2d")!);
    const tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    if (srgb) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  };

  // 1. 拉丝金属纹理（导轨、路由器、机械臂）
  const brushedMetal = mk(256, 256, (c) => {
    c.fillStyle = "#64748b";
    c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const v = 90 + ((y * 37) % 45);
      c.fillStyle = `rgb(${v},${v + 8},${v + 18})`;
      c.fillRect(0, y, 256, 1);
    }
    c.strokeStyle = "rgba(255,255,255,0.16)";
    c.lineWidth = 2;
    c.strokeRect(2, 2, 252, 252);
  });

  // 2. PCB 电路板纹理（闭合电路、CPU、闭环控制）
  const pcb = mk(256, 256, (c) => {
    c.fillStyle = "#062c2b";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "rgba(45, 212, 191, 0.45)";
    c.lineWidth = 3;
    for (let i = 16; i < 256; i += 32) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, 128);
      c.lineTo(i + 24, 152);
      c.lineTo(i + 24, 256);
      c.stroke();
    }
    c.fillStyle = "#d4b476";
    for (let i = 16; i < 256; i += 32) {
      for (let j = 24; j < 256; j += 48) {
        c.beginPath();
        c.arc(i, j, 4, 0, Math.PI * 2);
        c.fill();
      }
    }
  });

  // 3. 科学玻璃刻度纹理（辛普森量筒、柱塔）
  const graduated = mk(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.strokeStyle = "rgba(241, 245, 249, 0.72)";
    for (let y = 16; y < 248; y += 16) {
      const major = y % 48 === 0;
      c.lineWidth = major ? 3 : 1.5;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(major ? 64 : 34, y);
      c.stroke();
    }
  });

  // 4. 传送带防滑条纹（智能分拣、运动学轨道）
  const belt = mk(256, 256, (c) => {
    c.fillStyle = "#1e293b";
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#334155";
    for (let x = 0; x < 256; x += 24) {
      c.fillRect(x, 0, 10, 256);
    }
    c.fillStyle = "#f59e0b";
    c.fillRect(0, 0, 256, 14);
    c.fillRect(0, 242, 256, 14);
  });

  // 5. 碳纤维斜纹（结构桁架、安全锁）
  const carbon = mk(128, 128, (c) => {
    c.fillStyle = "#1e293b";
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#334155";
    for (let y = 0; y < 128; y += 16) {
      for (let x = 0; x < 128; x += 16) {
        if ((x + y) % 32 === 0) c.fillRect(x, y, 8, 8);
      }
    }
  });

  // 6. 大理石展台细腻纹理
  const marble = mk(256, 256, (c) => {
    c.fillStyle = "#0f172a";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "rgba(148, 163, 184, 0.14)";
    for (let i = 0; i < 18; i++) {
      c.lineWidth = 1 + (i % 3);
      c.beginPath();
      c.moveTo((i * 41) % 256, 0);
      c.bezierCurveTo(60, 80 + i * 7, 190, 140 - i * 5, (i * 73) % 256, 256);
      c.stroke();
    }
  });

  return { brushedMetal, pcb, graduated, belt, carbon, marble };
}

let TEX_CACHE: ReturnType<typeof makeProceduralTextures> | null = null;
function getTex() {
  if (!TEX_CACHE) TEX_CACHE = makeProceduralTextures();
  return TEX_CACHE;
}

function matStd(color: number, emissive = 0, emissiveIntensity = 0, roughness = 0.28, metalness = 0.25) {
  return new T.MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness, metalness });
}

function matTex(
  map: T.CanvasTexture,
  color = 0xffffff,
  roughness = 0.34,
  metalness = 0.45,
  emissive = 0,
  emissiveIntensity = 0,
) {
  return new T.MeshStandardMaterial({
    map,
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function addBox(g: T.Group, w: number, h: number, d: number, color: number, x: number, y: number, z: number, ei = 0.28) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), matStd(color, color, ei));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

function addBall(g: T.Group, r: number, color: number, x: number, y: number, z: number, ei = 0.5) {
  const m = new T.Mesh(new T.SphereGeometry(r, 14, 12), matStd(color, color, ei, 0.28, 0.15));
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
      const tx = getTex();
      const c1 = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.38, 24, 1, true), new T.MeshPhysicalMaterial({ color: c, map: tx.graduated, transparent: true, opacity: 0.72, roughness: 0.3, specularIntensity: 0.15, depthWrite: false, side: T.DoubleSide }));
      c1.position.set(-0.48, 0.22, -0.15);
      const c2 = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.95, 24, 1, true), new T.MeshPhysicalMaterial({ color: 0xf59e0b, map: tx.graduated, transparent: true, opacity: 0.72, roughness: 0.3, specularIntensity: 0.15, depthWrite: false, side: T.DoubleSide }));
      c2.position.set(-0.08, 0.5, -0.15);
      const c3 = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.72, 24, 1, true), new T.MeshPhysicalMaterial({ color: 0xef4444, map: tx.graduated, transparent: true, opacity: 0.68, roughness: 0.3, specularIntensity: 0.15, depthWrite: false, side: T.DoubleSide }));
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
      const tx = getTex();
      const board = new T.Mesh(new T.BoxGeometry(1.32, 0.08, 0.98), matTex(tx.pcb, 0xffffff, 0.38, 0.35));
      board.position.y = 0.08;
      g.add(board);
      const curve = new T.CatmullRomCurve3([
        new T.Vector3(-0.55, 0.25, 0.42),
        new T.Vector3(-0.55, 0.25, -0.42),
        new T.Vector3(0.55, 0.25, -0.42),
        new T.Vector3(0.55, 0.25, 0.42),
      ], true);
      g.add(new T.Mesh(new T.TubeGeometry(curve, 36, 0.032, 10, true), matTex(tx.brushedMetal, 0xd4b476, 0.25, 0.85)));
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
      const tx = getTex();
      const rail = new T.Mesh(new T.BoxGeometry(1.38, 0.08, 0.4), matTex(tx.belt, 0xffffff, 0.45, 0.35));
      rail.position.y = 0.14;
      g.add(rail);
      const car = new T.Mesh(new T.BoxGeometry(0.3, 0.16, 0.24), matTex(tx.brushedMetal, c, 0.28, 0.72, c, 0.32));
      car.position.set(0, 0.26, 0);
      g.add(car);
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
      const tx = getTex();
      const hub = new T.Vector3(0, 0.45, 0);
      const router = new T.Mesh(new T.BoxGeometry(0.32, 0.2, 0.32), matTex(tx.brushedMetal, 0x0ea5e9, 0.28, 0.78, 0x0ea5e9, 0.35));
      router.position.set(0, 0.45, 0);
      g.add(router);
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
      const tx = getTex();
      const base = new T.Mesh(new T.BoxGeometry(1.38, 0.06, 0.42), matTex(tx.carbon, 0xffffff, 0.4, 0.45));
      base.position.set(0, 0.08, 0);
      g.add(base);
      const bars = [0, 1, 0, 1, 1, 0, 1, 0].map((b, i) =>
        addBox(g, 0.11, b ? 0.62 : 0.18, 0.18, b ? c : 0x475569, (i - 3.5) * 0.16, (b ? 0.62 : 0.18) / 2 + 0.11, 0, b ? 0.65 : 0.05),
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
      const tx = getTex();
      const conv = new T.Mesh(new T.BoxGeometry(1.32, 0.12, 0.48), matTex(tx.belt, 0xffffff, 0.5, 0.3));
      conv.position.set(0, 0.2, 0);
      g.add(conv);
      const arm = new T.Mesh(new T.BoxGeometry(0.24, 0.58, 0.14), matTex(tx.brushedMetal, c, 0.28, 0.75, c, 0.28));
      arm.position.set(0, 0.46, -0.18);
      g.add(arm);
      const box = new T.Mesh(new T.BoxGeometry(0.24, 0.24, 0.24), matTex(tx.carbon, 0xf59e0b, 0.32, 0.45, 0xf59e0b, 0.32));
      box.position.set(-0.4, 0.38, 0);
      g.add(box);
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
      const tx = getTex();
      const lock = new T.Mesh(new T.BoxGeometry(0.48, 0.48, 0.36), matTex(tx.carbon, 0x10b981, 0.3, 0.6, 0x10b981, 0.35));
      lock.position.set(0, 0.36, 0);
      g.add(lock);
      const shackle = new T.Mesh(new T.TorusGeometry(0.16, 0.045, 10, 24, Math.PI), matTex(tx.brushedMetal, c, 0.3, 0.85, c, 0.35));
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
      const tx = getTex();
      const b1 = new T.Mesh(new T.BoxGeometry(0.36, 0.2, 0.22), matTex(tx.carbon, c, 0.35, 0.45, c, 0.25));
      b1.position.set(-0.35, 0.22, -0.22);
      const b2 = new T.Mesh(new T.BoxGeometry(0.68, 0.28, 0.24), matTex(tx.brushedMetal, 0xef4444, 0.26, 0.65, 0xef4444, 0.45));
      b2.position.set(0.05, 0.26, 0);
      const b3 = new T.Mesh(new T.BoxGeometry(0.42, 0.2, 0.22), matTex(tx.carbon, c, 0.35, 0.45, c, 0.25));
      b3.position.set(0.32, 0.22, 0.22);
      g.add(b1, b2, b3);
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
  private dragPointerId: number | null = null;
  private dragMoved = 0;
  private lastX = 0;
  private lastY = 0;
  private rafId = 0;
  private disposed = false;
  private tempVec = new T.Vector3();
  private pmrem?: T.PMREMGenerator;
  private envRT?: T.WebGLRenderTarget;
  private dust?: T.Points;
  private centerCrystal?: T.Mesh;
  private centerRings: T.Mesh[] = [];
  private onSelect?: (exhibit: MuseumExhibit | null) => void;

  constructor(container: HTMLElement, cb: MuseumCallbacks = {}) {
    this.onSelect = cb.onSelect;
    const width = Math.max(300, container.clientWidth || 960);
    const height = Math.max(300, container.clientHeight || 600);

    this.scene.background = new T.Color(0x060b14);
    this.scene.fog = new T.FogExp2(0x060b14, 0.019);

    this.renderer = new T.WebGLRenderer({ antialias: true });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;cursor:grab;touch-action:none;";
    container.appendChild(this.renderer.domElement);

    // 真实 PBR 金属/玻璃环境反射贴图（无需外部 HDR，100% 离线）
    this.pmrem = new T.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envRT = this.pmrem.fromScene(room, 0.04);
    room.traverse((obj) => {
      const mesh = obj as T.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;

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

  /** 程序化水磨石/玄武岩拼缝 PBR 地板贴图（颜色 + 粗糙度） */
  private createFloorTextures() {
    const size = 512;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = size;
    colorCanvas.height = size;
    const c = colorCanvas.getContext("2d")!;
    c.fillStyle = "#0e1626";
    c.fillRect(0, 0, size, size);

    const roughCanvas = document.createElement("canvas");
    roughCanvas.width = size;
    roughCanvas.height = size;
    const r = roughCanvas.getContext("2d")!;
    r.fillStyle = "rgb(156,156,156)";
    r.fillRect(0, 0, size, size);

    // 细腻水磨石矿粒
    for (let i = 0; i < 2600; i++) {
      const x = (i * 197) % size;
      const y = (i * 353) % size;
      const rad = 0.7 + (i % 3) * 0.55;
      const shade = 20 + (i % 28);
      c.fillStyle = `rgba(${shade + 20}, ${shade + 32}, ${shade + 50}, 0.22)`;
      c.beginPath();
      c.arc(x, y, rad, 0, Math.PI * 2);
      c.fill();
      const rv = 126 + (i % 68);
      r.fillStyle = `rgb(${rv},${rv},${rv})`;
      r.fillRect(x, y, 2, 2);
    }

    // 香槟金极细建筑拼缝
    c.strokeStyle = "rgba(212, 180, 118, 0.22)";
    c.lineWidth = 2;
    c.strokeRect(1, 1, size - 2, size - 2);
    c.beginPath();
    c.moveTo(size / 2, 0);
    c.lineTo(size / 2, size);
    c.moveTo(0, size / 2);
    c.lineTo(size, size / 2);
    c.stroke();

    const map = new T.CanvasTexture(colorCanvas);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(9, 9);
    map.colorSpace = T.SRGBColorSpace;
    const roughnessMap = new T.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = roughnessMap.wrapT = T.RepeatWrapping;
    roughnessMap.repeat.set(9, 9);
    return { map, roughnessMap };
  }

  private buildArchitecture() {
    // 柔和博物馆天光 + 暖色主光 + 冷青轮廓光
    this.scene.add(new T.HemisphereLight(0xe0f2fe, 0x162033, 0.85));
    const key = new T.DirectionalLight(0xfff4e0, 1.35);
    key.position.set(10, 18, 12);
    const rim = new T.DirectionalLight(0x5eead4, 0.7);
    rim.position.set(-12, 8, -10);
    this.scene.add(key, rim);

    // 高级水磨石反射地面
    const { map, roughnessMap } = this.createFloorTextures();
    const floorMat = new T.MeshStandardMaterial({
      map,
      roughnessMap,
      roughness: 0.76,
      metalness: 0.18,
    });
    floorMat.addEventListener("dispose", () => {
      map.dispose();
      roughnessMap.dispose();
    });
    const floor = new T.Mesh(
      new T.CylinderGeometry(18.2, 18.2, 0.24, 72),
      floorMat,
    );
    floor.position.y = -0.12;
    this.scene.add(floor);

    // 地面拉丝黄铜同心导览环与十字动线
    const brassMat = new T.MeshStandardMaterial({
      color: 0xd4b476,
      roughness: 0.36,
      metalness: 0.9,
    });
    [3.8, 7.6, 14.8].forEach((radius) => {
      const ring = new T.Mesh(new T.TorusGeometry(radius, 0.032, 10, 96), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.015;
      this.scene.add(ring);
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const strip = new T.Mesh(new T.BoxGeometry(0.08, 0.018, 10.6), brassMat);
      strip.position.set(Math.sin(a) * 9.0, 0.012, Math.cos(a) * 9.0);
      strip.rotation.y = a;
      this.scene.add(strip);
    }

    // 弧形外墙与竖向吸音格栅（真实博物馆包围感）
    const outerWall = new T.Mesh(
      new T.CylinderGeometry(17.8, 17.8, 9.2, 72, 1, true),
      new T.MeshStandardMaterial({
        color: 0x0c1526,
        roughness: 0.72,
        metalness: 0.18,
        side: T.BackSide,
      }),
    );
    outerWall.position.y = 4.5;
    this.scene.add(outerWall);

    // 16 根拉丝金属 + 深色石材建筑壁柱与穹顶弧肋
    const colMat = new T.MeshStandardMaterial({ color: 0x16233b, roughness: 0.38, metalness: 0.62 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = Math.cos(a) * 16.4;
      const z = Math.sin(a) * 16.4;
      const col = new T.Mesh(new T.CylinderGeometry(0.24, 0.3, 8.6, 20), colMat);
      col.position.set(x, 4.3, z);
      this.scene.add(col);
      // 柱脚黄铜箍
      const baseCap = new T.Mesh(new T.CylinderGeometry(0.35, 0.37, 0.14, 20), brassMat);
      baseCap.position.set(x, 0.07, z);
      this.scene.add(baseCap);
      // 穹顶斜肋拱向中央天窗
      addRod(
        this.scene as unknown as T.Group,
        new T.Vector3(x, 8.1, z),
        new T.Vector3(Math.cos(a) * 7.2, 8.8, Math.sin(a) * 7.2),
        0x22324f,
        0.09,
      );
    }

    // 中央巨型天窗发光环（建筑视觉锚点）
    const oculus = new T.Mesh(
      new T.TorusGeometry(7.2, 0.18, 16, 80),
      new T.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x5eead4,
        emissiveIntensity: 0.72,
        roughness: 0.32,
      }),
    );
    oculus.rotation.x = Math.PI / 2;
    oculus.position.y = 8.8;
    this.scene.add(oculus);

    const oculusBrass = new T.Mesh(new T.TorusGeometry(7.45, 0.08, 12, 80), brassMat);
    oculusBrass.rotation.x = Math.PI / 2;
    oculusBrass.position.y = 8.75;
    this.scene.add(oculusBrass);

    // 四大学科展区地面光带与点光池
    const zones: Array<[number, number, number]> = [
      [0, -10, SUBJECT_COLOR.math],
      [-11.5, 0, SUBJECT_COLOR.physics],
      [11.5, 0, SUBJECT_COLOR.it],
      [0, 9.8, SUBJECT_COLOR.tech],
    ];
    zones.forEach(([x, z, color]) => {
      const l = new T.PointLight(color, 26, 17, 1.45);
      l.position.set(x, 4.4, z);
      this.scene.add(l);
      const r = new T.Mesh(
        new T.TorusGeometry(4.2, 0.045, 10, 64),
        matStd(color, color, 0.72),
      );
      r.rotation.x = Math.PI / 2;
      r.position.set(x, 0.025, z);
      this.scene.add(r);
    });

    // 浮游微光尘埃粒子（美术馆丁达尔光氛围）
    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const rad = Math.sqrt((i * 0.618033988) % 1) * 14.5;
      const ang = i * 2.3999632;
      positions[i * 3] = Math.cos(ang) * rad;
      positions[i * 3 + 1] = 0.6 + ((i * 71) % 100) / 100 * 7.6;
      positions[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute("position", new T.BufferAttribute(positions, 3));
    const dustMat = new T.PointsMaterial({
      color: 0xfef3c7,
      size: 0.032,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    this.dust = new T.Points(dustGeo, dustMat);
    this.scene.add(this.dust);
  }

  private buildCenterSculpture() {
    const brassMat = new T.MeshStandardMaterial({
      color: 0xd4b476,
      roughness: 0.36,
      metalness: 0.9,
    });
    // 三层台阶大理石展座 + 黄铜饰边
    const step1 = new T.Mesh(
      new T.CylinderGeometry(2.1, 2.25, 0.22, 48),
      new T.MeshStandardMaterial({ color: 0x101827, roughness: 0.44, metalness: 0.3 }),
    );
    step1.position.y = 0.11;
    const step2 = new T.Mesh(
      new T.CylinderGeometry(1.55, 1.72, 0.42, 48),
      new T.MeshStandardMaterial({ color: 0x142036, roughness: 0.42, metalness: 0.26 }),
    );
    step2.position.y = 0.43;
    const brassTrim = new T.Mesh(new T.TorusGeometry(1.58, 0.04, 12, 64), brassMat);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.64;
    this.scene.add(step1, step2, brassTrim);

    // 中心雕塑：高精度 TorusKnot 虹彩物理玻璃体
    this.centerCrystal = new T.Mesh(
      new T.TorusKnotGeometry(0.66, 0.16, 128, 24, 2, 3),
      new T.MeshPhysicalMaterial({
        color: 0x5eead4,
        metalness: 0.2,
        roughness: 0.3,
        clearcoat: 0.18,
        clearcoatRoughness: 0.32,
        emissive: 0x0d9488,
        emissiveIntensity: 0.35,
      }),
    );
    this.centerCrystal.position.y = 2.25;
    this.scene.add(this.centerCrystal);

    // 三道精密拉丝黄铜/青金陀螺环
    [0xd4b476, 0x818cf8, 0x2dd4bf].forEach((c, i) => {
      const ring = new T.Mesh(
        new T.TorusGeometry(1.26 + i * 0.26, 0.026, 12, 80),
        new T.MeshStandardMaterial({
          color: c,
          roughness: 0.32,
          metalness: 0.9,
          emissive: c,
          emissiveIntensity: 0.25,
        }),
      );
      ring.position.y = 2.25;
      ring.rotation.x = 0.55 * (i + 1);
      ring.rotation.y = 0.8 * i;
      this.scene.add(ring);
      this.centerRings.push(ring);
    });
  }

  private buildExhibits() {
    const brassMat = new T.MeshStandardMaterial({
      color: 0xd4b476,
      roughness: 0.36,
      metalness: 0.9,
    });
    for (const ex of MUSEUM_EXHIBITS) {
      const color = SUBJECT_COLOR[ex.subject];
      const root = new T.Group();
      root.position.set(ex.pos[0], 0, ex.pos[1]);
      root.lookAt(0, 0, 0);

      // 双层深色烤漆大理石展台 + 拉丝黄铜底箍/顶边
      const baseFoot = new T.Mesh(
        new T.CylinderGeometry(1.12, 1.18, 0.14, 32),
        brassMat,
      );
      baseFoot.position.y = 0.07;
      const pedestal = new T.Mesh(
        new T.CylinderGeometry(0.95, 1.05, 0.92, 32),
        matTex(getTex().marble, 0xffffff, 0.44, 0.3),
      );
      pedestal.position.y = 0.6;
      const topCap = new T.Mesh(
        new T.CylinderGeometry(1.0, 0.98, 0.06, 32),
        brassMat,
      );
      topCap.position.y = 1.08;
      root.add(baseFoot, pedestal, topCap);

      // 展台内嵌学科色发光灯带
      const trim = new T.Mesh(
        new T.TorusGeometry(0.99, 0.024, 10, 48),
        matStd(color, color, 0.95),
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 1.05;
      root.add(trim);

      // 高透玻璃展罩 + 顶盖细金环
      const glass = new T.Mesh(
        new T.CylinderGeometry(0.9, 0.9, 1.38, 32, 1, true),
        new T.MeshPhysicalMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.12,
          roughness: 0.3,
          metalness: 0,
          clearcoat: 0.12,
          clearcoatRoughness: 0.4,
          specularIntensity: 0.2,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      glass.position.y = 1.78;
      const glassTop = new T.Mesh(new T.TorusGeometry(0.9, 0.018, 8, 48), brassMat);
      glassTop.rotation.x = Math.PI / 2;
      glassTop.position.y = 2.47;
      root.add(glass, glassTop);

      const stage = new T.Group();
      stage.position.y = 1.12;
      root.add(stage);
      const tick = ex.build(stage, color);
      if (tick) this.ticks.push(tick);

      // 柔和顶射光锥
      const beam = new T.Mesh(
        new T.ConeGeometry(1.18, 4.4, 24, 1, true),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.038,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      beam.position.y = 3.45;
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

  private clearCameraTarget() {
    this.targetPos = null;
    this.targetYaw = null;
    this.targetPitch = null;
  }

  private endPointerDrag() {
    const dom = this.renderer.domElement;
    if (this.dragPointerId !== null && dom.hasPointerCapture?.(this.dragPointerId)) {
      dom.releasePointerCapture(this.dragPointerId);
    }
    this.dragging = false;
    this.dragPointerId = null;
    this.dragMoved = 0;
    dom.style.cursor = "grab";
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.disposed || e.defaultPrevented) return;
    const target = e.target instanceof Element ? e.target : null;
    const editing = target?.closest("input, textarea, select, [contenteditable='true']");
    const dialogOpen = document.querySelector('[role="dialog"][aria-modal="true"]:not([hidden])');
    if (editing || dialogOpen) {
      this.keys.clear();
      return;
    }
    const key = e.key.toLowerCase();
    if (!["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) return;
    e.preventDefault();
    this.clearCameraTarget();
    this.keys.add(key);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.endPointerDrag();
  };

  private onVisibilityChange = () => {
    if (document.hidden) this.onWindowBlur();
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.disposed || this.dragging || (e.pointerType === "mouse" && e.button !== 0)) return;
    this.clearCameraTarget();
    this.dragging = true;
    this.dragPointerId = e.pointerId;
    this.dragMoved = 0;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.renderer.domElement.setPointerCapture?.(e.pointerId);
    this.renderer.domElement.style.cursor = "grabbing";
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.dragMoved += Math.abs(dx) + Math.abs(dy);
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.yaw = Math.atan2(Math.sin(this.yaw - dx * 0.0045), Math.cos(this.yaw - dx * 0.0045));
    this.pitch = Math.max(-0.65, Math.min(0.45, this.pitch - dy * 0.0035));
  };

  private onPointerUp = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    const dom = this.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    const shouldPick = this.dragMoved < 6 && inside;
    this.endPointerDrag();
    if (!shouldPick) return;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.pickables.map((p) => p.mesh), false)[0];
    if (hit) {
      const found = this.pickables.find((p) => p.mesh === hit.object);
      if (found) this.focusExhibit(found.exhibit);
    }
  };

  private onPointerCancel = (e: PointerEvent) => {
    if (!this.dragging || e.pointerId !== this.dragPointerId) return;
    this.endPointerDrag();
  };

  private onWheel = (e: WheelEvent) => {
    if (this.disposed) return;
    e.preventDefault();
    this.clearCameraTarget();
    const forward = new T.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.pos.addScaledVector(forward, -e.deltaY * 0.008);
    this.clampPos();
  };

  private bindEvents(dom: HTMLCanvasElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onWindowBlur);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerCancel);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    dom.addEventListener("pointerdown", this.onPointerDown);
    dom.addEventListener("wheel", this.onWheel, { passive: false });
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
    if (this.disposed) return;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    this.onSelect?.(null);
    if (zone === "center") {
      this.targetPos = new T.Vector3(0, 2.75, 8.8);
      this.targetYaw = 0;
      this.targetPitch = -0.15;
    } else if (zone === "math") {
      this.targetPos = new T.Vector3(0, 3.0, 0.3);
      this.targetYaw = 0;
      this.targetPitch = -0.14;
    } else if (zone === "physics") {
      this.targetPos = new T.Vector3(-0.6, 3.0, 0);
      this.targetYaw = Math.PI / 2;
      this.targetPitch = -0.14;
    } else if (zone === "it") {
      this.targetPos = new T.Vector3(0.6, 3.0, 0);
      this.targetYaw = -Math.PI / 2;
      this.targetPitch = -0.14;
    } else {
      this.targetPos = new T.Vector3(0, 3.0, -0.3);
      this.targetYaw = Math.PI;
      this.targetPitch = -0.14;
    }
  }

  focusExhibit(ex: MuseumExhibit) {
    if (this.disposed) return;
    this.keys.clear();
    this.endPointerDrag();
    this.clearCameraTarget();
    const [exX, exZ] = ex.pos;
    const toCenter = new T.Vector3(-exX, 0, -exZ).normalize();
    this.targetPos = new T.Vector3(exX + toCenter.x * 3.1, 2.25, exZ + toCenter.z * 3.1);
    this.targetYaw = Math.atan2(this.targetPos.x - exX, this.targetPos.z - exZ);
    this.targetPitch = -0.16;
    this.onSelect?.(ex);
  }

  private step(sec: number) {
    if (this.centerCrystal) {
      this.centerCrystal.rotation.y = sec * 0.36;
      this.centerCrystal.rotation.x = Math.sin(sec * 0.5) * 0.16;
      this.centerCrystal.position.y = 2.25 + Math.sin(sec * 1.2) * 0.14;
    }
    if (this.dust) {
      this.dust.rotation.y = sec * 0.025;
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
      this.clearCameraTarget();
      this.clampPos();
    } else if (this.targetPos) {
      const target = this.targetPos;
      this.pos.lerp(target, 0.08);
      const yawDelta =
        this.targetYaw === null
          ? null
          : Math.atan2(
              Math.sin(this.targetYaw - this.yaw),
              Math.cos(this.targetYaw - this.yaw),
            );
      const pitchDelta = this.targetPitch === null ? null : this.targetPitch - this.pitch;
      if (yawDelta !== null) {
        const nextYaw = this.yaw + yawDelta * 0.08;
        this.yaw = Math.atan2(Math.sin(nextYaw), Math.cos(nextYaw));
      }
      if (pitchDelta !== null) this.pitch += pitchDelta * 0.08;
      const settled =
        this.pos.distanceTo(target) < 0.05 &&
        (yawDelta === null || Math.abs(yawDelta) < 0.01) &&
        (pitchDelta === null || Math.abs(pitchDelta) < 0.01);
      if (settled) this.clearCameraTarget();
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
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    dom.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerCancel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onWindowBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.keys.clear();
    this.dragging = false;
    this.dragPointerId = null;
    this.scene.traverse((obj) => {
      const drawable = obj as T.Mesh & { isPoints?: boolean };
      if (drawable.isMesh || drawable.isPoints) {
        drawable.geometry?.dispose();
        const mat = drawable.material;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      }
    });
    this.envRT?.dispose();
    this.pmrem?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    dom.remove();
    this.overlay.remove();
    this.ctx = null;
    this.ticks.length = 0;
    this.pickables.length = 0;
    this.centerRings.length = 0;
    this.onSelect = undefined;
  }
}

export { SUBJECT_LABEL, SUBJECT_CSS };
