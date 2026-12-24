export const TECH_CONTROL_MODES = [
  "open",
  "closed-negative",
  "closed-positive",
] as const;
export type TechControlMode = (typeof TECH_CONTROL_MODES)[number];

export interface TechControlParams {
  controlMode: TechControlMode;
  target: number;
  disturbance: number;
  gain: number;
}

export const TECH_CONTROL_DEFAULT_PARAMS: TechControlParams = {
  controlMode: "closed-negative",
  target: 60,
  disturbance: 20,
  gain: 1.0,
};

export interface TechControlPoint {
  step: number;
  value: number;
  error: number;
}

export interface TechControlResult {
  params: TechControlParams;
  series: TechControlPoint[];
  steadyValue: number;
  steadyError: number;
  oscillating: boolean;
  diverging: boolean;
  statusTag: string;
  summary: string;
}

export function evaluateTechControl(
  params: TechControlParams,
): TechControlResult {
  if (!TECH_CONTROL_MODES.includes(params.controlMode)) {
    throw new RangeError("controlMode 须为 open、closed-negative 或 closed-positive");
  }
  if (!Number.isFinite(params.target) || params.target < 20 || params.target > 100) {
    throw new RangeError("target 须在 20–100 之间");
  }
  if (
    !Number.isFinite(params.disturbance) ||
    params.disturbance < -40 ||
    params.disturbance > 40
  ) {
    throw new RangeError("disturbance 须在 -40–40 之间");
  }
  if (!Number.isFinite(params.gain) || params.gain < 0.2 || params.gain > 2.2) {
    throw new RangeError("gain 须在 0.2–2.2 之间");
  }

  const steps = 12;
  const series: TechControlPoint[] = [];
  let value = params.target * 0.5;

  for (let step = 0; step < steps; step++) {
    if (params.controlMode === "open") {
      value =
        step < 3
          ? params.target * (0.5 + ((step + 1) / 3) * 0.5)
          : params.target + params.disturbance;
    } else if (params.controlMode === "closed-negative") {
      const err = params.target - value;
      const dist = step >= 3 ? params.disturbance * 0.18 : 0;
      value = value + params.gain * 0.72 * err + dist;
    } else {
      const err = value - params.target;
      const dist = step >= 1 ? (params.disturbance || 6) * 0.25 : 0;
      value = value + params.gain * 0.45 * err + dist;
    }
    value = Math.max(-50, Math.min(220, Number(value.toFixed(2))));
    series.push({
      step,
      value,
      error: Number(Math.abs(params.target - value).toFixed(2)),
    });
  }

  const last = series[series.length - 1];
  const prev = series[series.length - 2];
  const diverging = params.controlMode === "closed-positive";
  const oscillating =
    params.controlMode === "closed-negative" &&
    params.gain >= 1.75 &&
    Math.abs(last.value - prev.value) > 2;

  const statusTag = diverging
    ? "正反馈发散反例"
    : params.controlMode === "open"
      ? params.disturbance === 0
        ? "开环无干扰达标"
        : "开环无法抗干扰"
      : oscillating
        ? "增益过高振荡"
        : "闭环负反馈稳定";

  const summary = diverging
    ? `正反馈把偏差继续放大，输出失控发散至 ${last.value}（目标 ${params.target}），不能用于稳态控制。`
    : params.controlMode === "open"
      ? `开环控制没有检测反馈环节，遇到 ${params.disturbance} 干扰后稳态偏差达 ${last.error}，无法自行修正。`
      : oscillating
        ? `负反馈方向正确，但增益（${params.gain}）过高导致输出在目标 ${params.target} 附近来回振荡。`
        : `闭环负反馈持续比较输出与目标 ${params.target}，在 ${params.disturbance} 干扰下仍将稳态偏差收敛至 ${last.error}。`;

  return {
    params,
    series,
    steadyValue: last.value,
    steadyError: last.error,
    oscillating,
    diverging,
    statusTag,
    summary,
  };
}
