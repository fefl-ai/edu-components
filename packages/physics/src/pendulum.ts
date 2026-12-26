export const PENDULUM_LIMITS = {
  lengthM: { min: 0.4, max: 2, step: 0.05 },
  massKg: { min: 0.1, max: 2, step: 0.1 },
  amplitudeDeg: { min: 3, max: 45, step: 1 },
  gravityMps2: { min: 1.6, max: 12, step: 0.1 },
  timeS: { min: 0, max: 6, step: 0.01 },
  tolerance: 1e-8,
} as const;

export interface PendulumParams {
  lengthM: number;
  massKg: number;
  amplitudeDeg: number;
  gravityMps2: number;
  timeS: number;
}

export type PendulumPresetId = "small-angle" | "large-angle" | "moon";

export interface PendulumPreset {
  id: PendulumPresetId;
  label: string;
  hint: string;
  params: PendulumParams;
}

export const PENDULUM_PRESETS = [
  {
    id: "small-angle",
    label: "小角度 5°",
    hint: "近似式与非线性周期相差约 0.05%",
    params: {
      lengthM: 1,
      massKg: 0.5,
      amplitudeDeg: 5,
      gravityMps2: 9.8,
      timeS: 0,
    },
  },
  {
    id: "large-angle",
    label: "大振幅 45°",
    hint: "周期比小角度近似长约 4.0%",
    params: {
      lengthM: 1,
      massKg: 0.5,
      amplitudeDeg: 45,
      gravityMps2: 9.8,
      timeS: 0,
    },
  },
  {
    id: "moon",
    label: "月球重力",
    hint: "g = 1.6 m/s²，同一摆长周期更长",
    params: {
      lengthM: 1,
      massKg: 0.5,
      amplitudeDeg: 15,
      gravityMps2: 1.6,
      timeS: 0,
    },
  },
] as const satisfies readonly PendulumPreset[];

export interface PendulumResult {
  params: PendulumParams;
  periodS: number;
  smallAnglePeriodS: number;
  periodRatio: number;
  periodIncreasePercent: number;
  displacementRad: number;
  displacementDeg: number;
  smallAngleDisplacementDeg: number;
  angularVelocityRadS: number;
  speedMps: number;
  heightM: number;
  bobXM: number;
  bobYM: number;
  kineticEnergyJ: number;
  potentialEnergyJ: number;
  totalEnergyJ: number;
  phaseLabel: string;
}

interface Waveform {
  amplitudeRad: number;
  k: number;
  tauPeriod: number;
  theta: Float64Array;
  omega: Float64Array;
}

const waveforms = new Map<string, Waveform>();
const WAVE_CACHE_LIMIT = 32;
const WAVE_SAMPLES = 2880;
const WAVE_SUBSTEPS = 2;

function assertRange(
  value: number,
  label: string,
  range: { min: number; max: number },
) {
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    throw new RangeError(`${label}须在 ${range.min}–${range.max} 之间`);
  }
}

/** 完全椭圆积分 K(k)，以算术—几何平均法求解。 */
function completeEllipticK(k: number) {
  if (Math.abs(k) >= 1) throw new RangeError("椭圆积分模数须小于 1");
  let a = 1;
  let b = Math.sqrt(1 - k * k);
  for (let i = 0; i < 24 && Math.abs(a - b) > 1e-15; i++) {
    const nextA = (a + b) / 2;
    const nextB = Math.sqrt(a * b);
    a = nextA;
    b = nextB;
  }
  return Math.PI / (2 * a);
}

function advance(theta: number, omega: number, h: number) {
  const a1 = -Math.sin(theta);
  const k1Theta = omega;
  const k1Omega = a1;

  const a2 = -Math.sin(theta + 0.5 * h * k1Theta);
  const k2Theta = omega + 0.5 * h * k1Omega;
  const k2Omega = a2;

  const a3 = -Math.sin(theta + 0.5 * h * k2Theta);
  const k3Theta = omega + 0.5 * h * k2Omega;
  const k3Omega = a3;

  const a4 = -Math.sin(theta + h * k3Theta);
  const k4Theta = omega + h * k3Omega;
  const k4Omega = a4;

  return {
    theta: theta + (h / 6) * (k1Theta + 2 * k2Theta + 2 * k3Theta + k4Theta),
    omega: omega + (h / 6) * (k1Omega + 2 * k2Omega + 2 * k3Omega + k4Omega),
  };
}

/**
 * 在无量纲时间 τ=t√(g/L) 内积分一个完整周期。
 * θ'' = -sinθ；同一振幅的所有摆长和重力共用一条轨迹。
 */
function waveformFor(amplitudeDeg: number): Waveform {
  const key = String(amplitudeDeg);
  const cached = waveforms.get(key);
  if (cached) return cached;
  const amplitudeRad = (amplitudeDeg * Math.PI) / 180;
  const k = Math.sin(amplitudeRad / 2);
  const tauPeriod = 4 * completeEllipticK(k);
  const theta = new Float64Array(WAVE_SAMPLES);
  const omega = new Float64Array(WAVE_SAMPLES);
  const h = tauPeriod / (WAVE_SAMPLES * WAVE_SUBSTEPS);
  let angle = amplitudeRad;
  let velocity = 0;
  for (let i = 0; i < WAVE_SAMPLES; i++) {
    theta[i] = angle;
    omega[i] = velocity;
    for (let n = 0; n < WAVE_SUBSTEPS; n++) {
      ({ theta: angle, omega: velocity } = advance(angle, velocity, h));
    }
  }
  const result = { amplitudeRad, k, tauPeriod, theta, omega };
  if (waveforms.size >= WAVE_CACHE_LIMIT) {
    const oldest = waveforms.keys().next().value;
    if (oldest !== undefined) waveforms.delete(oldest);
  }
  waveforms.set(key, result);
  return result;
}

/**
 * 理想单摆（质点、无阻尼、从振幅处静止释放）。
 * 精确非线性周期为 4√(L/g)K(sin θ₀/2)，与
 * T₀=2π√(L/g) 及简谐位移 θ≈θ₀cos(ω₀t) 比较。
 */
export function evaluatePendulum(params: PendulumParams): PendulumResult {
  assertRange(params.lengthM, "摆长", PENDULUM_LIMITS.lengthM);
  assertRange(params.massKg, "摆球质量", PENDULUM_LIMITS.massKg);
  assertRange(params.amplitudeDeg, "初始振幅", PENDULUM_LIMITS.amplitudeDeg);
  assertRange(params.gravityMps2, "重力加速度", PENDULUM_LIMITS.gravityMps2);
  assertRange(params.timeS, "时间", PENDULUM_LIMITS.timeS);

  const { lengthM, gravityMps2, amplitudeDeg, massKg, timeS } = params;
  const omega0 = Math.sqrt(gravityMps2 / lengthM);
  const smallAnglePeriodS = (2 * Math.PI) / omega0;
  const wave = waveformFor(amplitudeDeg);
  const periodS = wave.tauPeriod / omega0;
  const tau =
    (((timeS * omega0) % wave.tauPeriod) + wave.tauPeriod) % wave.tauPeriod;
  const position = (tau / wave.tauPeriod) * WAVE_SAMPLES;
  const i = Math.floor(position) % WAVE_SAMPLES;
  const next = (i + 1) % WAVE_SAMPLES;
  const mix = position - Math.floor(position);
  const theta = wave.theta[i] * (1 - mix) + wave.theta[next] * mix;
  const omegaDim = wave.omega[i] * (1 - mix) + wave.omega[next] * mix;
  const angularVelocity = omegaDim * omega0;
  const amplitudeRad = (amplitudeDeg * Math.PI) / 180;
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  const speed = lengthM * Math.abs(angularVelocity);
  const height = lengthM * (1 - cos);
  const totalEnergy =
    massKg * gravityMps2 * lengthM * (1 - Math.cos(amplitudeRad));
  const potentialEnergy = massKg * gravityMps2 * height;
  const kineticEnergy = 0.5 * massKg * speed * speed;
  const periodRatio = periodS / smallAnglePeriodS;

  let phaseLabel: string;
  if (Math.abs(theta) >= amplitudeRad * 0.995) {
    phaseLabel = theta > 0 ? "正振幅折返点" : "负振幅折返点";
  } else if (Math.abs(theta) <= (0.5 * Math.PI) / 180) {
    phaseLabel = "通过平衡位置";
  } else {
    phaseLabel = angularVelocity > 0 ? "向正方向摆动" : "向负方向摆动";
  }

  return {
    params: { ...params },
    periodS,
    smallAnglePeriodS,
    periodRatio,
    periodIncreasePercent: (periodRatio - 1) * 100,
    displacementRad: theta,
    displacementDeg: (theta * 180) / Math.PI,
    smallAngleDisplacementDeg: amplitudeDeg * Math.cos(omega0 * timeS),
    angularVelocityRadS: angularVelocity,
    speedMps: speed,
    heightM: height,
    bobXM: lengthM * sin,
    bobYM: -lengthM * cos,
    kineticEnergyJ: kineticEnergy,
    potentialEnergyJ: potentialEnergy,
    totalEnergyJ: totalEnergy,
    phaseLabel,
  };
}
