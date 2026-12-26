import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export const CONTOUR_GRID_SIZE = 24;
export const CONTOUR_GRID_SPACING_M = 100;
export const CONTOUR_INTERVALS_M = [50, 100, 200] as const;
export const CONTOUR_PROFILE_SEGMENTS = 128;

export type ContourIntervalM = (typeof CONTOUR_INTERVALS_M)[number];
export type ContourPoint = [number, number];

export interface ContourHill {
  centerX: number;
  centerY: number;
  peakHeightM: number;
  width: number;
}

export interface ContourParams {
  hills: ContourHill[];
  contourIntervalM: ContourIntervalM;
  profileStart: ContourPoint;
  profileEnd: ContourPoint;
}

export interface ContourSegment {
  start: ContourPoint;
  end: ContourPoint;
}

export interface ContourLevel {
  levelM: number;
  segments: ContourSegment[];
}

export interface ContourSample {
  t: number;
  x: number;
  y: number;
  elevationM: number;
}

export interface ContourProfile {
  samples: ContourSample[];
  startElevationM: number;
  endElevationM: number;
  signedRiseM: number;
  riseM: number;
  horizontalDistanceM: number;
  slopeRatio: number;
  slopePercent: number;
  angleDeg: number;
  minElevationM: number;
  maxElevationM: number;
}

export interface ContourResult {
  params: ContourParams;
  heights: number[][];
  contourLevels: ContourLevel[];
  contourSegmentCount: number;
  profile: ContourProfile;
  minElevationM: number;
  maxElevationM: number;
  summary: string;
}

export const CONTOUR_DEFAULT_PARAMS: ContourParams = {
  hills: [
    { centerX: 7.5, centerY: 11.5, peakHeightM: 880, width: 4.3 },
    { centerX: 16.5, centerY: 9.5, peakHeightM: 540, width: 3.4 },
  ],
  contourIntervalM: 100,
  profileStart: [3, 14],
  profileEnd: [20, 7],
};

export class ContourInputError extends RangeError {
  readonly eduError: EduError;

  constructor(error: EduError) {
    super(error.message);
    this.name = "ContourInputError";
    this.eduError = error;
  }
}

function contourError(
  path: string,
  message: string,
  extra: { expected?: unknown; received?: unknown; hint?: string } = {},
): never {
  throw new ContourInputError(rangeError(path, message, extra, "RANGE"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rejectUnknownKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  prefix = "",
) {
  const unknown = Object.keys(value).find((key) => !allowed.includes(key));
  if (!unknown) return;
  const path = prefix ? `${prefix}.${unknown}` : unknown;
  contourError(path, "是未声明字段", {
    expected: { additionalProperties: false },
    received: value[unknown],
    hint: `删除 ${path}，只保留规格中声明的字段`,
  });
}

function requireFinite(
  value: unknown,
  path: string,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    contourError(path, "须为有限数字", {
      expected: { type: "number", min, max },
      received: value,
      hint: `把 ${path} 改为 ${min}–${max} 的有限数字`,
    });
  }
  if (value < min || value > max) {
    contourError(path, `须在 ${min}–${max} 之间`, {
      expected: { min, max, inclusive: true },
      received: value,
      hint: `把 ${path} 调整到 ${min}–${max}`,
    });
  }
  return value;
}

function requireGridPoint(
  value: unknown,
  path: string,
): ContourPoint {
  if (!Array.isArray(value) || value.length !== 2) {
    contourError(path, "须为 [x, y] 两元素格点", {
      expected: { type: "tuple", length: 2, min: 0, max: 23 },
      received: value,
      hint: `把 ${path} 改为 [x, y]，x、y 均为 0–23 的整数`,
    });
  }
  const point: ContourPoint = [
    requireFinite(value[0], `${path}.0`, 0, CONTOUR_GRID_SIZE - 1),
    requireFinite(value[1], `${path}.1`, 0, CONTOUR_GRID_SIZE - 1),
  ];
  if (!Number.isInteger(point[0]) || !Number.isInteger(point[1])) {
    contourError(path, "端点必须是整数格点", {
      expected: { type: "integer", min: 0, max: 23 },
      received: value,
      hint: `把 ${path} 的 x、y 都取整到 0–23`,
    });
  }
  return point;
}

function validateContourParams(params: unknown): ContourParams {
  if (!isRecord(params)) {
    contourError("params", "须为等高线参数对象", {
      expected: { type: "object" },
      received: params,
      hint: "传入包含 hills、contourIntervalM、profileStart、profileEnd 的对象",
    });
  }
  rejectUnknownKeys(
    params,
    ["hills", "contourIntervalM", "profileStart", "profileEnd"],
  );
  const hillsRaw = params.hills;
  if (!Array.isArray(hillsRaw) || hillsRaw.length < 1 || hillsRaw.length > 3) {
    contourError("hills", "须包含 1–3 座山丘", {
      expected: { type: "array", minLength: 1, maxLength: 3 },
      received: hillsRaw,
      hint: "把 hills 调整为 1–3 个高斯山丘对象",
    });
  }
  const hills: ContourHill[] = hillsRaw.map((raw, index) => {
    const path = `hills.${index}`;
    if (!isRecord(raw)) {
      contourError(path, "须为山丘对象", {
        expected: { type: "object" },
        received: raw,
        hint: `补全 ${path} 的 centerX、centerY、peakHeightM、width`,
      });
    }
    rejectUnknownKeys(raw, ["centerX", "centerY", "peakHeightM", "width"], path);
    return {
      centerX: requireFinite(raw.centerX, `${path}.centerX`, 0, 23),
      centerY: requireFinite(raw.centerY, `${path}.centerY`, 0, 23),
      peakHeightM: requireFinite(raw.peakHeightM, `${path}.peakHeightM`, 1, 1000),
      width: requireFinite(raw.width, `${path}.width`, 0.75, 8),
    };
  });

  const interval = params.contourIntervalM;
  if (
    interval !== 50 &&
    interval !== 100 &&
    interval !== 200
  ) {
    contourError("contourIntervalM", "只能取 50 / 100 / 200", {
      expected: { oneOf: [...CONTOUR_INTERVALS_M] },
      received: interval,
      hint: "把 contourIntervalM 改为 50、100 或 200",
    });
  }

  const profileStart = requireGridPoint(params.profileStart, "profileStart");
  const profileEnd = requireGridPoint(params.profileEnd, "profileEnd");
  if (profileStart[0] === profileEnd[0] && profileStart[1] === profileEnd[1]) {
    contourError("profileEnd", "不能与 profileStart 重合", {
      expected: { distinctFrom: profileStart },
      received: profileEnd,
      hint: "移动 profileEnd，使剖面线至少跨越一个格点间距",
    });
  }

  return {
    hills,
    contourIntervalM: interval,
    profileStart,
    profileEnd,
  };
}

export function cloneContourParams(params: ContourParams): ContourParams {
  return {
    hills: params.hills.map((hill) => ({ ...hill })),
    contourIntervalM: params.contourIntervalM,
    profileStart: [params.profileStart[0], params.profileStart[1]],
    profileEnd: [params.profileEnd[0], params.profileEnd[1]],
  };
}

export function createContourHeightField(hills: readonly ContourHill[]): number[][] {
  const heights: number[][] = [];
  for (let y = 0; y < CONTOUR_GRID_SIZE; y++) {
    const row: number[] = [];
    for (let x = 0; x < CONTOUR_GRID_SIZE; x++) {
      let height = 0;
      for (const hill of hills) {
        const dx = x - hill.centerX;
        const dy = y - hill.centerY;
        const sigma = hill.width;
        height +=
          hill.peakHeightM *
          Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
      }
      row.push(Math.min(1000, Math.max(0, height)));
    }
    heights.push(row);
  }
  return heights;
}

function edgeIntersection(
  edge: number,
  x: number,
  y: number,
  values: [number, number, number, number],
  level: number,
): ContourPoint {
  const definitions: Array<{
    a: ContourPoint;
    b: ContourPoint;
    va: number;
    vb: number;
  }> = [
    { a: [x, y], b: [x + 1, y], va: values[0], vb: values[1] },
    { a: [x + 1, y], b: [x + 1, y + 1], va: values[1], vb: values[2] },
    { a: [x, y + 1], b: [x + 1, y + 1], va: values[3], vb: values[2] },
    { a: [x, y], b: [x, y + 1], va: values[0], vb: values[3] },
  ];
  const def = definitions[edge];
  const delta = def.vb - def.va;
  const t =
    Math.abs(delta) < 1e-12
      ? 0.5
      : Math.max(0, Math.min(1, (level - def.va) / delta));
  return [
    def.a[0] + (def.b[0] - def.a[0]) * t,
    def.a[1] + (def.b[1] - def.a[1]) * t,
  ];
}

function marchingCell(
  x: number,
  y: number,
  heights: number[][],
  level: number,
): ContourSegment[] {
  const v0 = heights[y][x];
  const v1 = heights[y][x + 1];
  const v2 = heights[y + 1][x + 1];
  const v3 = heights[y + 1][x];
  const values: [number, number, number, number] = [v0, v1, v2, v3];
  const index =
    (v0 >= level ? 1 : 0) |
    (v1 >= level ? 2 : 0) |
    (v2 >= level ? 4 : 0) |
    (v3 >= level ? 8 : 0);
  if (index === 0 || index === 15) return [];

  const centerHigh = (v0 + v1 + v2 + v3) / 4 >= level;
  const edgePairs: Array<[number, number]> = [];
  switch (index) {
    case 1:
    case 14:
      edgePairs.push([3, 0]);
      break;
    case 2:
    case 13:
      edgePairs.push([0, 1]);
      break;
    case 3:
    case 12:
      edgePairs.push([3, 1]);
      break;
    case 4:
    case 11:
      edgePairs.push([1, 2]);
      break;
    case 5:
      if (centerHigh) edgePairs.push([0, 1], [2, 3]);
      else edgePairs.push([3, 0], [1, 2]);
      break;
    case 6:
    case 9:
      edgePairs.push([0, 2]);
      break;
    case 7:
      edgePairs.push([3, 2]);
      break;
    case 8:
      edgePairs.push([2, 3]);
      break;
    case 10:
      if (centerHigh) edgePairs.push([3, 0], [1, 2]);
      else edgePairs.push([0, 1], [2, 3]);
      break;
    default:
      break;
  }

  const segments: ContourSegment[] = [];
  for (const [edgeA, edgeB] of edgePairs) {
    const start = edgeIntersection(edgeA, x, y, values, level);
    const end = edgeIntersection(edgeB, x, y, values, level);
    if (Math.hypot(end[0] - start[0], end[1] - start[1]) > 1e-8) {
      segments.push({ start, end });
    }
  }
  return segments;
}

export function buildContourLevels(
  heights: number[][],
  intervalM: ContourIntervalM,
): ContourLevel[] {
  let maximum = 0;
  for (const row of heights) {
    for (const height of row) maximum = Math.max(maximum, height);
  }
  const levels: ContourLevel[] = [];
  for (let level = intervalM; level < maximum - 1e-9; level += intervalM) {
    const segments: ContourSegment[] = [];
    for (let y = 0; y < CONTOUR_GRID_SIZE - 1; y++) {
      for (let x = 0; x < CONTOUR_GRID_SIZE - 1; x++) {
        segments.push(...marchingCell(x, y, heights, level));
      }
    }
    if (segments.length > 0) levels.push({ levelM: level, segments });
  }
  return levels;
}

function bilinearSample(heights: number[][], x: number, y: number): number {
  const x0 = Math.min(CONTOUR_GRID_SIZE - 1, Math.max(0, Math.floor(x)));
  const y0 = Math.min(CONTOUR_GRID_SIZE - 1, Math.max(0, Math.floor(y)));
  const x1 = Math.min(CONTOUR_GRID_SIZE - 1, x0 + 1);
  const y1 = Math.min(CONTOUR_GRID_SIZE - 1, y0 + 1);
  const fx = x - x0;
  const fy = y - y0;
  const h00 = heights[y0][x0];
  const h10 = heights[y0][x1];
  const h01 = heights[y1][x0];
  const h11 = heights[y1][x1];
  const bottom = h00 * (1 - fx) + h10 * fx;
  const top = h01 * (1 - fx) + h11 * fx;
  return bottom * (1 - fy) + top * fy;
}

function buildProfile(
  heights: number[][],
  start: ContourPoint,
  end: ContourPoint,
): ContourProfile {
  const samples: ContourSample[] = [];
  for (let index = 0; index <= CONTOUR_PROFILE_SEGMENTS; index++) {
    const t = index / CONTOUR_PROFILE_SEGMENTS;
    const x = start[0] + (end[0] - start[0]) * t;
    const y = start[1] + (end[1] - start[1]) * t;
    samples.push({
      t,
      x,
      y,
      elevationM: bilinearSample(heights, x, y),
    });
  }

  const startElevationM = heights[start[1]][start[0]];
  const endElevationM = heights[end[1]][end[0]];
  const signedRiseM = endElevationM - startElevationM;
  const riseM = Math.abs(signedRiseM);
  const horizontalDistanceM =
    Math.hypot(end[0] - start[0], end[1] - start[1]) *
    CONTOUR_GRID_SPACING_M;
  const slopeRatio = riseM / horizontalDistanceM;
  const slopePercent = slopeRatio * 100;
  const angleDeg = (Math.atan(slopeRatio) * 180) / Math.PI;
  const elevations = samples.map((sample) => sample.elevationM);

  return {
    samples,
    startElevationM,
    endElevationM,
    signedRiseM,
    riseM,
    horizontalDistanceM,
    slopeRatio,
    slopePercent,
    angleDeg,
    minElevationM: Math.min(...elevations),
    maxElevationM: Math.max(...elevations),
  };
}

export function evaluateContour(params: ContourParams): ContourResult {
  const validated = validateContourParams(params);
  const heights = createContourHeightField(validated.hills);
  const contourLevels = buildContourLevels(
    heights,
    validated.contourIntervalM,
  );
  const contourSegmentCount = contourLevels.reduce(
    (total, level) => total + level.segments.length,
    0,
  );
  const profile = buildProfile(
    heights,
    validated.profileStart,
    validated.profileEnd,
  );
  let minElevationM = 1000;
  let maxElevationM = 0;
  for (const row of heights) {
    for (const height of row) {
      minElevationM = Math.min(minElevationM, height);
      maxElevationM = Math.max(maxElevationM, height);
    }
  }

  const summary =
    `等高距 ${validated.contourIntervalM} m，共 ${contourSegmentCount} 段等高线；` +
    `剖面 A ${profile.startElevationM.toFixed(0)} m → B ${profile.endElevationM.toFixed(0)} m，` +
    `高差 ${profile.riseM.toFixed(0)} m / 水平 ${profile.horizontalDistanceM.toFixed(0)} m，` +
    `坡度 ${profile.slopePercent.toFixed(1)}%（${profile.angleDeg.toFixed(1)}°）。` +
    "改变等高距只改变线密度，不改变同一剖面的真实坡度。";

  return {
    params: validated,
    heights,
    contourLevels,
    contourSegmentCount,
    profile,
    minElevationM,
    maxElevationM,
    summary,
  };
}

/** 剖切面沿测线逐列连接实测高程与 0 m 基准面。 */
export function profileCurtain(profile: ContourProfile) {
  return profile.samples.flatMap(({x,y,elevationM}) => [[x,y,elevationM],[x,y,0]]);
}
