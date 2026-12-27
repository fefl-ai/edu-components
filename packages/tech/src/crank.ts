export const CRANK_LIMITS = {
  crankRadiusM: { min: 0.06, max: 0.15, step: 0.01 },
  rodLengthM: { min: 0.24, max: 0.6, step: 0.02 },
  crankAngleDeg: { min: 0, max: 360, step: 1 },
  speedRpm: { min: 10, max: 120, step: 5 },
  tolerance: 1e-9,
} as const;

export interface CrankParams {
  crankRadiusM: number;
  rodLengthM: number;
  crankAngleDeg: number;
  speedRpm: number;
}

export type CrankPresetId =
  "right-angle" | "outer-dead-center" | "inner-dead-center" | "short-rod";

export interface CrankPreset {
  id: CrankPresetId;
  label: string;
  hint: string;
  params: CrankParams;
}

export const CRANK_PRESETS = [
  {
    id: "right-angle",
    label: "90° 检验",
    hint: "曲柄竖直时，滑块不在行程中点",
    params: {
      crankRadiusM: 0.1,
      rodLengthM: 0.3,
      crankAngleDeg: 90,
      speedRpm: 30,
    },
  },
  {
    id: "outer-dead-center",
    label: "外止点 0°",
    hint: "滑块距曲柄轴最远，瞬时速度为零",
    params: {
      crankRadiusM: 0.1,
      rodLengthM: 0.3,
      crankAngleDeg: 0,
      speedRpm: 30,
    },
  },
  {
    id: "inner-dead-center",
    label: "内止点 180°",
    hint: "滑块距曲柄轴最近，行程等于 2r",
    params: {
      crankRadiusM: 0.1,
      rodLengthM: 0.3,
      crankAngleDeg: 180,
      speedRpm: 30,
    },
  },
  {
    id: "short-rod",
    label: "短连杆 L=2r",
    hint: "连杆越短，90° 时离行程中点越远",
    params: {
      crankRadiusM: 0.12,
      rodLengthM: 0.24,
      crankAngleDeg: 90,
      speedRpm: 30,
    },
  },
] as const satisfies readonly CrankPreset[];

export const CRANK_DEFAULT_PARAMS: CrankParams = {
  ...CRANK_PRESETS[0].params,
};

export const CRANK_DEMO_STEP_DEG = 5;
export const CRANK_LAST_FRAME = 72;

export type CrankOffsetDirection = "left" | "at-midpoint" | "right";

export interface CrankResult {
  params: CrankParams;
  omegaRadS: number;
  cyclePeriodS: number;
  strokeM: number;
  crankAngleRad: number;
  crankPinXM: number;
  crankPinYM: number;
  crankPinSpeedMps: number;
  sliderXM: number;
  sliderVelocityMps: number;
  sliderAccelerationMps2: number;
  rodAngleRad: number;
  rodAngleDeg: number;
  sliderOffsetFromMidpointM: number;
  sliderOffsetFromMidpointCm: number;
  sliderOffsetPercentStroke: number;
  offsetDirection: CrankOffsetDirection;
  rightAngleSliderXM: number;
  rightAngleDeviationM: number;
  rightAngleDeviationCm: number;
  rightAngleDeviationPercentStroke: number;
  isRightAngle: boolean;
  isAtMidpoint: boolean;
  phaseLabel: string;
  summary: string;
}

function assertRange(
  value: number,
  label: string,
  range: { min: number; max: number },
) {
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    throw new RangeError(`${label}须在 ${range.min}–${range.max} 之间`);
  }
}

function assertCrankParams(params: CrankParams) {
  for (const key of Object.keys(params)) {
    if (!Object.hasOwn(CRANK_DEFAULT_PARAMS, key)) {
      throw new RangeError("曲柄参数包含未声明字段");
    }
  }
  assertRange(params.crankRadiusM, "曲柄半径", CRANK_LIMITS.crankRadiusM);
  assertRange(params.rodLengthM, "连杆长度", CRANK_LIMITS.rodLengthM);
  assertRange(params.crankAngleDeg, "曲柄转角", CRANK_LIMITS.crankAngleDeg);
  assertRange(params.speedRpm, "曲柄转速", CRANK_LIMITS.speedRpm);
  if (params.rodLengthM <= params.crankRadiusM) {
    throw new RangeError("连杆长度须大于曲柄半径");
  }
}

export function normalizeCrankAngleDeg(angleDeg: number) {
  return ((angleDeg % 360) + 360) % 360;
}

/**
 * 理想对心曲柄滑块机构。曲柄绕原点逆时针匀速转动，滑块限定在 x 轴
 * 正半轴移动，连杆长度 L 始终大于曲柄半径 r。
 *
 * x(θ) = r cosθ + √(L² − r² sin²θ)
 * v(θ) = −rω sinθ − r²ω sin2θ / (2√(L² − r² sin²θ))
 */
export function evaluateCrank(params: CrankParams): CrankResult {
  assertCrankParams(params);
  const { crankRadiusM: r, rodLengthM: l, crankAngleDeg, speedRpm } = params;
  const theta = (crankAngleDeg * Math.PI) / 180;
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  const sin2 = Math.sin(2 * theta);
  const cos2 = Math.cos(2 * theta);
  const omega = (2 * Math.PI * speedRpm) / 60;
  const rodProjection = Math.sqrt(l * l - r * r * sin * sin);
  const crankPinX = r * cos;
  const crankPinY = r * sin;
  const sliderX = crankPinX + rodProjection;
  const rodAngle = Math.atan2(-crankPinY, rodProjection);

  const velocity =
    -r * omega * sin - (r * r * omega * sin2) / (2 * rodProjection);
  const acceleration =
    omega *
    omega *
    (-r * cos -
      (r * r * cos2) / rodProjection -
      (r ** 4 * sin * sin * cos * cos) / rodProjection ** 3);

  const stroke = 2 * r;
  const midpointOffset = sliderX - l;
  const midpointOffsetCm = midpointOffset * 100;
  const offsetPercent = (Math.abs(midpointOffset) / stroke) * 100;
  const offsetDirection: CrankOffsetDirection =
    Math.abs(midpointOffset) <= CRANK_LIMITS.tolerance
      ? "at-midpoint"
      : midpointOffset > 0
        ? "right"
        : "left";
  const rightAngleSliderX = Math.sqrt(l * l - r * r);
  const rightAngleDeviation = rightAngleSliderX - l;
  const rightAnglePercent = (Math.abs(rightAngleDeviation) / stroke) * 100;
  const normalizedAngle = normalizeCrankAngleDeg(crankAngleDeg);
  const isRightAngle = Math.abs(cos) <= 1e-9 && Math.abs(sin) > 0.5;
  const isAtMidpoint = offsetDirection === "at-midpoint";

  let phaseLabel: string;
  if (Math.abs(sin) <= 1e-9) {
    phaseLabel = cos > 0 ? "外止点（距曲柄轴最远）" : "内止点（距曲柄轴最近）";
  } else if (isRightAngle) {
    phaseLabel = "曲柄竖直（反例检验）";
  } else if (velocity < 0) {
    phaseLabel = "滑块向左运动";
  } else {
    phaseLabel = "滑块向右运动";
  }

  const absCm = Math.abs(midpointOffsetCm).toFixed(2);
  const rightCm = Math.abs(rightAngleDeviation * 100).toFixed(2);
  let summary: string;
  if (isRightAngle) {
    summary = `反例：曲柄转到 ${normalizedAngle.toFixed(0)}° 时，滑块在行程中点左侧 ${absCm} cm，占行程 ${offsetPercent.toFixed(1)}%，不在中点。`;
  } else if (isAtMidpoint) {
    summary = `滑块此刻经过行程中点；曲柄在 90° 或 270° 时仍会偏左 ${rightCm} cm。`;
  } else {
    const side = midpointOffset > 0 ? "右侧" : "左侧";
    summary = `滑块在行程中点${side} ${absCm} cm，占行程 ${offsetPercent.toFixed(1)}%；曲柄转到 90° 时固定偏左 ${rightCm} cm。`;
  }

  return {
    params: { ...params },
    omegaRadS: omega,
    cyclePeriodS: 60 / speedRpm,
    strokeM: stroke,
    crankAngleRad: theta,
    crankPinXM: crankPinX,
    crankPinYM: crankPinY,
    crankPinSpeedMps: r * omega,
    sliderXM: sliderX,
    sliderVelocityMps: velocity,
    sliderAccelerationMps2: acceleration,
    rodAngleRad: rodAngle,
    rodAngleDeg: (rodAngle * 180) / Math.PI,
    sliderOffsetFromMidpointM: midpointOffset,
    sliderOffsetFromMidpointCm: midpointOffsetCm,
    sliderOffsetPercentStroke: offsetPercent,
    offsetDirection,
    rightAngleSliderXM: rightAngleSliderX,
    rightAngleDeviationM: rightAngleDeviation,
    rightAngleDeviationCm: rightAngleDeviation * 100,
    rightAngleDeviationPercentStroke: rightAnglePercent,
    isRightAngle,
    isAtMidpoint,
    phaseLabel,
    summary,
  };
}

export function crankParamsAtFrame(
  base: CrankParams,
  frame: number,
): CrankParams {
  if (!Number.isInteger(frame) || frame < 0 || frame > CRANK_LAST_FRAME) {
    throw new RangeError(`演示帧须为 0–${CRANK_LAST_FRAME} 的整数`);
  }
  return {
    ...base,
    crankAngleDeg: frame * CRANK_DEMO_STEP_DEG,
  };
}
