import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export interface ForcesParams {
  massKg: number;
  angleDeg: number;
  staticFriction: number;
  kineticFriction: number;
}
export interface ForcesResult {
  params: ForcesParams;
  weightN: number;
  normalN: number;
  downslopeN: number;
  frictionN: number;
  maxStaticFrictionN: number;
  accelerationMps2: number;
  criticalAngleDeg: number;
  regime: "static" | "sliding";
  summary: string;
}

export const FORCES_DEFAULT_PARAMS: ForcesParams = {
  massKg: 4,
  angleDeg: 20,
  staticFriction: 0.5,
  kineticFriction: 0.3,
};
export const FORCES_LIMITS = {
  massKg: { min: 1, max: 20, step: 0.5 },
  angleDeg: { min: 0, max: 45, step: 0.5 },
  staticFriction: { min: 0, max: 1, step: 0.05 },
  kineticFriction: { min: 0, max: 1, step: 0.05 },
} as const;

export class ForcesInputError extends RangeError {
  readonly eduError: EduError;
  constructor(error: EduError) {
    super(error.message);
    this.name = "ForcesInputError";
    this.eduError = error;
  }
}

function fail(path: string, message: string, received: unknown, hint: string): never {
  throw new ForcesInputError(rangeError(path, message, { received, hint }));
}

export function validateForcesParams(params: ForcesParams): ForcesParams {
  if (!params || typeof params !== "object") fail("params", "须为斜面参数对象", params, "传入质量、倾角与两个摩擦系数");
  const unknown = Object.keys(params).find((key) => !Object.hasOwn(FORCES_LIMITS, key));
  if (unknown) fail(unknown, "是未声明字段", (params as unknown as Record<string, unknown>)[unknown], `删除 ${unknown}`);
  for (const key of Object.keys(FORCES_LIMITS) as Array<keyof ForcesParams>) {
    const value = params[key];
    const limit = FORCES_LIMITS[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < limit.min || value > limit.max) {
      fail(key, `须在 ${limit.min}–${limit.max} 之间`, value, `把 ${key} 调整到合法范围`);
    }
  }
  if (params.kineticFriction > params.staticFriction) {
    fail("kineticFriction", "不能大于静摩擦系数", params.kineticFriction, "令 μk ≤ μs，再比较临界滑动");
  }
  return { ...params };
}

export function evaluateForces(input: ForcesParams): ForcesResult {
  const params = validateForcesParams(input);
  const angle = (params.angleDeg * Math.PI) / 180;
  const weightN = params.massKg * 9.8;
  const normalN = weightN * Math.cos(angle);
  const downslopeN = weightN * Math.sin(angle);
  const maxStaticFrictionN = params.staticFriction * normalN;
  const regime = downslopeN <= maxStaticFrictionN + 1e-7 ? "static" : "sliding";
  const rawFriction = regime === "static" ? downslopeN : params.kineticFriction * normalN;
  const frictionN = Math.abs(rawFriction) < 1e-10 ? 0 : rawFriction;
  const accelerationMps2 = regime === "static" ? 0 : Math.max(0, (downslopeN - frictionN) / params.massKg);
  const criticalAngleDeg = (Math.atan(params.staticFriction) * 180) / Math.PI;
  const summary = regime === "static"
    ? `静摩擦按需取 ${frictionN.toFixed(2)} N，与下滑分量平衡；并非总等于 μ_sN。`
    : `超过约 ${criticalAngleDeg.toFixed(1)}° 的临界角，改用 μ_kN=${frictionN.toFixed(2)} N，沿斜面向下加速。`;
  return { params, weightN, normalN, downslopeN, frictionN, maxStaticFrictionN, accelerationMps2, criticalAngleDeg, regime, summary };
}
