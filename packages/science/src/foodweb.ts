import { rangeError, type EduError } from "@cleverfengliang/core/errors";

export const FOODWEB_ROLES = ["producer", "consumer"] as const;
export type FoodwebRole = (typeof FOODWEB_ROLES)[number];

export interface FoodwebSpecies {
  id: string;
  label: string;
  role: FoodwebRole;
}

/** 有向边方向固定为被捕食者 -> 捕食者，即能量流向。 */
export interface FoodwebEdge {
  prey: string;
  predator: string;
}

export interface FoodwebParams {
  species: FoodwebSpecies[];
  candidateEdges: FoodwebEdge[];
  edges: FoodwebEdge[];
}

export interface FoodwebPathOptions {
  removedSpeciesIds?: readonly string[];
  maxPathNodes?: number;
}

export interface FoodwebPath {
  speciesIds: string[];
  edgeKeys: string[];
  nodeCount: number;
}

export interface FoodwebEvaluation {
  consumerId: string;
  consumerLabel: string;
  paths: FoodwebPath[];
  pathCount: number;
  foodSourceIds: string[];
  producerSourceIds: string[];
  activeSpeciesIds: string[];
  activeEdgeKeys: string[];
  hasAlternativePaths: boolean;
  summary: string;
}

export interface FoodwebPathChange {
  before: FoodwebPath[];
  after: FoodwebPath[];
  lost: FoodwebPath[];
  remaining: FoodwebPath[];
  beforeCount: number;
  afterCount: number;
  lostCount: number;
  alternativeRemains: boolean;
}

export const FOODWEB_DEMO_STEPS = 5;

export const FOODWEB_LIMITS = {
  species: { min: 6, max: 8 },
  candidateEdges: { min: 1, max: 32 },
  confirmedEdges: { min: 0, max: 32 },
  maxPathNodes: { min: 2, max: 8 },
  idLength: { min: 1, max: 40 },
  labelLength: { min: 1, max: 40 },
  removedSpecies: { min: 0, max: 8 },
  demoFrame: { min: 0, max: FOODWEB_DEMO_STEPS - 1 },
} as const;

export const FOODWEB_DEFAULT_MAX_PATH_NODES =
  FOODWEB_LIMITS.maxPathNodes.max;

export const FOODWEB_DEFAULT_PARAMS: FoodwebParams = {
  species: [
    { id: "phytoplankton", label: "浮游植物", role: "producer" },
    { id: "water-grass", label: "水草", role: "producer" },
    { id: "water-flea", label: "水蚤", role: "consumer" },
    { id: "shrimp", label: "小虾", role: "consumer" },
    { id: "small-fish", label: "小鱼", role: "consumer" },
    { id: "turtle", label: "水龟", role: "consumer" },
  ],
  candidateEdges: [
    { prey: "phytoplankton", predator: "water-flea" },
    { prey: "phytoplankton", predator: "shrimp" },
    { prey: "water-flea", predator: "shrimp" },
    { prey: "water-flea", predator: "small-fish" },
    { prey: "shrimp", predator: "small-fish" },
    { prey: "water-grass", predator: "turtle" },
  ],
  edges: [
    { prey: "phytoplankton", predator: "water-flea" },
    { prey: "phytoplankton", predator: "shrimp" },
    { prey: "water-flea", predator: "shrimp" },
    { prey: "water-flea", predator: "small-fish" },
    { prey: "shrimp", predator: "small-fish" },
    { prey: "water-grass", predator: "turtle" },
  ],
};

/** 内核直接调用时抛出的结构化错误，字段与 core-errors 的 EduError 一致。 */
export class FoodwebInputError extends Error implements EduError {
  readonly code: string;
  readonly path: string;
  readonly expected?: unknown;
  readonly received?: unknown;
  readonly hint: string;

  constructor(error: EduError) {
    super(error.message);
    this.name = "FoodwebInputError";
    this.code = error.code;
    this.path = error.path;
    this.expected = error.expected;
    this.received = error.received;
    this.hint = error.hint;
  }
}

const PARAM_KEYS = ["species", "candidateEdges", "edges"] as const;
const SPECIES_KEYS = ["id", "label", "role"] as const;
const EDGE_KEYS = ["prey", "predator"] as const;

function fail(error: EduError): never {
  throw new FoodwebInputError(error);
}

function assertRecord(
  value: unknown,
  path: string,
  allowedKeys: readonly string[],
  noun: string,
): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(
      rangeError(
        path,
        `须为${noun}对象`,
        {
          expected: { type: "object", allowedKeys },
          received: value,
          hint: `把 ${path} 设为只包含 ${allowedKeys.join("、")} 的对象`,
        },
        "INPUT",
      ),
    );
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!allowedKeys.includes(key)) {
      fail(
        rangeError(
          `${path}.${key}`,
          "是未声明字段",
          {
            expected: { allowedKeys },
            received: record[key],
            hint: `删除 ${path}.${key}；只保留 ${allowedKeys.join("、")}`,
          },
          "INPUT",
        ),
      );
    }
  }
  return record;
}

function assertCount(
  value: unknown,
  path: string,
  min: number,
  max: number,
  noun: string,
): asserts value is unknown[] {
  if (!Array.isArray(value)) {
    fail(
      rangeError(
        path,
        `须为${noun}数组`,
        {
          expected: { type: "array", minLength: min, maxLength: max },
          received: value,
          hint: `把 ${path} 设为包含 ${min}–${max} 项的数组`,
        },
        "INPUT",
      ),
    );
  }
  if (value.length < min || value.length > max) {
    fail(
      rangeError(
        path,
        `长度须为 ${min}–${max}`,
        {
          expected: { minLength: min, maxLength: max },
          received: value.length,
          hint: `把 ${path} 调整为 ${min}–${max} 项`,
        },
      ),
    );
  }
}

function assertText(
  value: unknown,
  path: string,
  max: number,
  noun: string,
): asserts value is string {
  if (
    typeof value !== "string" ||
    !/\S/.test(value) ||
    value.length > max
  ) {
    fail(
      rangeError(
        path,
        `须为 1–${max} 个字符的非空${noun}`,
        {
          expected: {
            type: "string",
            minLength: 1,
            maxLength: max,
            nonBlank: true,
          },
          received: value,
          hint: `把 ${path} 改为 1–${max} 个字符的非空文本`,
        },
        "INPUT",
      ),
    );
  }
}

function isFoodwebRole(value: unknown): value is FoodwebRole {
  return (
    typeof value === "string" &&
    (FOODWEB_ROLES as readonly string[]).includes(value)
  );
}

function assertSpecies(
  value: unknown,
  path: string,
): asserts value is FoodwebSpecies {
  const record = assertRecord(value, path, SPECIES_KEYS, "物种");
  assertText(record.id, `${path}.id`, FOODWEB_LIMITS.idLength.max, "标识");
  assertText(
    record.label,
    `${path}.label`,
    FOODWEB_LIMITS.labelLength.max,
    "名称",
  );
  if (!isFoodwebRole(record.role)) {
    fail(
      rangeError(
        `${path}.role`,
        `须为 ${FOODWEB_ROLES.join(" / ")} 之一`,
        {
          expected: { oneOf: FOODWEB_ROLES },
          received: record.role,
          hint: `把 ${path}.role 改为 producer 或 consumer`,
        },
        "INPUT",
      ),
    );
  }
}

function assertEdgeShape(
  value: unknown,
  path: string,
): asserts value is FoodwebEdge {
  const record = assertRecord(value, path, EDGE_KEYS, "边");
  assertText(record.prey, `${path}.prey`, FOODWEB_LIMITS.idLength.max, "猎物标识");
  assertText(
    record.predator,
    `${path}.predator`,
    FOODWEB_LIMITS.idLength.max,
    "捕食者标识",
  );
}

function validateEdgeReferences(
  edge: FoodwebEdge,
  path: string,
  speciesById: ReadonlyMap<string, FoodwebSpecies>,
): string {
  if (!speciesById.has(edge.prey)) {
    fail(
      rangeError(
        `${path}.prey`,
        `引用了未知物种 ${JSON.stringify(edge.prey)}`,
        {
          expected: { oneOf: [...speciesById.keys()] },
          received: edge.prey,
          hint: `把 ${path}.prey 改为 species 中已声明的物种 id`,
        },
        "INPUT",
      ),
    );
  }
  const predator = speciesById.get(edge.predator);
  if (!predator) {
    fail(
      rangeError(
        `${path}.predator`,
        `引用了未知物种 ${JSON.stringify(edge.predator)}`,
        {
          expected: { oneOf: [...speciesById.keys()] },
          received: edge.predator,
          hint: `把 ${path}.predator 改为 species 中已声明的物种 id`,
        },
        "INPUT",
      ),
    );
  }
  if (edge.prey === edge.predator) {
    fail(
      rangeError(
        path,
        `不允许自边 ${foodwebEdgeKey(edge)}`,
        {
          expected: { selfLoop: false },
          received: edge,
          hint: "把被捕食者与捕食者改为两个不同物种",
        },
        "INPUT",
      ),
    );
  }
  if (predator.role === "producer") {
    fail(
      rangeError(
        `${path}.predator`,
        `指向生产者 ${JSON.stringify(predator.id)}，生产者不能作为捕食者`,
        {
          expected: { role: "consumer" },
          received: predator.role,
          hint: "把捕食者改为 consumer，或删除这条能量边",
        },
        "INPUT",
      ),
    );
  }
  return foodwebEdgeKey(edge);
}

function findDirectedCycle(
  species: readonly FoodwebSpecies[],
  edges: readonly FoodwebEdge[],
): string[] | null {
  const adjacency = new Map<string, string[]>();
  for (const item of species) adjacency.set(item.id, []);
  for (const edge of edges) {
    adjacency.get(edge.prey)?.push(edge.predator);
  }

  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];

  const visit = (id: string): string[] | null => {
    state.set(id, 1);
    stack.push(id);
    for (const next of adjacency.get(id) ?? []) {
      const nextState = state.get(next) ?? 0;
      if (nextState === 1) {
        const start = stack.indexOf(next);
        return [...stack.slice(start), next];
      }
      if (nextState === 0) {
        const cycle = visit(next);
        if (cycle) return cycle;
      }
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };

  for (const item of species) {
    if ((state.get(item.id) ?? 0) === 0) {
      const cycle = visit(item.id);
      if (cycle) return cycle;
    }
  }
  return null;
}

export function foodwebEdgeKey(edge: FoodwebEdge): string {
  return `${edge.prey}->${edge.predator}`;
}

/** 校验食物网数据；与 contracts.ts 的 strictObject schema 保持同一语义。 */
export function validateFoodwebParams(
  params: unknown,
): asserts params is FoodwebParams {
  const record = assertRecord(params, "params", PARAM_KEYS, "食物网参数");

  const speciesRaw = record.species;
  assertCount(
    speciesRaw,
    "species",
    FOODWEB_LIMITS.species.min,
    FOODWEB_LIMITS.species.max,
    "物种",
  );
  const species: FoodwebSpecies[] = [];
  const speciesById = new Map<string, FoodwebSpecies>();
  for (let index = 0; index < speciesRaw.length; index++) {
    const item = speciesRaw[index];
    const path = `species.${index}`;
    assertSpecies(item, path);
    if (speciesById.has(item.id)) {
      fail(
        rangeError(
          `${path}.id`,
          `与已声明物种重复（${JSON.stringify(item.id)}）`,
          {
            expected: { unique: true },
            received: item.id,
            hint: `为 ${path}.id 使用唯一标识`,
          },
          "INPUT",
        ),
      );
    }
    species.push(item);
    speciesById.set(item.id, item);
  }
  const producerCount = species.filter((item) => item.role === "producer").length;
  const consumerCount = species.filter((item) => item.role === "consumer").length;
  if (producerCount === 0 || consumerCount === 0) {
    fail(
      rangeError(
        "species",
        "至少需要 1 个生产者和 1 个消费者",
        {
          expected: { producersMin: 1, consumersMin: 1 },
          received: { producers: producerCount, consumers: consumerCount },
          hint: "在 species 中补充生产者和消费者角色",
        },
        "INPUT",
      ),
    );
  }

  const candidatesRaw = record.candidateEdges;
  assertCount(
    candidatesRaw,
    "candidateEdges",
    FOODWEB_LIMITS.candidateEdges.min,
    FOODWEB_LIMITS.candidateEdges.max,
    "候选边",
  );
  const candidateEdges: FoodwebEdge[] = [];
  const candidateKeys = new Set<string>();
  for (let index = 0; index < candidatesRaw.length; index++) {
    const item = candidatesRaw[index];
    const path = `candidateEdges.${index}`;
    assertEdgeShape(item, path);
    const key = validateEdgeReferences(item, path, speciesById);
    if (candidateKeys.has(key)) {
      fail(
        rangeError(
          path,
          `与已声明候选边重复（${key}）`,
          {
            expected: { unique: true },
            received: item,
            hint: `删除重复的 ${path}`,
          },
          "INPUT",
        ),
      );
    }
    candidateEdges.push(item);
    candidateKeys.add(key);
  }

  const confirmedRaw = record.edges;
  assertCount(
    confirmedRaw,
    "edges",
    FOODWEB_LIMITS.confirmedEdges.min,
    FOODWEB_LIMITS.confirmedEdges.max,
    "已确认边",
  );
  const confirmedKeys = new Set<string>();
  for (let index = 0; index < confirmedRaw.length; index++) {
    const item = confirmedRaw[index];
    const path = `edges.${index}`;
    assertEdgeShape(item, path);
    const key = validateEdgeReferences(item, path, speciesById);
    if (!candidateKeys.has(key)) {
      fail(
        rangeError(
          path,
          `不在 candidateEdges 中（${key}）`,
          {
            expected: { subsetOf: "candidateEdges" },
            received: item,
            hint: `删除 ${path}，或先把这条边加入 candidateEdges`,
          },
          "INPUT",
        ),
      );
    }
    if (confirmedKeys.has(key)) {
      fail(
        rangeError(
          path,
          `与已确认边重复（${key}）`,
          {
            expected: { unique: true },
            received: item,
            hint: `删除重复的 ${path}`,
          },
          "INPUT",
        ),
      );
    }
    confirmedKeys.add(key);
  }

  const cycle = findDirectedCycle(species, candidateEdges);
  if (cycle) {
    fail(
      rangeError(
        "candidateEdges",
        `形成环：${cycle.join(" → ")}`,
        {
          expected: { acyclic: true },
          received: cycle,
          hint: "删除环中的一条候选边，使能量流只沿无环方向前进",
        },
        "INPUT",
      ),
    );
  }
}

function validatePathOptions(
  params: FoodwebParams,
  options: FoodwebPathOptions,
): { removed: Set<string>; maxPathNodes: number } {
  const rawRemoved = options.removedSpeciesIds ?? [];
  if (!Array.isArray(rawRemoved) || rawRemoved.length > params.species.length) {
    fail(
      rangeError(
        "removedSpeciesIds",
        `须为长度不超过 ${params.species.length} 的物种 id 数组`,
        {
          expected: {
            type: "array",
            maxLength: params.species.length,
          },
          received: rawRemoved,
          hint: "只列出当前图中已声明的物种 id",
        },
        "INPUT",
      ),
    );
  }
  const known = new Set(params.species.map((species) => species.id));
  const removed = new Set<string>();
  for (let index = 0; index < rawRemoved.length; index++) {
    const id = rawRemoved[index];
    if (typeof id !== "string" || !known.has(id)) {
      fail(
        rangeError(
          `removedSpeciesIds.${index}`,
          `引用了未知物种 ${JSON.stringify(id)}`,
          {
            expected: { oneOf: [...known] },
            received: id,
            hint: `把 removedSpeciesIds.${index} 改为已声明的物种 id`,
          },
          "INPUT",
        ),
      );
    }
    if (removed.has(id)) {
      fail(
        rangeError(
          `removedSpeciesIds.${index}`,
          `与已移除物种重复（${id}）`,
          {
            expected: { unique: true },
            received: id,
            hint: "删除重复的移除物种 id",
          },
          "INPUT",
        ),
      );
    }
    removed.add(id);
  }

  const rawMax = options.maxPathNodes ?? FOODWEB_DEFAULT_MAX_PATH_NODES;
  if (
    !Number.isInteger(rawMax) ||
    rawMax < FOODWEB_LIMITS.maxPathNodes.min ||
    rawMax > FOODWEB_LIMITS.maxPathNodes.max
  ) {
    fail(
      rangeError(
        "maxPathNodes",
        `须为 ${FOODWEB_LIMITS.maxPathNodes.min}–${FOODWEB_LIMITS.maxPathNodes.max} 的整数`,
        {
          expected: {
            type: "integer",
            min: FOODWEB_LIMITS.maxPathNodes.min,
            max: FOODWEB_LIMITS.maxPathNodes.max,
          },
          received: rawMax,
          hint: "把 maxPathNodes 设为 2–8 的整数",
        },
      ),
    );
  }
  return { removed, maxPathNodes: rawMax };
}

function assertConsumer(
  params: FoodwebParams,
  consumerId: unknown,
  path = "consumerId",
): FoodwebSpecies {
  if (typeof consumerId !== "string") {
    fail(
      rangeError(
        path,
        "须为消费者物种 id",
        {
          expected: { type: "string", role: "consumer" },
          received: consumerId,
          hint: `把 ${path} 设为 species 中的 consumer id`,
        },
        "INPUT",
      ),
    );
  }
  const species = params.species.find((item) => item.id === consumerId);
  if (!species) {
    fail(
      rangeError(
        path,
        `引用了未知物种 ${JSON.stringify(consumerId)}`,
        {
          expected: { oneOf: params.species.map((item) => item.id) },
          received: consumerId,
          hint: `把 ${path} 改为 species 中已声明的物种 id`,
        },
        "INPUT",
      ),
    );
  }
  if (species.role !== "consumer") {
    fail(
      rangeError(
        path,
        `须指向消费者，收到生产者 ${JSON.stringify(species.id)}`,
        {
          expected: { role: "consumer" },
          received: species.role,
          hint: "选择一个 consumer 物种作为路径终点",
        },
        "INPUT",
      ),
    );
  }
  return species;
}

function activeGraph(
  params: FoodwebParams,
  removed: ReadonlySet<string>,
): { activeSpecies: Set<string>; adjacency: Map<string, string[]>; activeEdgeKeys: string[] } {
  const activeSpecies = new Set(
    params.species
      .filter((species) => !removed.has(species.id))
      .map((species) => species.id),
  );
  const confirmedKeys = new Set(params.edges.map(foodwebEdgeKey));
  const adjacency = new Map<string, string[]>();
  for (const id of activeSpecies) adjacency.set(id, []);
  const activeEdgeKeys: string[] = [];
  for (const edge of params.candidateEdges) {
    const key = foodwebEdgeKey(edge);
    if (
      !confirmedKeys.has(key) ||
      !activeSpecies.has(edge.prey) ||
      !activeSpecies.has(edge.predator)
    ) {
      continue;
    }
    adjacency.get(edge.prey)?.push(edge.predator);
    activeEdgeKeys.push(key);
  }
  return { activeSpecies, adjacency, activeEdgeKeys };
}

function enumerateWithValidatedOptions(
  params: FoodwebParams,
  consumerId: string,
  removed: ReadonlySet<string>,
  maxPathNodes: number,
): FoodwebPath[] {
  if (removed.has(consumerId)) return [];
  const { activeSpecies, adjacency } = activeGraph(params, removed);
  const paths: FoodwebPath[] = [];

  const walk = (current: string, trail: string[], visited: Set<string>) => {
    if (current === consumerId) {
      if (trail.length > 1) {
        paths.push({
          speciesIds: [...trail],
          edgeKeys: trail.slice(1).map((id, index) =>
            `${trail[index]}->${id}`,
          ),
          nodeCount: trail.length,
        });
      }
      return;
    }
    if (trail.length >= maxPathNodes) return;
    for (const next of adjacency.get(current) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      trail.push(next);
      walk(next, trail, visited);
      trail.pop();
      visited.delete(next);
    }
  };

  for (const species of params.species) {
    if (
      species.role !== "producer" ||
      !activeSpecies.has(species.id)
    ) {
      continue;
    }
    const visited = new Set<string>([species.id]);
    walk(species.id, [species.id], visited);
  }
  const speciesOrder = new Map(
    params.species.map((species, index) => [species.id, index]),
  );
  paths.sort((a, b) => {
    if (a.nodeCount !== b.nodeCount) return a.nodeCount - b.nodeCount;
    const shared = Math.min(a.speciesIds.length, b.speciesIds.length);
    for (let index = 0; index < shared; index++) {
      const difference =
        (speciesOrder.get(a.speciesIds[index]) ?? 0) -
        (speciesOrder.get(b.speciesIds[index]) ?? 0);
      if (difference !== 0) return difference;
    }
    return a.speciesIds.length - b.speciesIds.length;
  });
  return paths;
}

/** 枚举所有从存活生产者到指定消费者的简单路径，路径节点数不超过上限。 */
export function enumerateFoodwebPaths(
  params: FoodwebParams,
  consumerId: string,
  options: FoodwebPathOptions = {},
): FoodwebPath[] {
  validateFoodwebParams(params);
  assertConsumer(params, consumerId);
  const { removed, maxPathNodes } = validatePathOptions(params, options);
  return enumerateWithValidatedOptions(
    params,
    consumerId,
    removed,
    maxPathNodes,
  );
}

function sourceIdsForConsumer(
  params: FoodwebParams,
  consumerId: string,
  removed: ReadonlySet<string>,
): string[] {
  if (removed.has(consumerId)) return [];
  const incoming = new Set(
    params.edges
      .filter(
        (edge) =>
          edge.predator === consumerId &&
          !removed.has(edge.prey) &&
          !removed.has(edge.predator),
      )
      .map((edge) => edge.prey),
  );
  return params.species
    .filter((species) => incoming.has(species.id))
    .map((species) => species.id);
}

/** 指定消费者的直接食物来源集合（按物种声明顺序去重）。 */
export function foodSourcesForConsumer(
  params: FoodwebParams,
  consumerId: string,
  removedSpeciesIds: readonly string[] = [],
): string[] {
  validateFoodwebParams(params);
  assertConsumer(params, consumerId);
  const { removed } = validatePathOptions(params, { removedSpeciesIds });
  return sourceIdsForConsumer(params, consumerId, removed);
}

function labelsForIds(
  ids: readonly string[],
  speciesById: ReadonlyMap<string, FoodwebSpecies>,
): string {
  if (ids.length === 0) return "无";
  return ids.map((id) => speciesById.get(id)?.label ?? id).join("、");
}

export function evaluateFoodweb(
  params: FoodwebParams,
  consumerId: string,
  options: FoodwebPathOptions = {},
): FoodwebEvaluation {
  validateFoodwebParams(params);
  const consumer = assertConsumer(params, consumerId);
  const { removed, maxPathNodes } = validatePathOptions(params, options);
  const paths = enumerateWithValidatedOptions(
    params,
    consumerId,
    removed,
    maxPathNodes,
  );
  const foodSourceIds = sourceIdsForConsumer(params, consumerId, removed);
  const speciesById = new Map(
    params.species.map((species) => [species.id, species]),
  );
  const producerSources = new Set(
    paths.map((path) => path.speciesIds[0]),
  );
  const producerSourceIds = params.species
    .filter((species) => producerSources.has(species.id))
    .map((species) => species.id);
  const graph = activeGraph(params, removed);
  const summary = paths.length > 0
    ? `目标${consumer.label}：${paths.length} 条生产者路径，直接食物来源 ${labelsForIds(foodSourceIds, speciesById)}；可达生产者 ${labelsForIds(producerSourceIds, speciesById)}。`
    : foodSourceIds.length > 0
      ? `目标${consumer.label}：0 条生产者路径，直接食物来源 ${labelsForIds(foodSourceIds, speciesById)}；这些来源暂未连接到存活生产者。`
      : `目标${consumer.label}：0 条生产者路径，当前没有确认的食物来源。`;

  return {
    consumerId,
    consumerLabel: consumer.label,
    paths,
    pathCount: paths.length,
    foodSourceIds,
    producerSourceIds,
    activeSpeciesIds: [...graph.activeSpecies],
    activeEdgeKeys: graph.activeEdgeKeys,
    hasAlternativePaths: paths.length > 1,
    summary,
  };
}

function comparePathSets(
  before: FoodwebPath[],
  after: FoodwebPath[],
): FoodwebPathChange {
  const pathIdentity = (path: FoodwebPath) =>
    `${path.speciesIds.join(">")}|${path.edgeKeys.join(",")}`;
  const afterIds = new Set(after.map(pathIdentity));
  const lost = before.filter((path) => !afterIds.has(pathIdentity(path)));
  return {
    before,
    after,
    lost,
    remaining: after,
    beforeCount: before.length,
    afterCount: after.length,
    lostCount: lost.length,
    alternativeRemains: after.length > 0,
  };
}

/** 比较移除一条边前后的生产者路径。移除候选但未确认的边不改变结果。 */
export function changeAfterRemovingEdge(
  params: FoodwebParams,
  consumerId: string,
  edge: FoodwebEdge,
  options: FoodwebPathOptions = {},
): FoodwebPathChange {
  validateFoodwebParams(params);
  assertConsumer(params, consumerId);
  assertEdgeShape(edge, "edge");
  const speciesById = new Map(
    params.species.map((species) => [species.id, species]),
  );
  const key = validateEdgeReferences(edge, "edge", speciesById);
  const { removed, maxPathNodes } = validatePathOptions(params, options);
  const before = enumerateWithValidatedOptions(
    params,
    consumerId,
    removed,
    maxPathNodes,
  );
  const afterParams: FoodwebParams = {
    species: params.species,
    candidateEdges: params.candidateEdges,
    edges: params.edges.filter((item) => foodwebEdgeKey(item) !== key),
  };
  const after = enumerateWithValidatedOptions(
    afterParams,
    consumerId,
    removed,
    maxPathNodes,
  );
  return comparePathSets(before, after);
}

/** 比较额外移除一个物种前后的生产者路径。 */
export function changeAfterRemovingSpecies(
  params: FoodwebParams,
  consumerId: string,
  speciesId: string,
  options: FoodwebPathOptions = {},
): FoodwebPathChange {
  validateFoodwebParams(params);
  assertConsumer(params, consumerId);
  if (!params.species.some((species) => species.id === speciesId)) {
    fail(
      rangeError(
        "speciesId",
        `引用了未知物种 ${JSON.stringify(speciesId)}`,
        {
          expected: { oneOf: params.species.map((species) => species.id) },
          received: speciesId,
          hint: "把 speciesId 改为 species 中已声明的物种 id",
        },
        "INPUT",
      ),
    );
  }
  const { removed, maxPathNodes } = validatePathOptions(params, options);
  const before = enumerateWithValidatedOptions(
    params,
    consumerId,
    removed,
    maxPathNodes,
  );
  const afterRemoved = new Set(removed);
  afterRemoved.add(speciesId);
  const after = enumerateWithValidatedOptions(
    params,
    consumerId,
    afterRemoved,
    maxPathNodes,
  );
  return comparePathSets(before, after);
}

/** 选择一个适合作为面板默认追踪目标的消费者，优先路径最多的物种。 */
export function defaultFoodwebConsumerId(params: FoodwebParams): string {
  validateFoodwebParams(params);
  const consumers = params.species.filter(
    (species) => species.role === "consumer",
  );
  let best = consumers[0].id;
  let bestCount = -1;
  for (const consumer of consumers) {
    const count = enumerateWithValidatedOptions(
      params,
      consumer.id,
      new Set(),
      FOODWEB_DEFAULT_MAX_PATH_NODES,
    ).length;
    if (count > bestCount) {
      best = consumer.id;
      bestCount = count;
    }
  }
  return best;
}
