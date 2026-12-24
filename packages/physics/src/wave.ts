import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export interface WaveParams {
  amplitudeCm: number;
  wavelengthM: number;
  frequencyHz: number;
  timeS: number;
  phaseDifferenceDeg: number;
  superpose: boolean;
}
export interface WaveDisplacement {
  probeXM: number;
  a: number;
  b: number;
  sum: number;
}
export interface WaveResult {
  params: WaveParams;
  waveSpeedMps: number;
  periodS: number;
  angularWaveNumber: number;
  angularFrequency: number;
  resultantAmplitudeCm: number;
  summary: string;
}

export const WAVE_DEFAULT_PARAMS: WaveParams = {
  amplitudeCm: 4,
  wavelengthM: 4,
  frequencyHz: 1,
  timeS: 0,
  phaseDifferenceDeg: 0,
  superpose: false,
};
export const WAVE_LIMITS = {
  amplitudeCm: { min: 1, max: 10, step: 0.5 },
  wavelengthM: { min: 2, max: 10, step: 0.5 },
  frequencyHz: { min: 0.5, max: 2, step: 0.1 },
  timeS: { min: 0, max: 8, step: 0.05 },
  phaseDifferenceDeg: { min: 0, max: 360, step: 15 },
} as const;
export const WAVE_PROBE_X = 1;

export class WaveInputError extends RangeError {
  readonly eduError: EduError;
  constructor(error: EduError) {
    super(error.message);
    this.name = "WaveInputError";
    this.eduError = error;
  }
}

function fail(path: string, message: string, received: unknown, hint: string): never {
  throw new WaveInputError(rangeError(path, message, { received, hint }));
}

export function validateWaveParams(params: WaveParams): WaveParams {
  if (!params || typeof params !== "object") fail("params", "须为机械波参数对象", params, "传入振幅、波长、频率与时间");
  const allowed = [...Object.keys(WAVE_LIMITS), "superpose"];
  const unknown = Object.keys(params).find((key) => !allowed.includes(key));
  if (unknown) fail(unknown, "是未声明字段", (params as unknown as Record<string, unknown>)[unknown], `删除 ${unknown}`);
  for (const key of Object.keys(WAVE_LIMITS) as Array<keyof typeof WAVE_LIMITS>) {
    const value = params[key];
    const limit = WAVE_LIMITS[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < limit.min || value > limit.max) {
      fail(key, `须在 ${limit.min}–${limit.max} 之间`, value, `把 ${key} 调整到合法范围`);
    }
  }
  if (typeof params.superpose !== "boolean") fail("superpose", "须为布尔值", params.superpose, "选择单波或双波叠加");
  return { ...params };
}

function displacement(params: WaveParams, x: number, time: number): WaveDisplacement {
  const k = (2 * Math.PI) / params.wavelengthM;
  const omega = 2 * Math.PI * params.frequencyHz;
  const phase = k * x - omega * time;
  const a = params.amplitudeCm * Math.sin(phase);
  const b = params.superpose ? params.amplitudeCm * Math.sin(phase + (params.phaseDifferenceDeg * Math.PI) / 180) : 0;
  return { probeXM: WAVE_PROBE_X, a, b, sum: a + b };
}

export function waveDisplacement(input: WaveParams, x: number, time = input.timeS): WaveDisplacement {
  const params = validateWaveParams(input);
  if (!Number.isFinite(x) || !Number.isFinite(time)) fail("coordinate", "位置与时间须为有限数字", { x, time }, "使用有限的位置和时间求位移");
  return displacement(params, x, time);
}

export function evaluateWave(input: WaveParams): WaveResult {
  const params = validateWaveParams(input);
  const waveSpeedMps = params.wavelengthM * params.frequencyHz;
  const periodS = 1 / params.frequencyHz;
  const resultantAmplitudeCm = params.superpose
    ? Math.abs(2 * params.amplitudeCm * Math.cos((params.phaseDifferenceDeg * Math.PI) / 360))
    : params.amplitudeCm;
  const summary = params.superpose && Math.abs(params.phaseDifferenceDeg - 180) < 1e-8
    ? "两列波反相，观察点合位移始终为 0；两列波各自仍携带能量。"
    : `波速 v=fλ=${waveSpeedMps.toFixed(2)} m/s；观察点固定在 x=${WAVE_PROBE_X} m，只在平衡位置附近振动。`;
  return {
    params,
    waveSpeedMps,
    periodS,
    angularWaveNumber: (2 * Math.PI) / params.wavelengthM,
    angularFrequency: 2 * Math.PI * params.frequencyHz,
    resultantAmplitudeCm,
    summary,
  };
}

export function waveProfile(input: WaveParams, axis: "space" | "time", count = 121) {
  const params = validateWaveParams(input);
  const size = Math.max(2, Math.min(241, Math.round(count)));
  return Array.from({ length: size }, (_, index) => {
    const coordinate = (index / (size - 1)) * (axis === "space" ? 10 : 8);
    const point = axis === "space"
      ? displacement(params, coordinate, params.timeS)
      : displacement(params, WAVE_PROBE_X, coordinate);
    return { coordinate, ...point };
  });
}
