import { z } from "zod";
const integer = (low: number, high: number) =>
  z.int().min(low).max(high).optional();
const number = z.number();
const step = (min: number, max: number, tick: number) =>
  number.min(min).max(max).multipleOf(tick).optional();
const modes = z.enum(["interactive", "demo"]);
const motion = z.enum(["interactive", "demo", "roam"]);
const formula = z.string().min(1).max(120).optional();
const empty = z.strictObject({});
const material = z.strictObject({
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  roughness: number.min(0).max(1).optional(),
  metalness: number.min(0).max(1).optional(),
});
export type BeltMaterial = z.infer<typeof material>;
function envelope<K extends string, D extends z.ZodType>(kind: K, data: D) {
  return z.strictObject({
    version: z.literal(1),
    id: z.string().regex(/\S/),
    kind: z.literal(kind),
    config: z.strictObject({ mode: modes.optional() }),
    data,
    state: state(data).optional(),
  });
}
function state<D extends z.ZodType>(params: D) {
  return z.strictObject({ mode: modes, params, frame: z.int().nonnegative() });
}
const abc = z.strictObject({
  a: integer(-10, 10),
  b: integer(-10, 10),
  c: integer(-10, 10),
});
const picker = z.strictObject({
  speed: step(0, 0.8, 0.05),
  delay: step(1, 3, 0.1),
  sensor: step(0.15, 1, 0.05),
  latency: step(0, 1, 0.05),
});
const schemasInternal = {
  "edu-signal": envelope(
    "edu-signal",
    z.strictObject({
      hz: integer(1, 12),
      rate: integer(4, 64),
      shape: integer(0, 2),
      bits: integer(1, 8),
    }),
  ),
  "edu-branch": envelope(
    "edu-branch",
    z.strictObject({
      x: integer(0, 100),
      threshold: integer(0, 100),
      scenario: integer(0, 2),
    }),
  ),
  "edu-loop": envelope(
    "edu-loop",
    z.strictObject({
      rows: integer(1, 6),
      cols: integer(1, 6),
      stop: integer(0, 6),
      skip: integer(0, 1),
      kind: integer(0, 1),
      limit: integer(0, 20),
      increment: integer(0, 5),
      budget: integer(1, 20),
    }),
  ),
  "edu-expression": envelope(
    "edu-expression",
    abc.extend({ group: integer(0, 1) }),
  ).extend({
    config: z.strictObject({ mode: modes.optional(), formula }),
    state: state(abc).extend({ formula }).optional(),
  }),
  "edu-waveform": envelope(
    "edu-waveform",
    z.strictObject({
      samples: z.array(number).min(2).max(1024),
      rate: number.positive(),
    }),
  ).extend({ state: state(empty).optional() }),
  "edu-parameter": envelope(
    "edu-parameter",
    z.strictObject({ value: number }),
  ).extend({
    config: z.strictObject({
      mode: modes.optional(),
      min: number.optional(),
      max: number.optional(),
      step: number.positive().optional(),
      label: z.string().regex(/\S/).optional(),
    }),
  }),
  "edu-playback": envelope(
    "edu-playback",
    z.strictObject({ frames: z.int().positive() }),
  ).extend({ state: state(empty).optional() }),
  "edu-sorter": envelope("edu-sorter", picker).extend({
    config: z.strictObject({ mode: motion.optional() }),
    state: state(picker).extend({ mode: motion }).optional(),
    materials: z.strictObject({ belt: material.optional() }).optional(),
  }),
};
export const schemas = schemasInternal;
export type Kind = keyof typeof schemas;
export type ComponentInput<K extends Kind = Kind> = z.input<
  (typeof schemas)[K]
>;
export function validateInput(input: unknown, expected?: string) {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  )
    return { code: "KIND", path: "kind", message: "组件类型不匹配" };
  const parsed = schemas[kind as Kind].safeParse(input);
  if (parsed.success) return null;
  const issue = parsed.error.issues[0];
  const path = [
    ...issue.path,
    ...(issue.code === "unrecognized_keys" ? [issue.keys[0]] : []),
  ].join(".");
  return {
    code:
      kind === "edu-waveform" && path.startsWith("data.samples")
        ? "SERIES"
        : "SCHEMA",
    path: path || "input",
    message: issue.message,
  };
}
