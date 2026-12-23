import type { Experiment, Params } from "./types.ts";

const CONTAINER_MASS = 16.6;
const INITIAL_GAS_MASS = 0.4;
const GAS_YIELD = 0.24;
const LEAK_FRACTION = 0.45;
const GAS_PER_KPA = 0.08;
const BASE_PRESSURE = 101;
const MAX_PRESSURE = 220;
const MAX_GAS_AT_LIMIT = (MAX_PRESSURE - BASE_PRESSURE) * GAS_PER_KPA;
const MAX_BALANCE = 50;
const REFERENCE_MASS = 32;
const NEEDLE_SPAN = 8;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const finite = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

export function evaluateMassConservation(p: Params, t: number) {
  const seal = clamp(Math.round(finite(p.seal, 0)), 0, 2);
  const reactantMass = clamp(finite(p.reactantMass, 15), 5, 60);
  const tare = clamp(finite(p.tare, 0), 0, 4);
  const offPan = clamp(finite(p.onPan, 0), 0, 1);
  const placed = offPan < 0.5;
  const progress = clamp(finite(t, 0), 0, 1);

  const gasPotential = reactantMass * GAS_YIELD;
  const safeProgress =
    seal === 0 && gasPotential > MAX_GAS_AT_LIMIT
      ? MAX_GAS_AT_LIMIT / gasPotential
      : 1;
  const pressureLimited =
    seal === 0 &&
    progress > safeProgress + 1e-9 &&
    gasPotential > MAX_GAS_AT_LIMIT
      ? 1
      : 0;
  const effectiveProgress =
    seal === 0 ? Math.min(progress, safeProgress) : progress;
  const gasGenerated = gasPotential * effectiveProgress;
  const gasEscaped =
    seal === 0 ? 0 : seal === 1 ? gasGenerated : gasGenerated * LEAK_FRACTION;
  const gasRetained = gasGenerated - gasEscaped;
  const residueMass = Math.max(0, reactantMass - gasGenerated);

  const mBefore = CONTAINER_MASS + reactantMass + INITIAL_GAS_MASS;
  const mAfter = CONTAINER_MASS + residueMass + gasRetained + INITIAL_GAS_MASS;
  const massDelta = mAfter - mBefore;
  const balanceResidual = Math.abs(mAfter - (mBefore - gasEscaped));
  const totalMassOnPan = placed ? mAfter : 0;
  const display = totalMassOnPan - tare;
  const readingBefore = (placed ? mBefore : 0) - tare;
  const readingAfter = display;
  const readingChange = readingAfter - readingBefore;
  const balanceDiff = display - REFERENCE_MASS;
  const needle = clamp(balanceDiff / NEEDLE_SPAN, -1, 1);
  const overload = placed && mAfter > MAX_BALANCE ? 1 : 0;
  const pressureKpa = BASE_PRESSURE + gasRetained / GAS_PER_KPA;
  const retainedFraction = gasPotential > 1e-9 ? gasRetained / gasPotential : 0;
  const balloonFill =
    seal === 0
      ? 0.35 + 0.65 * retainedFraction
      : seal === 2
        ? 0.22 + 0.3 * retainedFraction
        : 0.16;
  const bubbleLevel = effectiveProgress;

  let observation: string;
  if (!placed) {
    observation = "反应瓶未放在左托盘，天平读数不计入装置质量。";
  } else if (pressureLimited && overload) {
    observation = `总质量 ${mAfter.toFixed(1)} g 超过 ${MAX_BALANCE} g 量程并触发 ${MAX_PRESSURE} kPa 压力安全停止，指针已限位。`;
  } else if (pressureLimited) {
    observation = `气球压力达到 ${MAX_PRESSURE} kPa 安全上限，反应自动停止，封闭系统质量仍守恒。`;
  } else if (overload) {
    observation = `总质量 ${mAfter.toFixed(1)} g 超过 ${MAX_BALANCE} g 量程，指针限位但真实质量继续计算。`;
  } else if (seal === 1 && progress > 1e-6) {
    observation = `敞口容器中生成的 ${gasEscaped.toFixed(2)} g 气体逸出，反应后示数 ${display.toFixed(2)} g，比反应前减少 ${Math.abs(readingChange).toFixed(2)} g。`;
  } else if (seal === 2 && progress > 1e-6) {
    observation = `封闭装置发生泄漏，${gasEscaped.toFixed(2)} g 气体逸出，反应后示数 ${display.toFixed(2)} g，比反应前减少 ${Math.abs(readingChange).toFixed(2)} g。`;
  } else if (seal === 0 && progress > 1e-6) {
    observation = `气球收集生成的气体，反应前后总质量均为 ${mAfter.toFixed(1)} g，差值 ${Math.abs(readingChange).toFixed(1)} g，天平指针位置不变。`;
  } else {
    observation = `装置已在左托盘，天平示数为 ${display.toFixed(2)} g，等待开始反应。`;
  }

  let explanation: string;
  if (!placed) {
    explanation = "只有整套反应容器位于托盘上时，天平才会计入它的质量。";
  } else if (pressureLimited) {
    explanation =
      "压力达到安全上限时模型先自动停止反应，防止气球过压，不表现爆炸；密闭系统总质量仍不变。";
  } else if (seal === 0) {
    explanation =
      "碳酸氢钠与柠檬酸反应只重新组合原子，生成的气体留在密闭气球中，因此系统总质量守恒。";
  } else if (seal === 1) {
    explanation =
      "敞口时生成的气体离开托盘上的系统，所以反应后称量值减小；逸出质量等于示数差值。";
  } else {
    explanation =
      "泄漏使部分气体离开密闭系统，反应后示数按逸出气体质量减小，封闭部分仍满足质量守恒。";
  }

  return {
    observation,
    explanation,
    values: {
      sealMode: seal,
      reactantMass,
      tare,
      onPanPlaced: placed ? 1 : 0,
      effectiveProgress,
      gasPotential,
      gasGenerated,
      gasEscaped,
      gasRetained,
      residueMass,
      mBefore,
      mAfter,
      massDelta,
      balanceResidual,
      readingBefore,
      readingAfter,
      readingChange,
      display,
      balanceDiff,
      needle,
      overload,
      pressureLimited,
      pressureKpa,
      balloonFill,
      bubbleLevel,
    },
  };
}

export const c04: Experiment = {
  title: "密闭容器中的质量守恒",
  question: "托盘示数偏转时，怎样判断反应前后的总质量是否改变？",
  controls: [
    {
      key: "seal",
      label: "密封方式",
      min: 0,
      max: 2,
      step: 1,
      value: 0,
      options: ["橡皮塞+气球（密闭）", "敞口", "密闭件泄漏"],
    },
    {
      key: "reactantMass",
      label: "反应物质量",
      min: 5,
      max: 60,
      step: 1,
      value: 15,
      unit: "g",
    },
    {
      key: "tare",
      label: "托盘去皮",
      min: 0,
      max: 4,
      step: 0.2,
      value: 0,
      unit: "g",
    },
    {
      key: "onPan",
      label: "装置位置",
      min: 0,
      max: 1,
      step: 1,
      value: 0,
      options: ["在左托盘", "未放上托盘"],
    },
  ],
  evaluate: evaluateMassConservation,
};
