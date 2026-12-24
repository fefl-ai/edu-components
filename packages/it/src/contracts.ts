import { z } from "zod";
import { describeIssue, kindError, type EduError } from "@cleverfengliang/core/errors";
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
const pixelDots = z
  .array(z.union([z.literal(0), z.literal(1)]))
  .min(1)
  .max(4096)
  .optional();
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
const recordItem = z.strictObject({
  id: z.string().regex(/\S/),
  category: z.string().regex(/\S/),
  x: number,
  y: number,
  label: z.string().optional(),
});
const brushBox = z.strictObject({
  x0: number,
  y0: number,
  x1: number,
  y1: number,
});
const scaleMode = z.enum(["linear", "log"]);
const clusterPoint = z.strictObject({
  id: z.string().regex(/\S/),
  x: number,
  y: number,
  cluster: z.int().nonnegative().optional(),
});
const clusterCenter = z.strictObject({
  id: z.string().regex(/\S/),
  x: number,
  y: number,
});
const basketRecord = z.strictObject({
  id: z.string().regex(/\S/),
  items: z.array(z.string().regex(/\S/)).min(1),
  label: z.string().optional(),
});
const knnSample = z.strictObject({
  id: z.string().regex(/\S/),
  x: number,
  y: number,
  label: z.string().regex(/\S/),
});
const knnQuery = z.strictObject({ x: number, y: number });
const cleanRecord = z.strictObject({
  id: z.string().regex(/\S/),
  code: z.string().regex(/\S/),
  name: z.string().regex(/\S/),
  phone: z.string().regex(/\S/),
  score: number.nullable(),
});
const streamEvent = z.strictObject({
  id: z.string().regex(/\S/),
  group: z.string().regex(/\S/),
  value: number,
});
const pathNode = z.strictObject({
  id: z.string().regex(/\S/),
  label: z.string().regex(/\S/),
  x: number,
  y: number,
});
const pathEdge = z.strictObject({
  id: z.string().regex(/\S/),
  from: z.string().regex(/\S/),
  to: z.string().regex(/\S/),
  weight: number.min(0).nullable(),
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
  "edu-scatter": envelope(
    "edu-scatter",
    z.strictObject({
      records: z.array(recordItem).min(1).max(200),
    }),
  ).extend({
    config: z.strictObject({
      mode: modes.optional(),
      xLabel: z.string().regex(/\S/).optional(),
      yLabel: z.string().regex(/\S/).optional(),
    }),
    state: state(
      z.strictObject({
        scale: scaleMode,
        brush: brushBox.nullable(),
        activeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-record-table": envelope(
    "edu-record-table",
    z.strictObject({
      records: z.array(recordItem).min(0).max(200),
    }),
  ).extend({
    config: z.strictObject({
      mode: modes.optional(),
      xLabel: z.string().regex(/\S/).optional(),
      yLabel: z.string().regex(/\S/).optional(),
      categoryLabel: z.string().regex(/\S/).optional(),
    }),
    state: state(
      z.strictObject({
        activeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-linked-analysis": envelope(
    "edu-linked-analysis",
    z.strictObject({
      records: z.array(recordItem).min(1).max(200),
    }),
  ).extend({
    config: z.strictObject({
      mode: modes.optional(),
      xLabel: z.string().regex(/\S/).optional(),
      yLabel: z.string().regex(/\S/).optional(),
      categoryLabel: z.string().regex(/\S/).optional(),
    }),
    state: state(
      z.strictObject({
        scale: scaleMode,
        categories: z.array(z.string().regex(/\S/)),
        brush: brushBox.nullable(),
        activeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-clustering": envelope(
    "edu-clustering",
    z.strictObject({
      points: z.array(clusterPoint).min(1).max(50),
      centers: z.array(clusterCenter).min(1).max(5),
    }),
  ).extend({
    state: state(
      z.strictObject({
        points: z.array(clusterPoint).min(1).max(50),
        centers: z.array(clusterCenter).min(1).max(5),
        activeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-association": envelope(
    "edu-association",
    z.strictObject({
      records: z.array(basketRecord).min(1).max(200),
    }),
  ).extend({
    state: state(
      z.strictObject({
        antecedent: z.string().regex(/\S/),
        consequent: z.string().regex(/\S/),
        scope: z.enum(["all", "antecedent", "both"]),
        activeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-knn": envelope(
    "edu-knn",
    z.strictObject({
      samples: z.array(knnSample).min(1).max(60),
      query: knnQuery,
      k: z.int().min(1).max(15).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        k: z.int().min(1).max(15),
        query: knnQuery,
        samples: z.array(knnSample).min(1).max(60),
        activeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-cleaning": envelope(
    "edu-cleaning",
    z.strictObject({
      records: z.array(cleanRecord).min(1).max(100),
    }),
  ).extend({
    state: state(
      z.strictObject({
        fillMissing: z.boolean(),
        dedupe: z.boolean(),
        codeType: z.enum(["text", "number"]),
        mask: z.boolean(),
        activeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-stream-sampling": envelope(
    "edu-stream-sampling",
    z.strictObject({
      events: z.array(streamEvent).min(1).max(100),
      rate: integer(1, 8),
      capacity: integer(1, 8),
      policy: z.enum(["uniform", "biased"]).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        rate: z.int().min(1).max(8),
        capacity: z.int().min(1).max(8),
        policy: z.enum(["uniform", "biased"]),
      }),
    ).optional(),
  }),
  "edu-pathfinding": envelope(
    "edu-pathfinding",
    z.strictObject({
      nodes: z.array(pathNode).min(2).max(20),
      edges: z.array(pathEdge).min(1).max(40),
      startId: z.string().regex(/\S/).optional(),
      goalId: z.string().regex(/\S/).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        edges: z.array(pathEdge).min(1).max(40),
        selectedEdgeId: z.string().nullable(),
      }),
    ).optional(),
  }),
  "edu-sequence": envelope(
    "edu-sequence",
    z.strictObject({
      first: z.string().regex(/\S/).optional(),
      second: z.string().regex(/\S/).optional(),
      convertInt: z.boolean().optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        first: z.string().regex(/\S/),
        second: z.string().regex(/\S/),
        convertInt: z.boolean(),
      }),
    ).optional(),
  }),
  "edu-flowchart": envelope(
    "edu-flowchart",
    z.strictObject({
      limit: integer(0, 10),
      budget: integer(1, 30),
      missingFalseBranch: z.boolean().optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        limit: z.int().min(0).max(10),
        budget: z.int().min(1).max(30),
        missingFalseBranch: z.boolean(),
      }),
    ).optional(),
  }),
  "edu-encoding": envelope(
    "edu-encoding",
    z.strictObject({
      adapter: z.enum(["utf8", "bitmap"]).optional(),
      text: z.string().min(1).max(32).optional(),
      width: integer(1, 64),
      height: integer(1, 64),
      bitDepth: z.union([z.literal(1), z.literal(8), z.literal(24)]).optional(),
      dots: pixelDots,
    }),
  ).extend({
    state: state(
      z.strictObject({
        adapter: z.enum(["utf8", "bitmap"]),
        text: z.string().min(1).max(32),
        width: z.int().min(1).max(64),
        height: z.int().min(1).max(64),
        bitDepth: z.union([z.literal(1), z.literal(8), z.literal(24)]),
        selectedByte: z.int().nonnegative(),
        dots: pixelDots,
      }),
    ).optional(),
  }),
  "edu-binary": envelope(
    "edu-binary",
    z.strictObject({
      bits: z.array(z.union([z.literal(0), z.literal(1)])).length(8).optional(),
      flipped: z.array(z.int().min(0).max(7)).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        bits: z.array(z.union([z.literal(0), z.literal(1)])).length(8),
        flipped: z.array(z.int().min(0).max(7)),
      }),
    ).optional(),
  }),
  "edu-sort-search": envelope(
    "edu-sort-search",
    z.strictObject({
      algo: z.enum(["bubble", "selection", "insertion", "linear", "binary"]).optional(),
      array: z.array(number).min(2).max(12).optional(),
      target: number.optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        algo: z.enum(["bubble", "selection", "insertion", "linear", "binary"]),
        array: z.array(number).min(2).max(12),
        target: number,
      }),
    ).optional(),
  }),
  "edu-structures": envelope(
    "edu-structures",
    z.strictObject({
      kind: z.enum(["stack", "queue", "linked-list", "binary-tree"]).optional(),
      items: z.array(z.string().regex(/\S/)).max(10).optional(),
      wrongOrder: z.boolean().optional(),
      treeOrder: z.enum(["preorder", "inorder", "postorder", "levelorder"]).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        kind: z.enum(["stack", "queue", "linked-list", "binary-tree"]),
        items: z.array(z.string().regex(/\S/)).max(10),
        wrongOrder: z.boolean(),
        treeOrder: z.enum(["preorder", "inorder", "postorder", "levelorder"]),
      }),
    ).optional(),
  }),
  "edu-network": envelope(
    "edu-network",
    z.strictObject({
      dataBytes: integer(100, 6000),
      mtu: integer(200, 1500),
      ttl: integer(1, 8),
      linkBroken: z.boolean().optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        dataBytes: z.int().min(100).max(6000),
        mtu: z.int().min(200).max(1500),
        ttl: z.int().min(1).max(8),
        linkBroken: z.boolean(),
      }),
    ).optional(),
  }),
  "edu-control-loop": envelope(
    "edu-control-loop",
    z.strictObject({
      controlMode: z.enum(["open", "closed"]).optional(),
      target: number.min(15).max(35).optional(),
      hysteresis: number.min(0).max(5).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        controlMode: z.enum(["open", "closed"]),
        target: number.min(15).max(35),
        hysteresis: number.min(0).max(5),
      }),
    ).optional(),
  }),
  "edu-security": envelope(
    "edu-security",
    z.strictObject({
      plaintext: z.string().min(1).max(64).optional(),
      shift: integer(0, 25),
      tampered: z.boolean().optional(),
      password: z.string().min(1).max(32).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        plaintext: z.string().min(1).max(64),
        shift: z.int().min(0).max(25),
        tampered: z.boolean(),
        password: z.string().min(1).max(32),
      }),
    ).optional(),
  }),
  "edu-qa-rules": envelope(
    "edu-qa-rules",
    z.strictObject({
      query: z.string().max(80).optional(),
      counterexample: z.boolean().optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        query: z.string().max(80),
        counterexample: z.boolean(),
      }),
    ).optional(),
  }),
  "edu-logic-cpu": envelope(
    "edu-logic-cpu",
    z.strictObject({
      tab: z.enum(["gates", "cpu"]).optional(),
      gate: z.enum(["AND", "OR", "NOT", "XOR", "HALF_ADDER"]).optional(),
      a: z.union([z.literal(0), z.literal(1)]).optional(),
      b: z.union([z.literal(0), z.literal(1)]).optional(),
    }),
  ).extend({
    state: state(
      z.strictObject({
        tab: z.enum(["gates", "cpu"]),
        gate: z.enum(["AND", "OR", "NOT", "XOR", "HALF_ADDER"]),
        a: z.union([z.literal(0), z.literal(1)]),
        b: z.union([z.literal(0), z.literal(1)]),
      }),
    ).optional(),
  }),
  "edu-recursion": envelope(
    "edu-recursion",
    z.strictObject({
      algorithm: z.enum(["factorial", "fibonacci"]),
      n: z.int().min(0).max(7),
    }),
  ),
};
export const schemas = schemasInternal;
export type Kind = keyof typeof schemas;
export type ComponentInput<K extends Kind = Kind> = z.input<
  (typeof schemas)[K]
>;
export function validateInput(input: unknown, expected?: string): EduError | null {
  const kind = (input as { kind?: unknown })?.kind;
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(schemas, kind) ||
    (expected && kind !== expected)
  )
    return kindError(kind, expected);
  const parsed = schemas[kind as Kind].safeParse(input);
  if (parsed.success) return null;
  const issue = parsed.error.issues[0];
  const path = [
    ...issue.path,
    ...(issue.code === "unrecognized_keys" ? [issue.keys[0]] : []),
  ].join(".");
  const code =
    kind === "edu-waveform" && path.startsWith("data.samples")
      ? "SERIES"
      : "SCHEMA";
  return describeIssue(issue, input, code);
}
