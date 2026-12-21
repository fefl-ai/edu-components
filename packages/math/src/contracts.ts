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

const simpsonGroup = z.strictObject({
  label: z.string().regex(/\S/),
  aSuccess: z.int().nonnegative(),
  aTotal: z.int().min(1),
  bSuccess: z.int().nonnegative(),
  bTotal: z.int().min(1),
});

export const schemas = {
  "edu-math-sampling": envelope(
    "edu-math-sampling",
    z.strictObject({
      populationMean: finiteNumber.min(0).max(100),
      biasStrength: finiteNumber.min(0).max(30),
      sampleSize: z.int().min(10).max(200),
      seed: z.int().min(1).max(999999),
      policy: z.enum(["uniform", "biased"]),
    }),
  ),
  "edu-math-simpson": envelope(
    "edu-math-simpson",
    z.strictObject({
      groups: z.tuple([simpsonGroup, simpsonGroup]),
    }),
  ),
  "edu-math-function": envelope(
    "edu-math-function",
    z.strictObject({
      kind: z.enum(["quadratic", "sine"]),
      a: finiteNumber.min(-20).max(20),
      b: finiteNumber.min(-20).max(20),
      c: finiteNumber.min(-20).max(20),
      x0: finiteNumber.min(-5).max(5),
      xMin: finiteNumber.min(-20).max(0).optional(),
      xMax: finiteNumber.min(0).max(20).optional(),
    }),
  ),
};

export type MathKind = keyof typeof schemas;
export type MathComponentInput<K extends MathKind = MathKind> = z.input<
  (typeof schemas)[K]
>;

export function validateMathInput(input: unknown, expected?: string) {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return { code: "KIND", path: "kind", message: "数学组件类型不匹配" };
  }
  const parsed = schemas[kind as MathKind].safeParse(input);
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
