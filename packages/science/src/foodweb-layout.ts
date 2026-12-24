import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import {
  FOODWEB_DEFAULT_PARAMS,
  FOODWEB_DEMO_STEPS,
  FoodwebInputError,
  changeAfterRemovingEdge,
  defaultFoodwebConsumerId,
  evaluateFoodweb,
  foodwebEdgeKey,
  type FoodwebEdge,
  type FoodwebParams,
  type FoodwebSpecies,
} from "./foodweb.ts";

export interface ScienceFoodwebState {
  mode: "interactive" | "demo";
  frame: number;
  params: FoodwebParams;
  targetConsumerId: string;
  removedSpeciesIds: string[];
}

export type FoodwebDemoId =
  | "full-web"
  | "removed-edge"
  | "alternative"
  | "removed-producer"
  | "collapse";

export interface FoodwebDemoFrame {
  id: FoodwebDemoId;
  label: string;
  question: string;
  params: FoodwebParams;
  targetConsumerId: string;
  removedSpeciesIds: string[];
}

export interface GraphNodeLayout {
  species: FoodwebSpecies;
  x: number;
  y: number;
  level: number;
}

export interface GraphLayout {
  nodes: GraphNodeLayout[];
  nodeById: Map<string, GraphNodeLayout>;
}

export const LAST_DEMO_FRAME = FOODWEB_DEMO_STEPS - 1;
export const GRAPH = {
  width: 920,
  height: 440,
  left: 90,
  right: 830,
  top: 72,
  bottom: 368,
  nodeWidth: 132,
  nodeHeight: 54,
  maxLevel: 3,
} as const;

export function cloneEdge(edge: FoodwebEdge): FoodwebEdge {
  return { prey: edge.prey, predator: edge.predator };
}

export function cloneParams(params: FoodwebParams): FoodwebParams {
  return {
    species: params.species.map((species) => ({ ...species })),
    candidateEdges: params.candidateEdges.map(cloneEdge),
    edges: params.edges.map(cloneEdge),
  };
}

export function cloneState(state: ScienceFoodwebState): ScienceFoodwebState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneParams(state.params),
    targetConsumerId: state.targetConsumerId,
    removedSpeciesIds: [...state.removedSpeciesIds],
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function defaultTargetFor(
  params: FoodwebParams,
  removedSpeciesIds: readonly string[],
): string {
  const preferred = defaultFoodwebConsumerId(params);
  if (!removedSpeciesIds.includes(preferred)) return preferred;
  const activeConsumer = params.species.find(
    (species) =>
      species.role === "consumer" &&
      !removedSpeciesIds.includes(species.id),
  );
  return (
    activeConsumer?.id ??
    params.species.find((species) => species.role === "consumer")!.id
  );
}

export function shortLabel(label: string, max = 5): string {
  return label.length > max ? `${label.slice(0, max)}…` : label;
}

export function labelsFor(
  ids: readonly string[],
  speciesById: ReadonlyMap<string, FoodwebSpecies>,
): string {
  if (ids.length === 0) return "无";
  return ids.map((id) => speciesById.get(id)?.label ?? id).join("、");
}

export function buildGraphLayout(params: FoodwebParams): GraphLayout {
  const levelById = new Map<string, number>();
  for (const species of params.species) {
    if (species.role === "producer") levelById.set(species.id, 0);
  }

  for (let pass = 0; pass < params.species.length; pass++) {
    let changed = false;
    for (const edge of params.candidateEdges) {
      const preyLevel = levelById.get(edge.prey);
      if (preyLevel === undefined) continue;
      const nextLevel = Math.min(GRAPH.maxLevel, preyLevel + 1);
      if ((levelById.get(edge.predator) ?? -1) < nextLevel) {
        levelById.set(edge.predator, nextLevel);
        changed = true;
      }
    }
    if (!changed) break;
  }

  for (const species of params.species) {
    if (!levelById.has(species.id)) levelById.set(species.id, 1);
  }

  const maxLevel = Math.max(1, ...levelById.values());
  const columns = new Map<number, FoodwebSpecies[]>();
  for (const species of params.species) {
    const level = levelById.get(species.id) ?? 1;
    const column = columns.get(level) ?? [];
    column.push(species);
    columns.set(level, column);
  }

  const nodes: GraphNodeLayout[] = [];
  for (const species of params.species) {
    const level = levelById.get(species.id) ?? 1;
    const column = columns.get(level) ?? [species];
    const index = column.findIndex((item) => item.id === species.id);
    const x =
      GRAPH.left + (level / maxLevel) * (GRAPH.right - GRAPH.left);
    const usableY = GRAPH.bottom - GRAPH.top;
    const y =
      GRAPH.top + ((index + 1) / (column.length + 1)) * usableY;
    nodes.push({ species, x, y, level });
  }

  return {
    nodes,
    nodeById: new Map(nodes.map((node) => [node.species.id, node])),
  };
}

function boundaryPoint(
  from: { x: number; y: number },
  to: { x: number; y: number },
  halfWidth: number,
  halfHeight: number,
): { x: number; y: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return { x: from.x, y: from.y };
  const scale =
    1 /
    Math.max(
      Math.abs(dx) / halfWidth,
      Math.abs(dy) / halfHeight,
    );
  return {
    x: Number((from.x + dx * scale).toFixed(2)),
    y: Number((from.y + dy * scale).toFixed(2)),
  };
}

export function edgeCoordinates(
  edge: FoodwebEdge,
  nodeById: ReadonlyMap<string, GraphNodeLayout>,
): { x1: number; y1: number; x2: number; y2: number } {
  const prey = nodeById.get(edge.prey)!;
  const predator = nodeById.get(edge.predator)!;
  const start = boundaryPoint(
    prey,
    predator,
    GRAPH.nodeWidth / 2 + 4,
    GRAPH.nodeHeight / 2 + 4,
  );
  const end = boundaryPoint(
    predator,
    prey,
    GRAPH.nodeWidth / 2 + 11,
    GRAPH.nodeHeight / 2 + 11,
  );
  return { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
}

function chooseDemoEdge(
  params: FoodwebParams,
  targetConsumerId: string,
): FoodwebEdge {
  const evaluation = evaluateFoodweb(params, targetConsumerId);
  const pathEdgeKeys = [
    ...new Set(evaluation.paths.flatMap((path) => path.edgeKeys)),
  ];
  let bestEdge: FoodwebEdge | null = null;
  let bestAfterCount = -1;
  let bestLostCount = Number.POSITIVE_INFINITY;
  for (const key of pathEdgeKeys) {
    const edge = params.candidateEdges.find(
      (item) => foodwebEdgeKey(item) === key,
    );
    if (!edge) continue;
    const change = changeAfterRemovingEdge(params, targetConsumerId, edge);
    if (change.lostCount === 0) continue;
    if (
      change.afterCount > bestAfterCount ||
      (change.afterCount === bestAfterCount &&
        change.lostCount < bestLostCount)
    ) {
      bestEdge = edge;
      bestAfterCount = change.afterCount;
      bestLostCount = change.lostCount;
    }
  }
  return cloneEdge(bestEdge ?? params.candidateEdges[0]);
}

export function buildFoodwebDemoFrames(
  params: FoodwebParams,
  preferredTarget?: string,
): FoodwebDemoFrame[] {
  const fullParams: FoodwebParams = {
    species: params.species.map((species) => ({ ...species })),
    candidateEdges: params.candidateEdges.map(cloneEdge),
    edges: params.candidateEdges.map(cloneEdge),
  };
  const preferred = params.species.find(
    (species) =>
      species.id === preferredTarget && species.role === "consumer",
  );
  const targetConsumerId =
    preferred?.id ?? defaultFoodwebConsumerId(fullParams);
  const target = fullParams.species.find(
    (species) => species.id === targetConsumerId,
  )!;
  const before = evaluateFoodweb(fullParams, targetConsumerId);
  const removedEdge = chooseDemoEdge(fullParams, targetConsumerId);
  const removedEdgeKey = foodwebEdgeKey(removedEdge);
  const afterEdgeParams: FoodwebParams = {
    species: fullParams.species.map((species) => ({ ...species })),
    candidateEdges: fullParams.candidateEdges.map(cloneEdge),
    edges: fullParams.edges
      .filter((edge) => foodwebEdgeKey(edge) !== removedEdgeKey)
      .map(cloneEdge),
  };
  const afterEdge = evaluateFoodweb(afterEdgeParams, targetConsumerId);
  const producerIds =
    afterEdge.producerSourceIds.length > 0
      ? [...afterEdge.producerSourceIds]
      : before.producerSourceIds.length > 0
        ? [...before.producerSourceIds]
        : afterEdgeParams.species
            .filter((species) => species.role === "producer")
            .map((species) => species.id);
  const speciesById = new Map(
    fullParams.species.map((species) => [species.id, species]),
  );
  const preyLabel = speciesById.get(removedEdge.prey)?.label ?? removedEdge.prey;
  const predatorLabel =
    speciesById.get(removedEdge.predator)?.label ?? removedEdge.predator;
  const producerLabels = producerIds
    .map((id) => speciesById.get(id)?.label ?? id)
    .join("、");

  const frame = (
    id: FoodwebDemoId,
    label: string,
    question: string,
    frameParams: FoodwebParams,
    removedSpeciesIds: string[],
  ): FoodwebDemoFrame => ({
    id,
    label,
    question,
    params: cloneParams(frameParams),
    targetConsumerId,
    removedSpeciesIds: [...removedSpeciesIds],
  });

  return [
    frame(
      "full-web",
      "完整网",
      `观察完整食物网：从生产者到${target.label}一共有几条路径？`,
      fullParams,
      [],
    ),
    frame(
      "removed-edge",
      "移除一条边",
      `取消候选边「${preyLabel} → ${predatorLabel}」后，先预测路径数会怎样变化。`,
      afterEdgeParams,
      [],
    ),
    frame(
      "alternative",
      "仍有替代",
      `核对剩余路径：即使少了一条边，是否仍有替代食物来源支撑到${target.label}？`,
      afterEdgeParams,
      [],
    ),
    frame(
      "removed-producer",
      "移除生产者",
      `移除路径依赖的生产者「${producerLabels}」后，观察目标还剩下哪些完整路径。`,
      afterEdgeParams,
      producerIds,
    ),
    frame(
      "collapse",
      "路径崩溃",
      `没有存活生产者到达${target.label}时，依赖它的生产者路径全部消失，路径计数变为 0。`,
      afterEdgeParams,
      producerIds,
    ),
  ];
}

export const DEFAULT_STATE: ScienceFoodwebState = {
  mode: "interactive",
  frame: 0,
  params: cloneParams(FOODWEB_DEFAULT_PARAMS),
  targetConsumerId: defaultFoodwebConsumerId(FOODWEB_DEFAULT_PARAMS),
  removedSpeciesIds: [],
};

export function errorFromKernel(error: unknown): EduError {
  if (error instanceof FoodwebInputError) return error;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "食物网参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 manifest.json 中 edu-sci-foodweb 的 schema 与 hint 修正输入",
    },
  );
}
