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
  HEAT_DEFAULT_PARAMS,
  HEAT_LIMITS,
  HEAT_MATERIALS,
  HEAT_MATERIAL_ORDER,
  HeatInputError,
  evaluateHeat,
  type HeatMaterial,
  type HeatMaterialTriple,
  type HeatParams,
} from "./heat.ts";
import { heatStyles } from "./heat-styles.ts";
import {
  CHART,
  PLOT_WIDTH,
  TIME_STEP_MIN,
  renderHeatChart,
  renderHeatControls,
  renderHeatDemoConditions,
  renderHeatDemoStrip,
  renderHeatDifferences,
  renderHeatMetrics,
} from "./heat-render.ts";

export interface ScienceHeatState {
  mode: "interactive" | "demo";
  frame: number;
  params: HeatParams;
}

export type ScienceHeatInput = ScienceComponentInput<"edu-sci-heat">;

interface HeatDemoFrame {
  id: "predict" | "early-copper-leads" | "middle-gap-shrinks" | "final-equilibrium";
  label: string;
  question: string;
  params: HeatParams;
}

const LAST_DEMO_FRAME = 3;

const DEMO_FRAMES: HeatDemoFrame[] = [
  {
    id: "predict",
    label: "预测",
    question: "先预测：哪一块升温最快？充分长时间后，哪一块最终温度最高？",
    params: {
      ...HEAT_DEFAULT_PARAMS,
      materials: ["copper", "aluminum", "wood"],
      timeMin: 0,
    },
  },
  {
    id: "early-copper-leads",
    label: "初期铜领先",
    question: "初期观察：同一时刻铜块比木块高多少？升温快慢由什么决定？",
    params: {
      ...HEAT_DEFAULT_PARAMS,
      materials: ["copper", "aluminum", "wood"],
      timeMin: 1,
    },
  },
  {
    id: "middle-gap-shrinks",
    label: "中期差距缩小",
    question: "中期观察：铜块和木块的温差怎样变化？最终温度会各不相同吗？",
    params: {
      ...HEAT_DEFAULT_PARAMS,
      materials: ["copper", "aluminum", "wood"],
      timeMin: 14,
    },
  },
  {
    id: "final-equilibrium",
    label: "末期同温",
    question: "复盘：升温快慢由什么决定？最终温度由什么决定？",
    params: {
      ...HEAT_DEFAULT_PARAMS,
      materials: ["copper", "aluminum", "wood"],
      timeMin: 30,
    },
  },
];

const DEFAULT_STATE: ScienceHeatState = {
  mode: "interactive",
  frame: 0,
  params: cloneParams(HEAT_DEFAULT_PARAMS),
};

function cloneParams(params: HeatParams): HeatParams {
  return {
    materials: [...params.materials],
    initialTemperatureC: params.initialTemperatureC,
    environmentTemperatureC: params.environmentTemperatureC,
    durationMin: params.durationMin,
    timeMin: params.timeMin,
  };
}

function cloneState(state: ScienceHeatState): ScienceHeatState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneParams(state.params),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function snapTime(value: number, durationMin: number): number {
  const bounded = clamp(value, 0, durationMin);
  const snapped = Math.round(bounded / TIME_STEP_MIN) * TIME_STEP_MIN;
  return Number(clamp(snapped, 0, durationMin).toFixed(2));
}

function isHeatMaterial(value: string): value is HeatMaterial {
  return (HEAT_MATERIAL_ORDER as readonly string[]).includes(value);
}

function errorFromKernel(error: unknown): EduError {
  if (error instanceof HeatInputError) return error;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "热传递参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 manifest.json 中 edu-sci-heat 的参数范围修正输入",
    },
  );
}

export class ScienceHeatPanel extends withErrorCard(LitElement) {
  static styles = [scienceTokensStyles, heatStyles];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    previewTime: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: HeatParams;
  declare previewTime: number | null;

  private source: ScienceHeatInput | null = null;
  private baseline: ScienceHeatState = cloneState(DEFAULT_STATE);
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private drag: {
    pointerId: number;
    target: SVGSVGElement;
  } | null = null;
  private cancelDragOnWindowBlur = () => this.finishDrag(true);

  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = DEFAULT_STATE.mode;
    this.frame = DEFAULT_STATE.frame;
    this.params = cloneParams(DEFAULT_STATE.params);
    this.previewTime = null;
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
          id: this.source?.id ?? this.id ?? "edu-sci-heat",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): ScienceHeatState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: cloneParams(this.params),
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

  private applyState(next: ScienceHeatState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = cloneParams(next.params);
  }

  set input(value: ScienceHeatInput) {
    const err = validateScienceInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }

    const params = value.state?.params ?? value.data;
    try {
      evaluateHeat(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "range", errorFromKernel(error));
      return;
    }

    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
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
            expected: { type: "integer", min: 0, max: LAST_DEMO_FRAME },
            received: nextFrame,
            hint: `把 state.frame 设为 0–${LAST_DEMO_FRAME} 的演示步骤序号`,
          },
        ),
      );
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
      this.finishDrag(true);
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }

    if (firstSource) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: cloneParams(params),
      };
    }

    this.source = structuredClone(value);
    this.applyState({
      mode: nextMode,
      frame: nextFrame,
      params,
    });
    this.previewTime = null;

    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: ScienceHeatState) {
    try {
      evaluateHeat(next.params);
    } catch (error) {
      this.emit("error", "range", errorFromKernel(error));
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, cloneState(next));
      return;
    }
    this.applyState(next);
    this.emit("change", action, this.snapshot());
  }

  private advanceDemo(): boolean {
    if (this.mode !== "demo" || this.frame >= LAST_DEMO_FRAME) return false;
    const frame = this.frame + 1;
    const params = cloneParams(DEMO_FRAMES[frame].params);
    if (this.controlled) {
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", {
        mode: "demo",
        frame,
        params,
      });
      return false;
    }
    this.commit("seek", {
      mode: "demo",
      frame,
      params,
    });
    return frame < LAST_DEMO_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if (
      (mode !== "interactive" && mode !== "demo") ||
      mode === this.mode
    ) {
      return;
    }
    this.pause();
    this.finishDrag(true);
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo"
          ? cloneParams(DEMO_FRAMES[0].params)
          : cloneParams(this.params),
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_DEMO_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: cloneParams(DEMO_FRAMES[nextFrame].params),
    });
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= LAST_DEMO_FRAME) {
        this.setWaitingForHost(0);
        this.emit("intent", "seek", {
          mode: "demo",
          frame: 0,
          params: cloneParams(DEMO_FRAMES[0].params),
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
    this.finishDrag(true);
    if (this.controlled) {
      this.emit("intent", "reset", cloneState(this.baseline));
      return;
    }
    this.commit("reset", cloneState(this.baseline));
  }

  restore(state: ScienceHeatState) {
    this.pause();
    this.finishDrag(true);
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: cloneState(state),
      }) as ScienceHeatInput;
      return;
    }
    this.commit("restore", cloneState(state));
  }

  dispose() {
    this.pause();
    this.finishDrag(true);
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("blur", this.cancelDragOnWindowBlur);
  }

  disconnectedCallback() {
    window.removeEventListener("blur", this.cancelDragOnWindowBlur);
    this.dispose();
    super.disconnectedCallback();
  }

  private updateMaterial(index: number, rawValue: string) {
    if (this.mode !== "interactive" || !isHeatMaterial(rawValue)) return;
    const next = [...this.params.materials] as HeatMaterialTriple;
    if (next[index] === rawValue) return;
    const existing = next.indexOf(rawValue);
    if (existing >= 0) {
      [next[index], next[existing]] = [next[existing], next[index]];
    } else {
      next[index] = rawValue;
    }
    this.pause();
    this.commit("materials", {
      mode: "interactive",
      frame: 0,
      params: { ...cloneParams(this.params), materials: next },
    });
  }

  private updateInitialTemperature(rawValue: number) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const initialTemperatureC = clamp(
      Math.round(rawValue),
      HEAT_LIMITS.initialTemperatureC.min,
      HEAT_LIMITS.initialTemperatureC.max,
    );
    const environmentTemperatureC = Math.max(
      this.params.environmentTemperatureC,
      initialTemperatureC + 1,
    );
    this.pause();
    this.commit("initial-temperature", {
      mode: "interactive",
      frame: 0,
      params: {
        ...cloneParams(this.params),
        initialTemperatureC,
        environmentTemperatureC,
      },
    });
  }

  private updateEnvironmentTemperature(rawValue: number) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const minimum = Math.max(
      HEAT_LIMITS.environmentTemperatureC.min,
      this.params.initialTemperatureC + 1,
    );
    const environmentTemperatureC = clamp(
      Math.round(rawValue),
      minimum,
      HEAT_LIMITS.environmentTemperatureC.max,
    );
    this.pause();
    this.commit("environment-temperature", {
      mode: "interactive",
      frame: 0,
      params: {
        ...cloneParams(this.params),
        environmentTemperatureC,
      },
    });
  }

  private updateDuration(rawValue: number) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const durationMin = clamp(
      Math.round(rawValue),
      HEAT_LIMITS.durationMin.min,
      HEAT_LIMITS.durationMin.max,
    );
    this.pause();
    this.commit("duration", {
      mode: "interactive",
      frame: 0,
      params: {
        ...cloneParams(this.params),
        durationMin,
        timeMin: Math.min(this.params.timeMin, durationMin),
      },
    });
  }

  private seekTime(rawValue: number) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const timeMin = snapTime(rawValue, this.params.durationMin);
    this.pause();
    this.commit("time", {
      mode: "interactive",
      frame: 0,
      params: {
        ...cloneParams(this.params),
        timeMin,
      },
    });
  }

  private eventToTime(target: SVGSVGElement, event: PointerEvent): number {
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0) return this.params.timeMin;
    const viewX = ((event.clientX - rect.left) / rect.width) * CHART.width;
    const rawTime =
      ((viewX - CHART.left) / PLOT_WIDTH) * this.params.durationMin;
    return snapTime(rawTime, this.params.durationMin);
  }

  private onChartPointerDown(event: PointerEvent) {
    if (
      this.mode !== "interactive" ||
      event.button !== 0 ||
      this.drag
    ) {
      return;
    }
    const target = event.currentTarget as SVGSVGElement;
    target.focus({ preventScroll: true });
    target.setPointerCapture?.(event.pointerId);
    this.drag = { pointerId: event.pointerId, target };
    this.previewTime = this.eventToTime(target, event);
    event.preventDefault();
  }

  private onChartPointerMove(event: PointerEvent) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.previewTime = this.eventToTime(this.drag.target, event);
    event.preventDefault();
  }

  private onChartPointerUp(event: PointerEvent) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    this.previewTime = this.eventToTime(this.drag.target, event);
    this.finishDrag(false);
    event.preventDefault();
  }

  private finishDrag(cancel: boolean) {
    const drag = this.drag;
    const preview = this.previewTime;
    this.drag = null;
    this.previewTime = null;
    if (drag?.target.hasPointerCapture?.(drag.pointerId)) {
      drag.target.releasePointerCapture(drag.pointerId);
    }
    if (cancel || preview === null) {
      this.requestUpdate();
      return;
    }
    this.commit("time", {
      mode: "interactive",
      frame: 0,
      params: {
        ...cloneParams(this.params),
        timeMin: preview,
      },
    });
  }

  private onChartFocusOut(event: FocusEvent) {
    if (!this.drag) return;
    const input = event.currentTarget as SVGSVGElement;
    const next = event.relatedTarget as Node | null;
    if (!next || !input.contains(next)) this.finishDrag(true);
  }

  private onChartKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && this.drag) {
      event.preventDefault();
      this.finishDrag(true);
      return;
    }
    if (this.mode !== "interactive") return;
    let next = this.params.timeMin;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next -= TIME_STEP_MIN;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next += TIME_STEP_MIN;
        break;
      case "PageDown":
        next -= 1;
        break;
      case "PageUp":
        next += 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = this.params.durationMin;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.seekTime(next);
  }

  render() {
    const committedParams = cloneParams(this.params);
    const viewParams: HeatParams = {
      ...committedParams,
      timeMin: this.previewTime ?? committedParams.timeMin,
    };
    const result = evaluateHeat(viewParams);
    const review = result.predictionReview;
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    return html`
      <div class="panel" data-heat-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">热传递与热平衡</h2>
            <div class="scene-note">
              等尺寸材料块放入同一恒温热水环境，观察升温快慢与最终温度。
            </div>
          </div>
          <div class="seg" role="group" aria-label="显示模式">
            <button
              data-heat-mode="interactive"
              aria-pressed=${String(this.mode === "interactive")}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button
              data-heat-mode="demo"
              aria-pressed=${String(this.mode === "demo")}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
        </div>

        <div class="toolbar">
          <span class="scene-note">
            模型：T(t) = T<sub>env</sub> −
            (T<sub>env</sub> − T<sub>0</sub>)·e<sup>−k·t</sup>，k 为教学典型值。
          </span>
          <button data-heat-reset @click=${() => this.reset()}>重置</button>
        </div>

        ${this.mode === "demo"
          ? renderHeatDemoStrip(
              currentDemo,
              this.frame,
              DEMO_FRAMES.length,
              this.playing,
              {
                onSeek: (frame) => {
                  this.pause();
                  this.seek(frame);
                },
                onTogglePlay: () =>
                  this.playing ? this.pause() : this.play(),
              },
            )
          : null}

        <div class="workspace">
          <div class="left-stack">
            ${this.mode === "interactive"
              ? renderHeatControls(viewParams, {
                  onUpdateMaterial: (i, v) => this.updateMaterial(i, v),
                  onUpdateInitialTemp: (v) =>
                    this.updateInitialTemperature(v),
                  onUpdateEnvironmentTemp: (v) =>
                    this.updateEnvironmentTemperature(v),
                  onUpdateDuration: (v) => this.updateDuration(v),
                  onSeekTime: (v) => this.seekTime(v),
                })
              : renderHeatDemoConditions(viewParams)}
            ${renderHeatMetrics(result)}
            ${renderHeatDifferences(result)}
          </div>
          <div class="right-stack">
            ${renderHeatChart(
              result,
              this.previewTime ?? viewParams.timeMin,
              this.mode,
              {
                onPointerDown: (e) => this.onChartPointerDown(e),
                onPointerMove: (e) => this.onChartPointerMove(e),
                onPointerUp: (e) => this.onChartPointerUp(e),
                onPointerCancel: () => this.finishDrag(true),
                onFocusOut: (e) => this.onChartFocusOut(e),
                onKeyDown: (e) => this.onChartKeyDown(e),
              },
            )}
            <div
              class="status"
              data-heat-summary
              data-heat-equilibrium=${String(result.equilibrium.reached)}
              aria-live="polite"
            >
              <span class="equilibrium-tag ${result.equilibrium.reached
                ? "reached"
                : ""}">
                ${result.equilibrium.reached
                  ? `已趋近 · ≤ ${result.equilibrium.toleranceC} ℃`
                  : `距环境最大 ${result.equilibrium.maxGapC.toFixed(2)} ℃`}
              </span>
              <span class="status-copy">${result.summary}</span>
            </div>
          </div>
        </div>

        <div
          class="review"
          data-heat-review
          data-heat-final-relation=${review.finalRelation}
        >
          <span class="review-label">预测复盘</span>
          <div class="review-copy">
            ${this.mode === "interactive" || this.frame === LAST_DEMO_FRAME
              ? html`
                  <strong>${review.conclusion}</strong>
                  <span>
                    理论达到 ${result.equilibrium.toleranceC} ℃ 容差约需
                    ${result.equilibrium.timeToEquilibriumMin.toFixed(1)} min。
                  </span>
                `
              : html`
                  <strong>先记录预测，再按步骤观察；到“末期同温”后核对结论。</strong>
                `}
          </div>
        </div>
      </div>
    `;
  }
}

export function registerScienceHeat() {
  registerScienceElement("edu-sci-heat", ScienceHeatPanel);
}
