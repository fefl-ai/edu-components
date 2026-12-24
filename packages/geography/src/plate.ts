export const PLATE_BOUNDARIES = ["convergent", "divergent", "interior"] as const;
export type PlateBoundaryType = (typeof PLATE_BOUNDARIES)[number];

export interface PlateParams {
  boundaryType: PlateBoundaryType;
  rateCmPerYear: number;
  millionYears: number;
}

export const PLATE_DEFAULT_PARAMS: PlateParams = {
  boundaryType: "convergent",
  rateCmPerYear: 5,
  millionYears: 20,
};

export interface PlateResult {
  params: PlateParams;
  displacementKm: number;
  landformLabel: string;
  seismicRiskLabel: string;
  exampleName: string;
  summary: string;
}

export function evaluatePlate(params: PlateParams): PlateResult {
  if (!PLATE_BOUNDARIES.includes(params.boundaryType)) {
    throw new RangeError("boundaryType 须为 convergent、divergent 或 interior");
  }
  if (
    !Number.isFinite(params.rateCmPerYear) ||
    params.rateCmPerYear < 1 ||
    params.rateCmPerYear > 12
  ) {
    throw new RangeError("rateCmPerYear 须在 1–12 cm/年 之间");
  }
  if (
    !Number.isFinite(params.millionYears) ||
    params.millionYears < 1 ||
    params.millionYears > 50
  ) {
    throw new RangeError("millionYears 须在 1–50 百万年 之间");
  }

  // 1 cm/year * 1,000,000 years = 10 km
  const displacementKm = Number(
    (
      (params.boundaryType === "interior" ? 0 : params.rateCmPerYear) *
      params.millionYears *
      10
    ).toFixed(0),
  );

  if (params.boundaryType === "convergent") {
    return {
      params,
      displacementKm,
      landformLabel: "挤压隆起 · 褶皱山脉与海沟",
      seismicRiskLabel: "高（板块交界消亡带）",
      exampleName: "喜马拉雅山脉 / 马里亚纳海沟",
      summary: `板块以 ${params.rateCmPerYear} cm/年 相对挤压 ${params.millionYears} 百万年，累计缩短约 ${displacementKm} km，地壳剧烈隆起形成山脉且多火山地震。`,
    };
  }

  if (params.boundaryType === "divergent") {
    return {
      params,
      displacementKm,
      landformLabel: "张裂拉伸 · 裂谷与新海洋",
      seismicRiskLabel: "高（板块交界生长带）",
      exampleName: "东非大裂谷 / 红海",
      summary: `板块以 ${params.rateCmPerYear} cm/年 相互张裂 ${params.millionYears} 百万年，累计拉张约 ${displacementKm} km，形成裂谷与不断扩张的新海洋。`,
    };
  }

  return {
    params,
    displacementKm: 0,
    landformLabel: "稳定陆块 · 内部地壳平缓",
    seismicRiskLabel: "低（远离板块交界带）",
    exampleName: "亚欧板块内部腹地",
    summary:
      "位于板块内部，远离挤压与张裂边界，地壳运动相对微弱、火山与强震活动显著少于交界带。",
  };
}
