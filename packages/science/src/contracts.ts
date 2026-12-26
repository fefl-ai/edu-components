import { z } from "zod";
import { describeIssue, kindError, type EduError } from "@cleverfengliang/core/errors";
import {
  HEAT_LIMITS,
  HEAT_MATERIAL_ORDER,
} from "./heat.ts";
import {
  FOODWEB_LIMITS,
  FOODWEB_ROLES,
  FoodwebInputError,
  validateFoodwebParams,
} from "./foodweb.ts";
import {
  SCI_CIRCUIT_SAMPLES,
  SCI_CIRCUIT_TOPOLOGIES,
} from "./sci-circuit.ts";
import {
  SCI_SHADOW_AZIMUTHS,
  SCI_SHADOW_LIMITS,
} from "./sci-shadow.ts";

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

const foodwebId = z
  .string()
  .min(FOODWEB_LIMITS.idLength.min)
  .max(FOODWEB_LIMITS.idLength.max)
  .regex(/\S/);
const foodwebLabel = z
  .string()
  .min(FOODWEB_LIMITS.labelLength.min)
  .max(FOODWEB_LIMITS.labelLength.max)
  .regex(/\S/);
const foodwebSpecies = z.strictObject({
  id: foodwebId,
  label: foodwebLabel,
  role: z.enum(FOODWEB_ROLES),
});
const foodwebEdge = z.strictObject({
  prey: foodwebId,
  predator: foodwebId,
});

interface RefinementIssueContext {
  addIssue(issue: {
    code: "custom";
    path: PropertyKey[];
    message: string;
  }): void;
}

function addFoodwebKernelIssue(
  params: unknown,
  ctx: RefinementIssueContext,
  prefix: readonly PropertyKey[] = [],
) {
  try {
    validateFoodwebParams(params);
  } catch (error) {
    const issue = error instanceof FoodwebInputError
      ? error
      : {
          path: "params",
          message: error instanceof Error ? error.message : "食物网参数无效",
        };
    const relative =
      issue.path === "params"
        ? ""
        : issue.path.replace(/^params\./, "");
    const path = [
      ...prefix,
      ...relative
        .split(".")
        .filter(Boolean)
        .map((segment) =>
          /^\d+$/.test(segment) ? Number(segment) : segment,
        ),
    ];
    const message = issue.message.startsWith(`${issue.path} `)
      ? issue.message.slice(issue.path.length + 1)
      : issue.message;
    ctx.addIssue({ code: "custom", path, message });
  }
}

const foodwebData = z
  .strictObject({
    species: z
      .array(foodwebSpecies)
      .min(FOODWEB_LIMITS.species.min)
      .max(FOODWEB_LIMITS.species.max),
    candidateEdges: z
      .array(foodwebEdge)
      .min(FOODWEB_LIMITS.candidateEdges.min)
      .max(FOODWEB_LIMITS.candidateEdges.max),
    edges: z
      .array(foodwebEdge)
      .max(FOODWEB_LIMITS.confirmedEdges.max),
  })
  .superRefine((data, ctx) => {
    addFoodwebKernelIssue(data, ctx);
  });

const foodwebState = z
  .strictObject({
    mode: modes,
    params: foodwebData,
    frame: z
      .int()
      .min(FOODWEB_LIMITS.demoFrame.min)
      .max(FOODWEB_LIMITS.demoFrame.max),
    targetConsumerId: foodwebId.optional(),
    removedSpeciesIds: z
      .array(foodwebId)
      .max(FOODWEB_LIMITS.removedSpecies.max)
      .optional(),
  })
  .superRefine((state, ctx) => {
    const speciesById = new Map(
      state.params.species.map((species) => [species.id, species]),
    );
    if (state.targetConsumerId !== undefined) {
      const target = speciesById.get(state.targetConsumerId);
      if (!target) {
        ctx.addIssue({
          code: "custom",
          path: ["targetConsumerId"],
          message: `引用了未知物种 ${JSON.stringify(state.targetConsumerId)}`,
        });
      } else if (target.role !== "consumer") {
        ctx.addIssue({
          code: "custom",
          path: ["targetConsumerId"],
          message: `须指向消费者，收到生产者 ${JSON.stringify(target.id)}`,
        });
      }
    }
    if (state.removedSpeciesIds) {
      const seen = new Set<string>();
      state.removedSpeciesIds.forEach((id, index) => {
        if (!speciesById.has(id)) {
          ctx.addIssue({
            code: "custom",
            path: ["removedSpeciesIds", index],
            message: `引用了未知物种 ${JSON.stringify(id)}`,
          });
        } else if (seen.has(id)) {
          ctx.addIssue({
            code: "custom",
            path: ["removedSpeciesIds", index],
            message: `与已移除物种重复（${id}）`,
          });
        }
        seen.add(id);
      });
    }
  });

const foodwebEnvelope = z.strictObject({
  version: z.literal(1),
  id: z.string().regex(/\S/),
  kind: z.literal("edu-sci-foodweb"),
  config: z.strictObject({ mode: modes.optional() }),
  data: foodwebData,
  state: foodwebState.optional(),
});

const sciCircuitData = z.strictObject({
  topology: z.enum(SCI_CIRCUIT_TOPOLOGIES),
  switchClosed: z.boolean(),
  branchSwitchClosed: z.boolean(),
  sample: z.enum(SCI_CIRCUIT_SAMPLES),
});

const sciShadowData = z.strictObject({
  sunAltitudeDeg: finiteNumber
    .min(SCI_SHADOW_LIMITS.sunAltitudeDeg.min)
    .max(SCI_SHADOW_LIMITS.sunAltitudeDeg.max),
  sunAzimuth: z.enum(SCI_SHADOW_AZIMUTHS),
  objectHeightCm: finiteNumber
    .min(SCI_SHADOW_LIMITS.objectHeightCm.min)
    .max(SCI_SHADOW_LIMITS.objectHeightCm.max),
});

const moonData = z.strictObject({angleDeg: finiteNumber.min(0).max(360)});
const moonEnvelope = envelope("edu-sci-moon", moonData).extend({
  state: z.strictObject({
    mode: modes, frame: z.int().min(0).max(8), params: moonData,
  }).optional(),
}).superRefine(({state}, ctx) => {
  if (state?.mode === "demo" && state.frame * 45 !== state.params.angleDeg)
    ctx.addIssue({code:"custom",path:["state","frame"],message:"演示帧与月相角不一致，每步应相隔 45°"});
});

export const schemas = {
  "edu-sci-moon": moonEnvelope,
  "edu-sci-heat": envelope("edu-sci-heat", heatData),
  "edu-sci-foodweb": foodwebEnvelope,
  "edu-sci-circuit": envelope("edu-sci-circuit", sciCircuitData),
  "edu-sci-shadow": envelope("edu-sci-shadow", sciShadowData),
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
