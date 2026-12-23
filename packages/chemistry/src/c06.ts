import type { Experiment } from "./types.ts";

export const METALS = [
  { name: "镁", activity: 4.6, acidRate: 1.0 },
  { name: "铝", activity: 4.2, acidRate: 0.74 },
  { name: "锌", activity: 3.2, acidRate: 0.55 },
  { name: "铁", activity: 2.0, acidRate: 0.32 },
  { name: "铜", activity: 0.2, acidRate: 0 },
  { name: "银", activity: 0, acidRate: 0 },
];

const LIQUIDS = [
  { name: "稀盐酸", ion: "H", ionActivity: 1.0, product: "氢气" },
  { name: "硫酸铜溶液", ion: "Cu2+", ionActivity: 0.2, product: "铜" },
  { name: "硝酸银溶液", ion: "Ag+", ionActivity: 0, product: "银" },
];

const num = (p: Record<string, number>, key: string, fallback: number) => {
  const value = p[key];
  return Number.isFinite(value) ? value : fallback;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const c06: Experiment = {
  title: "金属活动性：金属与酸、盐溶液",
  question: "哪些金属能置换出酸中的氢，哪些能从盐溶液中置换出金属？",
  controls: [
    {
      key: "metal",
      label: "金属",
      min: 0,
      max: 5,
      step: 1,
      value: 3,
      options: METALS.map((metal) => metal.name),
    },
    {
      key: "liquid",
      label: "溶液",
      min: 0,
      max: 2,
      step: 1,
      value: 0,
      options: LIQUIDS.map((liquid) => liquid.name),
    },
    {
      key: "concentration",
      label: "相对浓度",
      min: 0.1,
      max: 1,
      step: 0.05,
      value: 0.6,
    },
    {
      key: "temperature",
      label: "温度",
      min: 20,
      max: 60,
      step: 5,
      value: 25,
      unit: "°C",
    },
    {
      key: "contactTime",
      label: "接触时间",
      min: 0,
      max: 120,
      step: 1,
      value: 30,
      unit: "s",
    },
    {
      key: "immersion",
      label: "浸入深度",
      min: 0,
      max: 100,
      step: 1,
      value: 80,
      unit: "%",
    },
  ],
  evaluate: (p, t) => {
    const metalIndex = clamp(
      Math.round(num(p, "metal", 3)),
      0,
      METALS.length - 1,
    );
    const liquidIndex = clamp(
      Math.round(num(p, "liquid", 1)),
      0,
      LIQUIDS.length - 1,
    );
    const concentration = clamp(num(p, "concentration", 0.6), 0.1, 1);
    const temperature = clamp(num(p, "temperature", 25), 20, 60);
    const contactTime = num(p, "contactTime", 30);
    const immersion = clamp(num(p, "immersion", 80), 0, 100);
    if (contactTime < 0) throw new RangeError("接触时间不能为负");
    if (!Number.isFinite(t) || t < 0 || t > 1)
      throw new RangeError("播放进度须在 0–1 之间");

    const metal = METALS[metalIndex];
    const liquid = LIQUIDS[liquidIndex];
    const immersed = immersion >= 8;
    const acidCanReact =
      liquidIndex === 0 && metal.activity > liquid.ionActivity;
    const displacementCanReact =
      liquidIndex > 0 && metal.activity > liquid.ionActivity;
    const canReact = immersed && (acidCanReact || displacementCanReact);

    const concFactor = 0.35 + concentration * 0.65;
    const tempFactor = 1 + (temperature - 25) / 100;
    const surfaceFactor = immersed ? clamp((immersion - 5) / 95, 0, 1) : 0;
    let baseRate = 0;
    if (liquidIndex === 0) {
      baseRate = acidCanReact ? metal.acidRate : 0;
    } else if (displacementCanReact) {
      baseRate = clamp(
        0.26 + (metal.activity - liquid.ionActivity) * 0.22,
        0.1,
        0.95,
      );
    }

    const initialRate = canReact
      ? baseRate * concFactor * tempFactor * surfaceFactor
      : 0;
    const extent = clamp(
      (initialRate * contactTime * clamp(t, 0, 1)) / 24,
      0,
      1,
    );
    const remainingFraction = 1 - extent;
    const rate = initialRate * remainingFraction;
    const reacted = extent > 1e-9;
    const gasMl = liquidIndex === 0 && reacted ? extent * 95 : 0;
    const deposit = liquidIndex > 0 && reacted ? extent * 0.85 : 0;
    const solutionColor =
      liquidIndex === 0
        ? 0
        : liquidIndex === 1
          ? 1 - extent * 0.85
          : Math.min(0.58, 0.08 + extent * 0.42);

    let observation: string;
    let explanation: string;
    if (!immersed) {
      observation = "金属条未接触液面，表面保持原状。";
      explanation = "金属与溶液没有有效接触，反应速率为零。";
    } else if (!canReact) {
      if (liquidIndex === 0) {
        observation = `${metal.name}放入稀盐酸后没有气泡。`;
        explanation = `活动性判断：${metal.name}不排在氢之前，不能置换出稀盐酸中的氢。`;
      } else {
        observation = `${metal.name}放入${liquid.name}后没有析出物，溶液颜色不变。`;
        explanation = `${metal.name}的简化活动性不高于溶液中的 ${liquid.ion}，不能发生置换反应。`;
      }
    } else if (!reacted) {
      observation = "刚开始接触，还没有可见变化。";
      explanation = "增加接触时间后再比较。";
    } else if (liquidIndex === 0) {
      observation =
        extent >= 1
          ? `${metal.name}表面的气泡逐渐停止，反应物已耗尽。`
          : `${metal.name}表面持续产生气泡，速率读数 ${rate.toFixed(2)}。`;
      explanation = `${metal.name}位于氢之前，与稀盐酸反应放出氢气；此处速率是教学示意，实际还受表面氧化膜等因素影响。`;
    } else {
      observation =
        extent >= 1
          ? `${metal.name}表面已覆盖${liquid.product}，继续延长时间不再明显增厚。`
          : `${metal.name}表面析出${liquid.product}，溶液颜色变化读数 ${solutionColor.toFixed(2)}。`;
      explanation = `${metal.name}的简化活动性高于 ${liquid.ion}，发生置换并消耗溶液中的金属离子，源反应物耗尽后速率归零。`;
    }

    return {
      observation,
      explanation,
      values: {
        activity: metal.activity,
        initialRate,
        rate,
        extent,
        remainingFraction,
        gasMl,
        deposit,
        solutionColor,
        reacted: reacted ? 1 : 0,
        safeMetal: 1,
      },
    };
  },
};
