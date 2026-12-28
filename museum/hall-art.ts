import * as T from "three";
export function createSideScreenPainter(kind: "periodic" | "formulas"): {
  texture: T.CanvasTexture;
  draw: (sec: number) => void;
} {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 320;
  const c = cv.getContext("2d")!;
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;

  const highlights: Array<[number, number, string, string]> = [
    [0, 0, "1 H", "氢 · 1.008"],
    [1, 13, "6 C", "碳 · 12.01"],
    [1, 15, "8 O", "氧 · 16.00"],
    [2, 0, "11 Na", "钠 · 22.99"],
    [2, 16, "17 Cl", "氯 · 35.45"],
    [3, 7, "26 Fe", "铁 · 55.85"],
    [3, 10, "29 Cu", "铜 · 63.55"],
  ];

  const draw = (sec: number) => {
    c.fillStyle = "#141e24";
    c.fillRect(0, 0, 512, 320);
    c.strokeStyle = "rgba(92,214,209,0.28)";
    c.lineWidth = 3;
    c.strokeRect(8, 8, 496, 304);

    if (kind === "periodic") {
      c.fillStyle = "#dce8ea";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("元素周期表 · LIVE ORBITAL", 24, 38);
      const activeIdx = Math.floor(sec / 1.4) % highlights.length;
      const [hRow, hCol, hSym, hLabel] = highlights[activeIdx];
      const palette = ["#e07a5f", "#f2cc8f", "#5cd6d1", "#81b29a", "#7ea8f8", "#c8a2e8"];
      const cellW = 24;
      const cellH = 26;
      const startX = 24;
      const startY = 58;
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 18; col++) {
          if (row === 0 && col > 0 && col < 17) continue;
          if ((row === 1 || row === 2) && col > 1 && col < 12) continue;
          const x = startX + col * (cellW + 2);
          const y = startY + row * (cellH + 3);
          const isHot = row === hRow && col === hCol;
          const color =
            col === 0 ? palette[0]
            : col === 1 ? palette[1]
            : col >= 12 && col <= 16 ? palette[3]
            : col === 17 ? palette[5]
            : palette[2];
          c.fillStyle = color;
          c.globalAlpha = isHot ? 0.65 : 0.22;
          c.fillRect(x, y, cellW, cellH);
          c.globalAlpha = isHot ? 1 : 0.8;
          c.strokeStyle = isHot ? "#ffffff" : color;
          c.lineWidth = isHot ? 2 : 1.1;
          c.strokeRect(x, y, cellW, cellH);
          c.fillStyle = "#eef6f6";
          c.font = "600 9px monospace";
          c.fillText(String(row * 18 + col + 1).slice(0, 2), x + 4, y + 15);
        }
      }
      c.globalAlpha = 1;
      // Animated Bohr orbital in the upper-middle periodic gap
      const cx = 205;
      const cy = 96;
      c.fillStyle = "#5cd6d1";
      c.beginPath();
      c.arc(cx, cy, 5, 0, Math.PI * 2);
      c.fill();
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rx = 22 + rIdx * 14;
        const ry = 10 + rIdx * 6;
        c.save();
        c.translate(cx, cy);
        c.rotate(rIdx === 0 ? 0.45 : -0.45);
        c.strokeStyle = "rgba(92,214,209,0.45)";
        c.lineWidth = 1.4;
        c.beginPath();
        c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        c.stroke();
        const a = sec * (2.6 - rIdx * 0.7) + rIdx * 2.1;
        c.fillStyle = rIdx === 0 ? "#f5b84b" : "#7ea8f8";
        c.beginPath();
        c.arc(Math.cos(a) * rx, Math.sin(a) * ry, 3.5, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.fillStyle = "#eef6f6";
      c.font = "700 14px monospace";
      c.fillText(`${hSym} (${hLabel})`, 270, 92);
      c.fillStyle = "rgba(180,210,215,0.6)";
      c.font = "12px monospace";
      c.fillText("LIVE ATOMIC TELEMETRY · 电子轨道实时演练", 24, 294);
    } else {
      c.fillStyle = "#dce8ea";
      c.font = "600 18px system-ui, sans-serif";
      c.fillText("核心科学定律 · LIVE WAVES", 24, 38);
      const items = [
        ["1/u + 1/v = 1/f", "几何光学 · 薄凸透镜成像", "#f5b84b"],
        ["P = I²R = E²R / (R + r)²", "闭合电路与最大输出功率", "#5cd6d1"],
        ["F浮 = ρ液 · g · V排", "阿基米德浮力原理", "#7ea8f8"],
        ["f'(x₀) = lim Δy / Δx", "导数切线与函数极值", "#c8a2e8"],
      ];
      const activeLaw = Math.floor(sec / 2.2) % items.length;
      items.forEach(([eq, sub, col], idx) => {
        const y = 60 + idx * 54;
        const hot = idx === activeLaw;
        c.fillStyle = hot ? "rgba(92,214,209,0.12)" : "rgba(255,255,255,0.04)";
        c.fillRect(24, y, 326, 46);
        c.fillStyle = col;
        c.fillRect(24, y, hot ? 6 : 4, 46);
        c.font = "700 16px Consolas, monospace";
        c.fillText(eq, 38, y + 21);
        c.fillStyle = hot ? "#dce8ea" : "#9cb2b8";
        c.font = "12px system-ui, sans-serif";
        c.fillText(sub, 38, y + 38);
      });
      // Live animated phase wave + rotating vector on the right side
      c.strokeStyle = "rgba(92,214,209,0.22)";
      c.lineWidth = 1;
      c.strokeRect(364, 60, 124, 208);
      const vcx = 426;
      const vcy = 114;
      const vr = 34;
      c.strokeStyle = "rgba(180,210,215,0.35)";
      c.beginPath();
      c.arc(vcx, vcy, vr, 0, Math.PI * 2);
      c.stroke();
      const ang = sec * 2.2;
      c.strokeStyle = "#f5b84b";
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(vcx, vcy);
      c.lineTo(vcx + Math.cos(ang) * vr, vcy + Math.sin(ang) * vr);
      c.stroke();
      c.strokeStyle = "#5cd6d1";
      c.lineWidth = 2;
      c.beginPath();
      for (let px = 0; px <= 104; px += 4) {
        const wy = 216 + Math.sin(px * 0.11 - sec * 3.2) * 24;
        if (px === 0) c.moveTo(374 + px, wy);
        else c.lineTo(374 + px, wy);
      }
      c.stroke();
      c.fillStyle = "rgba(180,210,215,0.6)";
      c.font = "12px monospace";
      c.fillText("PHASE & HARMONIC MONITOR", 24, 294);
    }
    tex.needsUpdate = true;
  };

  draw(0);
  return { texture: tex, draw };
}

export interface HallPortrait {
  name: string;
  line: string;
  sky: [string, string];
  accent: string;
  skin: string;
  hair: string;
  coat: string;
  shirt: string;
  hairstyle: "short" | "bun" | "crop" | "side" | "long" | "hat";
  glasses?: boolean;
}

export const HALL_PORTRAITS: HallPortrait[] = [
  {
    name: "张桂梅",
    line: "点亮大山女孩的梦",
    sky: ["#174a45", "#0b1d22"],
    accent: "#5eead4",
    skin: "#e8bb9a",
    hair: "#252b2e",
    coat: "#3f3738",
    shirt: "#e9e3d5",
    hairstyle: "short",
    glasses: true,
  },
  {
    name: "袁隆平",
    line: "一粒种子改变世界",
    sky: ["#6d5a24", "#16211f"],
    accent: "#f0c96a",
    skin: "#d9a377",
    hair: "#aab0ad",
    coat: "#4b5c54",
    shirt: "#e8e2d3",
    hairstyle: "hat",
  },
  {
    name: "屠呦呦",
    line: "青蒿一握，济世苍生",
    sky: ["#1d4a3a", "#0b1c1b"],
    accent: "#6ee7b7",
    skin: "#e6b593",
    hair: "#2b2a2c",
    coat: "#255e57",
    shirt: "#f0eadc",
    hairstyle: "bun",
    glasses: true,
  },
  {
    name: "钟南山",
    line: "逆行出征的医者",
    sky: ["#1d3a54", "#0b1720"],
    accent: "#7dd3fc",
    skin: "#dfb08e",
    hair: "#b3b9b8",
    coat: "#e6e6df",
    shirt: "#3a7ca5",
    hairstyle: "side",
    glasses: true,
  },
  {
    name: "黄文秀",
    line: "把青春献给扶贫路",
    sky: ["#59402c", "#1a1918"],
    accent: "#f6c177",
    skin: "#e8bb9a",
    hair: "#2e2a29",
    coat: "#4f6b5b",
    shirt: "#f1eadb",
    hairstyle: "long",
  },
];

function drawStar(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  color: string,
) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

export function createHallPortraitTexture(p: HallPortrait): T.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 720;
  const c = cv.getContext("2d")!;
  const sans = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif';

  const bg = c.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, p.sky[0]);
  bg.addColorStop(1, p.sky[1]);
  c.fillStyle = bg;
  c.fillRect(0, 0, 512, 720);
  const halo = c.createRadialGradient(256, 220, 20, 256, 230, 280);
  halo.addColorStop(0, "rgba(255,255,255,0.2)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, 512, 540);
  c.strokeStyle = "rgba(255,255,255,0.07)";
  c.lineWidth = 2;
  for (let r = 88; r <= 230; r += 46) {
    c.beginPath();
    c.arc(446, 64, r, 0, Math.PI * 2);
    c.stroke();
  }

  if (p.hairstyle === "bun") {
    c.fillStyle = p.hair;
    c.beginPath();
    c.arc(256, 108, 30, 0, Math.PI * 2);
    c.fill();
  }
  if (p.hairstyle === "long") {
    c.fillStyle = p.hair;
    c.beginPath();
    c.moveTo(184, 210);
    c.bezierCurveTo(162, 306, 164, 414, 182, 470);
    c.lineTo(330, 470);
    c.bezierCurveTo(348, 414, 350, 306, 328, 210);
    c.closePath();
    c.fill();
  }

  c.fillStyle = p.shirt;
  c.beginPath();
  c.moveTo(188, 350);
  c.lineTo(324, 350);
  c.lineTo(344, 540);
  c.lineTo(168, 540);
  c.closePath();
  c.fill();

  const neck = c.createLinearGradient(0, 292, 0, 382);
  neck.addColorStop(0, p.skin);
  neck.addColorStop(1, "rgba(0,0,0,0.18)");
  c.fillStyle = p.skin;
  c.fillRect(226, 292, 60, 76);
  c.fillStyle = neck;
  c.fillRect(226, 292, 60, 76);

  c.fillStyle = p.coat;
  c.beginPath();
  c.moveTo(46, 540);
  c.bezierCurveTo(54, 432, 112, 372, 202, 346);
  c.lineTo(238, 372);
  c.lineTo(256, 454);
  c.lineTo(238, 540);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(466, 540);
  c.bezierCurveTo(458, 432, 400, 372, 310, 346);
  c.lineTo(274, 372);
  c.lineTo(256, 454);
  c.lineTo(274, 540);
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(0,0,0,0.22)";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(238, 372);
  c.lineTo(256, 454);
  c.lineTo(274, 372);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.08)";
  c.beginPath();
  c.moveTo(150, 420);
  c.quadraticCurveTo(176, 470, 184, 540);
  c.moveTo(362, 420);
  c.quadraticCurveTo(336, 470, 328, 540);
  c.stroke();

  c.fillStyle = p.skin;
  c.beginPath();
  c.ellipse(188, 238, 12, 20, 0, 0, Math.PI * 2);
  c.ellipse(324, 238, 12, 20, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = p.skin;
  c.beginPath();
  c.ellipse(256, 232, 68, 84, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "rgba(120,70,50,0.1)";
  c.beginPath();
  c.ellipse(256, 292, 42, 18, 0, 0, Math.PI * 2);
  c.fill();

  const hair = (): void => {
    c.fillStyle = p.hair;
    if (p.hairstyle === "crop" || p.hairstyle === "hat") {
      c.beginPath();
      c.moveTo(188, 222);
      c.bezierCurveTo(184, 168, 212, 134, 256, 132);
      c.bezierCurveTo(302, 130, 330, 164, 324, 218);
      c.bezierCurveTo(312, 186, 288, 170, 256, 170);
      c.bezierCurveTo(222, 170, 200, 184, 188, 222);
      c.closePath();
    } else if (p.hairstyle === "side") {
      c.beginPath();
      c.moveTo(184, 230);
      c.bezierCurveTo(176, 162, 212, 120, 272, 122);
      c.bezierCurveTo(318, 124, 342, 164, 330, 226);
      c.bezierCurveTo(322, 190, 306, 178, 282, 162);
      c.bezierCurveTo(252, 182, 218, 190, 184, 230);
      c.closePath();
    } else {
      c.beginPath();
      c.moveTo(182, 236);
      c.bezierCurveTo(174, 166, 204, 122, 256, 122);
      c.bezierCurveTo(310, 120, 340, 164, 330, 236);
      c.bezierCurveTo(322, 194, 300, 170, 256, 168);
      c.bezierCurveTo(212, 168, 192, 192, 182, 236);
      c.closePath();
    }
    c.fill();
  };
  hair();

  if (p.hairstyle === "hat") {
    c.fillStyle = "#d8b264";
    c.beginPath();
    c.ellipse(256, 174, 126, 26, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#e7c77d";
    c.beginPath();
    c.moveTo(194, 172);
    c.bezierCurveTo(194, 122, 214, 102, 256, 102);
    c.bezierCurveTo(298, 102, 318, 122, 318, 172);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(110,80,35,0.3)";
    c.lineWidth = 2;
    for (const y of [124, 140, 156]) {
      c.beginPath();
      c.moveTo(200 + (y - 124) * 0.5, y);
      c.quadraticCurveTo(256, y + 9, 312 - (y - 124) * 0.5, y);
      c.stroke();
    }
    c.fillStyle = "#8e6744";
    c.beginPath();
    c.ellipse(256, 168, 62, 9, 0, 0, Math.PI * 2);
    c.fill();
  }

  c.strokeStyle = p.hair;
  c.lineWidth = 4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(210, 214);
  c.quadraticCurveTo(226, 205, 243, 212);
  c.moveTo(302, 214);
  c.quadraticCurveTo(286, 205, 269, 212);
  c.stroke();
  for (const ex of [226, 286]) {
    c.fillStyle = "#f7f1e8";
    c.beginPath();
    c.ellipse(ex, 238, 14, 8.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#2b2421";
    c.beginPath();
    c.arc(ex + (ex < 256 ? 2 : -2), 238, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.beginPath();
    c.arc(ex + (ex < 256 ? 0 : -4), 236, 2, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = "rgba(140,88,68,0.55)";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(256, 244);
  c.quadraticCurveTo(249, 262, 260, 264);
  c.stroke();
  c.strokeStyle = "#a86052";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(234, 282);
  c.quadraticCurveTo(256, 298, 278, 282);
  c.stroke();
  c.fillStyle = "rgba(214,120,100,0.18)";
  c.beginPath();
  c.ellipse(202, 266, 22, 12, 0, 0, Math.PI * 2);
  c.ellipse(310, 266, 22, 12, 0, 0, Math.PI * 2);
  c.fill();

  if (p.glasses) {
    c.strokeStyle = p.hairstyle === "short" ? "#c9a45c" : "#3c4042";
    c.lineWidth = 4;
    for (const ex of [226, 286]) {
      c.beginPath();
      c.arc(ex, 238, 23, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.06)";
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.moveTo(249, 236);
    c.lineTo(263, 236);
    c.moveTo(203, 234);
    c.lineTo(188, 232);
    c.moveTo(309, 234);
    c.lineTo(324, 232);
    c.stroke();
  }

  c.fillStyle = "rgba(240,201,106,0.92)";
  c.beginPath();
  c.arc(342, 440, 17, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#6b4e22";
  drawStar(c, 342, 440, 9, 4, "#6b4e22");

  const band = c.createLinearGradient(0, 520, 0, 720);
  band.addColorStop(0, "rgba(7,15,19,0)");
  band.addColorStop(0.2, "rgba(7,15,19,0.9)");
  band.addColorStop(1, "#071014");
  c.fillStyle = band;
  c.fillRect(0, 520, 512, 200);
  c.fillStyle = p.accent;
  c.fillRect(40, 556, 44, 4);
  c.font = `600 20px ${sans}`;
  c.textAlign = "left";
  c.fillStyle = p.accent;
  c.fillText("感动中国人物", 96, 565);
  c.font = `700 48px ${sans}`;
  c.fillStyle = "#f7f4ec";
  c.fillText(p.name, 40, 636);
  c.font = `500 22px ${sans}`;
  c.fillStyle = "#c9d9d8";
  c.fillText(p.line, 40, 682);
  c.strokeStyle = "rgba(240,201,106,0.72)";
  c.lineWidth = 2;
  c.strokeRect(432, 600, 42, 60);
  c.font = `600 18px ${sans}`;
  c.textAlign = "center";
  c.fillStyle = "rgba(240,201,106,0.92)";
  c.fillText("榜", 453, 626);
  c.fillText("样", 453, 650);
  c.textAlign = "left";

  c.strokeStyle = "rgba(245,243,235,0.22)";
  c.lineWidth = 2;
  c.strokeRect(10, 10, 492, 700);

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

type SpacePosterKind = "station" | "moon" | "mars";

export interface SpacePosterSpec {
  kind: SpacePosterKind;
  title: string;
  subtitle: string;
  tag: string;
  sky: [string, string];
  accent: string;
}

export const SPACE_POSTERS: SpacePosterSpec[] = [
  {
    kind: "station",
    title: "天宫空间站",
    subtitle: "长期驻留 · 在轨科学实验",
    tag: "载人航天",
    sky: ["#123f45", "#07161b"],
    accent: "#5eead4",
  },
  {
    kind: "moon",
    title: "嫦娥探月",
    subtitle: "月面采样 · 深空回传",
    tag: "月球探测",
    sky: ["#1b3048", "#0a121c"],
    accent: "#9ecfe8",
  },
  {
    kind: "mars",
    title: "天问一号",
    subtitle: "绕、落、巡一次完成",
    tag: "火星探测",
    sky: ["#45291f", "#160f0f"],
    accent: "#f0a36a",
  },
];

export function createSpacePosterTexture(p: SpacePosterSpec): T.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 720;
  cv.height = 800;
  const c = cv.getContext("2d")!;
  const sans = '"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  const cream = "#f5f3eb";

  const bg = c.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, p.sky[0]);
  bg.addColorStop(1, p.sky[1]);
  c.fillStyle = bg;
  c.fillRect(0, 0, 720, 800);
  const halo = c.createRadialGradient(360, 420, 30, 360, 430, 360);
  halo.addColorStop(0, "rgba(255,255,255,0.16)");
  halo.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = halo;
  c.fillRect(0, 0, 720, 700);
  for (let i = 0; i < 70; i++) {
    const x = (i * 197 + 53) % 720;
    const y = (i * 113 + 31) % 560 + 20;
    const r = 0.7 + (i % 4) * 0.45;
    c.fillStyle = `rgba(245,243,235,${0.18 + (i % 5) * 0.09})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = "rgba(255,255,255,0.07)";
  c.lineWidth = 2;
  for (let r = 120; r <= 340; r += 70) {
    c.beginPath();
    c.arc(650, 70, r, 0, Math.PI * 2);
    c.stroke();
  }

  c.fillStyle = p.accent;
  c.fillRect(52, 64, 36, 4);
  c.font = `600 19px ${sans}`;
  c.fillText(`${p.tag} · 航天探索`, 100, 73);
  c.font = `700 56px ${sans}`;
  c.fillStyle = cream;
  c.fillText(p.title, 50, 146);
  c.font = `500 23px ${sans}`;
  c.fillStyle = "rgba(224,240,238,0.82)";
  c.fillText(p.subtitle, 52, 188);

  const wing = (
    cx: number,
    cy: number,
    w: number,
    h: number,
    rot: number,
    dark: string,
  ): void => {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.fillStyle = dark;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = "rgba(94,234,212,0.6)";
    c.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(-w / 2 + (w * i) / 4, -h / 2);
      c.lineTo(-w / 2 + (w * i) / 4, h / 2);
      c.stroke();
    }
    for (let j = 1; j < 6; j++) {
      c.beginPath();
      c.moveTo(-w / 2, -h / 2 + (h * j) / 6);
      c.lineTo(w / 2, -h / 2 + (h * j) / 6);
      c.stroke();
    }
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.strokeRect(-w / 2, -h / 2, w, h);
    c.restore();
  };

  if (p.kind === "station") {
    c.save();
    c.strokeStyle = "rgba(94,234,212,0.32)";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(360, 435, 305, 92, -0.22, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    const earth = c.createLinearGradient(0, 585, 0, 760);
    earth.addColorStop(0, "#1d6d74");
    earth.addColorStop(1, "#0b222a");
    c.fillStyle = earth;
    c.beginPath();
    c.arc(360, 810, 280, Math.PI, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(94,234,212,0.42)";
    c.lineWidth = 2;
    for (const rx of [120, 220]) {
      c.beginPath();
      c.ellipse(360, 610, rx, rx * 0.24, 0, Math.PI, Math.PI * 2);
      c.stroke();
    }
    wing(194, 315, 86, 118, -0.2, "#14565a");
    wing(526, 315, 86, 118, 0.2, "#14565a");
    wing(194, 508, 86, 104, 0.16, "#14565a");
    wing(526, 508, 86, 104, -0.16, "#14565a");
    c.fillStyle = cream;
    c.beginPath();
    c.roundRect(196, 406, 166, 52, 18);
    c.roundRect(358, 406, 166, 52, 18);
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#2dd4bf";
    for (const x of [226, 246, 292, 318, 396, 422, 468, 494]) {
      c.fillRect(x, 409, 5, 46);
    }
    c.fillStyle = cream;
    c.beginPath();
    c.arc(360, 432, 54, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = "#26454a";
    c.beginPath();
    c.arc(360, 432, 26, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.roundRect(342, 484, 36, 74, 14);
    c.fillStyle = cream;
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = "#f0c96a";
    c.fillRect(336, 550, 48, 10);
    c.beginPath();
    c.moveTo(348, 580);
    c.lineTo(372, 580);
    c.lineTo(378, 612);
    c.lineTo(342, 612);
    c.closePath();
    c.fillStyle = "#d4d9d6";
    c.fill();
  } else if (p.kind === "moon") {
    c.save();
    c.strokeStyle = "rgba(158,207,232,0.36)";
    c.lineWidth = 2;
    c.setLineDash([8, 8]);
    c.beginPath();
    c.ellipse(360, 425, 300, 96, -0.28, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    const moonGrad = c.createRadialGradient(322, 374, 24, 360, 430, 172);
    moonGrad.addColorStop(0, "#f3f6f4");
    moonGrad.addColorStop(1, "#8c9da6");
    c.fillStyle = moonGrad;
    c.beginPath();
    c.arc(360, 430, 158, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(70,92,104,0.24)";
    for (const [cx, cy, r] of [
      [306, 376, 30],
      [404, 350, 18],
      [436, 442, 34],
      [354, 472, 22],
      [286, 462, 14],
      [390, 524, 12],
    ] as const) {
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(96, 304);
    c.quadraticCurveTo(280, 180, 360, 612);
    c.stroke();
    c.fillStyle = cream;
    c.beginPath();
    c.roundRect(322, 604, 76, 52, 8);
    c.fill();
    c.fillStyle = "#f0c96a";
    c.fillRect(334, 614, 52, 14);
    c.strokeStyle = cream;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(330, 654);
    c.lineTo(300, 680);
    c.moveTo(390, 654);
    c.lineTo(420, 680);
    c.moveTo(360, 656);
    c.lineTo(360, 690);
    c.stroke();
    c.beginPath();
    c.ellipse(300, 684, 22, 7, -0.2, 0, Math.PI * 2);
    c.ellipse(420, 684, 22, 7, 0.2, 0, Math.PI * 2);
    c.ellipse(360, 694, 18, 6, 0, 0, Math.PI * 2);
    c.fillStyle = "#d9e3e4";
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(370, 604);
    c.lineTo(380, 576);
    c.stroke();
    c.beginPath();
    c.arc(382, 570, 8, 0, Math.PI * 2);
    c.fillStyle = "#f0c96a";
    c.fill();
  } else {
    c.save();
    c.strokeStyle = "rgba(240,163,106,0.38)";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(360, 420, 300, 88, 0.2, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    const marsGrad = c.createRadialGradient(318, 368, 24, 360, 420, 152);
    marsGrad.addColorStop(0, "#f2b07c");
    marsGrad.addColorStop(0.62, "#c35f3a");
    marsGrad.addColorStop(1, "#6d2a1e");
    c.fillStyle = marsGrad;
    c.beginPath();
    c.arc(360, 420, 144, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(80,32,22,0.34)";
    c.lineWidth = 8;
    for (const [yy, ww] of [
      [374, 120],
      [430, 180],
      [486, 96],
    ] as const) {
      c.beginPath();
      c.ellipse(360, yy, ww, 12, -0.12, 0, Math.PI);
      c.stroke();
    }
    c.fillStyle = "rgba(255,240,220,0.28)";
    c.beginPath();
    c.ellipse(320, 368, 54, 24, -0.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(245,243,235,0.75)";
    c.beginPath();
    c.arc(584, 300, 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = p.accent;
    c.lineWidth = 3;
    c.setLineDash([7, 8]);
    c.beginPath();
    c.moveTo(66, 338);
    c.quadraticCurveTo(210, 250, 324, 630);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#d7ddda";
    c.beginPath();
    c.roundRect(292, 612, 136, 38, 8);
    c.fill();
    c.fillStyle = "#2dd4bf";
    c.beginPath();
    c.moveTo(302, 608);
    c.lineTo(402, 598);
    c.lineTo(408, 612);
    c.lineTo(306, 622);
    c.closePath();
    c.fill();
    c.fillStyle = "#1f2a2f";
    for (const x of [306, 340, 382, 418]) {
      c.beginPath();
      c.arc(x, 654, 15, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = cream;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(360, 608);
    c.lineTo(360, 570);
    c.stroke();
    c.fillStyle = cream;
    c.beginPath();
    c.roundRect(346, 552, 32, 20, 5);
    c.fill();
    c.fillStyle = "#1f2a2f";
    c.beginPath();
    c.arc(362, 562, 6, 0, Math.PI * 2);
    c.fill();
  }

  c.strokeStyle = "rgba(245,243,235,0.24)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(52, 690);
  c.lineTo(668, 690);
  c.stroke();
  c.font = `600 22px ${sans}`;
  c.fillStyle = cream;
  c.fillText(p.subtitle, 52, 730);
  c.font = `500 17px ${sans}`;
  c.fillStyle = "rgba(210,228,226,0.72)";
  const footers: Record<SpacePosterKind, string> = {
    station: "中国空间站 · 国家太空实验室",
    moon: "嫦娥探月工程 · 月球样品研究",
    mars: "天问一号 · 祝融号火星车",
  };
  c.fillText(footers[p.kind], 52, 762);
  drawStar(c, 652, 738, 14, 6, p.accent);
  c.strokeStyle = "rgba(245,243,235,0.2)";
  c.lineWidth = 2;
  c.strokeRect(12, 12, 696, 776);

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
