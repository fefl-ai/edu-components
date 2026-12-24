import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { rangeError, type EduError } from "./core-errors.ts";
import { scienceTokensStyles, registerScienceElement } from "./tokens.ts";
import {
  validateScienceInput,
  type ScienceComponentInput,
} from "./contracts.ts";
import {
  FOODWEB_DEFAULT_PARAMS,
  FOODWEB_DEMO_STEPS,
  FoodwebInputError,
  changeAfterRemovingEdge,
  defaultFoodwebConsumerId,
  evaluateFoodweb,
  foodwebEdgeKey,
  validateFoodwebParams,
  type FoodwebEdge,
  type FoodwebEvaluation,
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

export type ScienceFoodwebInput = ScienceComponentInput<"edu-sci-foodweb">;

type FoodwebDemoId =
  | "full-web"
  | "removed-edge"
  | "alternative"
  | "removed-producer"
  | "collapse";

interface FoodwebDemoFrame {
  id: FoodwebDemoId;
  label: string;
  question: string;
  params: FoodwebParams;
  targetConsumerId: string;
  removedSpeciesIds: string[];
}

interface GraphNodeLayout {
  species: FoodwebSpecies;
  x: number;
  y: number;
  level: number;
}

interface GraphLayout {
  nodes: GraphNodeLayout[];
  nodeById: Map<string, GraphNodeLayout>;
}

const LAST_DEMO_FRAME = FOODWEB_DEMO_STEPS - 1;
const GRAPH = {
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

function cloneEdge(edge: FoodwebEdge): FoodwebEdge {
  return { prey: edge.prey, predator: edge.predator };
}

function cloneParams(params: FoodwebParams): FoodwebParams {
  return {
    species: params.species.map((species) => ({ ...species })),
    candidateEdges: params.candidateEdges.map(cloneEdge),
    edges: params.edges.map(cloneEdge),
  };
}

function cloneState(state: ScienceFoodwebState): ScienceFoodwebState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneParams(state.params),
    targetConsumerId: state.targetConsumerId,
    removedSpeciesIds: [...state.removedSpeciesIds],
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function defaultTargetFor(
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

function shortLabel(label: string, max = 5): string {
  return label.length > max ? `${label.slice(0, max)}…` : label;
}

function labelsFor(
  ids: readonly string[],
  speciesById: ReadonlyMap<string, FoodwebSpecies>,
): string {
  if (ids.length === 0) return "无";
  return ids.map((id) => speciesById.get(id)?.label ?? id).join("、");
}

function buildGraphLayout(params: FoodwebParams): GraphLayout {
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

function edgeCoordinates(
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

function buildFoodwebDemoFrames(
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

const DEFAULT_STATE: ScienceFoodwebState = {
  mode: "interactive",
  frame: 0,
  params: cloneParams(FOODWEB_DEFAULT_PARAMS),
  targetConsumerId: defaultFoodwebConsumerId(FOODWEB_DEFAULT_PARAMS),
  removedSpeciesIds: [],
};

function errorFromKernel(error: unknown): EduError {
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

export class ScienceFoodwebPanel extends withErrorCard(LitElement) {
  static styles = [
    scienceTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel-head,
      .toolbar,
      .graph-head,
      .demo-strip,
      .section-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 7px 12px;
      }
      .head-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .scene-title {
        margin: 0;
        font-size: 18px;
        line-height: 1.25;
        letter-spacing: 0;
      }
      .scene-note {
        color: var(--_edu-muted);
        font-size: 12px;
        line-height: 1.4;
      }
      .toolbar {
        min-width: 0;
      }
      .legend-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px 11px;
        min-width: 0;
        color: var(--_edu-muted);
        font-size: 11px;
      }
      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
      }
      .legend-line {
        width: 20px;
        height: 0;
        border-top: 2px solid var(--_edu-accent-bright);
      }
      .legend-line.candidate {
        border-top: 2px dashed var(--_edu-muted);
      }
      .legend-line.tracked {
        border-top: 4px solid var(--_edu-compare);
      }
      .legend-line.removed {
        border-top: 2px dashed var(--_edu-swap);
        opacity: 0.58;
      }
      .workspace {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(286px, 336px);
        gap: 10px;
        align-items: stretch;
        min-width: 0;
      }
      .stage-card,
      .side-card {
        min-width: 0;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .stage-card {
        display: grid;
        gap: 7px;
        padding: 9px 10px 8px;
        background: var(--_edu-stage);
        color: var(--_edu-stage-fg);
      }
      .graph-head {
        min-width: 0;
        padding: 0 3px;
      }
      .graph-title {
        font-size: 14px;
        font-weight: 700;
        white-space: nowrap;
      }
      .graph-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 920 / 440;
        max-height: 382px;
        user-select: none;
        touch-action: manipulation;
      }
      .graph-bg {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .graph-caption {
        fill: var(--_edu-muted);
        font-size: 11px;
        font-weight: 600;
      }
      .edge-group {
        cursor: pointer;
      }
      .edge-hit {
        fill: none;
        stroke: var(--_edu-stage);
        stroke-opacity: 0;
        stroke-width: 18;
        vector-effect: non-scaling-stroke;
      }
      .edge-line {
        fill: none;
        stroke: var(--_edu-muted);
        stroke-width: 1.9;
        stroke-linecap: round;
        pointer-events: none;
        vector-effect: non-scaling-stroke;
      }
      .edge-group.candidate .edge-line {
        stroke-dasharray: 7 6;
        opacity: 0.68;
      }
      .edge-group.confirmed .edge-line {
        stroke: var(--_edu-accent-bright);
        stroke-width: 2.8;
      }
      .edge-group.removed .edge-line {
        stroke: var(--_edu-swap);
        opacity: 0.28;
      }
      .edge-group.preview .edge-line {
        stroke: var(--_edu-compare);
        stroke-width: 4.2;
        opacity: 1;
      }
      .edge-group:focus-visible .edge-line {
        stroke: var(--_edu-focus);
        stroke-width: 4.4;
        opacity: 1;
      }
      .edge-tracked-line {
        fill: none;
        stroke: var(--_edu-compare);
        stroke-width: 5;
        stroke-linecap: round;
        opacity: 0.94;
        pointer-events: none;
        vector-effect: non-scaling-stroke;
      }
      .arrow-base {
        fill: var(--_edu-muted);
      }
      .arrow-confirmed {
        fill: var(--_edu-accent-bright);
      }
      .arrow-preview {
        fill: var(--_edu-compare);
      }
      .node {
        pointer-events: none;
      }
      .node-box {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1.6;
      }
      .node.producer .node-box {
        fill: var(--_edu-done-soft);
        stroke: var(--_edu-done);
      }
      .node.consumer .node-box {
        fill: var(--_edu-range-soft);
        stroke: var(--_edu-range);
      }
      .node.on-path .node-box {
        stroke: var(--_edu-compare);
        stroke-width: 2.8;
      }
      .node.target .node-box {
        stroke: var(--_edu-accent-bright);
        stroke-width: 3.2;
      }
      .node.removed .node-box {
        fill: var(--_edu-swap-soft);
        stroke: var(--_edu-swap);
        stroke-dasharray: 6 5;
        opacity: 0.72;
      }
      .node-target-ring {
        fill: none;
        stroke: var(--_edu-accent-bright);
        stroke-width: 2;
        opacity: 0.72;
      }
      .node-role-bg {
        fill: var(--_edu-surface);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .node.producer .node-role-bg {
        stroke: var(--_edu-done);
      }
      .node.consumer .node-role-bg {
        stroke: var(--_edu-range);
      }
      .node-role-text {
        fill: var(--_edu-text);
        font-size: 10px;
        font-weight: 800;
        text-anchor: middle;
      }
      .node-label {
        fill: var(--_edu-stage-fg);
        font-size: 14px;
        font-weight: 700;
        text-anchor: middle;
      }
      .path-ribbon {
        display: flex;
        flex-wrap: wrap;
        align-content: flex-start;
        gap: 5px;
        min-width: 0;
        max-height: 54px;
        overflow: auto;
        padding: 0 2px 1px;
      }
      .path-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
        padding: 2px 7px 2px 3px;
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        background: var(--_edu-control-bg);
        color: var(--_edu-stage-fg);
        font-size: 11px;
        line-height: 1.35;
      }
      .path-chip b {
        display: inline-grid;
        place-items: center;
        flex: none;
        min-width: 18px;
        height: 18px;
        border-radius: 999px;
        background: var(--_edu-compare-soft);
        color: var(--_edu-compare);
        font-family: var(--_edu-mono);
        font-size: 10px;
      }
      .path-chip span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .path-empty {
        color: var(--_edu-muted);
        font-size: 12px;
      }
      .side-card {
        display: grid;
        gap: 8px;
        align-content: start;
        padding: 10px;
      }
      .control-field {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .control-field > span,
      .section-head > span {
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
      }
      select {
        width: 100%;
        min-width: 0;
        min-height: 34px;
        padding: 4px 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 8px;
        background: var(--_edu-surface);
        color: var(--_edu-text);
        font: inherit;
      }
      select:disabled {
        opacity: 0.56;
      }
      .readouts {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .metric {
        min-width: 0;
        padding: 6px 8px;
        border-radius: 9px;
      }
      .metric small {
        font-size: 11px;
      }
      .metric output {
        font-size: 20px;
        line-height: 1.1;
      }
      .readout-row {
        grid-column: 1 / -1;
        display: grid;
        grid-template-columns: 78px minmax(0, 1fr);
        align-items: start;
        gap: 6px;
        min-width: 0;
        padding: 5px 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 9px;
        background: var(--_edu-control-bg);
        color: var(--_edu-muted);
        font-size: 11px;
      }
      .readout-row output {
        min-width: 0;
        color: var(--_edu-text);
        font-family: var(--_edu-font);
        font-size: 12px;
        font-weight: 700;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      .section {
        display: grid;
        gap: 5px;
        min-width: 0;
      }
      .section-head strong {
        font-size: 12px;
      }
      .edge-list {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 4px;
        min-width: 0;
        max-height: 112px;
        overflow: auto;
        padding: 1px 2px 2px 1px;
      }
      .edge-button {
        display: flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
        min-height: 30px;
        padding: 3px 7px;
        overflow: hidden;
        border-radius: 8px;
        font-size: 11px;
        text-align: left;
      }
      .edge-button-label {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .edge-button-dot {
        width: 7px;
        height: 7px;
        flex: none;
        border-radius: 50%;
        border: 1px solid var(--_edu-muted);
        background: var(--_edu-control-bg);
      }
      .edge-button[aria-pressed="true"] .edge-button-dot {
        border-color: var(--_edu-on-accent);
        background: var(--_edu-on-accent);
      }
      .species-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 4px;
        min-width: 0;
      }
      .species-toggle {
        display: flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
        min-height: 28px;
        padding: 3px 6px;
        border: 1px solid var(--_edu-border);
        border-radius: 8px;
        background: var(--_edu-control-bg);
        color: var(--_edu-text);
        font-size: 11px;
        cursor: pointer;
      }
      .species-toggle.removed {
        border-color: var(--_edu-swap);
        background: var(--_edu-swap-soft);
        color: var(--_edu-danger-fg);
        text-decoration: line-through;
      }
      .species-toggle input {
        flex: none;
        margin: 0;
        accent-color: var(--_edu-swap);
      }
      .species-toggle span:last-child {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .species-toggle:has(input:disabled) {
        cursor: default;
        opacity: 0.62;
      }
      .status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 7px 11px;
        min-width: 0;
        padding: 8px 11px;
        border-left: 4px solid var(--_edu-accent-bright);
      }
      .status-copy {
        flex: 1 1 330px;
        min-width: 0;
        line-height: 1.45;
      }
      .alternative-tag {
        flex: none;
        padding: 2px 9px;
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        background: var(--_edu-accent-soft);
        color: var(--_edu-accent-text);
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
      }
      .alternative-tag.alternative {
        border-color: var(--_edu-done);
        background: var(--_edu-done-soft);
        color: var(--_edu-done);
      }
      .alternative-tag.broken {
        border-color: var(--_edu-swap);
        background: var(--_edu-swap-soft);
        color: var(--_edu-danger-fg);
      }
      .demo-strip {
        padding: 8px 10px;
        border: 1px solid var(--_edu-border);
        border-radius: 11px;
        background: var(--_edu-accent-soft);
      }
      .demo-copy {
        display: grid;
        gap: 2px;
        flex: 1 1 420px;
        min-width: 0;
      }
      .demo-copy strong {
        font-size: 14px;
      }
      .demo-question {
        color: var(--_edu-muted);
        font-size: 12px;
        line-height: 1.4;
      }
      .demo-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
      }
      :host([mode="demo"]) .edge-group {
        cursor: default;
      }
      :host([data-classroom]) .panel {
        padding: 8px 11px;
        gap: 6px;
      }
      :host([data-classroom]) .scene-title {
        font-size: 21px;
      }
      :host([data-classroom]) .scene-note,
      :host([data-classroom]) .graph-title,
      :host([data-classroom]) .section-head strong {
        font-size: 16px;
      }
      :host([data-classroom]) .toolbar {
        display: none;
      }
      :host([data-classroom]) .workspace {
        grid-template-columns: minmax(0, 1fr) minmax(308px, 340px);
        gap: 8px;
      }
      :host([data-classroom]) .stage-card,
      :host([data-classroom]) .side-card {
        padding: 7px 8px;
      }
      :host([data-classroom]) .graph-svg {
        max-height: 334px;
      }
      :host([data-classroom]) .node-label {
        font-size: 15px;
      }
      :host([data-classroom]) .path-ribbon {
        max-height: 38px;
      }
      :host([data-classroom]) .side-card {
        gap: 6px;
      }
      :host([data-classroom]) .control-field > span,
      :host([data-classroom]) .section-head > span,
      :host([data-classroom]) .readout-row,
      :host([data-classroom]) .species-toggle {
        font-size: 14px;
      }
      :host([data-classroom]) select {
        min-height: 38px;
        font-size: 15px;
      }
      :host([data-classroom]) .metric output {
        font-size: 23px;
      }
      :host([data-classroom]) .readout-row {
        grid-template-columns: 88px minmax(0, 1fr);
      }
      :host([data-classroom]) .readout-row output {
        font-size: 14px;
      }
      :host([data-classroom]) .edge-list {
        max-height: 52px;
      }
      :host([data-classroom]) .edge-button {
        min-height: 44px;
        font-size: 13px;
      }
      :host([data-classroom]) .species-grid {
        gap: 3px;
      }
      :host([data-classroom]) .species-toggle {
        min-height: 32px;
        padding: 2px 5px;
      }
      :host([data-classroom]) .demo-copy strong {
        font-size: 17px;
      }
      :host([data-classroom]) .demo-question,
      :host([data-classroom]) .status-copy {
        font-size: 15px;
      }
      :host([data-classroom]) .alternative-tag {
        font-size: 15px;
      }
      @container (max-width: 880px) {
        .workspace {
          grid-template-columns: minmax(0, 1fr);
        }
        .side-card {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          align-items: start;
        }
        .control-field,
        .readouts {
          grid-column: 1 / -1;
        }
      }
      @container (max-width: 620px) {
        .side-card {
          grid-template-columns: minmax(0, 1fr);
        }
        .edge-list,
        .species-grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    targetConsumerId: { state: true },
    removedSpeciesIds: { state: true },
    previewEdgeKey: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: FoodwebParams;
  declare targetConsumerId: string;
  declare removedSpeciesIds: string[];
  declare previewEdgeKey: string | null;

  private source: ScienceFoodwebInput | null = null;
  private baseline: ScienceFoodwebState = cloneState(DEFAULT_STATE);
  private interactiveReturn: ScienceFoodwebState | null = null;
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private cancelPreviewOnWindowBlur = () => this.cancelPreview();

  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = DEFAULT_STATE.mode;
    this.frame = DEFAULT_STATE.frame;
    this.params = cloneParams(DEFAULT_STATE.params);
    this.targetConsumerId = DEFAULT_STATE.targetConsumerId;
    this.removedSpeciesIds = [...DEFAULT_STATE.removedSpeciesIds];
    this.previewEdgeKey = null;
  }

  private get controlled(): boolean {
    return !!this.source?.state;
  }

  get playing(): boolean {
    return this.playback.playing || this.waitingForHost;
  }

  private emit(
    kind: "intent" | "change" | "error",
    action: string,
    payload: unknown,
  ) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-sci-foodweb",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): ScienceFoodwebState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: cloneParams(this.params),
      targetConsumerId: this.targetConsumerId,
      removedSpeciesIds: [...this.removedSpeciesIds],
    };
  }

  private setWaitingForHost(frame: number | null) {
    if (
      this.pendingFrame === frame &&
      this.waitingForHost === (frame !== null)
    ) {
      return;
    }
    this.pendingFrame = frame;
    this.waitingForHost = frame !== null;
    this.requestUpdate();
  }

  private applyState(next: ScienceFoodwebState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = cloneParams(next.params);
    this.targetConsumerId = next.targetConsumerId;
    this.removedSpeciesIds = [...next.removedSpeciesIds];
  }

  set input(value: ScienceFoodwebInput) {
    const err = validateScienceInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.cancelPreview();
      this.emit("error", "validate", err);
      return;
    }

    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    let nextFrame = value.state?.frame ?? 0;
    let params = cloneParams(
      (value.state?.params ?? value.data) as FoodwebParams,
    );
    let removedSpeciesIds = [
      ...(value.state?.removedSpeciesIds ?? []),
    ];
    let targetConsumerId =
      value.state?.targetConsumerId ??
      defaultTargetFor(params, removedSpeciesIds);

    if (!value.state && nextMode === "demo") {
      const demo = buildFoodwebDemoFrames(params)[0];
      params = cloneParams(demo.params);
      targetConsumerId = demo.targetConsumerId;
      removedSpeciesIds = [];
      nextFrame = 0;
    } else if (nextMode !== "interactive" && nextMode !== "demo") {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "validate",
        rangeError(
          "state.mode",
          "须为 interactive 或 demo",
          {
            expected: { oneOf: ["interactive", "demo"] },
            received: nextMode,
            hint: "把 state.mode 改为 interactive 或 demo",
          },
          "INPUT",
        ),
      );
      return;
    }

    if (
      !Number.isInteger(nextFrame) ||
      nextFrame < 0 ||
      nextFrame > LAST_DEMO_FRAME
    ) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "validate",
        rangeError(
          "state.frame",
          `须为 0–${LAST_DEMO_FRAME} 的整数`,
          {
            expected: {
              type: "integer",
              min: 0,
              max: LAST_DEMO_FRAME,
            },
            received: nextFrame,
            hint: `把 state.frame 设为 0–${LAST_DEMO_FRAME} 的演示步骤序号`,
          },
        ),
      );
      return;
    }

    try {
      validateFoodwebParams(params);
      evaluateFoodweb(params, targetConsumerId, { removedSpeciesIds });
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.cancelPreview();
      this.emit("error", "range", errorFromKernel(error));
      return;
    }

    const firstSource = !this.source;
    const continuingControlledPlay =
      this.waitingForHost &&
      !!value.state &&
      this.pendingFrame === nextFrame &&
      nextMode === "demo";

    if (!continuingControlledPlay) {
      this.pause();
      this.cancelPreview();
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }

    if (firstSource) {
      this.baseline = cloneState({
        mode: nextMode,
        frame: nextFrame,
        params,
        targetConsumerId,
        removedSpeciesIds,
      });
    }

    this.source = structuredClone(value) as ScienceFoodwebInput;
    this.applyState({
      mode: nextMode,
      frame: nextFrame,
      params,
      targetConsumerId,
      removedSpeciesIds,
    });
    this.previewEdgeKey = null;

    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private validateState(state: ScienceFoodwebState): EduError | null {
    if (state.mode !== "interactive" && state.mode !== "demo") {
      return rangeError(
        "state.mode",
        "须为 interactive 或 demo",
        {
          expected: { oneOf: ["interactive", "demo"] },
          received: state.mode,
          hint: "把 state.mode 改为 interactive 或 demo",
        },
        "INPUT",
      );
    }
    if (
      !Number.isInteger(state.frame) ||
      state.frame < 0 ||
      state.frame > LAST_DEMO_FRAME
    ) {
      return rangeError(
        "state.frame",
        `须为 0–${LAST_DEMO_FRAME} 的整数`,
        {
          expected: {
            type: "integer",
            min: 0,
            max: LAST_DEMO_FRAME,
          },
          received: state.frame,
          hint: `把 state.frame 设为 0–${LAST_DEMO_FRAME}`,
        },
      );
    }
    try {
      validateFoodwebParams(state.params);
      evaluateFoodweb(state.params, state.targetConsumerId, {
        removedSpeciesIds: state.removedSpeciesIds,
      });
      return null;
    } catch (error) {
      return errorFromKernel(error);
    }
  }

  private commit(action: string, next: ScienceFoodwebState) {
    const err = this.validateState(next);
    if (err) {
      this.emit("error", "range", err);
      return;
    }
    const safe = cloneState(next);
    if (this.controlled) {
      this.emit("intent", action, safe);
      this.requestUpdate();
      return;
    }
    this.applyState(safe);
    this.emit("change", action, this.snapshot());
  }

  private currentDemoFrames(): FoodwebDemoFrame[] {
    return buildFoodwebDemoFrames(this.params, this.targetConsumerId);
  }

  private advanceDemo(): boolean {
    if (this.mode !== "demo" || this.frame >= LAST_DEMO_FRAME) return false;
    const nextFrame = this.frame + 1;
    const frame = this.currentDemoFrames()[nextFrame];
    const next: ScienceFoodwebState = {
      mode: "demo",
      frame: nextFrame,
      params: cloneParams(frame.params),
      targetConsumerId: frame.targetConsumerId,
      removedSpeciesIds: [...frame.removedSpeciesIds],
    };
    if (this.controlled) {
      this.setWaitingForHost(nextFrame);
      this.emit("intent", "seek", cloneState(next));
      return false;
    }
    this.commit("seek", next);
    return nextFrame < LAST_DEMO_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if (
      (mode !== "interactive" && mode !== "demo") ||
      mode === this.mode
    ) {
      return;
    }
    this.pause();
    this.cancelPreview();
    if (mode === "demo") {
      if (this.mode === "interactive") {
        this.interactiveReturn = this.snapshot();
      }
      const frame = this.currentDemoFrames()[0];
      this.commit("mode", {
        mode: "demo",
        frame: 0,
        params: cloneParams(frame.params),
        targetConsumerId: frame.targetConsumerId,
        removedSpeciesIds: [...frame.removedSpeciesIds],
      });
      return;
    }
    const returnState = this.interactiveReturn
      ? cloneState(this.interactiveReturn)
      : {
          mode: "interactive" as const,
          frame: 0,
          params: cloneParams(this.params),
          targetConsumerId: this.targetConsumerId,
          removedSpeciesIds: [],
        };
    this.commit("mode", {
      ...returnState,
      mode: "interactive",
      frame: 0,
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_DEMO_FRAME);
    const demo = this.currentDemoFrames()[nextFrame];
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: cloneParams(demo.params),
      targetConsumerId: demo.targetConsumerId,
      removedSpeciesIds: [...demo.removedSpeciesIds],
    });
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= LAST_DEMO_FRAME) {
        this.setWaitingForHost(0);
        const first = this.currentDemoFrames()[0];
        this.emit("intent", "seek", {
          mode: "demo",
          frame: 0,
          params: cloneParams(first.params),
          targetConsumerId: first.targetConsumerId,
          removedSpeciesIds: [...first.removedSpeciesIds],
        });
        return;
      }
      this.playback.play();
      return;
    }
    if (this.frame >= LAST_DEMO_FRAME) this.seek(0);
    this.playback.play();
  }

  pause() {
    this.playback.pause();
    if (this.waitingForHost || this.pendingFrame !== null) {
      this.waitingForHost = false;
      this.pendingFrame = null;
      this.requestUpdate();
    }
  }

  reset() {
    this.pause();
    this.cancelPreview();
    if (this.controlled) {
      this.emit("intent", "reset", cloneState(this.baseline));
      this.requestUpdate();
      return;
    }
    this.commit("reset", cloneState(this.baseline));
  }

  restore(state: ScienceFoodwebState) {
    this.pause();
    this.cancelPreview();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: cloneState(state),
      }) as ScienceFoodwebInput;
      return;
    }
    this.commit("restore", cloneState(state));
  }

  dispose() {
    this.pause();
    this.cancelPreview();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("blur", this.cancelPreviewOnWindowBlur);
  }

  disconnectedCallback() {
    window.removeEventListener("blur", this.cancelPreviewOnWindowBlur);
    this.dispose();
    super.disconnectedCallback();
  }

  private toggleEdge(edge: FoodwebEdge) {
    if (this.mode !== "interactive") return;
    const key = foodwebEdgeKey(edge);
    if (!this.params.candidateEdges.some((item) => foodwebEdgeKey(item) === key)) {
      return;
    }
    const nextKeys = new Set(this.params.edges.map(foodwebEdgeKey));
    if (nextKeys.has(key)) nextKeys.delete(key);
    else nextKeys.add(key);
    const nextEdges = this.params.candidateEdges
      .filter((item) => nextKeys.has(foodwebEdgeKey(item)))
      .map(cloneEdge);
    this.pause();
    this.previewEdgeKey = null;
    this.commit("toggle-edge", {
      mode: "interactive",
      frame: 0,
      params: {
        species: this.params.species.map((species) => ({ ...species })),
        candidateEdges: this.params.candidateEdges.map(cloneEdge),
        edges: nextEdges,
      },
      targetConsumerId: this.targetConsumerId,
      removedSpeciesIds: [...this.removedSpeciesIds],
    });
  }

  private selectTarget(rawValue: string) {
    if (this.mode !== "interactive") return;
    const target = this.params.species.find(
      (species) => species.id === rawValue && species.role === "consumer",
    );
    if (!target || target.id === this.targetConsumerId) return;
    this.pause();
    this.previewEdgeKey = null;
    this.commit("target", {
      ...this.snapshot(),
      mode: "interactive",
      frame: 0,
      targetConsumerId: target.id,
    });
  }

  private toggleSpeciesRemoved(speciesId: string) {
    if (this.mode !== "interactive") return;
    if (!this.params.species.some((species) => species.id === speciesId)) {
      return;
    }
    const removed = new Set(this.removedSpeciesIds);
    if (removed.has(speciesId)) removed.delete(speciesId);
    else removed.add(speciesId);
    const ordered = this.params.species
      .filter((species) => removed.has(species.id))
      .map((species) => species.id);
    this.pause();
    this.previewEdgeKey = null;
    this.commit("removed-species", {
      ...this.snapshot(),
      mode: "interactive",
      frame: 0,
      removedSpeciesIds: ordered,
    });
  }

  private previewEdge(key: string) {
    if (this.mode !== "interactive") return;
    if (!this.params.candidateEdges.some((edge) => foodwebEdgeKey(edge) === key)) {
      return;
    }
    if (this.previewEdgeKey === key) return;
    this.previewEdgeKey = key;
  }

  private cancelPreview(key?: string) {
    if (this.previewEdgeKey === null) return;
    if (key && this.previewEdgeKey !== key) return;
    this.previewEdgeKey = null;
  }

  private onEdgeKeyDown(event: KeyboardEvent, edge: FoodwebEdge) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.cancelPreview();
      (event.currentTarget as SVGElement).blur();
      return;
    }
    if (event.key === "Enter" || event.key === " " || event.code === "Space") {
      event.preventDefault();
      event.stopPropagation();
      this.toggleEdge(edge);
    }
  }

  private onListEdgeKeyDown(event: KeyboardEvent, key: string) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    this.cancelPreview(key);
    (event.currentTarget as HTMLButtonElement).blur();
  }

  private onGraphFocusOut(event: FocusEvent) {
    const graph = event.currentTarget as SVGSVGElement;
    const next = event.relatedTarget as Node | null;
    if (!next || !graph.contains(next)) this.cancelPreview();
  }

  private renderPaths(
    evaluation: FoodwebEvaluation,
    speciesById: ReadonlyMap<string, FoodwebSpecies>,
  ) {
    return html`
      <div
        class="path-ribbon"
        data-foodweb-paths
        aria-label="生产者到目标消费者的有效路径"
      >
        ${evaluation.paths.length === 0
          ? html`<span class="path-empty">暂无完整路径</span>`
          : evaluation.paths.map(
              (path, index) => html`
                <span class="path-chip" data-foodweb-path=${index}>
                  <b>${index + 1}</b>
                  <span
                    >${path.speciesIds
                      .map((id) => speciesById.get(id)?.label ?? id)
                      .join(" → ")}</span
                  >
                </span>
              `,
            )}
      </div>
    `;
  }

  private renderGraph(
    evaluation: FoodwebEvaluation,
    removed: ReadonlySet<string>,
  ) {
    const layout = buildGraphLayout(this.params);
    const confirmedKeys = new Set(this.params.edges.map(foodwebEdgeKey));
    const trackedKeys = new Set(
      evaluation.paths.flatMap((path) => path.edgeKeys),
    );
    const onPathIds = new Set(
      evaluation.paths.flatMap((path) => path.speciesIds),
    );
    const interactive = this.mode === "interactive";

    return html`
      <svg
        class="graph-svg"
        data-foodweb-graph
        viewBox=${`0 0 ${GRAPH.width} ${GRAPH.height}`}
        role="group"
        aria-label="食物网关系图，可点选候选边确认或取消"
        @pointercancel=${() => this.cancelPreview()}
        @focusout=${this.onGraphFocusOut}
        @keydown=${(event: KeyboardEvent) => {
          if (event.key === "Escape") {
            event.preventDefault();
            this.cancelPreview();
          }
        }}
      >
        <defs>
          <marker
            id="foodweb-arrow-base"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path class="arrow-base" d="M0 0 L10 5 L0 10 Z"></path>
          </marker>
          <marker
            id="foodweb-arrow-confirmed"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path class="arrow-confirmed" d="M0 0 L10 5 L0 10 Z"></path>
          </marker>
          <marker
            id="foodweb-arrow-preview"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path class="arrow-preview" d="M0 0 L10 5 L0 10 Z"></path>
          </marker>
          <marker
            id="foodweb-arrow-tracked"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path class="arrow-preview" d="M0 0 L10 5 L0 10 Z"></path>
          </marker>
        </defs>
        <rect
          class="graph-bg"
          x="0"
          y="0"
          width=${GRAPH.width}
          height=${GRAPH.height}
          rx="12"
        ></rect>
        <text
          class="graph-caption"
          x=${GRAPH.width - 14}
          y=${GRAPH.height - 12}
          text-anchor="end"
        >
          箭头方向：被捕食者 → 捕食者（能量流向）
        </text>

        ${this.params.candidateEdges.map((edge) => {
          const key = foodwebEdgeKey(edge);
          const confirmed = confirmedKeys.has(key);
          const removedEdge =
            removed.has(edge.prey) || removed.has(edge.predator);
          const tracked =
            !removedEdge &&
            evaluation.activeEdgeKeys.includes(key) &&
            trackedKeys.has(key);
          const preview = interactive && this.previewEdgeKey === key;
          const geometry = edgeCoordinates(edge, layout.nodeById);
          const classes = [
            "edge-group",
            confirmed ? "confirmed" : "candidate",
            removedEdge ? "removed" : "",
            preview ? "preview" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const marker = preview
            ? "foodweb-arrow-preview"
            : tracked
              ? "foodweb-arrow-tracked"
              : confirmed
                ? "foodweb-arrow-confirmed"
                : "foodweb-arrow-base";
          const preyLabel =
            this.params.species.find((species) => species.id === edge.prey)
              ?.label ?? edge.prey;
          const predatorLabel =
            this.params.species.find((species) => species.id === edge.predator)
              ?.label ?? edge.predator;
          return svg`
            <g
              class=${classes}
              data-foodweb-edge=${key}
              data-foodweb-tracked=${String(tracked)}
              data-foodweb-edge-state=${confirmed ? "confirmed" : "candidate"}
              role="button"
              tabindex=${interactive ? "0" : "-1"}
              aria-label=${`${preyLabel} 到 ${predatorLabel}，${confirmed ? "已确认，点击取消" : "候选，点击确认"}`}
              aria-pressed=${String(confirmed)}
              @click=${() => this.toggleEdge(edge)}
              @keydown=${(event: KeyboardEvent) =>
                this.onEdgeKeyDown(event, edge)}
              @pointerenter=${() => this.previewEdge(key)}
              @pointerleave=${() => this.cancelPreview(key)}
              @focus=${() => this.previewEdge(key)}
              @blur=${() => this.cancelPreview(key)}
            >
              <title>${preyLabel} → ${predatorLabel}</title>
              <line
                class="edge-hit"
                x1=${geometry.x1}
                y1=${geometry.y1}
                x2=${geometry.x2}
                y2=${geometry.y2}
              ></line>
              <line
                class="edge-line"
                x1=${geometry.x1}
                y1=${geometry.y1}
                x2=${geometry.x2}
                y2=${geometry.y2}
                marker-end=${`url(#${marker})`}
              ></line>
            </g>
          `;
        })}

        ${this.params.candidateEdges.map((edge) => {
          const key = foodwebEdgeKey(edge);
          if (
            !evaluation.activeEdgeKeys.includes(key) ||
            !trackedKeys.has(key)
          ) {
            return null;
          }
          const geometry = edgeCoordinates(edge, layout.nodeById);
          return svg`
            <line
              class="edge-tracked-line"
              data-foodweb-tracked-line=${key}
              x1=${geometry.x1}
              y1=${geometry.y1}
              x2=${geometry.x2}
              y2=${geometry.y2}
              marker-end="url(#foodweb-arrow-tracked)"
            ></line>
          `;
        })}

        ${layout.nodes.map((node) => {
          const species = node.species;
          const isRemoved = removed.has(species.id);
          const isTarget = species.id === this.targetConsumerId;
          const onPath = !isRemoved && onPathIds.has(species.id);
          const classes = [
            "node",
            species.role,
            isRemoved ? "removed" : "",
            isTarget ? "target" : "",
            onPath ? "on-path" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return svg`
            <g
              class=${classes}
              data-foodweb-node=${species.id}
              data-foodweb-removed=${String(isRemoved)}
              data-foodweb-on-path=${String(onPath)}
              role="img"
              aria-label=${`${species.label}，${species.role === "producer" ? "生产者" : "消费者"}`}
            >
              <title>${species.label} · ${species.role === "producer" ? "生产者" : "消费者"}</title>
              ${isTarget
                ? svg`
                    <rect
                      class="node-target-ring"
                      x=${node.x - GRAPH.nodeWidth / 2 - 6}
                      y=${node.y - GRAPH.nodeHeight / 2 - 6}
                      width=${GRAPH.nodeWidth + 12}
                      height=${GRAPH.nodeHeight + 12}
                      rx="15"
                    ></rect>
                  `
                : null}
              <rect
                class="node-box"
                x=${node.x - GRAPH.nodeWidth / 2}
                y=${node.y - GRAPH.nodeHeight / 2}
                width=${GRAPH.nodeWidth}
                height=${GRAPH.nodeHeight}
                rx="11"
              ></rect>
              <circle
                class="node-role-bg"
                cx=${node.x - 46}
                cy=${node.y}
                r="11"
              ></circle>
              <text
                class="node-role-text"
                x=${node.x - 46}
                y=${node.y + 4}
              >
                ${species.role === "producer" ? "产" : "消"}
              </text>
              <text
                class="node-label"
                x=${node.x + 11}
                y=${node.y + 5}
              >
                ${shortLabel(species.label)}
              </text>
            </g>
          `;
        })}
      </svg>
    `;
  }

  private renderSideControls(
    evaluation: FoodwebEvaluation,
    removed: ReadonlySet<string>,
  ) {
    const speciesById = new Map(
      this.params.species.map((species) => [species.id, species]),
    );
    const consumers = this.params.species.filter(
      (species) => species.role === "consumer",
    );
    const confirmedKeys = new Set(this.params.edges.map(foodwebEdgeKey));
    const interactive = this.mode === "interactive";

    return html`
      <aside class="side-card" aria-label="食物网控制与读数">
        <label class="control-field">
          <span>追踪终点</span>
          <select
            data-foodweb-target
            .value=${this.targetConsumerId}
            ?disabled=${!interactive}
            @change=${(event: Event) =>
              this.selectTarget((event.target as HTMLSelectElement).value)}
          >
            ${consumers.map(
              (species) => html`
                <option
                  value=${species.id}
                  ?selected=${species.id === this.targetConsumerId}
                >
                  ${species.label}${removed.has(species.id) ? "（已移除）" : ""}
                </option>
              `,
            )}
          </select>
        </label>

        <section class="readouts" aria-label="路径与食物来源读数">
          <div class="metric">
            <small>生产者路径</small>
            <output data-foodweb-path-count>${evaluation.pathCount}</output>
          </div>
          <div class="metric">
            <small>替代路径</small>
            <output
              data-foodweb-alternative=${String(evaluation.hasAlternativePaths)}
              >${evaluation.pathCount === 0
                ? "中断"
                : evaluation.hasAlternativePaths
                  ? "有"
                  : "无"}</output
            >
          </div>
          <div class="readout-row">
            <span>直接食物来源</span>
            <output data-foodweb-food-sources
              >${labelsFor(evaluation.foodSourceIds, speciesById)}</output
            >
          </div>
          <div class="readout-row">
            <span>可达生产者</span>
            <output data-foodweb-producer-sources
              >${labelsFor(evaluation.producerSourceIds, speciesById)}</output
            >
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <strong>候选连线</strong>
            <span>${this.params.edges.length} / ${this.params.candidateEdges.length} 已确认</span>
          </div>
          <div
            class="edge-list"
            data-foodweb-candidates
            aria-label="候选有向边"
          >
            ${this.params.candidateEdges.map((edge) => {
              const key = foodwebEdgeKey(edge);
              const confirmed = confirmedKeys.has(key);
              const preyLabel =
                speciesById.get(edge.prey)?.label ?? edge.prey;
              const predatorLabel =
                speciesById.get(edge.predator)?.label ?? edge.predator;
              return html`
                <button
                  class="edge-button"
                  data-foodweb-edge-list=${key}
                  aria-pressed=${String(confirmed)}
                  ?disabled=${!interactive}
                  title=${`${preyLabel} → ${predatorLabel}`}
                  @click=${() => this.toggleEdge(edge)}
                  @focus=${() => this.previewEdge(key)}
                  @blur=${() => this.cancelPreview(key)}
                  @pointerenter=${() => this.previewEdge(key)}
                  @pointerleave=${() => this.cancelPreview(key)}
                  @keydown=${(event: KeyboardEvent) =>
                    this.onListEdgeKeyDown(event, key)}
                >
                  <span class="edge-button-dot" aria-hidden="true"></span>
                  <span class="edge-button-label"
                    >${preyLabel} → ${predatorLabel}</span
                  >
                </button>
              `;
            })}
          </div>
        </section>

        <section class="section">
          <div class="section-head">
            <strong>移除物种</strong>
            <span>${this.removedSpeciesIds.length} 已移除</span>
          </div>
          <div class="species-grid" aria-label="移除物种开关">
            ${this.params.species.map((species) => {
              const isRemoved = removed.has(species.id);
              return html`
                <label
                  class="species-toggle ${isRemoved ? "removed" : ""}"
                >
                  <input
                    type="checkbox"
                    data-foodweb-remove-species=${species.id}
                    .checked=${isRemoved}
                    ?disabled=${!interactive}
                    aria-label=${`移除物种 ${species.label}`}
                    @change=${() => this.toggleSpeciesRemoved(species.id)}
                  />
                  <span>${species.label}</span>
                </label>
              `;
            })}
          </div>
        </section>
      </aside>
    `;
  }

  private renderDemoStrip(frame: number) {
    const current = this.currentDemoFrames()[frame] ?? this.currentDemoFrames()[0];
    return html`
      <div
        class="demo-strip"
        data-foodweb-demo
        data-foodweb-frame=${frame}
        data-foodweb-frame-id=${current.id}
      >
        <div class="demo-copy">
          <div class="group">
            <span class="step-counter" data-foodweb-step-counter>
              步骤 ${frame + 1} / ${FOODWEB_DEMO_STEPS}
            </span>
            <strong>${current.label}</strong>
          </div>
          <span class="demo-question">${current.question}</span>
        </div>
        <div class="demo-controls" role="group" aria-label="演示播放控制">
          <button
            data-foodweb-step="prev"
            ?disabled=${frame <= 0}
            @click=${() => {
              this.pause();
              this.seek(frame - 1);
            }}
          >
            上一步
          </button>
          <button
            class="primary"
            data-foodweb-step="play"
            @click=${() => (this.playing ? this.pause() : this.play())}
          >
            ${this.playing ? "暂停" : "播放"}
          </button>
          <button
            data-foodweb-step="next"
            ?disabled=${frame >= LAST_DEMO_FRAME}
            @click=${() => {
              this.pause();
              this.seek(frame + 1);
            }}
          >
            下一步
          </button>
        </div>
      </div>
    `;
  }

  render() {
    const removed = new Set(this.removedSpeciesIds);
    const evaluation = evaluateFoodweb(this.params, this.targetConsumerId, {
      removedSpeciesIds: this.removedSpeciesIds,
    });
    const speciesById = new Map(
      this.params.species.map((species) => [species.id, species]),
    );
    const alternativeClass = evaluation.hasAlternativePaths
      ? "alternative"
      : evaluation.pathCount === 0
        ? "broken"
        : "";

    return html`
      <div class="panel" data-foodweb-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">食物网与能量流向</h2>
            <div class="scene-note">
              确认候选连线，追踪从生产者到目标消费者的路径，再观察移除边或物种后的变化。
            </div>
          </div>
          <div class="head-actions">
            <button data-foodweb-reset @click=${() => this.reset()}>重置</button>
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-foodweb-mode="interactive"
                aria-pressed=${String(this.mode === "interactive")}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-foodweb-mode="demo"
                aria-pressed=${String(this.mode === "demo")}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
          </div>
        </div>

        <div class="toolbar">
          <div class="legend-row" aria-label="连线图例">
            <span class="legend-item">
              <span class="legend-line" aria-hidden="true"></span>已确认
            </span>
            <span class="legend-item">
              <span class="legend-line candidate" aria-hidden="true"></span>候选
            </span>
            <span class="legend-item">
              <span class="legend-line tracked" aria-hidden="true"></span>追踪路径
            </span>
            <span class="legend-item">
              <span class="legend-line removed" aria-hidden="true"></span>已移除
            </span>
          </div>
          <span class="scene-note"
            >仅分析给定关系，不推算真实种群数量。</span
          >
        </div>

        ${this.mode === "demo" ? this.renderDemoStrip(this.frame) : null}

        <div class="workspace">
          <section class="stage-card" aria-label="食物网关系图">
            <div class="graph-head">
              <span class="graph-title">食物网</span>
              <span class="scene-note"
                >目标：${evaluation.consumerLabel}</span
              >
            </div>
            ${this.renderGraph(evaluation, removed)}
            ${this.renderPaths(evaluation, speciesById)}
          </section>
          ${this.renderSideControls(evaluation, removed)}
        </div>

        <div
          class="status"
          data-foodweb-summary
          aria-live="polite"
        >
          <span class="alternative-tag ${alternativeClass}">
            ${evaluation.pathCount === 0
              ? "路径中断"
              : evaluation.hasAlternativePaths
                ? "仍有替代"
                : "单一通路"}
          </span>
          <span class="status-copy">${evaluation.summary}</span>
        </div>
      </div>
    `;
  }
}

export function registerScienceFoodweb() {
  registerScienceElement("edu-sci-foodweb", ScienceFoodwebPanel);
}
