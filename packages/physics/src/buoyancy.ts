import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export const BUOYANCY_LIMITS = {
  areaCm2: { min: 4, max: 80, step: 1 },
  heightCm: { min: 4, max: 20, step: 0.5 },
  objectDensityGcm3: { min: 0.2, max: 4, step: 0.1 },
  liquidDensityGcm3: { min: 0.6, max: 1.4, step: 0.05 },
  immersionDepthCm: { min: 0, max: 30, step: 0.5 },
  gravityNPerKg: 9.8,
  tolerance: 1e-9,
} as const;

export interface BuoyancyParams {
  areaCm2: number;
  heightCm: number;
  objectDensityGcm3: number;
  liquidDensityGcm3: number;
  immersionDepthCm: number;
}

export type BuoyancyRegime = "dry" | "partially-submerged" | "fully-submerged";
export type ReleasedBehavior = "float" | "neutral" | "sink";

export interface BuoyancyResult {
  totalVolumeCm3: number;
  displacedVolumeCm3: number;
  immersedHeightCm: number;
  immersionRatio: number;
  regime: BuoyancyRegime;
  massKg: number;
  weightN: number;
  buoyantForceN: number;
  tensionN: number;
  springScaleReadingN: number;
  lineSlack: boolean;
  densityRatio: number;
  releasedBehavior: ReleasedBehavior;
  willFloat: boolean;
  floatingImmersionRatio: number | null;
  floatingImmersionDepthCm: number | null;
  floatingEquilibriumDisplacedVolumeCm3: number | null;
  floatingEquilibriumBuoyantForceN: number | null;
  summary: string;
}

export interface LiquidPreset {
  id: "alcohol" | "water" | "saltwater";
  label: string;
  densityGcm3: number;
}

export interface BuoyancyDemoStep {
  id: "dry" | "half" | "full" | "deeper";
  label: string;
  params: BuoyancyParams;
}

export const LIQUID_PRESETS = [
  { id: "alcohol", label: "酒精", densityGcm3: 0.8 },
  { id: "water", label: "清水", densityGcm3: 1 },
  { id: "saltwater", label: "盐水", densityGcm3: 1.1 },
] as const satisfies readonly LiquidPreset[];

export const BUOYANCY_DEFAULT_PARAMS: BuoyancyParams = {
  areaCm2: 20,
  heightCm: 10,
  objectDensityGcm3: 2.5,
  liquidDensityGcm3: 1,
  immersionDepthCm: 5,
};

export const BUOYANCY_DEMO_STEPS = [
  {
    id: "dry",
    label: "未浸入",
    params: { ...BUOYANCY_DEFAULT_PARAMS, immersionDepthCm: 0 },
  },
  {
    id: "half",
    label: "半浸",
    params: { ...BUOYANCY_DEFAULT_PARAMS, immersionDepthCm: 5 },
  },
  {
    id: "full",
    label: "全浸",
    params: { ...BUOYANCY_DEFAULT_PARAMS, immersionDepthCm: 10 },
  },
  {
    id: "deeper",
    label: "继续下沉",
    params: { ...BUOYANCY_DEFAULT_PARAMS, immersionDepthCm: 14 },
  },
] as const satisfies readonly BuoyancyDemoStep[];

const NUMBER_FIELDS = [
  {
    key: "areaCm2",
    label: "截面积",
    unit: "cm²",
    limit: BUOYANCY_LIMITS.areaCm2,
  },
  {
    key: "heightCm",
    label: "物体高度",
    unit: "cm",
    limit: BUOYANCY_LIMITS.heightCm,
  },
  {
    key: "objectDensityGcm3",
    label: "物体密度",
    unit: "g/cm³",
    limit: BUOYANCY_LIMITS.objectDensityGcm3,
  },
  {
    key: "liquidDensityGcm3",
    label: "液体密度",
    unit: "g/cm³",
    limit: BUOYANCY_LIMITS.liquidDensityGcm3,
  },
  {
    key: "immersionDepthCm",
    label: "浸入深度",
    unit: "cm",
    limit: BUOYANCY_LIMITS.immersionDepthCm,
  },
] as const satisfies readonly {
  key: keyof BuoyancyParams;
  label: string;
  unit: string;
  limit: { min: number; max: number };
}[];

export class BuoyancyEvaluationError extends RangeError {
  readonly code: string;
  readonly path: string;
  readonly expected?: unknown;
  readonly received?: unknown;
  readonly hint: string;
  readonly eduError: EduError;

  constructor(error: EduError) {
    super(error.message);
    this.name = "BuoyancyEvaluationError";
    this.code = error.code;
    this.path = error.path;
    this.expected = error.expected;
    this.received = error.received;
    this.hint = error.hint;
    this.eduError = error;
  }
}

const round6 = (value: number) => Number(value.toFixed(6));
const show = (value: number) => value.toFixed(2);

export function validateBuoyancyParams(params: BuoyancyParams): EduError | null {
  const values = params as unknown as Record<string, unknown> | null;
  for (const field of NUMBER_FIELDS) {
    const value = values?.[field.key];
    const { min, max } = field.limit;
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < min ||
      value > max
    ) {
      const path = `data.${field.key}`;
      return rangeError(
        path,
        `${field.label}须为 ${min}–${max} ${field.unit} 之间的有限数值`,
        {
          expected: { min, max, unit: field.unit },
          received: value,
          hint: `把 ${path} 调整到 ${min}–${max} ${field.unit} 范围内`,
        },
      );
    }
  }
  return null;
}

/**
 * 均匀不可压液体中的竖直悬挂准静态浮力内核。
 * 排开体积按柱体浸入高度截断，完全浸没后不随深度继续增加。
 */
export function evaluateBuoyancy(params: BuoyancyParams): BuoyancyResult {
  const error = validateBuoyancyParams(params);
  if (error) throw new BuoyancyEvaluationError(error);

  const {
    areaCm2,
    heightCm,
    objectDensityGcm3,
    liquidDensityGcm3,
    immersionDepthCm,
  } = params;
  const g = BUOYANCY_LIMITS.gravityNPerKg;
  const totalVolumeCm3 = areaCm2 * heightCm;
  const immersedHeightCm = Math.min(immersionDepthCm, heightCm);
  const displacedVolumeCm3 = areaCm2 * immersedHeightCm;
  const massKg = (objectDensityGcm3 * totalVolumeCm3) / 1000;
  const weightN = massKg * g;
  const buoyantForceN = ((liquidDensityGcm3 * displacedVolumeCm3) / 1000) * g;
  const rawTensionN = weightN - buoyantForceN;
  const tensionN = round6(rawTensionN);
  const springScaleReadingN = round6(Math.max(0, rawTensionN));
  const lineSlack =
    rawTensionN < -BUOYANCY_LIMITS.tolerance && buoyantForceN > 0;
  const densityRatio = objectDensityGcm3 / liquidDensityGcm3;
  const willFloat =
    objectDensityGcm3 < liquidDensityGcm3 - BUOYANCY_LIMITS.tolerance;
  const releasedBehavior: ReleasedBehavior = willFloat
    ? "float"
    : Math.abs(objectDensityGcm3 - liquidDensityGcm3) <=
        BUOYANCY_LIMITS.tolerance
      ? "neutral"
      : "sink";
  const floatingImmersionRatio = willFloat ? densityRatio : null;
  const floatingImmersionDepthCm =
    floatingImmersionRatio === null
      ? null
      : floatingImmersionRatio * heightCm;
  const floatingEquilibriumDisplacedVolumeCm3 =
    floatingImmersionRatio === null
      ? null
      : floatingImmersionRatio * totalVolumeCm3;
  const floatingEquilibriumBuoyantForceN =
    floatingEquilibriumDisplacedVolumeCm3 === null
      ? null
      : ((liquidDensityGcm3 * floatingEquilibriumDisplacedVolumeCm3) / 1000) * g;
  const regime: BuoyancyRegime =
    immersionDepthCm <= 0
      ? "dry"
      : immersionDepthCm >= heightCm
        ? "fully-submerged"
        : "partially-submerged";

  const roundedBuoyantForce = round6(buoyantForceN);
  const roundedWeight = round6(weightN);
  let summary: string;
  if (regime === "dry") {
    summary = `尚未浸入，V排=0 cm³，F浮=0 N，测力计示数等于重力 ${show(roundedWeight)} N。`;
  } else if (regime === "fully-submerged") {
    summary = `完全浸没，V排保持 ${show(displacedVolumeCm3)} cm³，继续下沉时均匀液体中的 F浮 保持 ${show(roundedBuoyantForce)} N。`;
  } else {
    summary = `部分浸入，V排=${show(displacedVolumeCm3)} cm³，F浮=${show(roundedBuoyantForce)} N，T=G−F浮=${show(tensionN)} N。`;
  }
  if (willFloat && floatingImmersionRatio !== null) {
    summary += ` 松线后漂浮，平衡浸入比 ρ物/ρ液=${show(floatingImmersionRatio)}。`;
  } else if (releasedBehavior === "neutral") {
    summary += " 松线后悬浮，密度与液体相等。";
  } else if (releasedBehavior === "sink") {
    summary += " 松线后下沉，密度大于液体。";
  }
  if (lineSlack) {
    summary += ` 当前 F浮>G，细线已松弛，测力计实际读数取 0 N，代数差 T=${show(tensionN)} N。`;
  }

  return {
    totalVolumeCm3: round6(totalVolumeCm3),
    displacedVolumeCm3: round6(displacedVolumeCm3),
    immersedHeightCm: round6(immersedHeightCm),
    immersionRatio: round6(immersedHeightCm / heightCm),
    regime,
    massKg: round6(massKg),
    weightN: roundedWeight,
    buoyantForceN: roundedBuoyantForce,
    tensionN,
    springScaleReadingN,
    lineSlack,
    densityRatio: round6(densityRatio),
    releasedBehavior,
    willFloat,
    floatingImmersionRatio:
      floatingImmersionRatio === null ? null : round6(floatingImmersionRatio),
    floatingImmersionDepthCm:
      floatingImmersionDepthCm === null ? null : round6(floatingImmersionDepthCm),
    floatingEquilibriumDisplacedVolumeCm3:
      floatingEquilibriumDisplacedVolumeCm3 === null
        ? null
        : round6(floatingEquilibriumDisplacedVolumeCm3),
    floatingEquilibriumBuoyantForceN:
      floatingEquilibriumBuoyantForceN === null
        ? null
        : round6(floatingEquilibriumBuoyantForceN),
    summary,
  };
}
