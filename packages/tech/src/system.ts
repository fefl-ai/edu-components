export interface TechSystemParams {
  supplyGain: number;
  valveHealth: number;
  redundantPump: boolean;
  envLoad: number;
}

export const TECH_SYSTEM_DEFAULT_PARAMS: TechSystemParams = {
  supplyGain: 80,
  valveHealth: 100,
  redundantPump: false,
  envLoad: 20,
};

export type TechSystemStatus = "optimal" | "degraded" | "overloaded" | "failed";

export interface TechSystemResult {
  params: TechSystemParams;
  effectiveOutput: number;
  demand: number;
  overallScore: number;
  overloaded: boolean;
  seriesFailed: boolean;
  status: TechSystemStatus;
  statusTag: string;
  summary: string;
}

export function evaluateTechSystem(
  params: TechSystemParams,
): TechSystemResult {
  if (
    !Number.isFinite(params.supplyGain) ||
    params.supplyGain < 20 ||
    params.supplyGain > 120
  ) {
    throw new RangeError("supplyGain 须在 20–120% 之间");
  }
  if (
    !Number.isFinite(params.valveHealth) ||
    params.valveHealth < 0 ||
    params.valveHealth > 100
  ) {
    throw new RangeError("valveHealth 须在 0–100% 之间");
  }
  if (
    !Number.isFinite(params.envLoad) ||
    params.envLoad < 0 ||
    params.envLoad > 60
  ) {
    throw new RangeError("envLoad 须在 0–60% 之间");
  }

  const demand = 40 + params.envLoad;
  const seriesFailed = params.valveHealth === 0;
  const overloaded = !seriesFailed && params.supplyGain > 100;

  if (seriesFailed) {
    return {
      params,
      effectiveOutput: 0,
      demand,
      overallScore: 0,
      overloaded: false,
      seriesFailed: true,
      status: "failed",
      statusTag: "整体性失效 · 串联断路",
      summary:
        "调节阀是串联核心子系统，其健康度降为 0% 时整套系统输出归零，体现系统的整体性与相关性。",
    };
  }

  const pumpFactor = params.redundantPump
    ? Math.max(0.85, params.valveHealth / 100)
    : params.valveHealth / 100;
  const effectiveOutput = Number(
    Math.min(115, params.supplyGain * pumpFactor).toFixed(1),
  );

  if (overloaded) {
    const penalty = (params.supplyGain - 100) * 1.4;
    const overallScore = Number(Math.max(15, 72 - penalty).toFixed(1));
    return {
      params,
      effectiveOutput,
      demand,
      overallScore,
      overloaded: true,
      seriesFailed: false,
      status: "overloaded",
      statusTag: "局部过载反例 · 整体下降",
      summary: `前端输出盲目提高到 ${params.supplyGain}% 超过管网承受上限（100%），引发下游过载告警，系统整体评分反而降至 ${overallScore} 分。`,
    };
  }

  const gap = Math.abs(effectiveOutput - demand);
  const overallScore = Number(
    Math.max(0, Math.min(100, 100 - gap * 1.1)).toFixed(1),
  );
  const degraded = effectiveOutput < demand - 10;

  return {
    params,
    effectiveOutput,
    demand,
    overallScore,
    overloaded: false,
    seriesFailed: false,
    status: degraded ? "degraded" : "optimal",
    statusTag: degraded ? "环境适应不足 · 降级运行" : "系统协调 · 整体最优",
    summary: degraded
      ? `环境负载升至 ${params.envLoad}%（需求 ${demand}%），当前有效输出 ${effectiveOutput}%，${params.redundantPump ? "冗余泵已缓解部分衰减" : "可开启冗余备用泵提升环境适应性"}。`
      : `各子系统匹配良好，有效输出 ${effectiveOutput}% 满足环境需求 ${demand}%，整体评分 ${overallScore} 分。`,
  };
}
