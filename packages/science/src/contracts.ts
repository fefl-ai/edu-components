import { z } from "zod";
import { describeIssue, kindError, type EduError } from "./core-errors.ts";
import {
  HEAT_LIMITS,
  HEAT_MATERIAL_ORDER,
} from "./heat.ts";

const modes = z.enum(["interactive", "demo"]);
const finiteNumber = z.number().finite();
const heatMaterial = z.enum(HEAT_MATERIAL_ORDER);

/** 统一输入信封，与 math/physics/tech 保持一致（docs/component-standard.md）。 */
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

const heatData = z
  .strictObject({
    materials: z.tuple([heatMaterial, heatMaterial, heatMaterial]),
    initialTemperatureC: finiteNumber
      .min(HEAT_LIMITS.initialTemperatureC.min)
      .max(HEAT_LIMITS.initialTemperatureC.max),
    environmentTemperatureC: finiteNumber
      .min(HEAT_LIMITS.environmentTemperatureC.min)
      .max(HEAT_LIMITS.environmentTemperatureC.max),
    durationMin: z
      .int()
      .min(HEAT_LIMITS.durationMin.min)
      .max(HEAT_LIMITS.durationMin.max),
    timeMin: finiteNumber.min(HEAT_LIMITS.timeMin.min).max(30),
  })
  .superRefine((data, ctx) => {
    if (data.environmentTemperatureC <= data.initialTemperatureC) {
      ctx.addIssue({
        code: "custom",
        path: ["environmentTemperatureC"],
        message: `环境温度必须高于初温 ${data.initialTemperatureC} ℃`,
      });
    }
    if (data.timeMin > data.durationMin) {
      ctx.addIssue({
        code: "custom",
        path: ["timeMin"],
        message: `timeMin 不能超过观察时长 ${data.durationMin} min`,
      });
    }
  });

export const schemas = {
  "edu-sci-heat": envelope("edu-sci-heat", heatData),
};

export type ScienceKind = keyof typeof schemas;
export type ScienceComponentInput<K extends ScienceKind = ScienceKind> = z.input<
  (typeof schemas)[K]
>;

export function validateScienceInput(input: unknown, expected?: string): EduError | null {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return kindError(kind, expected ?? Object.keys(schemas));
  }
  const parsed = schemas[kind as ScienceKind].safeParse(input);
  if (parsed.success) return null;
  return describeIssue(parsed.error.issues[0], input);
}
