import { z } from "zod";
import { describeIssue, kindError, type EduError } from "@cleverfengliang/core/errors";
import {
  CONTOUR_GRID_SIZE,
  type ContourIntervalM,
} from "./contour.ts";
import { type GraticuleGridStep } from "./graticule.ts";
import { CLIMATE_PRESETS } from "./climate.ts";
import { WIND_HEMISPHERES, WIND_SEASONS } from "./wind.ts";
import { PLATE_BOUNDARIES } from "./plate.ts";

const modes = z.enum(["interactive", "demo"]);
const finiteNumber = z.number().finite();

/** 统一输入信封，与 math/physics/tech/science 保持一致（docs/component-standard.md）。 */
export function envelope<K extends string, D extends z.ZodType>(kind: K, data: D) {
  return z.strictObject({
    version: z.literal(1),
    id: z.string().regex(/\S/),
    kind: z.literal(kind),
    config: z.strictObject({ mode: modes.optional() }),
    data,
    state: z
      .strictObject({
        mode: modes,
        params: data,
        frame: z.int().nonnegative(),
      })
      .optional(),
  });
}

const contourPoint = z.tuple([
  z.int().min(0).max(CONTOUR_GRID_SIZE - 1),
  z.int().min(0).max(CONTOUR_GRID_SIZE - 1),
]);

const contourHill = z.strictObject({
  centerX: finiteNumber.min(0).max(CONTOUR_GRID_SIZE - 1),
  centerY: finiteNumber.min(0).max(CONTOUR_GRID_SIZE - 1),
  peakHeightM: finiteNumber.min(1).max(1000),
  width: finiteNumber.min(0.75).max(8),
});

const contourData = z
  .strictObject({
    hills: z.array(contourHill).min(1).max(3),
    contourIntervalM: z.union([
      z.literal(50),
      z.literal(100),
      z.literal(200),
    ]),
    profileStart: contourPoint,
    profileEnd: contourPoint,
  })
  .superRefine((value, ctx) => {
    if (
      value.profileStart[0] === value.profileEnd[0] &&
      value.profileStart[1] === value.profileEnd[1]
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["profileEnd"],
        message: "不能与 profileStart 重合",
      });
    }
  });

const geoPoint = z.strictObject({
  latitude: finiteNumber.min(-90).max(90),
  longitude: finiteNumber.min(-180).max(180),
});

const graticuleData = z.strictObject({
  marker: geoPoint,
  reference: geoPoint,
  gridStepDeg: z.union([z.literal(15), z.literal(30)]).optional(),
});

const seasonsData = z.strictObject({
  dayOfYear: z.int().min(0).max(364),
  latitudeDeg: finiteNumber.min(-90).max(90),
  hour: finiteNumber.min(0).max(24),
  tiltMode: z.enum(["earth", "upright"]),
});

const climateData = z.strictObject({
  preset: z.enum(CLIMATE_PRESETS),
  tempOffsetC: finiteNumber.min(-5).max(5),
  rainScale: finiteNumber.min(0.5).max(1.5),
});

const windData = z.strictObject({
  season: z.enum(WIND_SEASONS),
  hemisphere: z.enum(WIND_HEMISPHERES),
  mountainHeightM: finiteNumber.min(0).max(3000),
});

const plateData = z.strictObject({
  boundaryType: z.enum(PLATE_BOUNDARIES),
  rateCmPerYear: finiteNumber.min(1).max(12),
  millionYears: finiteNumber.min(1).max(50),
});

export const schemas = {
  "edu-geo-contour": envelope("edu-geo-contour", contourData),
  "edu-geo-graticule": envelope("edu-geo-graticule", graticuleData),
  "edu-geo-seasons": envelope("edu-geo-seasons", seasonsData),
  "edu-geo-climate": envelope("edu-geo-climate", climateData),
  "edu-geo-wind": envelope("edu-geo-wind", windData),
  "edu-geo-plate": envelope("edu-geo-plate", plateData),
};

export type GeographyKind = keyof typeof schemas;
export type GeographyComponentInput<K extends GeographyKind = GeographyKind> =
  z.input<(typeof schemas)[K]>;
export type GeographyData<K extends GeographyKind = GeographyKind> =
  z.output<(typeof schemas)[K]>["data"];

export function validateGeographyInput(input: unknown, expected?: string): EduError | null {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return kindError(kind, expected ?? Object.keys(schemas));
  }
  const parsed = schemas[kind as GeographyKind].safeParse(input);
  if (parsed.success) return null;
  return describeIssue(parsed.error.issues[0], input);
}

export const geographyContractConstants = {
  contourIntervalM: [50, 100, 200] as ContourIntervalM[],
  graticuleGridStepDeg: [15, 30] as GraticuleGridStep[],
};
