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
};

export type TechKind = keyof typeof schemas;
export type TechComponentInput<K extends TechKind = TechKind> = z.input<
  (typeof schemas)[K]
>;

export function validateTechInput(input: unknown, expected?: string) {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  ) {
    return { code: "KIND", path: "kind", message: "通用技术组件类型不匹配" };
  }
  const parsed = schemas[kind as TechKind].safeParse(input);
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
