import { z } from "zod";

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
    }),
  ),
};

export type PhysicsKind = keyof typeof schemas;
export type PhysicsComponentInput<K extends PhysicsKind = PhysicsKind> = z.input<
  (typeof schemas)[K]
>;

export function validatePhysicsInput(input: unknown, expected?: string) {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return { code: "KIND", path: "kind", message: "物理组件类型不匹配" };
  }
  const parsed = schemas[kind as PhysicsKind].safeParse(input);
  if (parsed.success) return null;
  const issue = parsed.error.issues[0];
  const path = [
    ...issue.path,
    ...(issue.code === "unrecognized_keys" ? [issue.keys[0]] : []),
  ].join(".");
  return {
    code: "SCHEMA",
    path: path || "input",
    message: issue.message,
  };
}
