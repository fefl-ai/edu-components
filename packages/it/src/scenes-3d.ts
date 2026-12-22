import * as T from "three";
import { Edu3DStage, type Edu3DTheme } from "./core-3d.ts";

/**
 * 信息科技包（@cleverfengliang/it）全部 25 件 2D 组件的配套 Three.js 3D 演示舞台。
 * 独立子路径 `@cleverfengliang/it/scenes-3d` 导出，确保 2D 宿主零 Three.js 依赖。
 */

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
) {
  const m = new T.Mesh(
    new T.BoxGeometry(w, h, d),
    new T.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: emissiveIntensity * 0.35,
      roughness: 0.35,
      metalness: 0.15,
      clearcoat: 0.25,
      transparent: opacity < 1,
      opacity,
    }),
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
) {
  const m = new T.Mesh(
    new T.SphereGeometry(r, 18, 14),
    new T.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: emissiveIntensity * 0.35,
      roughness: 0.25,
      metalness: 0.12,
      clearcoat: 0.3,
    }),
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
) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 1e-4) return;
  const m = new T.Mesh(
    new T.CylinderGeometry(radius, radius, len, 10),
    new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.3 }),
  );
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  parent.add(m);
  return m;
}

type SceneBuilder = (stage: Edu3DStage) => ((sec: number) => void) | void;

const BUILDERS: Record<string, SceneBuilder> = {
  "edu-signal": (s) => {
    const p = s.palette;
    const pts: T.Vector3[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      pts.push(new T.Vector3((t - 0.5) * 7.6, 1.5 + Math.sin(t * Math.PI * 4) * 1.0, 0));
    }
    const tube = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 0.075, 10, false),
      new T.MeshStandardMaterial({ color: p.accent, emissive: p.accent, emissiveIntensity: 0.38 }),
    );
    s.world.add(tube);
    const samples: T.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const x = (t - 0.5) * 7.2;
      const y = 1.5 + Math.sin(t * Math.PI * 4) * 1.0;
      link(s.world, new T.Vector3(x, 0.1, 0), new T.Vector3(x, y, 0), p.muted, 0.02);
      samples.push(ball(s.world, 0.16, p.warn, x, y, 0.1, 0.65));
    }
    s.labels.push({ pos: new T.Vector3(0, 3.05, 0), title: "连续信号与离散采样", sub: "正弦波 · 量化高度", accent: p.accentCss });
    return (sec) => {
      samples.forEach((m, i) => {
        m.position.y = 1.5 + Math.sin((i / 11) * Math.PI * 4 - sec * 1.4) * 1.0;
      });
    };
  },

  "edu-waveform": (s) => {
    const p = s.palette;
    const bars: T.Mesh[] = [];
    for (let i = 0; i < 24; i++) {
      const x = (i / 23 - 0.5) * 7.4;
      bars.push(box(s.world, 0.22, 1.0, 0.5, i % 4 === 0 ? p.warn : p.accent2, x, 1.0, 0, 0.35));
    }
    const win = box(s.world, 1.4, 2.8, 1.2, p.accent, 0, 1.5, 0, 0.25, 0.16);
    s.labels.push({ pos: new T.Vector3(0, 3.2, 0), title: "波形采样窗口", sub: "窗口滑动捕获样本", accent: p.accentCss });
    return (sec) => {
      bars.forEach((b, i) => {
        const h = 0.6 + (0.5 + 0.5 * Math.sin(i * 0.55 - sec * 2.2)) * 1.8;
        b.scale.y = h;
        b.position.y = h / 2 + 0.1;
      });
      win.position.x = Math.sin(sec * 0.7) * 2.5;
    };
  },

  "edu-branch": (s) => {
    const p = s.palette;
    const gate = box(s.world, 0.85, 0.85, 0.85, p.warn, -0.4, 1.2, 0, 0.4);
    gate.rotation.y = Math.PI / 4;
    link(s.world, new T.Vector3(-3.6, 1.2, 0), new T.Vector3(-0.9, 1.2, 0), p.accent, 0.08);
    link(s.world, new T.Vector3(0.2, 1.2, 0), new T.Vector3(3.4, 1.2, -1.5), p.done, 0.08);
    link(s.world, new T.Vector3(0.2, 1.2, 0), new T.Vector3(3.4, 1.2, 1.5), p.err, 0.08);
    box(s.world, 1.1, 0.7, 0.9, p.done, 3.4, 1.2, -1.5, 0.35);
    box(s.world, 1.1, 0.7, 0.9, p.err, 3.4, 1.2, 1.5, 0.35);
    const runner = ball(s.world, 0.22, p.accent, -3.6, 1.2, 0, 0.8);
    s.labels.push(
      { pos: new T.Vector3(-0.4, 2.2, 0), title: "条件判断", sub: "真 / 假 分流", accent: p.warnCss },
      { pos: new T.Vector3(3.4, 2.0, -1.5), title: "True 分支", accent: p.doneCss },
      { pos: new T.Vector3(3.4, 2.0, 1.5), title: "False 分支", accent: p.errCss },
    );
    return (sec) => {
      const k = (sec * 0.45) % 2;
      const t = k % 1;
      const goTrue = k < 1;
      if (t < 0.45) {
        runner.position.set(-3.6 + (t / 0.45) * 3.1, 1.2, 0);
      } else {
        const u = (t - 0.45) / 0.55;
        runner.position.set(-0.4 + u * 3.8, 1.2, (goTrue ? -1.5 : 1.5) * u);
      }
    };
  },

  "edu-loop": (s) => {
    const p = s.palette;
    const steps: T.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      steps.push(box(s.world, 0.65, 0.22, 0.48, i % 3 === 0 ? p.warn : p.accent, Math.cos(a) * 2.1, 0.3 + i * 0.2, Math.sin(a) * 2.1, 0.25));
    }
    const runner = ball(s.world, 0.22, p.done, 2.1, 0.65, 0, 0.85);
    s.labels.push({ pos: new T.Vector3(0, 3.15, 0), title: "循环螺旋迭代", sub: "步步递增 · 满足终止跳出", accent: p.accentCss });
    return (sec) => {
      const f = (sec * 2.2) % 12;
      const a = (f / 12) * Math.PI * 2;
      runner.position.set(Math.cos(a) * 2.1, 0.55 + f * 0.2, Math.sin(a) * 2.1);
    };
  },

  "edu-expression": (s) => {
    const p = s.palette;
    const root = new T.Vector3(0, 3.0, 0);
    const l1 = new T.Vector3(-1.7, 1.8, 0);
    const r1 = new T.Vector3(1.7, 1.8, 0);
    const l2 = new T.Vector3(-2.6, 0.7, 0);
    const l3 = new T.Vector3(-0.8, 0.7, 0);
    [[root, l1], [root, r1], [l1, l2], [l1, l3]].forEach(([a, b]) => link(s.world, a, b, p.muted, 0.05));
    ball(s.world, 0.36, p.warn, root.x, root.y, root.z, 0.55);
    ball(s.world, 0.3, p.accent, l1.x, l1.y, l1.z, 0.45);
    ball(s.world, 0.28, p.done, r1.x, r1.y, r1.z, 0.4);
    ball(s.world, 0.24, p.accent2, l2.x, l2.y, l2.z, 0.38);
    ball(s.world, 0.24, p.accent2, l3.x, l3.y, l3.z, 0.38);
    s.labels.push(
      { pos: new T.Vector3(0, 3.65, 0), title: "根节点 (+)", accent: p.warnCss },
      { pos: new T.Vector3(-1.7, 2.38, 0), title: "子运算 (×)", accent: p.accentCss },
      { pos: new T.Vector3(1.7, 2.35, 0), title: "右操作数 c", accent: p.doneCss },
    );
  },

  "edu-scatter": (s) => {
    const p = s.palette;
    const plane = box(s.world, 6.2, 0.05, 3.6, p.accent2, 0, 1.6, 0, 0.22, 0.26);
    plane.rotation.z = 0.22;
    for (let i = 0; i < 36; i++) {
      const x = ((i * 73) % 100) / 100 * 5.6 - 2.8;
      const z = ((i * 41) % 100) / 100 * 3.0 - 1.5;
      const y = Math.max(0.25, 1.6 + x * 0.22 + (((i * 29) % 100) / 100 - 0.5) * 0.9);
      ball(s.world, 0.14, i % 3 === 0 ? p.warn : p.accent, x, y, z, 0.55);
    }
    s.labels.push({ pos: new T.Vector3(0, 3.0, 0), title: "3D 散点云与趋势面", accent: p.accentCss });
  },

  "edu-record-table": (s) => {
    const p = s.palette;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const active = r === 1;
        box(s.world, 1.05, active ? 0.45 : 0.25, 0.72, active ? p.warn : p.accent, (c - 1.5) * 1.28, 0.35 + (active ? 0.15 : 0), (r - 1.5) * 0.95, active ? 0.45 : 0.15);
      }
    }
    s.labels.push({ pos: new T.Vector3(0, 1.45, -0.5), title: "记录矩阵（高亮当前行）", accent: p.warnCss });
  },

  "edu-linked-analysis": (s) => {
    const p = s.palette;
    [1.8, 2.7, 1.3, 2.2].forEach((h, i) => {
      box(s.world, 0.85, h, 0.85, i === 1 ? p.warn : p.accent, (i - 1.5) * 1.45, h / 2 + 0.1, -1.2, 0.3);
    });
    for (let i = 0; i < 16; i++) {
      ball(s.world, 0.15, i % 4 === 1 ? p.warn : p.accent2, (i % 4 - 1.5) * 1.45 + (((i * 19) % 10) - 5) * 0.08, 0.5 + (i % 5) * 0.28, 1.3 + ((i * 7) % 10) * 0.08, 0.55);
    }
    s.labels.push({ pos: new T.Vector3(0, 3.25, -1.2), title: "聚合柱塔 × 散点联动", accent: p.accentCss });
  },

  "edu-clustering": (s) => {
    const p = s.palette;
    const centers = [
      { pos: new T.Vector3(-2.1, 1.3, -0.6), color: p.accent },
      { pos: new T.Vector3(2.0, 1.6, -0.4), color: p.warn },
      { pos: new T.Vector3(0.1, 1.0, 1.7), color: p.done },
    ];
    centers.forEach((c) => {
      const ring = new T.Mesh(
        new T.TorusGeometry(0.45, 0.06, 10, 28),
        new T.MeshStandardMaterial({ color: c.color, emissive: c.color, emissiveIntensity: 0.7 }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(c.pos);
      s.world.add(ring);
      ball(s.world, 0.22, c.color, c.pos.x, c.pos.y, c.pos.z, 0.8);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        ball(s.world, 0.12, c.color, c.pos.x + Math.cos(a) * 0.85, c.pos.y + Math.sin(k * 1.7) * 0.35, c.pos.z + Math.sin(a) * 0.85, 0.35);
      }
    });
    s.labels.push({ pos: new T.Vector3(0, 2.75, 0), title: "K-Means 三簇质心空间", accent: p.accentCss });
  },

  "edu-association": (s) => {
    const p = s.palette;
    const pts = [
      new T.Vector3(-2.2, 1.4, 0),
      new T.Vector3(0, 2.4, -0.8),
      new T.Vector3(2.2, 1.4, 0),
      new T.Vector3(-1.1, 0.8, 1.5),
      new T.Vector3(1.1, 0.8, 1.5),
    ];
    [[0, 1], [1, 2], [0, 2], [0, 3], [2, 4], [1, 3]].forEach(([i, j], k) => {
      link(s.world, pts[i], pts[j], k < 3 ? p.warn : p.accent, k < 3 ? 0.08 : 0.035);
    });
    pts.forEach((pt, i) => ball(s.world, i < 3 ? 0.3 : 0.22, i < 3 ? p.warn : p.accent2, pt.x, pt.y, pt.z, 0.55));
    s.labels.push({ pos: new T.Vector3(0, 3.0, -0.8), title: "项集关联网络", sub: "连线越粗支持度越高", accent: p.warnCss });
  },

  "edu-knn": (s) => {
    const p = s.palette;
    const q = new T.Vector3(0, 1.5, 0);
    ball(s.world, 0.28, p.err, q.x, q.y, q.z, 0.85);
    const neighbors = [
      { pt: new T.Vector3(-1.1, 1.8, 0.4), near: true, c: p.accent },
      { pt: new T.Vector3(0.9, 1.2, -0.7), near: true, c: p.accent },
      { pt: new T.Vector3(0.3, 2.1, 1.0), near: true, c: p.warn },
      { pt: new T.Vector3(-2.6, 0.9, -1.3), near: false, c: p.warn },
      { pt: new T.Vector3(2.8, 1.9, 1.2), near: false, c: p.warn },
    ];
    neighbors.forEach((n) => {
      ball(s.world, n.near ? 0.2 : 0.14, n.c, n.pt.x, n.pt.y, n.pt.z, n.near ? 0.55 : 0.2);
      if (n.near) link(s.world, q, n.pt, p.done, 0.045);
    });
    s.labels.push({ pos: new T.Vector3(0, 2.25, 0), title: "待分类样本 (K=3 近邻)", accent: p.errCss });
  },

  "edu-cleaning": (s) => {
    const p = s.palette;
    const funnel = new T.Mesh(
      new T.CylinderGeometry(2.0, 0.65, 1.6, 24, 1, true),
      new T.MeshPhysicalMaterial({ color: p.accent, transparent: true, opacity: 0.25, side: T.DoubleSide }),
    );
    funnel.position.set(0, 2.1, 0);
    s.world.add(funnel);
    const drops: T.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      drops.push(ball(s.world, 0.16, i % 3 === 0 ? p.err : i % 3 === 1 ? p.warn : p.done, (i % 5 - 2) * 0.45, 3.2 - i * 0.25, 0, 0.55));
    }
    box(s.world, 2.2, 0.55, 1.2, p.done, 0, 0.4, 0, 0.28);
    s.labels.push({ pos: new T.Vector3(0, 3.5, 0), title: "清洗过滤漏斗", sub: "去重 · 填充 · 脱敏", accent: p.accentCss });
    return (sec) => {
      drops.forEach((d, i) => {
        const t = (sec * 0.5 + i * 0.1) % 1;
        d.position.y = 3.4 - t * 2.7;
        d.position.x = Math.sin(i * 1.4) * (1 - t) * 1.3;
      });
    };
  },

  "edu-stream-sampling": (s) => {
    const p = s.palette;
    box(s.world, 7.6, 0.18, 1.3, p.muted, 0, 1.0, 0, 0.1);
    const beads: T.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      beads.push(ball(s.world, 0.19, i % 3 === 0 ? p.done : p.warn, -3.5 + i * 0.65, 1.35, 0, 0.6));
    }
    s.labels.push({ pos: new T.Vector3(0, 2.35, 0), title: "高速数据流采样槽", sub: "绿=保留 · 橙=丢弃", accent: p.accentCss });
    return (sec) => {
      beads.forEach((b, i) => {
        const x = ((i * 0.65 + sec * 1.5) % 7.6) - 3.8;
        b.position.x = x;
      });
    };
  },

  "edu-pathfinding": (s) => {
    const p = s.palette;
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        const wall = (x === 0 && z !== -2 && z !== 2) || (x === -1 && z === 1);
        const h = wall ? 1.45 : 0.2;
        box(s.world, 0.78, h, 0.78, wall ? p.muted : p.floor, x * 1.05, h / 2, z * 1.05, wall ? 0.1 : 0);
      }
    }
    const route = [
      new T.Vector3(-2.1, 0.45, -2.1),
      new T.Vector3(0, 0.45, -2.1),
      new T.Vector3(2.1, 0.45, -2.1),
      new T.Vector3(2.1, 0.45, 2.1),
    ];
    for (let i = 0; i < route.length - 1; i++) link(s.world, route[i], route[i + 1], p.done, 0.08);
    ball(s.world, 0.24, p.warn, -2.1, 0.55, -2.1, 0.75);
    ball(s.world, 0.24, p.done, 2.1, 0.55, 2.1, 0.75);
    s.labels.push({ pos: new T.Vector3(0, 2.25, -2.1), title: "最短路径避障光带", accent: p.doneCss });
  },

  "edu-sequence": (s) => {
    const p = s.palette;
    const blocks: T.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      blocks.push(box(s.world, 0.72, 1.35, 0.9, i === 2 ? p.warn : p.accent, (i - 2) * 1.35, 0.8, 0, 0.3));
    }
    s.labels.push({ pos: new T.Vector3(0, 2.2, 0), title: "顺序执行流水步", accent: p.accentCss });
    return (sec) => {
      const active = Math.floor(sec * 1.6) % 5;
      blocks.forEach((b, i) => {
        b.position.y = i === active ? 1.15 : 0.78;
      });
    };
  },

  "edu-flowchart": (s) => {
    const p = s.palette;
    box(s.world, 1.4, 0.48, 0.75, p.done, 0, 3.1, 0, 0.35);
    const diamond = box(s.world, 0.95, 0.95, 0.7, p.warn, 0, 1.9, 0, 0.38);
    diamond.rotation.z = Math.PI / 4;
    box(s.world, 1.4, 0.48, 0.75, p.accent, -1.7, 0.75, 0, 0.3);
    box(s.world, 1.4, 0.48, 0.75, p.err, 1.7, 0.75, 0, 0.3);
    link(s.world, new T.Vector3(0, 2.86, 0), new T.Vector3(0, 2.45, 0), p.muted, 0.05);
    link(s.world, new T.Vector3(-0.5, 1.5, 0), new T.Vector3(-1.7, 1.0, 0), p.accent, 0.05);
    link(s.world, new T.Vector3(0.5, 1.5, 0), new T.Vector3(1.7, 1.0, 0), p.err, 0.05);
    s.labels.push({ pos: new T.Vector3(0, 3.7, 0), title: "3D 流程图拓扑", accent: p.doneCss });
  },

  "edu-encoding": (s) => {
    const p = s.palette;
    [p.accent, p.warn, p.accent2].forEach((c, i) => {
      box(s.world, 1.15, 0.65, 1.15, c, -1.6, 0.5 + i * 0.78, 0, 0.32);
    });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const on = (r + c) % 2 === 0;
        box(s.world, 0.42, 0.42, 0.25, on ? p.accent : p.muted, 1.0 + c * 0.5, 0.6 + r * 0.5, 0, on ? 0.5 : 0.05);
      }
    }
    s.labels.push(
      { pos: new T.Vector3(-1.6, 3.0, 0), title: "UTF-8 三字节堆叠", accent: p.warnCss },
      { pos: new T.Vector3(1.75, 2.8, 0), title: "4×4 位图矩阵", accent: p.accentCss },
    );
  },

  "edu-binary": (s) => {
    const p = s.palette;
    const bits = [0, 1, 0, 1, 1, 0, 1, 0];
    bits.forEach((b, i) => {
      const h = b ? 1.85 : 0.45;
      box(s.world, 0.58, h, 0.58, b ? p.accent : p.muted, (i - 3.5) * 0.85, h / 2 + 0.1, 0, b ? 0.6 : 0.05);
    });
    s.labels.push({ pos: new T.Vector3(0, 2.6, 0), title: "8 位二进制 LED 灯塔", sub: "亮=1 · 灭=0", accent: p.accentCss });
  },

  "edu-sort-search": (s) => {
    const p = s.palette;
    const vals = [1.4, 2.6, 0.9, 2.1, 1.7, 3.0, 1.2, 2.4];
    vals.forEach((h, i) => {
      const color = i === 1 || i === 2 ? p.warn : i === 5 ? p.done : p.accent;
      box(s.world, 0.58, h, 0.58, color, (i - 3.5) * 0.85, h / 2 + 0.1, 0, i === 1 || i === 2 ? 0.55 : 0.25);
    });
    s.labels.push({ pos: new T.Vector3(0, 3.5, 0), title: "排序柱塔阵（比较/交换）", accent: p.warnCss });
  },

  "edu-structures": (s) => {
    const p = s.palette;
    for (let i = 0; i < 4; i++) {
      box(s.world, 1.0, 0.46, 0.8, i === 3 ? p.warn : p.accent, -2.2, 0.4 + i * 0.56, 0, i === 3 ? 0.55 : 0.25);
    }
    const r = new T.Vector3(1.6, 2.6, 0);
    const l = new T.Vector3(0.6, 1.4, 0);
    const rr = new T.Vector3(2.6, 1.4, 0);
    link(s.world, r, l, p.muted, 0.045);
    link(s.world, r, rr, p.muted, 0.045);
    [r, l, rr].forEach((pt, i) => ball(s.world, 0.28, i === 0 ? p.done : p.accent2, pt.x, pt.y, pt.z, 0.5));
    s.labels.push(
      { pos: new T.Vector3(-2.2, 2.9, 0), title: "栈 (后进先出)", accent: p.warnCss },
      { pos: new T.Vector3(1.6, 3.25, 0), title: "二叉树遍历", accent: p.doneCss },
    );
  },

  "edu-network": (s) => {
    const p = s.palette;
    const hub = new T.Vector3(0, 1.4, 0);
    box(s.world, 0.9, 0.55, 0.9, p.accent2, 0, 1.4, 0, 0.45);
    const nodes = [
      new T.Vector3(-2.8, 1.2, -1.3),
      new T.Vector3(2.8, 1.2, -1.3),
      new T.Vector3(-2.8, 1.2, 1.3),
      new T.Vector3(2.8, 1.2, 1.3),
    ];
    nodes.forEach((n) => {
      link(s.world, hub, n, p.muted, 0.04);
      ball(s.world, 0.28, p.accent, n.x, n.y, n.z, 0.45);
    });
    const pkt = ball(s.world, 0.16, p.warn, 0, 1.4, 0, 0.9);
    s.labels.push({ pos: new T.Vector3(0, 2.35, 0), title: "路由器星型拓扑", sub: "数据包分片转发", accent: p.accentCss });
    return (sec) => {
      const idx = Math.floor(sec * 0.7) % 4;
      const u = (sec * 0.7) % 1;
      pkt.position.lerpVectors(nodes[idx], hub, u < 0.5 ? u * 2 : (1 - u) * 2);
    };
  },

  "edu-control-loop": (s) => {
    const p = s.palette;
    const ring = new T.Mesh(
      new T.TorusGeometry(2.1, 0.07, 12, 48),
      new T.MeshStandardMaterial({ color: p.muted, roughness: 0.35 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.2;
    s.world.add(ring);
    const colors = [p.accent, p.warn, p.done];
    colors.forEach((c, i) => {
      const a = (i / 3) * Math.PI * 2;
      box(s.world, 0.85, 0.65, 0.85, c, Math.cos(a) * 2.1, 1.2, Math.sin(a) * 2.1, 0.42);
    });
    const pulse = ball(s.world, 0.2, p.accent2, 2.1, 1.2, 0, 0.9);
    s.labels.push({ pos: new T.Vector3(0, 2.4, 0), title: "传感器 → 控制器 → 执行器", accent: p.accentCss });
    return (sec) => {
      const a = sec * 1.1;
      pulse.position.set(Math.cos(a) * 2.1, 1.2, Math.sin(a) * 2.1);
    };
  },

  "edu-security": (s) => {
    const p = s.palette;
    box(s.world, 1.2, 1.5, 1.2, p.done, 0, 1.0, 0, 0.4, 0.82);
    const torus = new T.Mesh(
      new T.TorusGeometry(0.45, 0.12, 10, 24, Math.PI),
      new T.MeshStandardMaterial({ color: p.warn, emissive: p.warn, emissiveIntensity: 0.45 }),
    );
    torus.position.set(0, 1.75, 0);
    s.world.add(torus);
    for (let i = 0; i < 6; i++) {
      box(s.world, 0.3, 0.45 + (i % 3) * 0.3, 0.3, p.err, -2.5 + i * 0.36, 0.8, 0, 0.4);
      box(s.world, 0.3, 0.45 + ((i * 2) % 3) * 0.3, 0.3, p.accent, 1.3 + i * 0.36, 0.8, 0, 0.4);
    }
    s.labels.push({ pos: new T.Vector3(0, 2.65, 0), title: "哈希雪崩与加密锁", accent: p.doneCss });
  },

  "edu-qa-rules": (s) => {
    const p = s.palette;
    for (let i = 0; i < 4; i++) {
      const hit = i === 1 || i === 2;
      box(s.world, 1.15, hit ? 1.55 : 0.75, 0.9, hit ? p.done : p.muted, (i - 1.5) * 1.45, (hit ? 1.55 : 0.75) / 2 + 0.1, 0, hit ? 0.5 : 0.08);
    }
    s.labels.push({ pos: new T.Vector3(0, 2.45, 0), title: "规则匹配证据塔", sub: "绿=命中 · 灰=未触发", accent: p.doneCss });
  },

  "edu-logic-cpu": (s) => {
    const p = s.palette;
    box(s.world, 3.2, 0.32, 2.4, p.floor, 0, 0.25, 0, 0.15);
    box(s.world, 1.1, 0.65, 0.9, p.accent, -0.85, 0.75, 0, 0.45);
    box(s.world, 1.1, 0.65, 0.9, p.warn, 0.85, 0.75, 0, 0.45);
    const bus = box(s.world, 2.8, 0.08, 0.18, p.done, 0, 1.3, 0, 0.65);
    s.labels.push(
      { pos: new T.Vector3(-0.85, 1.55, 0), title: "ALU 逻辑门", accent: p.accentCss },
      { pos: new T.Vector3(0.85, 1.55, 0), title: "寄存器 / CU", accent: p.warnCss },
    );
    return (sec) => {
      (bus.material as T.MeshStandardMaterial).emissiveIntensity = 0.35 + Math.abs(Math.sin(sec * 3)) * 0.65;
    };
  },
};

export const IT_3D_TAGS = Object.keys(BUILDERS);

/** 挂载指定信息科技组件的 Three.js 3D 演示舞台；返回控制句柄（用于复位视角、切主题与销毁）。 */
export function mountIt3DStage(
  container: HTMLElement,
  tag: string,
  theme: Edu3DTheme = "dark",
) {
  const builder = BUILDERS[tag];
  if (!builder) return null;
  const tickBox: { fn?: (sec: number) => void } = {};
  const stage = new Edu3DStage(container, {
    theme,
    cameraPos: [0, 5.2, 11.8],
    target: [0, 1.2, 0],
    views: [
      { label: "俯视", pos: [0, 10.5, 1.2], target: [0, 0.5, 0] },
      { label: "正视", pos: [0, 2.0, 11.2], target: [0, 1.2, 0] },
    ],
    onTick: (sec) => tickBox.fn?.(sec),
  });
  const fn = builder(stage);
  if (fn) tickBox.fn = fn;
  return stage;
}
