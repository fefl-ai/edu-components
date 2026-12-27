import { CYLINDER_STEPS } from "./cylinder.ts";
import { z } from "zod";
import { describeIssue, kindError, type EduError } from "@cleverfengliang/core/errors";
import {
  FRACTION_DENOMINATOR_MAX,
  FRACTION_DENOMINATOR_MIN,
} from "./fraction.ts";
import {
  evaluateTransform,
  isSimplePolygon,
  TRANSFORM_DEMO_FRAME_MAX,
  TRANSFORM_GRID_MAX,
  TRANSFORM_GRID_MIN,
  TRANSFORM_TRANSLATION_MAX,
  TRANSFORM_TRANSLATION_MIN,
  TRANSFORM_VERTEX_MAX,
  TRANSFORM_VERTEX_MIN,
  type TransformAngle,
  type TransformParams,
} from "./transform.ts";
import {
  BLOCKS_COORD_MAX,
  BLOCKS_COORD_MIN,
  BLOCKS_CUBE_MAX,
  BLOCKS_CUBE_MIN,
  BLOCKS_DEMO_FRAME_MAX,
} from "./blocks.ts";
import {
  isSectionDemoParams,
  SECTION_DEMO_FRAME_MAX,
} from "./section.ts";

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

const transformPoint = z.strictObject({
  x: z.int().min(TRANSFORM_GRID_MIN).max(TRANSFORM_GRID_MAX),
  y: z.int().min(TRANSFORM_GRID_MIN).max(TRANSFORM_GRID_MAX),
});

const transformData = z
  .strictObject({
    vertices: z
      .array(transformPoint)
      .min(TRANSFORM_VERTEX_MIN)
      .max(TRANSFORM_VERTEX_MAX),
    rotationCenter: transformPoint,
    angle: z.int().min(90).max(270).multipleOf(90),
    direction: z.enum(["counterclockwise", "clockwise"]),
    translation: z.strictObject({
      dx: z.int().min(TRANSFORM_TRANSLATION_MIN).max(TRANSFORM_TRANSLATION_MAX),
      dy: z.int().min(TRANSFORM_TRANSLATION_MIN).max(TRANSFORM_TRANSLATION_MAX),
    }),
  })
  .superRefine((value, ctx) => {
    if (!isSimplePolygon(value.vertices)) {
      ctx.addIssue({
        code: "custom",
        path: ["vertices"],
        message: "须按边界顺序组成面积大于 0 的简单多边形",
      });
      return;
    }
    let evaluation;
    try {
      evaluation = evaluateTransform({
        ...value,
        angle: value.angle as TransformAngle,
      } satisfies TransformParams);
    } catch {
      return;
    }
    const first = evaluation.bounds.outOfBounds[0];
    if (!first) return;
    const path = first.stage === "rotated" ? ["rotationCenter"] : ["translation"];
    const label = String.fromCharCode(65 + first.vertexIndex);
    ctx.addIssue({
      code: "custom",
      path,
      message:
        first.stage === "rotated"
          ? `旋转后顶点 ${label} 超出 ${TRANSFORM_GRID_MIN}–${TRANSFORM_GRID_MAX} 格点范围，落在 (${first.point.x}, ${first.point.y})`
          : `平移后顶点 ${label} 超出 ${TRANSFORM_GRID_MIN}–${TRANSFORM_GRID_MAX} 格点范围，落在 (${first.point.x}, ${first.point.y})`,
    });
  });

const transformEnvelope = z.strictObject({
  version: z.literal(1),
  id: z.string().regex(/\S/),
  kind: z.literal("edu-math-transform"),
  config: z.strictObject({ mode: modes.optional() }),
  data: transformData,
  state: z
    .strictObject({
      mode: modes,
      params: transformData,
      frame: z.int().min(0).max(TRANSFORM_DEMO_FRAME_MAX),
    })
    .optional(),
});

const blocksCube = z.strictObject({
  x: z.int().min(BLOCKS_COORD_MIN).max(BLOCKS_COORD_MAX),
  y: z.int().min(BLOCKS_COORD_MIN).max(BLOCKS_COORD_MAX),
  z: z.int().min(BLOCKS_COORD_MIN).max(BLOCKS_COORD_MAX),
});

const blocksData = z
  .strictObject({
    cubes: z
      .array(blocksCube)
      .min(BLOCKS_CUBE_MIN)
      .max(BLOCKS_CUBE_MAX),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.cubes.forEach((cube, index) => {
      const key = `${cube.x},${cube.y},${cube.z}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["cubes", index],
          message: `data.cubes.${index} 与前面的方块坐标重复`,
        });
      } else {
        seen.add(key);
      }
    });
  });

const blocksEnvelope = z.strictObject({
  version: z.literal(1),
  id: z.string().regex(/\S/),
  kind: z.literal("edu-math-blocks"),
  config: z.strictObject({ mode: modes.optional() }),
  data: blocksData,
  state: z
    .strictObject({
      mode: modes,
      params: blocksData,
      frame: z.int().min(0).max(BLOCKS_DEMO_FRAME_MAX),
    })
    .optional(),
});

const netData=z.strictObject({
  radius: finiteNumber.min(1).max(4),
  height: finiteNumber.min(2).max(8),
  progress: finiteNumber.min(0).max(100),
});
const netEnvelope = <K extends "edu-math-cylinder" | "edu-math-cone">(tag: K) => envelope(tag,netData).extend({
  state:z.strictObject({
    mode:modes,frame:z.int().min(0).max(3),params:netData
  }).optional()
}).superRefine(({state},ctx)=>{
  if(state?.mode==="demo" && state.params.progress!==CYLINDER_STEPS[state.frame])
    ctx.addIssue({code:"custom",path:["state","frame"],message:"帧序号与展开程度不一致"});
});

const sectionData = z.strictObject({
  yaw: finiteNumber.min(0).max(360),
  pitch: finiteNumber.min(0).max(90),
  offset: finiteNumber.min(-2).max(2),
});

const sectionEnvelope = envelope("edu-math-section", sectionData)
  .extend({
    state: z
      .strictObject({
        mode: modes,
        frame: z.int().min(0).max(SECTION_DEMO_FRAME_MAX),
        params: sectionData,
      })
      .optional(),
  })
  .superRefine(({ state }, ctx) => {
    if (
      state?.mode === "demo" &&
      !isSectionDemoParams(state.frame, state.params)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["state", "params"],
        message: "演示帧与预设截面参数不一致",
      });
    }
  });

export const schemas = {
  "edu-math-section": sectionEnvelope,
  "edu-math-cylinder": netEnvelope("edu-math-cylinder"),
  "edu-math-cone": netEnvelope("edu-math-cone"),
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
  "edu-math-transform": transformEnvelope,
  "edu-math-blocks": blocksEnvelope,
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
