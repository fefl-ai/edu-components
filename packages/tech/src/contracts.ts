import { z } from "zod";
import { describeIssue, kindError, type EduError } from "@cleverfengliang/core/errors";
import { TECH_CONTROL_MODES } from "./control.ts";
import { CRANK_DEMO_STEP_DEG, CRANK_LIMITS } from "./crank.ts";
import {
  GEAR_ANGLE_MAX,
  GEAR_ANGLE_MIN,
  GEAR_DEMO_MAX,
  GEAR_RPM_MAX,
  GEAR_RPM_MIN,
  GEAR_STEPS,
  GEAR_TEETH_MAX,
  GEAR_TEETH_MIN,
  type GearParams,
} from "./gears.ts";

const modes = z.enum(["interactive", "demo"]);
const finiteNumber = z.number().finite();

function envelope<K extends string, D extends z.ZodType>(kind: K, data: D) {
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

const taskSchema = z.strictObject({
  id: z.string().regex(/\S/),
  label: z.string().regex(/\S/),
  duration: z.int().min(1).max(60),
  deps: z.array(z.string().regex(/\S/)),
});

const gearParamsSchema = z.strictObject({
  driverTeeth: z.int().min(GEAR_TEETH_MIN).max(GEAR_TEETH_MAX),
  idlerTeeth: z.int().min(GEAR_TEETH_MIN).max(GEAR_TEETH_MAX),
  drivenTeeth: z.int().min(GEAR_TEETH_MIN).max(GEAR_TEETH_MAX),
  inputRpm: finiteNumber.min(GEAR_RPM_MIN).max(GEAR_RPM_MAX),
  idlerEnabled: z.boolean(),
  driverAngleDeg: finiteNumber.min(GEAR_ANGLE_MIN).max(GEAR_ANGLE_MAX),
});

const crankParamsSchema = z.strictObject({
  crankRadiusM: finiteNumber
    .min(CRANK_LIMITS.crankRadiusM.min)
    .max(CRANK_LIMITS.crankRadiusM.max),
  rodLengthM: finiteNumber
    .min(CRANK_LIMITS.rodLengthM.min)
    .max(CRANK_LIMITS.rodLengthM.max),
  crankAngleDeg: finiteNumber
    .min(CRANK_LIMITS.crankAngleDeg.min)
    .max(CRANK_LIMITS.crankAngleDeg.max),
  speedRpm: finiteNumber
    .min(CRANK_LIMITS.speedRpm.min)
    .max(CRANK_LIMITS.speedRpm.max),
});

function sameGearParams(left: GearParams, right: GearParams) {
  return (
    left.driverTeeth === right.driverTeeth &&
    left.idlerTeeth === right.idlerTeeth &&
    left.drivenTeeth === right.drivenTeeth &&
    left.inputRpm === right.inputRpm &&
    left.idlerEnabled === right.idlerEnabled &&
    left.driverAngleDeg === right.driverAngleDeg
  );
}

const gearsEnvelope = envelope("edu-tech-gears", gearParamsSchema)
  .extend({
    state: z
      .strictObject({
        mode: modes,
        frame: z.int().min(0).max(GEAR_DEMO_MAX),
        params: gearParamsSchema,
      })
      .optional(),
  })
  .superRefine(({ state }, ctx) => {
    if (!state || state.mode !== "demo") return;
    if (!sameGearParams(state.params, GEAR_STEPS[state.frame])) {
      ctx.addIssue({
        code: "custom",
        path: ["state", "frame"],
        message: "帧序号与演示预设不一致",
      });
    }
  });

const crankEnvelope = envelope("edu-tech-crank", crankParamsSchema)
  .extend({
    state: z
      .strictObject({
        mode: modes,
        frame: z.int().min(0).max(72),
        params: crankParamsSchema,
      })
      .optional(),
  })
  .superRefine(({ state }, ctx) => {
    if (!state || state.mode !== "demo") return;
    if (
      Math.abs(
        state.params.crankAngleDeg - state.frame * CRANK_DEMO_STEP_DEG,
      ) > 1e-6
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["state", "params", "crankAngleDeg"],
        message: "演示转角须为帧号 × 5°",
      });
    }
  });

export const schemas = {
  "edu-tech-gears": gearsEnvelope,
  "edu-tech-crank": crankEnvelope,
  "edu-tech-structure": envelope(
    "edu-tech-structure",
    z.strictObject({
      frameType: z.enum(["quad", "truss"]),
      lateralForce: finiteNumber.min(0).max(100),
      baseWidth: finiteNumber.min(20).max(120),
      cgHeight: finiteNumber.min(10).max(120),
      tiltDeg: finiteNumber.min(0).max(45),
    }),
  ),
  "edu-tech-workflow": envelope(
    "edu-tech-workflow",
    z.strictObject({
      tasks: z.array(taskSchema).min(2).max(10),
    }),
  ),
  "edu-tech-system": envelope(
    "edu-tech-system",
    z.strictObject({
      supplyGain: finiteNumber.min(20).max(120),
      valveHealth: finiteNumber.min(0).max(100),
      redundantPump: z.boolean(),
      envLoad: finiteNumber.min(0).max(60),
    }),
  ),
  "edu-tech-control": envelope(
    "edu-tech-control",
    z.strictObject({
      controlMode: z.enum(TECH_CONTROL_MODES),
      target: finiteNumber.min(20).max(100),
      disturbance: finiteNumber.min(-40).max(40),
      gain: finiteNumber.min(0.2).max(2.2),
    }),
  ),
};

export type TechKind = keyof typeof schemas;
export type TechComponentInput<K extends TechKind = TechKind> = z.input<
  (typeof schemas)[K]
>;

export function validateTechInput(input: unknown, expected?: string): EduError | null {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return kindError(kind, expected);
  }
  const parsed = schemas[kind as TechKind].safeParse(input);
  if (parsed.success) return null;
  return describeIssue(parsed.error.issues[0], input);
}
