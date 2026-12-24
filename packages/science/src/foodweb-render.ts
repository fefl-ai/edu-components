import { html, svg } from "lit";
import {
  FOODWEB_DEMO_STEPS,
  foodwebEdgeKey,
  type FoodwebEdge,
  type FoodwebEvaluation,
  type FoodwebParams,
  type FoodwebSpecies,
} from "./foodweb.ts";
import {
  GRAPH,
  LAST_DEMO_FRAME,
  buildGraphLayout,
  edgeCoordinates,
  labelsFor,
  shortLabel,
  type FoodwebDemoFrame,
} from "./foodweb-layout.ts";

export interface FoodwebGraphCallbacks {
  onToggleEdge: (edge: FoodwebEdge) => void;
  onEdgeKeyDown: (event: KeyboardEvent, edge: FoodwebEdge) => void;
  onPreviewEdge: (key: string) => void;
  onCancelPreview: (key?: string) => void;
  onGraphFocusOut: (event: FocusEvent) => void;
}

export interface FoodwebSideCallbacks {
  onSelectTarget: (rawValue: string) => void;
  onToggleEdge: (edge: FoodwebEdge) => void;
  onPreviewEdge: (key: string) => void;
  onCancelPreview: (key?: string) => void;
  onListEdgeKeyDown: (event: KeyboardEvent, key: string) => void;
  onToggleSpeciesRemoved: (speciesId: string) => void;
}

export interface FoodwebDemoCallbacks {
  onSeek: (frame: number) => void;
  onTogglePlay: () => void;
}

export function renderFoodwebPaths(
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

export function renderFoodwebGraph(
  params: FoodwebParams,
  targetConsumerId: string,
  previewEdgeKey: string | null,
  interactive: boolean,
  evaluation: FoodwebEvaluation,
  removed: ReadonlySet<string>,
  cb: FoodwebGraphCallbacks,
) {
  const layout = buildGraphLayout(params);
  const confirmedKeys = new Set(params.edges.map(foodwebEdgeKey));
  const trackedKeys = new Set(
    evaluation.paths.flatMap((path) => path.edgeKeys),
  );
  const onPathIds = new Set(
    evaluation.paths.flatMap((path) => path.speciesIds),
  );

  return html`
    <svg
      class="graph-svg"
      data-foodweb-graph
      viewBox=${`0 0 ${GRAPH.width} ${GRAPH.height}`}
      role="group"
      aria-label="食物网关系图，可点选候选边确认或取消"
      @pointercancel=${() => cb.onCancelPreview()}
      @focusout=${cb.onGraphFocusOut}
      @keydown=${(event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          cb.onCancelPreview();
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

      ${params.candidateEdges.map((edge) => {
        const key = foodwebEdgeKey(edge);
        const confirmed = confirmedKeys.has(key);
        const removedEdge =
          removed.has(edge.prey) || removed.has(edge.predator);
        const tracked =
          !removedEdge &&
          evaluation.activeEdgeKeys.includes(key) &&
          trackedKeys.has(key);
        const preview = interactive && previewEdgeKey === key;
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
          params.species.find((species) => species.id === edge.prey)?.label ??
          edge.prey;
        const predatorLabel =
          params.species.find((species) => species.id === edge.predator)?.label ??
          edge.predator;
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
            @click=${() => cb.onToggleEdge(edge)}
            @keydown=${(event: KeyboardEvent) => cb.onEdgeKeyDown(event, edge)}
            @pointerenter=${() => cb.onPreviewEdge(key)}
            @pointerleave=${() => cb.onCancelPreview(key)}
            @focus=${() => cb.onPreviewEdge(key)}
            @blur=${() => cb.onCancelPreview(key)}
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

      ${params.candidateEdges.map((edge) => {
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
        const isTarget = species.id === targetConsumerId;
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

export function renderFoodwebSideControls(
  params: FoodwebParams,
  targetConsumerId: string,
  removedSpeciesIds: readonly string[],
  interactive: boolean,
  evaluation: FoodwebEvaluation,
  removed: ReadonlySet<string>,
  cb: FoodwebSideCallbacks,
) {
  const speciesById = new Map(
    params.species.map((species) => [species.id, species]),
  );
  const consumers = params.species.filter(
    (species) => species.role === "consumer",
  );
  const confirmedKeys = new Set(params.edges.map(foodwebEdgeKey));

  return html`
    <aside class="side-card" aria-label="食物网控制与读数">
      <label class="control-field">
        <span>追踪终点</span>
        <select
          data-foodweb-target
          .value=${targetConsumerId}
          ?disabled=${!interactive}
          @change=${(event: Event) =>
            cb.onSelectTarget((event.target as HTMLSelectElement).value)}
        >
          ${consumers.map(
            (species) => html`
              <option
                value=${species.id}
                ?selected=${species.id === targetConsumerId}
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
          <span>${params.edges.length} / ${params.candidateEdges.length} 已确认</span>
        </div>
        <div
          class="edge-list"
          data-foodweb-candidates
          aria-label="候选有向边"
        >
          ${params.candidateEdges.map((edge) => {
            const key = foodwebEdgeKey(edge);
            const confirmed = confirmedKeys.has(key);
            const preyLabel = speciesById.get(edge.prey)?.label ?? edge.prey;
            const predatorLabel =
              speciesById.get(edge.predator)?.label ?? edge.predator;
            return html`
              <button
                class="edge-button"
                data-foodweb-edge-list=${key}
                aria-pressed=${String(confirmed)}
                ?disabled=${!interactive}
                title=${`${preyLabel} → ${predatorLabel}`}
                @click=${() => cb.onToggleEdge(edge)}
                @focus=${() => cb.onPreviewEdge(key)}
                @blur=${() => cb.onCancelPreview(key)}
                @pointerenter=${() => cb.onPreviewEdge(key)}
                @pointerleave=${() => cb.onCancelPreview(key)}
                @keydown=${(event: KeyboardEvent) =>
                  cb.onListEdgeKeyDown(event, key)}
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
          <span>${removedSpeciesIds.length} 已移除</span>
        </div>
        <div class="species-grid" aria-label="移除物种开关">
          ${params.species.map((species) => {
            const isRemoved = removed.has(species.id);
            return html`
              <label class="species-toggle ${isRemoved ? "removed" : ""}">
                <input
                  type="checkbox"
                  data-foodweb-remove-species=${species.id}
                  .checked=${isRemoved}
                  ?disabled=${!interactive}
                  aria-label=${`移除物种 ${species.label}`}
                  @change=${() => cb.onToggleSpeciesRemoved(species.id)}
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

export function renderFoodwebDemoStrip(
  current: FoodwebDemoFrame,
  frame: number,
  playing: boolean,
  cb: FoodwebDemoCallbacks,
) {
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
          @click=${() => cb.onSeek(frame - 1)}
        >
          上一步
        </button>
        <button
          class="primary"
          data-foodweb-step="play"
          @click=${() => cb.onTogglePlay()}
        >
          ${playing ? "暂停" : "播放"}
        </button>
        <button
          data-foodweb-step="next"
          ?disabled=${frame >= LAST_DEMO_FRAME}
          @click=${() => cb.onSeek(frame + 1)}
        >
          下一步
        </button>
      </div>
    </div>
  `;
}
