import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export type HeatMaterial = "copper" | "aluminum" | "glass" | "wood";
export type HeatMaterialTriple = [
  HeatMaterial,
  HeatMaterial,
  HeatMaterial,
];

export interface HeatParams {
  materials: HeatMaterialTriple;
  initialTemperatureC: number;
  environmentTemperatureC: number;
  durationMin: number;
  timeMin: number;
}

export interface HeatMaterialSpec {
  label: string;
  k: number;
}

export const HEAT_MATERIAL_ORDER = [
  "copper",
  "aluminum",
  "glass",
  "wood",
] as const satisfies readonly HeatMaterial[];

/**
 * 小学科学教学用典型值，不是实测数据。
 * k 固定，便于比较“升温快慢”，且保证 30 min 内最慢材料也能进入 0.1 ℃ 容差。
 */
export const HEAT_MATERIALS: Record<HeatMaterial, HeatMaterialSpec> = {
  copper: { label: "铜", k: 0.72 },
  aluminum: { label: "铝", k: 0.46 },
  glass: { label: "玻璃", k: 0.32 },
  wood: { label: "木", k: 0.24 },
};

export const HEAT_LIMITS = {
  initialTemperatureC: { min: 0, max: 40 },
  environmentTemperatureC: { min: 40, max: 100 },
  durationMin: { min: 1, max: 30 },
  timeMin: { min: 0 },
  toleranceC: { minExclusive: 0 },
} as const;

export const HEAT_DEFAULT_TOLERANCE_C = 0.1;

export const HEAT_DEFAULT_PARAMS: HeatParams = {
  materials: ["copper", "aluminum", "wood"],
  initialTemperatureC: 20,
  environmentTemperatureC: 80,
  durationMin: 30,
  timeMin: 0,
};

export interface HeatBlockReading {
  material: HeatMaterial;
  label: string;
  k: number;
  temperatureC: number;
  temperatureRiseC: number;
  gapToEnvironmentC: number;
}

export interface HeatPairDifference {
  hotterMaterial: HeatMaterial;
  hotterLabel: string;
  coolerMaterial: HeatMaterial;
  coolerLabel: string;
  differenceC: number;
}

export interface HeatEquilibriumStatus {
  toleranceC: number;
  maxGapC: number;
  reached: boolean;
  timeToEquilibriumMin: number;
}

export interface HeatPredictionReview {
  fastestMaterial: HeatMaterial;
  fastestLabel: string;
  slowestMaterial: HeatMaterial;
  slowestLabel: string;
  finalTemperatureC: number;
  finalRelation: "equal";
  conclusion: string;
}

export interface HeatCurvePoint {
  timeMin: number;
  temperatures: Array<{
    material: HeatMaterial;
    temperatureC: number;
  }>;
}

export interface HeatResult {
  params: HeatParams;
  blocks: HeatBlockReading[];
  hottestMaterial: HeatMaterial;
  coolestMaterial: HeatMaterial;
  maxDifferenceC: number;
  differences: HeatPairDifference[];
  finalTemperatureC: number;
  equilibrium: HeatEquilibriumStatus;
  series: HeatCurvePoint[];
  predictionReview: HeatPredictionReview;
  summary: string;
}

/** 内核直接调用时抛出的结构化错误，字段与 core-errors 的 EduError 一致。 */
export class HeatInputError extends Error implements EduError {
  readonly code: string;
  readonly path: string;
  readonly expected?: unknown;
  readonly received?: unknown;
  readonly hint: string;

  constructor(error: EduError) {
    super(error.message);
    this.name = "HeatInputError";
    this.code = error.code;
    this.path = error.path;
    this.expected = error.expected;
    this.received = error.received;
    this.hint = error.hint;
  }
}

const PARAM_KEYS = [
  "materials",
  "initialTemperatureC",
  "environmentTemperatureC",
  "durationMin",
  "timeMin",
] as const;

const SERIES_SAMPLES = 61;

function fail(error: EduError): never {
  throw new HeatInputError(error);
}

function round(value: number, digits = 6): number {
  const scale = 10 ** digits;
  return Math.round((value + Number.EPSILON) * scale) / scale;
}

function assertMaterial(value: unknown, path: string): asserts value is HeatMaterial {
  if (
    typeof value !== "string" ||
    !Object.hasOwn(HEAT_MATERIALS, value)
  ) {
    fail(
      rangeError(
        path,
        `应为 ${HEAT_MATERIAL_ORDER.join(" / ")} 之一`,
        {
          expected: { oneOf: HEAT_MATERIAL_ORDER },
          received: value,
          hint: `把 ${path} 改为铜、铝、玻璃或木对应的英文材料标识`,
        },
        "INPUT",
      ),
    );
  }
}

function assertRange(
  value: unknown,
  path: string,
  min: number,
  max: number,
): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(
      rangeError(
        path,
        `须为有限数字（${min}–${max}）`,
        {
          expected: { type: "number", min, max, inclusive: true },
          received: value,
          hint: `把 ${path} 设为 ${min}–${max} 内的有限数字`,
        },
        "INPUT",
      ),
    );
  }
  if (value < min || value > max) {
    fail(
      rangeError(
        path,
        `须在 ${min}–${max} 之间`,
        {
          expected: { min, max, inclusive: true },
          received: value,
          hint: `把 ${path} 调整到 ${min}–${max} 范围内`,
        },
      ),
    );
  }
}

function validateTolerance(toleranceC: unknown): asserts toleranceC is number {
  if (
    typeof toleranceC !== "number" ||
    !Number.isFinite(toleranceC) ||
    toleranceC <= HEAT_LIMITS.toleranceC.minExclusive
  ) {
    fail(
      rangeError(
        "toleranceC",
        `须为大于 ${HEAT_LIMITS.toleranceC.minExclusive} 的有限数字`,
        {
          expected: { type: "number", exclusiveMin: 0 },
          received: toleranceC,
          hint: "把 toleranceC 设为明确的正数容差，例如 0.1 ℃",
        },
      ),
    );
  }
}

function validateMaterialTuple(
  materials: unknown,
): asserts materials is HeatMaterialTriple {
  if (!Array.isArray(materials) || materials.length !== 3) {
    fail(
      rangeError(
        "materials",
        "须为恰好 3 个材料标识的数组",
        {
          expected: { type: "array", length: 3, oneOf: HEAT_MATERIAL_ORDER },
          received: materials,
          hint: "把 materials 设为包含 3 个铜、铝、玻璃或木标识的数组",
        },
        "INPUT",
      ),
    );
  }
  materials.forEach((material, index) => {
    assertMaterial(material, `materials.${index}`);
  });
}

function validateHeatParams(params: unknown): asserts params is HeatParams {
  if (!params || typeof params !== "object" || Array.isArray(params)) {
    fail(
      rangeError(
        "params",
        "须为热传递参数对象",
        {
          expected: { type: "object" },
          received: params,
          hint: "提供 materials、初温、环境温度、观察时长与当前时刻",
        },
        "INPUT",
      ),
    );
  }
  const record = params as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!PARAM_KEYS.includes(key as (typeof PARAM_KEYS)[number])) {
      fail(
        rangeError(
          key,
          "是未声明字段",
          {
            expected: { allowedKeys: PARAM_KEYS },
            received: record[key],
            hint: `删除 ${key}；热传递输入只接受 ${PARAM_KEYS.join("、")}`,
          },
          "INPUT",
        ),
      );
    }
  }

  validateMaterialTuple(record.materials);
  assertRange(
    record.initialTemperatureC,
    "initialTemperatureC",
    HEAT_LIMITS.initialTemperatureC.min,
    HEAT_LIMITS.initialTemperatureC.max,
  );
  assertRange(
    record.environmentTemperatureC,
    "environmentTemperatureC",
    HEAT_LIMITS.environmentTemperatureC.min,
    HEAT_LIMITS.environmentTemperatureC.max,
  );
  if (record.environmentTemperatureC <= record.initialTemperatureC) {
    fail(
      rangeError(
        "environmentTemperatureC",
        `必须高于 initialTemperatureC（${record.initialTemperatureC} ℃）`,
        {
          expected: { greaterThan: record.initialTemperatureC },
          received: record.environmentTemperatureC,
          hint: "提高环境温度，或降低初温，使环境温度严格高于初温",
        },
      ),
    );
  }

  const durationMin = record.durationMin;
  if (
    typeof durationMin !== "number" ||
    !Number.isInteger(durationMin) ||
    durationMin < HEAT_LIMITS.durationMin.min ||
    durationMin > HEAT_LIMITS.durationMin.max
  ) {
    fail(
      rangeError(
        "durationMin",
        `须为 ${HEAT_LIMITS.durationMin.min}–${HEAT_LIMITS.durationMin.max} 的整数`,
        {
          expected: {
            type: "integer",
            min: HEAT_LIMITS.durationMin.min,
            max: HEAT_LIMITS.durationMin.max,
          },
          received: durationMin,
          hint: "把 durationMin 设为 1–30 的整数分钟",
        },
      ),
    );
  }
  assertRange(record.timeMin, "timeMin", 0, durationMin);
}

function rawTemperature(
  material: HeatMaterial,
  initialTemperatureC: number,
  environmentTemperatureC: number,
  timeMin: number,
): number {
  const k = HEAT_MATERIALS[material].k;
  return (
    environmentTemperatureC -
    (environmentTemperatureC - initialTemperatureC) * Math.exp(-k * timeMin)
  );
}

function formatTemperature(value: number): string {
  return `${value.toFixed(1)} ℃`;
}

/**
 * 任意非负时刻的单材料温度，单位 ℃。允许超过观察时长，以支持“充分长时间”反例。
 */
export function temperatureAt(
  material: HeatMaterial,
  initialTemperatureC: number,
  environmentTemperatureC: number,
  timeMin: number,
): number {
  assertMaterial(material, "material");
  assertRange(
    initialTemperatureC,
    "initialTemperatureC",
    HEAT_LIMITS.initialTemperatureC.min,
    HEAT_LIMITS.initialTemperatureC.max,
  );
  assertRange(
    environmentTemperatureC,
    "environmentTemperatureC",
    HEAT_LIMITS.environmentTemperatureC.min,
    HEAT_LIMITS.environmentTemperatureC.max,
  );
  if (environmentTemperatureC <= initialTemperatureC) {
    fail(
      rangeError(
        "environmentTemperatureC",
        `必须高于 initialTemperatureC（${initialTemperatureC} ℃）`,
        {
          expected: { greaterThan: initialTemperatureC },
          received: environmentTemperatureC,
          hint: "提高环境温度，或降低初温，使环境温度严格高于初温",
        },
      ),
    );
  }
  if (typeof timeMin !== "number" || !Number.isFinite(timeMin) || timeMin < 0) {
    fail(
      rangeError(
        "timeMin",
        "须为不小于 0 的有限数字",
        {
          expected: { type: "number", min: 0, inclusive: true },
          received: timeMin,
          hint: "把 timeMin 设为 0 或更大的分钟数",
        },
      ),
    );
  }
  return round(rawTemperature(
    material,
    initialTemperatureC,
    environmentTemperatureC,
    timeMin,
  ));
}

/** 任意有效观察时刻下，两种材料温度差的绝对值，单位 ℃。 */
export function temperatureDifferenceAt(
  params: HeatParams,
  materialA: HeatMaterial,
  materialB: HeatMaterial,
  timeMin = params.timeMin,
): number {
  validateHeatParams(params);
  assertMaterial(materialA, "materialA");
  assertMaterial(materialB, "materialB");
  assertRange(timeMin, "timeMin", 0, params.durationMin);
  const a = round(rawTemperature(
    materialA,
    params.initialTemperatureC,
    params.environmentTemperatureC,
    timeMin,
  ));
  const b = round(rawTemperature(
    materialB,
    params.initialTemperatureC,
    params.environmentTemperatureC,
    timeMin,
  ));
  return round(Math.abs(a - b));
}

/** 按给定容差判断当前时刻三块是否都已趋近环境温度。 */
export function isThermalEquilibrium(
  params: HeatParams,
  toleranceC = HEAT_DEFAULT_TOLERANCE_C,
): boolean {
  validateHeatParams(params);
  validateTolerance(toleranceC);
  return params.materials.every((material) => {
    const temperature = rawTemperature(
      material,
      params.initialTemperatureC,
      params.environmentTemperatureC,
      params.timeMin,
    );
    return (
      params.environmentTemperatureC - temperature <= toleranceC
    );
  });
}

/**
 * 集中参数模型 T(t) = Tenv − (Tenv − T0)·exp(−k·t)。
 * 输出三块当前温度、两两差值、61 点曲线、给定容差下的平衡判定与预测复盘结论。
 */
export function evaluateHeat(
  params: HeatParams,
  toleranceC = HEAT_DEFAULT_TOLERANCE_C,
): HeatResult {
  validateHeatParams(params);
  validateTolerance(toleranceC);

  const safeParams: HeatParams = {
    materials: [...params.materials],
    initialTemperatureC: params.initialTemperatureC,
    environmentTemperatureC: params.environmentTemperatureC,
    durationMin: params.durationMin,
    timeMin: params.timeMin,
  };

  const blocks = safeParams.materials.map((material): HeatBlockReading => {
    const spec = HEAT_MATERIALS[material];
    const temperatureC = round(rawTemperature(
      material,
      safeParams.initialTemperatureC,
      safeParams.environmentTemperatureC,
      safeParams.timeMin,
    ));
    return {
      material,
      label: spec.label,
      k: spec.k,
      temperatureC,
      temperatureRiseC: round(
        temperatureC - safeParams.initialTemperatureC,
      ),
      gapToEnvironmentC: round(
        Math.max(0, safeParams.environmentTemperatureC - temperatureC),
      ),
    };
  });

  const hottest = blocks.reduce((best, block) =>
    block.temperatureC > best.temperatureC ? block : best,
  );
  const coolest = blocks.reduce((best, block) =>
    block.temperatureC < best.temperatureC ? block : best,
  );
  const maxDifferenceC = round(
    hottest.temperatureC - coolest.temperatureC,
  );

  const differences: HeatPairDifference[] = [];
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i];
      const b = blocks[j];
      const aHotter = a.temperatureC >= b.temperatureC;
      const hotter = aHotter ? a : b;
      const cooler = aHotter ? b : a;
      differences.push({
        hotterMaterial: hotter.material,
        hotterLabel: hotter.label,
        coolerMaterial: cooler.material,
        coolerLabel: cooler.label,
        differenceC: round(hotter.temperatureC - cooler.temperatureC),
      });
    }
  }

  const maxGapC = round(
    Math.max(...blocks.map((block) => block.gapToEnvironmentC)),
  );
  const reached = maxGapC <= toleranceC;
  const slowest = blocks.reduce((best, block) =>
    block.k < best.k ? block : best,
  );
  const initialDelta =
    safeParams.environmentTemperatureC - safeParams.initialTemperatureC;
  const timeToEquilibriumMin = round(
    initialDelta <= toleranceC
      ? 0
      : Math.log(initialDelta / toleranceC) / slowest.k,
    4,
  );

  const fastest = blocks.reduce((best, block) =>
    block.k > best.k ? block : best,
  );
  const predictionReview: HeatPredictionReview = {
    fastestMaterial: fastest.material,
    fastestLabel: fastest.label,
    slowestMaterial: slowest.material,
    slowestLabel: slowest.label,
    finalTemperatureC: safeParams.environmentTemperatureC,
    finalRelation: "equal",
    conclusion: `${fastest.label}升温最快，${slowest.label}升温最慢；充分长时间后三块都趋于环境温度 ${formatTemperature(safeParams.environmentTemperatureC)}，最终温度相同。升温快慢由材料决定，最终温度由环境温度决定。`,
  };

  const series: HeatCurvePoint[] = Array.from(
    { length: SERIES_SAMPLES },
    (_, index) => {
      const timeMin = round(
        (safeParams.durationMin * index) / (SERIES_SAMPLES - 1),
        4,
      );
      return {
        timeMin,
        temperatures: safeParams.materials.map((material) => ({
          material,
          temperatureC: round(rawTemperature(
            material,
            safeParams.initialTemperatureC,
            safeParams.environmentTemperatureC,
            timeMin,
          )),
        })),
      };
    },
  );

  const summary = reached
    ? `t=${safeParams.timeMin} min：三块最大温差 ${maxDifferenceC.toFixed(2)} ℃，与环境温度最大相差 ${maxGapC.toFixed(2)} ℃（≤ ${toleranceC} ℃ 容差），已趋近热平衡。`
    : maxDifferenceC < 0.005
      ? `t=${safeParams.timeMin} min：三块同温（${formatTemperature(hottest.temperatureC)}），最大温差 0.00 ℃；三块都将趋近环境温度 ${formatTemperature(safeParams.environmentTemperatureC)}。`
      : `t=${safeParams.timeMin} min：${hottest.label}最高（${formatTemperature(hottest.temperatureC)}），${coolest.label}最低（${formatTemperature(coolest.temperatureC)}），相差 ${maxDifferenceC.toFixed(2)} ℃；三块都将趋近环境温度 ${formatTemperature(safeParams.environmentTemperatureC)}。`;

  return {
    params: safeParams,
    blocks,
    hottestMaterial: hottest.material,
    coolestMaterial: coolest.material,
    maxDifferenceC,
    differences,
    finalTemperatureC: safeParams.environmentTemperatureC,
    equilibrium: {
      toleranceC,
      maxGapC,
      reached,
      timeToEquilibriumMin,
    },
    series,
    predictionReview,
    summary,
  };
}
