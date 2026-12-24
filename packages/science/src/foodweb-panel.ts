import { LitElement, html } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import { scienceTokensStyles, registerScienceElement } from "./tokens.ts";
import {
  validateScienceInput,
  type ScienceComponentInput,
} from "./contracts.ts";
import {
  evaluateFoodweb,
  foodwebEdgeKey,
  validateFoodwebParams,
  type FoodwebEdge,
  type FoodwebParams,
} from "./foodweb.ts";
import { foodwebStyles } from "./foodweb-styles.ts";
import {
  DEFAULT_STATE,
  LAST_DEMO_FRAME,
  buildFoodwebDemoFrames,
  clamp,
  cloneEdge,
  cloneParams,
  cloneState,
  defaultTargetFor,
  errorFromKernel,
  type FoodwebDemoFrame,
  type ScienceFoodwebState,
} from "./foodweb-layout.ts";
import {
  renderFoodwebDemoStrip,
  renderFoodwebGraph,
  renderFoodwebPaths,
  renderFoodwebSideControls,
} from "./foodweb-render.ts";

export type { ScienceFoodwebState };
export type ScienceFoodwebInput = ScienceComponentInput<"edu-sci-foodweb">;

export class ScienceFoodwebPanel extends withErrorCard(LitElement) {
  static styles = [scienceTokensStyles, foodwebStyles];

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
    const demoFrames = this.currentDemoFrames();
    const currentDemo = demoFrames[this.frame] ?? demoFrames[0];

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

        ${this.mode === "demo"
          ? renderFoodwebDemoStrip(currentDemo, this.frame, this.playing, {
              onSeek: (frame) => {
                this.pause();
                this.seek(frame);
              },
              onTogglePlay: () => (this.playing ? this.pause() : this.play()),
            })
          : null}

        <div class="workspace">
          <section class="stage-card" aria-label="食物网关系图">
            <div class="graph-head">
              <span class="graph-title">食物网</span>
              <span class="scene-note"
                >目标：${evaluation.consumerLabel}</span
              >
            </div>
            ${renderFoodwebGraph(
              this.params,
              this.targetConsumerId,
              this.previewEdgeKey,
              this.mode === "interactive",
              evaluation,
              removed,
              {
                onToggleEdge: (edge) => this.toggleEdge(edge),
                onEdgeKeyDown: (event, edge) => this.onEdgeKeyDown(event, edge),
                onPreviewEdge: (key) => this.previewEdge(key),
                onCancelPreview: (key) => this.cancelPreview(key),
                onGraphFocusOut: (event) => this.onGraphFocusOut(event),
              },
            )}
            ${renderFoodwebPaths(evaluation, speciesById)}
          </section>
          ${renderFoodwebSideControls(
            this.params,
            this.targetConsumerId,
            this.removedSpeciesIds,
            this.mode === "interactive",
            evaluation,
            removed,
            {
              onSelectTarget: (raw) => this.selectTarget(raw),
              onToggleEdge: (edge) => this.toggleEdge(edge),
              onPreviewEdge: (key) => this.previewEdge(key),
              onCancelPreview: (key) => this.cancelPreview(key),
              onListEdgeKeyDown: (event, key) =>
                this.onListEdgeKeyDown(event, key),
              onToggleSpeciesRemoved: (id) => this.toggleSpeciesRemoved(id),
            },
          )}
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
