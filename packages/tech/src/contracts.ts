import { z } from "zod";
import { describeIssue, kindError, type EduError } from "@cleverfengliang/core/errors";
import { TECH_CONTROL_MODES } from "./control.ts";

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

export const schemas = {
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
