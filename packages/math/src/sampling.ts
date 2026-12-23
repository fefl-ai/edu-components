export type SamplingPolicy = "uniform" | "biased";

export interface SamplingOptions {
  populationMean: number;
  biasStrength: number;
  sampleSize: number;
  seed: number;
  policy: SamplingPolicy;
}

export interface SamplingStep {
  step: number;
  value: number;
  runningMean: number;
  deviation: number;
}

export interface SamplingResult {
  populationMean: number;
  policy: SamplingPolicy;
  sampleSize: number;
  finalMean: number;
  finalBias: number;
  earlyMean: number;
  earlySpread: number;
  domainMax: number;
  steps: SamplingStep[];
}

const DOMAIN_MIN_MAX = 110;
const DOMAIN_STEP = 10;

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextCenteredNoise(rng: () => number): number {
  // Sum of 2 uniforms minus 1 yields symmetric triangular distribution in [-1, 1] with mean 0
  return (rng() + rng() - 1) * 18;
}

/**
 * 模拟大数定律与抽样偏差：固定种子确保完全可复算与可逆回放。
 */
export function simulateSampling(opts: SamplingOptions): SamplingResult {
  const { populationMean, biasStrength, sampleSize, seed, policy } = opts;
  if (!Number.isFinite(populationMean) || populationMean < 0 || populationMean > 100) {
    throw new RangeError("总体均值须在 0–100 之间");
  }
  if (!Number.isFinite(biasStrength) || biasStrength < 0 || biasStrength > 30) {
    throw new RangeError("偏置强度须在 0–30 之间");
  }
  if (!Number.isInteger(sampleSize) || sampleSize < 10 || sampleSize > 200) {
    throw new RangeError("样本量须为 10–200 的整数");
  }
  if (!Number.isInteger(seed) || seed < 1 || seed > 999999) {
    throw new RangeError("随机种子须为 1–999999 的整数");
  }
  if (policy !== "uniform" && policy !== "biased") {
    throw new RangeError("抽样策略仅支持 uniform 或 biased");
  }

  const rng = createRng(seed);
  const steps: SamplingStep[] = [];
  let sum = 0;
  let maxSample = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < sampleSize; i++) {
    const noise = nextCenteredNoise(rng);
    const shift = policy === "biased" ? biasStrength : 0;
    const raw = populationMean + noise + shift;
    const value = Number(raw.toFixed(3));
    maxSample = Math.max(maxSample, value);
    sum += value;
    const runningMean = Number((sum / (i + 1)).toFixed(4));
    steps.push({
      step: i + 1,
      value,
      runningMean,
      deviation: Number((runningMean - populationMean).toFixed(4)),
    });
  }

  const earlySlice = steps.slice(0, Math.min(5, steps.length));
  const earlyMean = earlySlice[earlySlice.length - 1].runningMean;
  const earlyValues = earlySlice.map((s) => s.value);
  const earlySpread = Number(
    (Math.max(...earlyValues) - Math.min(...earlyValues)).toFixed(3),
  );
  const finalMean = steps[steps.length - 1].runningMean;
  // 显示域下限固定为 110，样本峰值向上取整到 10 的整数倍。
  const domainMax = Math.max(
    DOMAIN_MIN_MAX,
    Math.ceil(maxSample / DOMAIN_STEP) * DOMAIN_STEP,
  );

  return {
    populationMean,
    policy,
    sampleSize,
    finalMean,
    finalBias: Number((finalMean - populationMean).toFixed(4)),
    earlyMean,
    earlySpread,
    domainMax,
    steps,
  };
}
