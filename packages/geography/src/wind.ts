export const WIND_SEASONS = ["summer", "winter"] as const;
export type WindSeason = (typeof WIND_SEASONS)[number];

export const WIND_HEMISPHERES = ["north", "south"] as const;
export type WindHemisphere = (typeof WIND_HEMISPHERES)[number];

export interface WindParams {
  season: WindSeason;
  hemisphere: WindHemisphere;
  mountainHeightM: number;
}

export const WIND_DEFAULT_PARAMS: WindParams = {
  season: "summer",
  hemisphere: "north",
  mountainHeightM: 1800,
};

export interface WindResult {
  params: WindParams;
  landPressureHpa: number;
  seaPressureHpa: number;
  flowDirectionLabel: string;
  coriolisLabel: string;
  windwardRainMm: number;
  leewardRainMm: number;
  summary: string;
}

export function evaluateWind(params: WindParams): WindResult {
  if (!WIND_SEASONS.includes(params.season)) {
    throw new RangeError("season 须为 summer 或 winter");
  }
  if (!WIND_HEMISPHERES.includes(params.hemisphere)) {
    throw new RangeError("hemisphere 须为 north 或 south");
  }
  if (
    !Number.isFinite(params.mountainHeightM) ||
    params.mountainHeightM < 0 ||
    params.mountainHeightM > 3000
  ) {
    throw new RangeError("mountainHeightM 须在 0–3000 m 之间");
  }

  const isSummer = params.season === "summer";
  const landPressureHpa = isSummer ? 1002 : 1028;
  const seaPressureHpa = isSummer ? 1020 : 1008;
  const flowDirectionLabel = isSummer
    ? "海洋高压 → 陆地低压（湿润）"
    : "陆地高压 → 海洋低压（干燥）";
  const coriolisLabel =
    params.hemisphere === "north" ? "向右偏转" : "向左偏转";

  const baseRain = isSummer ? 180 : 35;
  const liftBonus = Math.round((params.mountainHeightM / 3000) * (isSummer ? 220 : 40));
  const windwardRainMm = baseRain + liftBonus;
  const leewardRainMm = Math.max(
    15,
    Math.round(baseRain * (1 - (params.mountainHeightM / 3000) * 0.65)),
  );

  return {
    params,
    landPressureHpa,
    seaPressureHpa,
    flowDirectionLabel,
    coriolisLabel,
    windwardRainMm,
    leewardRainMm,
    summary: `${params.hemisphere === "north" ? "北半球" : "南半球"}${isSummer ? "夏季" : "冬季"}：风由高压吹向低压（${flowDirectionLabel}）并${coriolisLabel}；遇到 ${params.mountainHeightM} m 山脉时迎风坡降水 ${windwardRainMm} mm，背风坡雨影区仅 ${leewardRainMm} mm。`,
  };
}
