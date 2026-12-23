import type { Experiment } from "./types.ts";

const PARTICLE_TOTAL = 120;
const VOLUME_LIMIT_ML = 2;
const DIFFUSION_K = 8.5;
const ESCAPE_K = 2.5;
const PINK_THRESHOLD = 0.16;
const PINK_SPAN = 0.32;

const num = (p: Record<string, number>, key: string, fallback: number) =>
  Number.isFinite(p[key]) ? p[key] : fallback;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const c01: Experiment = {
  title: "分子运动与扩散",
  question: "移开或罩住大烧杯，会怎样改变氨分子到达酚酞杯并使其变红？",
  controls: [
    {
      key: "temp",
      label: "温度",
      min: 10,
      max: 45,
      step: 1,
      value: 25,
      unit: "℃",
    },
    {
      key: "distance",
      label: "烧杯间距",
      min: 1,
      max: 8,
      step: 0.5,
      value: 4,
      unit: "cm",
    },
    {
      key: "covered",
      label: "大烧杯",
      min: 0,
      max: 1,
      step: 1,
      value: 1,
      options: ["移开", "罩合"],
    },
    {
      key: "volume",
      label: "氨水加入量",
      min: 0,
      max: 3,
      step: 0.25,
      value: 1,
      unit: "mL",
    },
  ],
  evaluate: (p, t) => {
    if (!Number.isFinite(t) || t < 0 || t > 1) {
      throw new RangeError("播放进度须在 0–1 之间");
    }
    const rawVolume = num(p, "volume", 1);
    const temp = clamp(num(p, "temp", 25), 10, 45);
    const distance = clamp(num(p, "distance", 4), 1, 8);
    const volume = clamp(rawVolume, 0, 3);
    const effectiveVolume = Math.min(volume, VOLUME_LIMIT_ML);
    const covered = num(p, "covered", 1) >= 0.5 ? 1 : 0;
    const overflow = rawVolume > VOLUME_LIMIT_ML ? 1 : 0;

    const temperatureK = temp + 273.15;
    const diffusionCoefficient = (temperatureK / 298.15) ** 1.5;
    const progress =
      1 -
      Math.exp(
        (-DIFFUSION_K * diffusionCoefficient * t) / (distance * distance),
      );
    const spaceFactor = covered ? 1 : Math.exp(-ESCAPE_K * t);
    const concentration = Math.min(1, effectiveVolume) * progress * spaceFactor;
    const pink = covered
      ? clamp((concentration - PINK_THRESHOLD) / PINK_SPAN, 0, 1)
      : 0;
    const insideParticles = covered
      ? PARTICLE_TOTAL
      : PARTICLE_TOTAL * Math.exp(-ESCAPE_K * t);
    const escapedParticles = PARTICLE_TOTAL - insideParticles;

    let observation: string;
    if (overflow) {
      observation = "氨水超过烧杯上限，液面已触发溢出保护。";
    } else if (!covered) {
      observation = "大烧杯移开，氨分子向空间逸散，酚酞杯保持无色。";
    } else if (t === 0 || volume === 0) {
      observation = "酚酞杯仍为无色，分子尚未到达或没有氨源。";
    } else if (pink > 0) {
      observation = `氨分子扩散到酚酞杯，溶液呈${pink > 0.65 ? "玫瑰红" : "浅粉红"}。`;
    } else {
      observation = "酚酞杯仍为无色，氨分子正在密闭空间内运动。";
    }

    const explanation = overflow
      ? "加入量只改变液面和暴露面积，超出上限的部分不继续增加浓度。"
      : !covered
        ? "未罩合时氨分子会不断逸散到展示空间外，空间内粒子数单调减少，酚酞无法持续变红。"
        : "温度升高会增大分子热运动，烧杯间距缩短会减少扩散路程，因此达到变色区的时间提前。扩散系数仅作教学定性缩放。";

    return {
      observation,
      explanation,
      values: {
        temperatureK,
        diffusionCoefficient,
        progress,
        concentration,
        pink,
        covered,
        insideParticles,
        escapedParticles,
        particleTotal: PARTICLE_TOTAL,
        overflow,
        effectiveVolume,
      },
    };
  },
};
