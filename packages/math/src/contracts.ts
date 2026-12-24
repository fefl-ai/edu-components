import { z } from "zod";
import { describeIssue, kindError, type EduError } from "./core-errors.ts";
import {
  FRACTION_DENOMINATOR_MAX,
  FRACTION_DENOMINATOR_MIN,
} from "./fraction.ts";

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

const fractionPart = z
  .strictObject({
    numerator: z.int().min(0).max(FRACTION_DENOMINATOR_MAX),
    denominator: z
      .int()
      .min(FRACTION_DENOMINATOR_MIN)
      .max(FRACTION_DENOMINATOR_MAX),
  })
  .superRefine((part, ctx) => {
    if (part.numerator > part.denominator) {
      ctx.addIssue({
        code: "custom",
        path: ["numerator"],
        message: `分子不能大于分母 ${part.denominator}`,
      });
    }
  });

const fractionData = z.strictObject({
  left: fractionPart,
  right: fractionPart,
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
  "edu-math-fraction": envelope("edu-math-fraction", fractionData),
};

export type MathKind = keyof typeof schemas;
export type MathComponentInput<K extends MathKind = MathKind> = z.input<
  (typeof schemas)[K]
>;

export function validateMathInput(input: unknown, expected?: string): EduError | null {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return kindError(kind, expected);
  }
  const parsed = schemas[kind as MathKind].safeParse(input);
  if (parsed.success) return null;
  return describeIssue(parsed.error.issues[0], input);
}
