import { z } from "zod";
import { describeIssue, kindError, type EduError } from "@cleverfengliang/core/errors";
import { LEVER_LIMITS } from "./lever.ts";
import { BUOYANCY_LIMITS } from "./buoyancy.ts";
import { PENDULUM_LIMITS } from "./pendulum.ts";
import { STRAIGHT_WIRE_FIELD_LIMITS, STRAIGHT_WIRE_LAST_FRAME, straightWireFieldAtFrame } from "./field.ts";

const modes = z.enum(["interactive", "demo"]);
const finiteNumber = z.number().finite();

const forcesData = z.strictObject({
  massKg: finiteNumber.min(1).max(20),
  angleDeg: finiteNumber.min(0).max(45),
  staticFriction: finiteNumber.min(0).max(1),
  kineticFriction: finiteNumber.min(0).max(1),
}).superRefine((value, ctx) => {
  if (value.kineticFriction > value.staticFriction) {
    ctx.addIssue({
      code: "custom",
      path: ["kineticFriction"],
      message: "不能大于静摩擦系数",
    });
  }
});

function envelope<K extends string, D extends z.ZodType>(kind: K, data: D, frame = z.int().nonnegative()) {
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
        frame,
      })
      .optional(),
  });
}

const fieldData = z.strictObject({
  currentA: finiteNumber
    .min(STRAIGHT_WIRE_FIELD_LIMITS.currentA.min)
    .max(STRAIGHT_WIRE_FIELD_LIMITS.currentA.max),
  direction: z.enum(["up", "down"]),
  distanceM: finiteNumber
    .min(STRAIGHT_WIRE_FIELD_LIMITS.distanceM.min)
    .max(STRAIGHT_WIRE_FIELD_LIMITS.distanceM.max),
  angleDeg: finiteNumber
    .min(STRAIGHT_WIRE_FIELD_LIMITS.angleDeg.min)
    .max(STRAIGHT_WIRE_FIELD_LIMITS.angleDeg.max),
  timeS: finiteNumber
    .min(STRAIGHT_WIRE_FIELD_LIMITS.timeS.min)
    .max(STRAIGHT_WIRE_FIELD_LIMITS.timeS.max),
});
const fieldEnvelope = envelope("edu-phy-field", fieldData, z.int().min(0).max(STRAIGHT_WIRE_LAST_FRAME));

export const schemas = {
  "edu-phy-kinematics": envelope(
    "edu-phy-kinematics",
    z.strictObject({
      v0: finiteNumber.min(-20).max(20),
      a: finiteNumber.min(-10).max(10),
      duration: z.int().min(4).max(20),
      t: finiteNumber.min(0).max(20),
    }),
  ),
  "edu-phy-circuit": envelope(
    "edu-phy-circuit",
    z.strictObject({
      topology: z.enum(["series", "parallel", "closed"]),
      emf: finiteNumber.min(1).max(24),
      internalR: finiteNumber.min(0).max(10),
      r1: finiteNumber.min(1).max(50),
      r2: finiteNumber.min(1).max(50),
    }),
  ),
  "edu-phy-optics": envelope(
    "edu-phy-optics",
    z.strictObject({
      focalLength: finiteNumber.min(5).max(30),
      objectDistance: finiteNumber.min(2).max(100),
      objectHeight: finiteNumber.min(2).max(10),
      occludedHalf: z.boolean(),
      screenDistance: finiteNumber.min(9).max(35).optional(),
    }),
  ),
  "edu-phy-lever": envelope(
    "edu-phy-lever",
    z.strictObject({
      leftForce: finiteNumber.min(LEVER_LIMITS.force.min).max(LEVER_LIMITS.force.max),
      leftArm: finiteNumber.min(LEVER_LIMITS.arm.min).max(LEVER_LIMITS.arm.max),
      rightForce: finiteNumber.min(LEVER_LIMITS.force.min).max(LEVER_LIMITS.force.max),
      rightArm: finiteNumber.min(LEVER_LIMITS.arm.min).max(LEVER_LIMITS.arm.max),
    }),
  ),
  "edu-phy-buoyancy": envelope(
    "edu-phy-buoyancy",
    z.strictObject({
      areaCm2: finiteNumber
        .min(BUOYANCY_LIMITS.areaCm2.min)
        .max(BUOYANCY_LIMITS.areaCm2.max),
      heightCm: finiteNumber
        .min(BUOYANCY_LIMITS.heightCm.min)
        .max(BUOYANCY_LIMITS.heightCm.max),
      objectDensityGcm3: finiteNumber
        .min(BUOYANCY_LIMITS.objectDensityGcm3.min)
        .max(BUOYANCY_LIMITS.objectDensityGcm3.max),
      liquidDensityGcm3: finiteNumber
        .min(BUOYANCY_LIMITS.liquidDensityGcm3.min)
        .max(BUOYANCY_LIMITS.liquidDensityGcm3.max),
      immersionDepthCm: finiteNumber
        .min(BUOYANCY_LIMITS.immersionDepthCm.min)
        .max(BUOYANCY_LIMITS.immersionDepthCm.max),
    }),
  ),
  "edu-phy-forces": envelope("edu-phy-forces", forcesData),
  "edu-phy-wave": envelope(
    "edu-phy-wave",
    z.strictObject({
      amplitudeCm: finiteNumber.min(1).max(10),
      wavelengthM: finiteNumber.min(2).max(10),
      frequencyHz: finiteNumber.min(0.5).max(2),
      timeS: finiteNumber.min(0).max(8),
      phaseDifferenceDeg: finiteNumber.min(0).max(360),
      superpose: z.boolean(),
    }),
  ),
  "edu-phy-pendulum": envelope(
    "edu-phy-pendulum",
    z.strictObject({
      lengthM: finiteNumber
        .min(PENDULUM_LIMITS.lengthM.min)
        .max(PENDULUM_LIMITS.lengthM.max),
      massKg: finiteNumber
        .min(PENDULUM_LIMITS.massKg.min)
        .max(PENDULUM_LIMITS.massKg.max),
      amplitudeDeg: finiteNumber
        .min(PENDULUM_LIMITS.amplitudeDeg.min)
        .max(PENDULUM_LIMITS.amplitudeDeg.max),
      gravityMps2: finiteNumber
        .min(PENDULUM_LIMITS.gravityMps2.min)
        .max(PENDULUM_LIMITS.gravityMps2.max),
      timeS: finiteNumber
        .min(PENDULUM_LIMITS.timeS.min)
        .max(PENDULUM_LIMITS.timeS.max),
    }),
    z.int().min(0).max(120),
  ).superRefine((value, ctx) => {
    if (
      value.state?.mode === "demo" &&
      Math.abs(value.state.params.timeS - value.state.frame * 0.05) > 1e-6
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["state", "params", "timeS"],
        message: "演示时间须为帧号 × 0.05 s",
      });
    }
  }),
  "edu-phy-field": fieldEnvelope.extend({
    state: fieldEnvelope.shape.state.unwrap().extend({
      demoBase: fieldData.optional(),
    }).optional(),
  }).superRefine(({ data, state }, ctx) => {
    if (!state) return;
    if (state.mode !== "demo") {
      if (state.demoBase) ctx.addIssue({
        code: "custom", path: ["state", "demoBase"], message: "仅演示模式可携带起始参数",
      });
      return;
    }
    const expected = straightWireFieldAtFrame(state.demoBase ?? data, state.frame);
    for (const key of Object.keys(expected) as Array<keyof typeof expected>) {
      if (state.params[key] !== expected[key]) ctx.addIssue({
        code: "custom",
        path: ["state", "params", key],
        message: "演示参数须与起始参数及帧号一致",
      });
    }
  }),
};

export type PhysicsKind = keyof typeof schemas;
export type PhysicsComponentInput<K extends PhysicsKind = PhysicsKind> = z.input<
  (typeof schemas)[K]
>;

export function validatePhysicsInput(input: unknown, expected?: string): EduError | null {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return kindError(kind, expected);
  }
  const parsed = schemas[kind as PhysicsKind].safeParse(input);
  if (parsed.success) return null;
  return describeIssue(parsed.error.issues[0], input);
}
