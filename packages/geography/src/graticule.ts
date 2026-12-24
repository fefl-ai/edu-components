import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export const GRATICULE_GRID_STEPS = [15, 30] as const;

export type GraticuleGridStep = (typeof GRATICULE_GRID_STEPS)[number];
export type NorthSouthHemisphere = "north" | "south" | "equator";
export type EastWestHemisphere = "east" | "west" | "boundary";
export type LongitudeDirection = "east" | "west" | "prime" | "antimeridian";

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface GraticuleParams {
  marker: GeoPoint;
  reference: GeoPoint;
  gridStepDeg?: GraticuleGridStep;
}

export interface GeoPointReading extends GeoPoint {
  latitudeReading: string;
  longitudeReading: string;
  latitudeDirection: "north" | "south" | "equator";
  longitudeDirection: LongitudeDirection;
  northSouthHemisphere: NorthSouthHemisphere;
  eastWestHemisphere: EastWestHemisphere;
  hemisphereLabel: string;
}

export interface GraticuleResult {
  params: GraticuleParams;
  gridStepDeg: GraticuleGridStep;
  marker: GeoPointReading;
  reference: GeoPointReading;
  directLongitudeDifferenceDeg: number;
  longitudeDifferenceDeg: number;
  longitudeWrapped: boolean;
  sameNorthSouthHemisphere: boolean;
  sameEastWestHemisphere: boolean;
  sameHemisphere: boolean;
  summary: string;
}

export const GRATICULE_DEFAULT_PARAMS: GraticuleParams = {
  marker: { latitude: 22, longitude: 179 },
  reference: { latitude: -18, longitude: -179 },
  gridStepDeg: 15,
};

export class GraticuleInputError extends RangeError {
  readonly eduError: EduError;

  constructor(error: EduError) {
    super(error.message);
    this.name = "GraticuleInputError";
    this.eduError = error;
  }
}

function graticuleError(
  path: string,
  message: string,
  extra: { expected?: unknown; received?: unknown; hint?: string } = {},
): never {
  throw new GraticuleInputError(rangeError(path, message, extra, "RANGE"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function rejectUnknown(
  value: Record<string, unknown>,
  allowed: readonly string[],
  prefix: string,
) {
  const key = Object.keys(value).find((item) => !allowed.includes(item));
  if (!key) return;
  const path = `${prefix}.${key}`;
  graticuleError(path, "是未声明字段", {
    expected: { additionalProperties: false },
    received: value[key],
    hint: `删除 ${path}，只保留 latitude 与 longitude`,
  });
}

function requireRange(
  value: unknown,
  path: string,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    graticuleError(path, "须为有限数字", {
      expected: { type: "number", min, max },
      received: value,
      hint: `把 ${path} 改为 ${min}–${max} 的数字`,
    });
  }
  if (value < min || value > max) {
    graticuleError(path, `须在 ${min}–${max} 之间`, {
      expected: { min, max, inclusive: true },
      received: value,
      hint: `把 ${path} 调整到 ${min}–${max}`,
    });
  }
  return value;
}

function validatePoint(value: unknown, path: string): GeoPoint {
  if (!isRecord(value)) {
    graticuleError(path, "须为经纬度点对象", {
      expected: { type: "object", properties: ["latitude", "longitude"] },
      received: value,
      hint: `把 ${path} 改为 { latitude, longitude }`,
    });
  }
  rejectUnknown(value, ["latitude", "longitude"], path);
  return {
    latitude: requireRange(value.latitude, `${path}.latitude`, -90, 90),
    longitude: requireRange(value.longitude, `${path}.longitude`, -180, 180),
  };
}

function validateGraticuleParams(params: unknown): GraticuleParams {
  if (!isRecord(params)) {
    graticuleError("params", "须为经纬网参数对象", {
      expected: { type: "object" },
      received: params,
      hint: "传入包含 marker 与 reference 的对象",
    });
  }
  const unknown = Object.keys(params).find(
    (key) => !["marker", "reference", "gridStepDeg"].includes(key),
  );
  if (unknown) {
    graticuleError(unknown, "是未声明字段", {
      expected: { additionalProperties: false },
      received: params[unknown],
      hint: `删除 ${unknown}，只保留 marker、reference 与可选 gridStepDeg`,
    });
  }
  const marker = validatePoint(params.marker, "marker");
  const reference = validatePoint(params.reference, "reference");
  const step = params.gridStepDeg ?? 15;
  if (step !== 15 && step !== 30) {
    graticuleError("gridStepDeg", "只能取 15 或 30", {
      expected: { oneOf: [...GRATICULE_GRID_STEPS] },
      received: step,
      hint: "把 gridStepDeg 改为 15 或 30",
    });
  }
  return { marker, reference, gridStepDeg: step };
}

export function cloneGraticuleParams(params: GraticuleParams): GraticuleParams {
  return {
    marker: { ...params.marker },
    reference: { ...params.reference },
    gridStepDeg: params.gridStepDeg ?? 15,
  };
}

function formatDegrees(value: number): string {
  const rounded = Math.abs(value) < 1e-9 ? 0 : Number(value.toFixed(2));
  return String(rounded);
}

function latitudeLabel(latitude: number): string {
  const value = formatDegrees(Math.abs(latitude));
  if (Math.abs(latitude) < 1e-9) return "赤道";
  return latitude > 0 ? `北纬 ${value}°` : `南纬 ${value}°`;
}

function longitudeLabel(longitude: number): string {
  if (Math.abs(longitude) < 1e-9) return "本初子午线";
  if (Math.abs(Math.abs(longitude) - 180) < 1e-9) return "180°经线";
  const value = formatDegrees(Math.abs(longitude));
  return longitude > 0 ? `东经 ${value}°` : `西经 ${value}°`;
}

function northSouthHemisphere(latitude: number): NorthSouthHemisphere {
  if (Math.abs(latitude) < 1e-9) return "equator";
  return latitude > 0 ? "north" : "south";
}

function eastWestHemisphere(longitude: number): EastWestHemisphere {
  if (
    Math.abs(longitude + 20) < 1e-9 ||
    Math.abs(longitude - 160) < 1e-9
  ) {
    return "boundary";
  }
  return longitude > -20 && longitude < 160 ? "east" : "west";
}

function longitudeDirection(longitude: number): LongitudeDirection {
  if (Math.abs(longitude) < 1e-9) return "prime";
  if (Math.abs(Math.abs(longitude) - 180) < 1e-9) return "antimeridian";
  return longitude > 0 ? "east" : "west";
}

function pointReading(point: GeoPoint): GeoPointReading {
  const ns = northSouthHemisphere(point.latitude);
  const ew = eastWestHemisphere(point.longitude);
  const nsLabel =
    ns === "north" ? "北半球" : ns === "south" ? "南半球" : "赤道";
  const ewLabel =
    ew === "east" ? "东半球" : ew === "west" ? "西半球" : "东西半球分界";
  return {
    ...point,
    latitudeReading: latitudeLabel(point.latitude),
    longitudeReading: longitudeLabel(point.longitude),
    latitudeDirection: ns,
    longitudeDirection: longitudeDirection(point.longitude),
    northSouthHemisphere: ns,
    eastWestHemisphere: ew,
    hemisphereLabel: `${nsLabel} · ${ewLabel}`,
  };
}

export function minimalLongitudeDifference(a: number, b: number): number {
  const direct = Math.abs(a - b);
  const wrapped = Math.max(0, Math.min(180, Math.min(direct, 360 - direct)));
  return Math.abs(wrapped) < 1e-12 ? 0 : wrapped;
}

export function evaluateGraticule(params: GraticuleParams): GraticuleResult {
  const validated = validateGraticuleParams(params);
  const gridStepDeg = validated.gridStepDeg ?? 15;
  const marker = pointReading(validated.marker);
  const reference = pointReading(validated.reference);
  const directLongitudeDifferenceDeg = Math.abs(
    marker.longitude - reference.longitude,
  );
  const longitudeDifferenceDeg = minimalLongitudeDifference(
    marker.longitude,
    reference.longitude,
  );
  const longitudeWrapped = directLongitudeDifferenceDeg > 180 + 1e-9;
  const sameNorthSouthHemisphere =
    marker.northSouthHemisphere === reference.northSouthHemisphere &&
    marker.northSouthHemisphere !== "equator";
  const sameEastWestHemisphere =
    marker.eastWestHemisphere === reference.eastWestHemisphere &&
    marker.eastWestHemisphere !== "boundary";
  const sameHemisphere = sameNorthSouthHemisphere && sameEastWestHemisphere;

  const longitudeSummary = longitudeWrapped
    ? `经度绝对差 ${directLongitudeDifferenceDeg.toFixed(1)}°，跨 180° 取 360° − ${directLongitudeDifferenceDeg.toFixed(1)}° = ${longitudeDifferenceDeg.toFixed(1)}°`
    : `两点经度差 ${longitudeDifferenceDeg.toFixed(1)}°`;
  const summary =
    `${marker.latitudeReading}、${marker.longitudeReading}；` +
    `${reference.latitudeReading}、${reference.longitudeReading}；` +
    `${longitudeSummary}。` +
    (sameHemisphere ? "两点位于同一半球。" : "两点不在同一完整半球。");

  return {
    params: { ...validated, gridStepDeg },
    gridStepDeg,
    marker,
    reference,
    directLongitudeDifferenceDeg,
    longitudeDifferenceDeg,
    longitudeWrapped,
    sameNorthSouthHemisphere,
    sameEastWestHemisphere,
    sameHemisphere,
    summary,
  };
}
