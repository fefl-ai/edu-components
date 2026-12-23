import type { Experiment } from "./types.ts";

const ADDITION_VOLUME_ML = 1;
const BEAKER_CAPACITY_ML = 120;
const EQUIVALENCE_TOL_MMOL = 1e-6;
const PHENOLPHTHALEIN_PH = 8.2;

const num = (p: Record<string, number>, key: string, fallback: number) =>
  Number.isFinite(p[key]) ? p[key] : fallback;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const c07: Experiment = {
  title: "酸碱中和与酚酞指示剂",
  question: "为什么溶液变为无色时，不能仅凭酚酞判断它恰好中和？",
  controls: [
    {
      key: "baseConc",
      label: "氢氧化钠浓度",
      min: 0.05,
      max: 0.4,
      step: 0.05,
      value: 0.2,
      unit: "mol/L",
    },
    {
      key: "baseVolume",
      label: "氢氧化钠体积",
      min: 20,
      max: 60,
      step: 5,
      value: 40,
      unit: "mL",
    },
    {
      key: "acidConc",
      label: "稀盐酸浓度",
      min: 0.05,
      max: 0.4,
      step: 0.05,
      value: 0.2,
      unit: "mol/L",
    },
    {
      key: "drops",
      label: "计划加入次数",
      min: 0,
      max: 80,
      step: 1,
      value: 44,
      unit: "次",
    },
    {
      key: "dropper",
      label: "滴管位置",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["移到一旁", "杯口上方"],
    },
    {
      key: "mixed",
      label: "玻璃棒",
      min: 0,
      max: 1,
      step: 1,
      value: 0,
      options: ["未搅拌", "已搅拌"],
    },
  ],
  evaluate: (p, t) => {
    if (!Number.isFinite(t) || t < 0 || t > 1) {
      throw new RangeError("播放进度须在 0–1 之间");
    }
    const baseConc = clamp(num(p, "baseConc", 0.2), 0.05, 0.4);
    const baseVolume = clamp(num(p, "baseVolume", 40), 20, 60);
    const acidConc = clamp(num(p, "acidConc", 0.2), 0.05, 0.4);
    const plannedAdditions = Math.max(0, Math.round(num(p, "drops", 0)));
    const dropper = num(p, "dropper", 1) >= 0.5 ? 1 : 0;
    const mixed = num(p, "mixed", 0) >= 0.5 ? 1 : 0;

    const maxAdditions = Math.max(
      0,
      Math.floor((BEAKER_CAPACITY_ML - baseVolume) / ADDITION_VOLUME_ML),
    );
    const targetAdditions = dropper
      ? Math.min(plannedAdditions, maxAdditions)
      : 0;
    const effectiveAdditions = Math.round(targetAdditions * t);
    const overflow = plannedAdditions > maxAdditions ? 1 : 0;
    const addedVolumeMl = effectiveAdditions * ADDITION_VOLUME_ML;
    const totalVolumeMl = baseVolume + addedVolumeMl;

    const nBaseMmol = baseConc * baseVolume;
    const nAcidMmol = acidConc * addedVolumeMl;
    const signedExcess = nBaseMmol - nAcidMmol;
    const excessBaseMmol = Math.max(0, signedExcess);
    const excessAcidMmol = Math.max(0, -signedExcess);
    const neutral = Math.abs(signedExcess) <= EQUIVALENCE_TOL_MMOL ? 1 : 0;
    const state = neutral ? 0 : signedExcess > 0 ? 1 : -1;

    let pH: number;
    if (state > 0) {
      const oh = excessBaseMmol / totalVolumeMl;
      pH = clamp(14 + Math.log10(oh), 7, 14);
    } else if (state < 0) {
      const h = excessAcidMmol / totalVolumeMl;
      pH = clamp(-Math.log10(h), 0, 7);
    } else {
      pH = 7;
    }
    const pink =
      pH >= PHENOLPHTHALEIN_PH ? clamp((pH - PHENOLPHTHALEIN_PH) / 5, 0, 1) : 0;

    let observation: string;
    if (!dropper && plannedAdditions > 0) {
      observation = "滴管未置于杯口上方，盐酸没有加入烧杯。";
    } else if (overflow) {
      observation = "液面达到烧杯容量上限，继续滴加的盐酸被阻止。";
    } else if (state > 0) {
      observation =
        pink > 0.65
          ? "氢氧化钠过量，酚酞使溶液呈玫瑰红。"
          : "氢氧化钠略过量，酚酞呈浅粉红。";
    } else if (state === 0) {
      observation = "酸和碱恰好完全中和，酚酞由粉红褪为无色。";
    } else {
      observation = "溶液保持无色，但盐酸已过量，不能把无色直接判为恰好中和。";
    }

    const doseSummary = `本次实际加入 ${addedVolumeMl.toFixed(0)} mL（${effectiveAdditions} 次模拟加入，每次 1 mL），当前 pH≈${pH.toFixed(2)}。`;
    const explanation =
      !dropper && plannedAdditions > 0
        ? "滴管位置错误时加入量仍应记为零，避免把点击操作误当成真实滴加。"
        : "酚酞只在碱性区呈粉红。恰好中和与酸过量都接近或低于变色阈值，所以必须结合加入体积或第二种指示剂核对。" +
          (mixed
            ? "搅拌只使颜色均匀，不改变酸的物质的量。"
            : "未搅拌时局部颜色可能不均，但总物质的量计算不变。") +
          doseSummary;

    return {
      observation,
      explanation,
      values: {
        nBaseMmol,
        nAcidMmol,
        excessBaseMmol,
        excessAcidMmol,
        pH,
        pink,
        state,
        neutral,
        baseExcess: state > 0 ? 1 : 0,
        acidExcess: state < 0 ? 1 : 0,
        plannedAdditions,
        effectiveAdditions,
        addedVolumeMl,
        requestedDrops: plannedAdditions,
        effectiveDrops: effectiveAdditions,
        totalVolumeMl,
        overflow,
        dropper,
        mixed,
      },
    };
  },
};
