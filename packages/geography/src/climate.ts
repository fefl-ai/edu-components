export const CLIMATE_PRESETS = [
  "tropical-rainforest",
  "mediterranean-north",
  "mediterranean-south",
  "temperate-monsoon",
  "temperate-maritime",
  "tropical-desert",
] as const;
export type ClimatePresetId = (typeof CLIMATE_PRESETS)[number];

export interface ClimateParams {
  preset: ClimatePresetId;
  tempOffsetC: number;
  rainScale: number;
}

export const CLIMATE_DEFAULT_PARAMS: ClimateParams = {
  preset: "mediterranean-north",
  tempOffsetC: 0,
  rainScale: 1.0,
};

interface ClimateTemplate {
  label: string;
  temps: readonly number[];
  rains: readonly number[];
}

const TEMPLATES: Record<ClimatePresetId, ClimateTemplate> = {
  "tropical-rainforest": {
    label: "热带雨林气候",
    temps: [26, 26, 27, 27, 27, 27, 26, 26, 26, 26, 26, 26],
    rains: [240, 210, 230, 220, 210, 170, 160, 175, 180, 210, 250, 260],
  },
  "mediterranean-north": {
    label: "地中海气候（北半球）",
    temps: [9, 10, 12, 15, 19, 23, 26, 26, 23, 18, 13, 10],
    rains: [85, 72, 60, 42, 22, 8, 3, 5, 24, 65, 92, 96],
  },
  "mediterranean-south": {
    label: "地中海气候（南半球）",
    temps: [24, 24, 22, 18, 15, 12, 11, 12, 14, 17, 20, 23],
    rains: [8, 10, 22, 55, 88, 110, 105, 86, 54, 34, 18, 10],
  },
  "temperate-monsoon": {
    label: "温带季风气候",
    temps: [-4, -1, 6, 14, 20, 25, 27, 26, 20, 13, 4, -2],
    rains: [5, 7, 12, 24, 42, 78, 185, 160, 56, 25, 12, 5],
  },
  "temperate-maritime": {
    label: "温带海洋性气候",
    temps: [5, 5, 7, 9, 12, 15, 17, 17, 15, 11, 8, 6],
    rains: [68, 52, 56, 48, 52, 55, 58, 62, 60, 74, 76, 72],
  },
  "tropical-desert": {
    label: "热带沙漠气候",
    temps: [14, 16, 20, 25, 29, 32, 33, 33, 30, 26, 20, 15],
    rains: [4, 4, 3, 2, 1, 0, 0, 0, 1, 2, 3, 4],
  },
};

export interface ClimateResult {
  params: ClimateParams;
  label: string;
  tempsC: number[];
  rainsMm: number[];
  hemisphere: "north" | "south";
  hemisphereLabel: string;
  coldestTempC: number;
  warmestTempC: number;
  annualRainMm: number;
  zoneLabel: string;
  rainPatternLabel: string;
  summary: string;
}

export function evaluateClimate(params: ClimateParams): ClimateResult {
  if (!CLIMATE_PRESETS.includes(params.preset)) {
    throw new RangeError("preset 无效");
  }
  if (!Number.isFinite(params.tempOffsetC) || params.tempOffsetC < -5 || params.tempOffsetC > 5) {
    throw new RangeError("tempOffsetC 须在 -5–5 ℃ 之间");
  }
  if (!Number.isFinite(params.rainScale) || params.rainScale < 0.5 || params.rainScale > 1.5) {
    throw new RangeError("rainScale 须在 0.5–1.5 之间");
  }

  const tpl = TEMPLATES[params.preset];
  const tempsC = tpl.temps.map((t) => Number((t + params.tempOffsetC).toFixed(1)));
  const rainsMm = tpl.rains.map((r) => Math.round(r * params.rainScale));

  const janTemp = tempsC[0];
  const julTemp = tempsC[6];
  const hemisphere: "north" | "south" = julTemp >= janTemp ? "north" : "south";
  const hemisphereLabel = hemisphere === "north" ? "北半球" : "南半球";

  const coldestTempC = Math.min(...tempsC);
  const warmestTempC = Math.max(...tempsC);
  const annualRainMm = rainsMm.reduce((s, v) => s + v, 0);

  const zoneLabel =
    coldestTempC >= 15
      ? "热带（最冷月 ≥ 15 ℃）"
      : coldestTempC >= 0
        ? "亚热带/温带海洋性（最冷月 0–15 ℃）"
        : "温带（最冷月 < 0 ℃）";

  const summerRain =
    hemisphere === "north"
      ? rainsMm[5] + rainsMm[6] + rainsMm[7]
      : rainsMm[11] + rainsMm[0] + rainsMm[1];
  const winterRain =
    hemisphere === "north"
      ? rainsMm[11] + rainsMm[0] + rainsMm[1]
      : rainsMm[5] + rainsMm[6] + rainsMm[7];

  const rainPatternLabel =
    annualRainMm < 200
      ? "少雨型（年降水量 < 200 mm）"
      : Math.max(...rainsMm) - Math.min(...rainsMm) < 60 && Math.min(...rainsMm) >= 40
        ? "年雨型（各月较均匀）"
        : winterRain > summerRain * 1.6
          ? "冬雨型（雨热不同期）"
          : "夏雨型（雨热同期）";

  return {
    params,
    label: tpl.label,
    tempsC,
    rainsMm,
    hemisphere,
    hemisphereLabel,
    coldestTempC,
    warmestTempC,
    annualRainMm,
    zoneLabel,
    rainPatternLabel,
    summary: `${tpl.label}：7 月 ${julTemp}℃、1 月 ${janTemp}℃ 判为${hemisphereLabel}；最冷月 ${coldestTempC}℃ 属${zoneLabel}；年降水 ${annualRainMm} mm 呈${rainPatternLabel}。`,
  };
}
