import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import {
  SEASONS_DEFAULT_PARAMS,
  SeasonsInputError,
  type SeasonsParams,
  type SeasonsResult,
} from "./seasons.ts";

export interface GeographySeasonsState {
  mode: "interactive" | "demo";
  frame: number;
  params: SeasonsParams;
}

export interface SeasonsDemoFrame {
  id: string;
  label: string;
  question: string;
  params: SeasonsParams;
}

export const LAST_DEMO_FRAME = 3;
export const SOLSTICE_DAY = 80 + 365 / 4;
export const MAP_WIDTH = 760;
export const MAP_HEIGHT = 344;
export const ORBIT_SUN_X = 225;
export const ORBIT_SUN_Y = 172;
export const ORBIT_RADIUS_X = 158;
export const ORBIT_RADIUS_Y = 62;
export const ORBIT_EARTH_RADIUS = 26;
export const SKY_CENTER_X = 592;
export const SKY_HORIZON_Y = 146;
export const SKY_RADIUS = 66;
export const DAYBAR_X = 468;
export const DAYBAR_Y = 266;
export const DAYBAR_WIDTH = 256;
export const DAYBAR_HEIGHT = 14;

export const DAY_PRESETS: { label: string; dayOfYear: number }[] = [
  { label: "春分", dayOfYear: 80 },
  { label: "夏至", dayOfYear: 172 },
  { label: "秋分", dayOfYear: 266 },
  { label: "冬至", dayOfYear: 355 },
];

export const DEMO_FRAMES: SeasonsDemoFrame[] = [
  {
    id: "summer-north",
    label: "夏至 · 北半球",
    question: "北纬 40° 正午太阳高度高、昼长超过 12 小时；此时南半球昼长怎样？",
    params: {
      dayOfYear: 172,
      latitudeDeg: 40,
      hour: 12,
      tiltMode: "earth",
    },
  },
  {
    id: "summer-south",
    label: "同日 · 南半球",
    question: "同一天改到南纬 40°，昼长缩短到不足 12 小时，说明季节并非全球同步。",
    params: {
      dayOfYear: 172,
      latitudeDeg: -40,
      hour: 12,
      tiltMode: "earth",
    },
  },
  {
    id: "upright",
    label: "直立地轴对照",
    question: "把地轴改为直立后，太阳终年直射赤道，各纬度的昼长都回到 12 小时。",
    params: {
      dayOfYear: 172,
      latitudeDeg: 40,
      hour: 12,
      tiltMode: "upright",
    },
  },
  {
    id: "winter-north",
    label: "冬至 · 北半球",
    question: "冬至时太阳直射南半球，北纬 40° 昼短夜长；南北半球的昼长关系随之反转。",
    params: {
      dayOfYear: 355,
      latitudeDeg: 40,
      hour: 12,
      tiltMode: "earth",
    },
  },
];

export const DEFAULT_STATE: GeographySeasonsState = {
  mode: "interactive",
  frame: 0,
  params: cloneSeasonsParams(SEASONS_DEFAULT_PARAMS),
};

export function cloneSeasonsParams(params: SeasonsParams): SeasonsParams {
  return {
    dayOfYear: params.dayOfYear,
    latitudeDeg: params.latitudeDeg,
    hour: params.hour,
    tiltMode: params.tiltMode,
  };
}

export function cloneState(state: GeographySeasonsState): GeographySeasonsState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneSeasonsParams(state.params),
  };
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function radians(degreesValue: number) {
  return (degreesValue * Math.PI) / 180;
}

export function errorFromKernel(error: unknown): EduError {
  if (error instanceof SeasonsInputError) return error.eduError;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "昼夜季节参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 manifest.json 中 edu-geo-seasons 的参数范围修正输入",
    },
  );
}

export function formatLatitude(latitudeDeg: number) {
  const magnitude = Math.abs(latitudeDeg);
  if (magnitude < 0.01) return "赤道";
  const value = Number.isInteger(magnitude)
    ? magnitude.toFixed(0)
    : magnitude.toFixed(1);
  return `${latitudeDeg > 0 ? "北纬" : "南纬"} ${value}°`;
}

export function formatDeclination(value: number) {
  const sign = value > 0.004 ? "+" : "";
  return `${sign}${value.toFixed(1)}°`;
}

export function formatHour(hour: number) {
  const totalMinutes = Math.round(clamp(hour, 0, 24) * 60);
  if (totalMinutes >= 1440) return "24:00";
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function dayLabel(dayOfYear: number) {
  const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let remaining = dayOfYear;
  let month = 0;
  while (remaining >= monthDays[month] && month < monthDays.length - 1) {
    remaining -= monthDays[month];
    month += 1;
  }
  return `${month + 1}月${remaining + 1}日`;
}

export function daylightHoursLabel(result: SeasonsResult) {
  return `${result.daylightHours.toFixed(2)} h`;
}

export function sunriseLabel(result: SeasonsResult) {
  if (result.polarDay) return "极昼";
  if (result.polarNight) return "极夜";
  return result.sunriseHour === null ? "—" : formatHour(result.sunriseHour);
}

export function sunsetLabel(result: SeasonsResult) {
  if (result.polarDay) return "极昼";
  if (result.polarNight) return "极夜";
  return result.sunsetHour === null ? "—" : formatHour(result.sunsetHour);
}
