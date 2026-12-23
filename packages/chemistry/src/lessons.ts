import type { Params } from "./types.ts";

type Lesson = {
  trials: [label: string, changes: Params][];
  readings: (v: Params) => Record<string, string>;
};
const ml = (value: number) => value.toFixed(2) + " mL";
const g = (value: number) => value.toFixed(2) + " g";
const pct = (value: number) => Math.round(value * 100) + "%";

export const lessons: Record<string, Lesson> = {
  "edu-chem-molecule-diffusion": {
    trials: [
      ["罩住烧杯", { covered: 1 }],
      ["移开罩杯", { covered: 0 }],
      ["拉开间距", { distance: 8 }],
    ],
    readings: (v) => ({
      罩内示意粒子: String(v.insideParticles),
      逸出粒子: String(v.escapedParticles),
      显色强度: pct(v.pink),
    }),
  },
  "edu-chem-water-electrolysis": {
    trials: [
      ["正常集气", { leak: 0 }],
      ["氧气管漏气", { leak: 1 }],
      ["反接电源", { polarity: 1 }],
    ],
    readings: (v) => ({
      氢气: ml(v.volumeH2Ml),
      氧气: ml(v.volumeO2Ml),
      体积比: v.volumeO2Ml ? v.ratioH2O2.toFixed(2) + " ∶ 1" : "待集气",
    }),
  },
  "edu-chem-combustion-conditions": {
    trials: [
      ["热水 82 ℃", { temperature: 82 }],
      ["温水 40 ℃", { temperature: 40 }],
      ["隔绝氧气", { oxygen: 0 }],
    ],
    readings: (v) => ({
      铜片温度: v.copperTemperature.toFixed(1) + " ℃",
      剩余氧气: v.oxygenRemainingPercent.toFixed(1) + "%",
      低燃点样品: v.lowBurn > 0 ? "发光" : "未发光",
    }),
  },
  "edu-chem-mass-conservation": {
    trials: [
      ["密闭", { seal: 0 }],
      ["敞口", { seal: 1 }],
      ["部分泄漏", { seal: 2 }],
    ],
    readings: (v) => ({
      反应前示数: v.onPanPlaced ? g(v.readingBefore) : "未放置",
      当前示数: v.onPanPlaced ? g(v.readingAfter) : "未放置",
      气体逸出: g(v.gasEscaped),
    }),
  },
  "edu-chem-gas-preparation": {
    trials: [
      ["气密", { seal: 1 }],
      ["漏气", { seal: 0 }],
      ["导管过浅", { tube: 0.1 }],
    ],
    readings: (v) => ({
      药品匹配: v.reaction ? "是" : "否",
      收集方法: v.validMethod ? "适用" : "不适用",
      集气进度: pct(v.fill),
    }),
  },
  "edu-chem-metal-activity": {
    trials: [
      ["镁条", { metal: 0 }],
      ["铜条", { metal: 4 }],
      ["铁条", { metal: 3 }],
    ],
    readings: (v) => ({
      反应进度: pct(v.extent),
      模拟产气: ml(v.gasMl),
      析出物: v.deposit > 0 ? "有" : "无",
    }),
  },
  "edu-chem-neutralization-indicator": {
    trials: [
      ["计划 40 次", { drops: 40 }],
      ["计划 41 次", { drops: 41 }],
      ["计划 39 次", { drops: 39 }],
    ],
    readings: (v) => ({
      已加盐酸: ml(v.addedVolumeMl),
      pH: v.pH.toFixed(2),
      酸碱状态: v.neutral ? "恰好中和" : v.acidExcess ? "酸过量" : "碱过量",
    }),
  },
  "edu-chem-filtration": {
    trials: [
      ["液面低于纸边", { liquidLevel: -6 }],
      ["液面过高", { liquidLevel: 6 }],
      ["长管离壁", { stemWallGap: 18 }],
    ],
    readings: (v) => ({
      操作达标: 6 - v.violations + " / 6",
      滤液: ml(v.filtrateMl),
      绕过滤纸: ml(v.bypassMl),
    }),
  },
};
