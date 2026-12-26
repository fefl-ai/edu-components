import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export interface SeasonsParams {
  dayOfYear: number;
  latitudeDeg: number;
  hour: number;
  tiltMode: "earth" | "upright";
}
export interface SeasonsResult {
  params: SeasonsParams;
  declinationDeg: number;
  solarAltitudeDeg: number;
  hourAngleDeg: number;
  daylightHours: number;
  sunriseHour: number | null;
  sunsetHour: number | null;
  polarDay: boolean;
  polarNight: boolean;
  directLatitudeLabel: string;
  seasonLabel: string;
  summary: string;
}

export const SEASONS_DEFAULT_PARAMS: SeasonsParams = {
  dayOfYear: 172,
  latitudeDeg: 40,
  hour: 12,
  tiltMode: "earth",
};

export class SeasonsInputError extends RangeError {
  readonly eduError: EduError;
  constructor(error: EduError) {
    super(error.message);
    this.name = "SeasonsInputError";
    this.eduError = error;
  }
}

function fail(path: string, message: string, received: unknown, hint: string): never {
  throw new SeasonsInputError(rangeError(path, message, { received, hint }));
}

export function validateSeasonsParams(params: SeasonsParams): SeasonsParams {
  if (!params || typeof params !== "object") fail("params", "须为昼夜季节参数对象", params, "传入日期、纬度、小时与地轴模式");
  const allowed = ["dayOfYear", "latitudeDeg", "hour", "tiltMode"];
  const unknown = Object.keys(params).find((key) => !allowed.includes(key));
  if (unknown) fail(unknown, "是未声明字段", (params as unknown as Record<string, unknown>)[unknown], `删除 ${unknown}`);
  if (!Number.isInteger(params.dayOfYear) || params.dayOfYear < 0 || params.dayOfYear > 364) fail("dayOfYear", "须为 0–364 的整数", params.dayOfYear, "选择年内日期序号");
  if (!Number.isFinite(params.latitudeDeg) || params.latitudeDeg < -90 || params.latitudeDeg > 90) fail("latitudeDeg", "须在 -90–90 之间", params.latitudeDeg, "调整观察纬度");
  if (!Number.isFinite(params.hour) || params.hour < 0 || params.hour > 24) fail("hour", "须在 0–24 之间", params.hour, "调整地方太阳时");
  if (params.tiltMode !== "earth" && params.tiltMode !== "upright") fail("tiltMode", "只能是 earth 或 upright", params.tiltMode, "选择真实地轴或直立对照");
  return { ...params };
}

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;

export function orbitAngle(dayOfYear: number) {
  return (2 * Math.PI * (dayOfYear - 80)) / 365 - Math.PI / 2;
}

export function solarDeclinationDeg(dayOfYear: number, tiltMode: SeasonsParams["tiltMode"]): number {
  return tiltMode === "upright" ? 0 : deg(Math.asin(Math.sin(rad(23.44)) * Math.cos(orbitAngle(dayOfYear))));
}

export function evaluateSeasons(input: SeasonsParams): SeasonsResult {
  const params = validateSeasonsParams(input);
  const declinationDeg = solarDeclinationDeg(params.dayOfYear, params.tiltMode);
  const latitude = rad(params.latitudeDeg);
  const declination = rad(declinationDeg);
  const hourAngleDeg = 15 * (params.hour - 12);
  const hourAngle = rad(hourAngleDeg);
  const sinAltitude = Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle);
  const rawSolarAltitudeDeg = deg(Math.asin(Math.max(-1, Math.min(1, sinAltitude))));
  const solarAltitudeDeg = Math.abs(rawSolarAltitudeDeg) < 1e-12
    ? 0
    : rawSolarAltitudeDeg;

  const poleAtHorizon =
    params.tiltMode === "upright" && Math.abs(params.latitudeDeg) === 90;
  let polarDay = false;
  let polarNight = false;
  let daylightHours: number;
  if (Math.abs(params.latitudeDeg) === 90) {
    polarDay = Math.abs(declinationDeg) > 1e-9 && Math.sign(params.latitudeDeg) === Math.sign(declinationDeg);
    polarNight = Math.abs(declinationDeg) > 1e-9 && !polarDay;
    daylightHours = polarDay ? 24 : 0;
  } else {
    const cosSunrise = -Math.tan(latitude) * Math.tan(declination);
    polarDay = cosSunrise < -1;
    polarNight = cosSunrise > 1;
    daylightHours = polarDay ? 24 : polarNight ? 0 : (2 * deg(Math.acos(Math.max(-1, Math.min(1, cosSunrise))))) / 15;
  }
  const sunriseHour =
    polarDay || polarNight || poleAtHorizon ? null : 12 - daylightHours / 2;
  const sunsetHour =
    polarDay || polarNight || poleAtHorizon ? null : 12 + daylightHours / 2;
  const directLatitudeLabel = Math.abs(declinationDeg) < 0.005
    ? "赤道"
    : `${declinationDeg > 0 ? "北纬" : "南纬"} ${Math.abs(declinationDeg).toFixed(1)}°`;
  let seasonLabel: string;
  if (poleAtHorizon) {
    seasonLabel = "极点太阳中心位于地平线";
  } else if (Math.abs(declinationDeg) < 0.005) {
    seasonLabel = "全球近似昼夜等长";
  } else {
    seasonLabel =
      declinationDeg > 0
        ? "北半球昼长偏长 · 南半球昼长偏短"
        : "北半球昼长偏短 · 南半球昼长偏长";
  }
  let summary: string;
  if (params.tiltMode !== "upright") {
    summary = `太阳直射${directLatitudeLabel}，当地昼长约 ${daylightHours.toFixed(1)} 小时；季节差异来自地轴倾斜与公转。`;
  } else if (poleAtHorizon) {
    summary = "直立地轴对照：极点处太阳中心终日位于理想地平线上；按太阳中心高于地平线才计入白昼的约定，昼长为 0 小时。";
  } else {
    summary = "直立地轴对照：太阳终年直射赤道，理想模型中各纬度每天都是 12 小时昼夜。";
  }
  return { params, declinationDeg, solarAltitudeDeg, hourAngleDeg, daylightHours, sunriseHour, sunsetHour, polarDay, polarNight, directLatitudeLabel, seasonLabel, summary };
}
