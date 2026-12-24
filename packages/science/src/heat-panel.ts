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
  HEAT_DEFAULT_PARAMS,
  HEAT_DEFAULT_TOLERANCE_C,
  HEAT_LIMITS,
  HEAT_MATERIALS,
  HEAT_MATERIAL_ORDER,
  HeatInputError,
  evaluateHeat,
  type HeatMaterial,
  type HeatMaterialTriple,
  type HeatParams,
  type HeatResult,
} from "./heat.ts";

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
const TIME_STEP_MIN = 0.25;
const CHART = {
  width: 760,
  height: 320,
  left: 58,
  right: 18,
  top: 22,
  bottom: 46,
  minTemperatureC: 0,
  maxTemperatureC: 100,
} as const;
const PLOT_WIDTH = CHART.width - CHART.left - CHART.right;
const PLOT_HEIGHT = CHART.height - CHART.top - CHART.bottom;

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

function chartX(timeMin: number, durationMin: number): number {
  return CHART.left + (timeMin / durationMin) * PLOT_WIDTH;
}

function chartY(temperatureC: number): number {
  const ratio =
    (temperatureC - CHART.minTemperatureC) /
    (CHART.maxTemperatureC - CHART.minTemperatureC);
  return CHART.top + (1 - clamp(ratio, 0, 1)) * PLOT_HEIGHT;
}

function curvePath(result: HeatResult, blockIndex: number): string {
  return result.series
    .map((point, index) => {
      const temperatureC = point.temperatures[blockIndex].temperatureC;
      const x = chartX(point.timeMin, result.params.durationMin).toFixed(2);
      const y = chartY(temperatureC).toFixed(2);
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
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
  static styles = [
    scienceTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel-head,
      .toolbar,
      .chart-head,
      .metric-head,
      .difference-strip,
      .demo-strip,
      .review {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
      }
      .scene-title {
        margin: 0;
        font-size: 18px;
        line-height: 1.3;
        letter-spacing: 0;
      }
      .scene-note {
        color: var(--_edu-muted);
        font-size: 13px;
        line-height: 1.45;
      }
      .workspace {
        display: grid;
        grid-template-columns: minmax(330px, 0.76fr) minmax(480px, 1.24fr);
        gap: 12px;
        align-items: stretch;
        min-width: 0;
      }
      .left-stack,
      .right-stack {
        display: grid;
        gap: 10px;
        align-content: start;
        min-width: 0;
      }
      .control-panel,
      .demo-conditions,
      .metric-card,
      .difference-strip,
      .review {
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .control-panel {
        display: grid;
        gap: 9px;
        padding: 11px 12px;
      }
      .material-selects {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .material-field {
        display: grid;
        gap: 4px;
        min-width: 0;
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
      }
      .material-select,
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
        opacity: 0.58;
      }
      .slider-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px 8px;
      }
      .slider-grid .slider {
        display: grid;
        grid-template-columns: minmax(58px, auto) minmax(54px, 1fr) 54px;
        gap: 6px;
        min-height: 34px;
        padding: 4px 8px;
      }
      .slider-grid .slider input {
        width: 100%;
        min-width: 0;
        margin: 0;
      }
      .slider-grid output {
        min-width: 0;
        text-align: right;
        white-space: nowrap;
      }
      .metrics {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .metric-card {
        --_edu-material: var(--_edu-accent-bright);
        min-width: 0;
        display: grid;
        gap: 4px;
        padding: 9px 10px 10px;
        border-top: 4px solid var(--_edu-material);
      }
      .metric-card.material-copper,
      .material-copper {
        --_edu-material: var(--_edu-compare);
      }
      .metric-card.material-aluminum,
      .material-aluminum {
        --_edu-material: var(--_edu-range);
      }
      .metric-card.material-glass,
      .material-glass {
        --_edu-material: var(--_edu-done);
      }
      .metric-card.material-wood,
      .material-wood {
        --_edu-material: var(--_edu-accent-bright);
      }
      .material-name {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        font-size: 13px;
        font-weight: 700;
      }
      .material-dot {
        width: 10px;
        height: 10px;
        flex: none;
        border-radius: 50%;
        background: var(--_edu-material);
      }
      .k-value {
        color: var(--_edu-muted);
        font-size: 11px;
        font-family: var(--_edu-mono);
        white-space: nowrap;
      }
      .temperature-value {
        color: var(--_edu-text);
        font-size: 24px;
        font-weight: 800;
        line-height: 1.1;
        letter-spacing: 0;
      }
      .metric-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 7px;
        color: var(--_edu-muted);
        font-size: 11px;
        font-variant-numeric: tabular-nums;
      }
      .difference-strip {
        padding: 8px 10px;
        border-left: 4px solid var(--_edu-compare);
        font-size: 13px;
      }
      .difference-strip strong {
        white-space: nowrap;
      }
      .difference-list {
        display: flex;
        flex-wrap: wrap;
        gap: 5px 7px;
      }
      .difference-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        background: var(--_edu-surface);
        color: var(--_edu-muted);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .difference-chip output {
        color: var(--_edu-text);
        font-size: 12px;
      }
      .chart-shell {
        display: grid;
        gap: 8px;
        min-width: 0;
        padding: 10px 10px 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 14px;
        background: var(--_edu-stage);
        color: var(--_edu-stage-fg);
      }
      .chart-head {
        padding: 0 4px;
      }
      .chart-title {
        font-size: 14px;
        font-weight: 700;
      }
      .chart-hint {
        color: var(--_edu-muted);
        font-size: 12px;
      }
      .chart-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 760 / 320;
        max-height: 330px;
        touch-action: none;
        user-select: none;
        cursor: ew-resize;
      }
      :host([mode="demo"]) .chart-svg {
        cursor: default;
      }
      .plot-bg {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .grid-line {
        stroke: var(--_edu-border);
        stroke-width: 1;
        opacity: 0.58;
      }
      .axis-line {
        stroke: var(--_edu-muted);
        stroke-width: 1.25;
      }
      .axis-label {
        fill: var(--_edu-muted);
        font-family: var(--_edu-mono);
        font-size: 11px;
      }
      .axis-title {
        fill: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
      }
      .environment-line {
        stroke: var(--_edu-compare);
        stroke-width: 1.5;
        stroke-dasharray: 7 5;
      }
      .environment-label {
        fill: var(--_edu-compare);
        font-size: 11px;
        font-weight: 700;
      }
      .curve {
        fill: none;
        stroke: var(--_edu-material);
        stroke-width: 4;
        stroke-linecap: round;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
      }
      .cursor-line {
        stroke: var(--_edu-stage-fg);
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
      }
      .cursor-cap {
        fill: var(--_edu-stage-fg);
      }
      .point-dot {
        fill: var(--_edu-material);
        stroke: var(--_edu-stage);
        stroke-width: 3;
        vector-effect: non-scaling-stroke;
      }
      .legend-row {
        display: flex;
        flex-wrap: wrap;
        gap: 7px 12px;
        padding: 0 4px 2px;
      }
      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--_edu-muted);
        font-size: 12px;
      }
      .legend-line {
        width: 18px;
        height: 4px;
        border-radius: 999px;
        background: var(--_edu-material);
      }
      .status {
        min-width: 0;
      }
      .status-copy {
        flex: 1 1 320px;
        line-height: 1.45;
      }
      .equilibrium-tag {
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
      .equilibrium-tag.reached {
        background: var(--_edu-done-soft);
        color: var(--_edu-done);
        border-color: var(--_edu-done);
      }
      .demo-strip {
        padding: 9px 11px;
        border: 1px solid var(--_edu-border);
        border-radius: 11px;
        background: var(--_edu-accent-soft);
      }
      .demo-copy {
        display: grid;
        gap: 2px;
        min-width: 0;
        flex: 1 1 420px;
      }
      .demo-copy strong {
        font-size: 14px;
      }
      .demo-question {
        color: var(--_edu-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .demo-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .demo-conditions {
        display: grid;
        gap: 8px;
        padding: 12px;
        font-size: 13px;
      }
      .condition-row {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 4px 10px;
        padding-bottom: 7px;
        border-bottom: 1px solid var(--_edu-border);
      }
      .condition-row:last-child {
        padding-bottom: 0;
        border-bottom: 0;
      }
      .condition-row span {
        color: var(--_edu-muted);
      }
      .review {
        align-items: flex-start;
        padding: 10px 12px;
        border-left: 4px solid var(--_edu-done);
      }
      .review-label {
        flex: none;
        padding: 2px 9px;
        border: 1px solid var(--_edu-done);
        border-radius: 999px;
        background: var(--_edu-done-soft);
        color: var(--_edu-done);
        font-size: 12px;
        font-weight: 700;
      }
      .review-copy {
        flex: 1 1 520px;
        min-width: 0;
        font-size: 13px;
        line-height: 1.5;
      }
      .review-copy strong {
        color: var(--_edu-text);
      }
      :host([data-classroom]) .panel {
        padding: 8px 12px;
        gap: 5px;
      }
      :host([data-classroom]) .scene-title {
        font-size: 21px;
      }
      :host([data-classroom]) .scene-note,
      :host([data-classroom]) .chart-hint {
        font-size: 16px;
      }
      :host([data-classroom]) .workspace {
        grid-template-columns: minmax(300px, 0.7fr) minmax(520px, 1.3fr);
        gap: 9px;
      }
      :host([data-classroom]) .control-panel {
        padding: 8px 10px;
        gap: 6px;
      }
      :host([data-classroom]) .material-field,
      :host([data-classroom]) .difference-strip,
      :host([data-classroom]) .review-copy {
        font-size: 16px;
      }
      :host([data-classroom]) .material-select,
      :host([data-classroom]) select {
        min-height: 42px;
        font-size: 17px;
      }
      :host([data-classroom]) .slider-grid .slider {
        min-height: 42px;
        font-size: 16px;
      }
      :host([data-classroom]) .temperature-value {
        font-size: 30px;
      }
      :host([data-classroom]) .metric-card {
        padding: 7px 8px 8px;
      }
      :host([data-classroom]) .metric-meta {
        display: none;
      }
      :host([data-classroom]) .chart-svg {
        max-height: 36vh;
      }
      :host([data-classroom]) .chart-title {
        font-size: 18px;
      }
      :host([data-classroom]) .axis-label,
      :host([data-classroom]) .axis-title,
      :host([data-classroom]) .environment-label,
      :host([data-classroom]) .legend-item {
        font-size: 15px;
      }
      :host([data-classroom]) .demo-question,
      :host([data-classroom]) .demo-conditions {
        font-size: 16px;
      }
      :host([data-classroom]) .review-copy {
        font-size: 17px;
      }
      @container (max-width: 880px) {
        .workspace {
          grid-template-columns: 1fr;
        }
      }
      @container (max-width: 680px) {
        .slider-grid {
          grid-template-columns: 1fr;
        }
        .slider-grid .slider {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .slider-grid .slider > span {
          grid-column: 1 / -1;
        }
      }
    `,
  ];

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

  private renderControls(params: HeatParams) {
    const environmentMin = Math.max(
      HEAT_LIMITS.environmentTemperatureC.min,
      params.initialTemperatureC + 1,
    );
    return html`
      <section class="control-panel" data-heat-controls aria-label="热传递参数">
        <div class="material-selects" role="group" aria-label="材料组合">
          ${params.materials.map(
            (material, index) => html`
              <label class="material-field">
                <span>第 ${index + 1} 块材料</span>
                <select
                  class="material-select"
                  data-heat-material=${index}
                  .value=${material}
                  aria-label=${`第 ${index + 1} 块材料`}
                  @change=${(event: Event) =>
                    this.updateMaterial(
                      index,
                      (event.target as HTMLSelectElement).value,
                    )}
                >
                  ${HEAT_MATERIAL_ORDER.map(
                    (item) => html`
                      <option value=${item} ?selected=${item === material}>
                        ${HEAT_MATERIALS[item].label}
                      </option>
                    `,
                  )}
                </select>
              </label>
            `,
          )}
        </div>

        <div class="slider-grid">
          <label class="slider">
            <span>初温</span>
            <input
              class="edu-range"
              type="range"
              data-heat-control="initial-temperature"
              min=${HEAT_LIMITS.initialTemperatureC.min}
              max=${HEAT_LIMITS.initialTemperatureC.max}
              step="1"
              .value=${String(params.initialTemperatureC)}
              @input=${(event: Event) =>
                this.updateInitialTemperature(
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output data-heat-initial-output
              >${params.initialTemperatureC} ℃</output
            >
          </label>
          <label class="slider">
            <span>环境</span>
            <input
              class="edu-range"
              type="range"
              data-heat-control="environment-temperature"
              min=${environmentMin}
              max=${HEAT_LIMITS.environmentTemperatureC.max}
              step="1"
              .value=${String(params.environmentTemperatureC)}
              @input=${(event: Event) =>
                this.updateEnvironmentTemperature(
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output data-heat-environment-output
              >${params.environmentTemperatureC} ℃</output
            >
          </label>
          <label class="slider">
            <span>时长</span>
            <input
              class="edu-range"
              type="range"
              data-heat-control="duration"
              min=${HEAT_LIMITS.durationMin.min}
              max=${HEAT_LIMITS.durationMin.max}
              step="1"
              .value=${String(params.durationMin)}
              @input=${(event: Event) =>
                this.updateDuration(
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output data-heat-duration-output>${params.durationMin} min</output>
          </label>
          <label class="slider">
            <span>时刻</span>
            <input
              class="edu-range"
              type="range"
              data-heat-control="time"
              min="0"
              max=${params.durationMin}
              step=${TIME_STEP_MIN}
              .value=${String(params.timeMin)}
              @input=${(event: Event) =>
                this.seekTime(Number((event.target as HTMLInputElement).value))}
            />
            <output data-heat-time-output
              >${params.timeMin.toFixed(2)} min</output
            >
          </label>
        </div>
      </section>
    `;
  }

  private renderDemoConditions(params: HeatParams) {
    const names = params.materials
      .map((material) => HEAT_MATERIALS[material].label)
      .join(" · ");
    return html`
      <section class="demo-conditions" data-heat-demo-conditions>
        <div class="condition-row">
          <span>材料组合</span>
          <strong>${names}</strong>
        </div>
        <div class="condition-row">
          <span>初温 → 环境温度</span>
          <strong
            >${params.initialTemperatureC} ℃ →
            ${params.environmentTemperatureC} ℃</strong
          >
        </div>
        <div class="condition-row">
          <span>观察时长</span>
          <strong>${params.durationMin} min</strong>
        </div>
        <div class="condition-row">
          <span>平衡容差</span>
          <strong>${HEAT_DEFAULT_TOLERANCE_C} ℃</strong>
        </div>
      </section>
    `;
  }

  private renderMetrics(result: HeatResult) {
    return html`
      <div class="metrics" aria-label="三块材料实时温度">
        ${result.blocks.map(
          (block) => html`
            <article
              class="metric metric-card material-${block.material}"
              data-heat-block=${block.material}
            >
              <div class="metric-head">
                <span class="material-name">
                  <span class="material-dot" aria-hidden="true"></span>
                  ${block.label}块
                </span>
                <span class="k-value">k=${block.k.toFixed(2)}/min</span>
              </div>
              <output
                class="temperature-value"
                data-heat-temperature=${block.material}
                >${block.temperatureC.toFixed(2)} ℃</output
              >
              <div class="metric-meta">
                <span>升 ${block.temperatureRiseC.toFixed(2)} ℃</span>
                <span>距环境 ${block.gapToEnvironmentC.toFixed(2)} ℃</span>
              </div>
            </article>
          `,
        )}
      </div>
    `;
  }

  private renderDifferences(result: HeatResult) {
    return html`
      <div
        class="difference-strip"
        data-heat-difference
        aria-label="三块材料实时温差"
      >
        <strong>最大温差 ${result.maxDifferenceC.toFixed(2)} ℃</strong>
        <div class="difference-list">
          ${result.differences.map(
            (pair) => html`
              <span class="difference-chip">
                ${pair.hotterLabel}−${pair.coolerLabel}
                <output>${pair.differenceC.toFixed(2)} ℃</output>
              </span>
            `,
          )}
        </div>
      </div>
    `;
  }

  private renderChart(result: HeatResult) {
    const params = result.params;
    const activeTime = this.previewTime ?? params.timeMin;
    const cursorX = chartX(activeTime, params.durationMin);
    const xTicks = [0, 0.25, 0.5, 0.75, 1];
    const yTicks = [0, 20, 40, 60, 80, 100];

    return html`
      <section class="chart-shell" aria-label="温度-时间曲线">
        <div class="chart-head">
          <span class="chart-title">温度—时间曲线</span>
          <span class="chart-hint" data-heat-cursor-readout>
            当前时刻 ${activeTime.toFixed(2)} min · 环境
            ${params.environmentTemperatureC} ℃
          </span>
        </div>
        <svg
          class="chart-svg"
          data-heat-chart
          viewBox=${`0 0 ${CHART.width} ${CHART.height}`}
          role="slider"
          tabindex=${this.mode === "interactive" ? "0" : "-1"}
          aria-label="时间游标，可拖动或使用方向键步进"
          aria-valuemin="0"
          aria-valuemax=${String(params.durationMin)}
          aria-valuenow=${String(activeTime)}
          aria-valuetext=${`${activeTime.toFixed(2)} min`}
          @pointerdown=${this.onChartPointerDown}
          @pointermove=${this.onChartPointerMove}
          @pointerup=${this.onChartPointerUp}
          @pointercancel=${() => this.finishDrag(true)}
          @focusout=${this.onChartFocusOut}
          @keydown=${this.onChartKeyDown}
        >
          <rect
            class="plot-bg"
            x=${CHART.left}
            y=${CHART.top}
            width=${PLOT_WIDTH}
            height=${PLOT_HEIGHT}
            rx="8"
          ></rect>
          ${yTicks.map((temperature) => {
            const y = chartY(temperature);
            return svg`
              <line
                class="grid-line"
                x1=${CHART.left}
                x2=${CHART.width - CHART.right}
                y1=${y}
                y2=${y}
              ></line>
              <text
                class="axis-label"
                x=${CHART.left - 9}
                y=${y + 4}
                text-anchor="end"
              >
                ${temperature}
              </text>
            `;
          })}
          ${xTicks.map((ratio) => {
            const time = ratio * params.durationMin;
            const x = chartX(time, params.durationMin);
            return svg`
              <line
                class="grid-line"
                x1=${x}
                x2=${x}
                y1=${CHART.top}
                y2=${CHART.top + PLOT_HEIGHT}
              ></line>
              <text
                class="axis-label"
                x=${x}
                y=${CHART.top + PLOT_HEIGHT + 19}
                text-anchor="middle"
              >
                ${time.toFixed(ratio === 0 ? 0 : 1)}
              </text>
            `;
          })}
          <line
            class="axis-line"
            x1=${CHART.left}
            x2=${CHART.left}
            y1=${CHART.top}
            y2=${CHART.top + PLOT_HEIGHT}
          ></line>
          <line
            class="axis-line"
            x1=${CHART.left}
            x2=${CHART.width - CHART.right}
            y1=${CHART.top + PLOT_HEIGHT}
            y2=${CHART.top + PLOT_HEIGHT}
          ></line>
          <text
            class="axis-title"
            x=${CHART.left + PLOT_WIDTH / 2}
            y=${CHART.height - 8}
            text-anchor="middle"
          >
            时间 / min
          </text>
          <text
            class="axis-title"
            x="15"
            y=${CHART.top + PLOT_HEIGHT / 2}
            text-anchor="middle"
            transform=${`rotate(-90 15 ${CHART.top + PLOT_HEIGHT / 2})`}
          >
            温度 / ℃
          </text>

          <line
            class="environment-line"
            x1=${CHART.left}
            x2=${CHART.width - CHART.right}
            y1=${chartY(params.environmentTemperatureC)}
            y2=${chartY(params.environmentTemperatureC)}
          ></line>
          <text
            class="environment-label"
            x=${CHART.width - CHART.right - 4}
            y=${chartY(params.environmentTemperatureC) - 7}
            text-anchor="end"
          >
            环境 ${params.environmentTemperatureC} ℃
          </text>

          ${result.blocks.map(
            (block, index) => svg`
              <path
                class="curve material-${block.material}"
                data-heat-curve="${index}:${block.material}"
                d=${curvePath(result, index)}
              ></path>
            `,
          )}

          <line
            class="cursor-line"
            data-heat-cursor
            x1=${cursorX}
            x2=${cursorX}
            y1=${CHART.top}
            y2=${CHART.top + PLOT_HEIGHT}
          ></line>
          <path
            class="cursor-cap"
            d=${`M${cursorX - 6} ${CHART.top - 2} L${cursorX + 6} ${CHART.top - 2} L${cursorX} ${CHART.top + 8} Z`}
          ></path>
          ${result.blocks.map(
            (block) => svg`
              <circle
                class="point-dot material-${block.material}"
                data-heat-point=${block.material}
                cx=${cursorX}
                cy=${chartY(block.temperatureC)}
                r="6"
              ></circle>
            `,
          )}
        </svg>
        <div class="legend-row" aria-label="材料曲线图例">
          ${result.blocks.map(
            (block) => html`
              <span class="legend-item material-${block.material}">
                <span class="legend-line" aria-hidden="true"></span>
                ${block.label} k=${block.k.toFixed(2)}/min
              </span>
            `,
          )}
        </div>
      </section>
    `;
  }

  private renderDemoStrip(frame: number) {
    const current = DEMO_FRAMES[frame] ?? DEMO_FRAMES[0];
    return html`
      <div
        class="demo-strip"
        data-heat-demo
        data-heat-frame=${frame}
        data-heat-frame-id=${current.id}
      >
        <div class="demo-copy">
          <div class="group">
            <span class="step-counter" data-heat-step-counter>
              步骤 ${frame + 1} / ${DEMO_FRAMES.length}
            </span>
            <strong>${current.label}</strong>
          </div>
          <span class="demo-question">${current.question}</span>
        </div>
        <div class="demo-controls" role="group" aria-label="演示播放控制">
          <button
            data-heat-step="prev"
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
            data-heat-step="play"
            @click=${() => (this.playing ? this.pause() : this.play())}
          >
            ${this.playing ? "暂停" : "播放"}
          </button>
          <button
            data-heat-step="next"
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
    const committedParams = cloneParams(this.params);
    const viewParams: HeatParams = {
      ...committedParams,
      timeMin: this.previewTime ?? committedParams.timeMin,
    };
    const result = evaluateHeat(viewParams);
    const review = result.predictionReview;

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

        ${this.mode === "demo" ? this.renderDemoStrip(this.frame) : null}

        <div class="workspace">
          <div class="left-stack">
            ${this.mode === "interactive"
              ? this.renderControls(viewParams)
              : this.renderDemoConditions(viewParams)}
            ${this.renderMetrics(result)}
            ${this.renderDifferences(result)}
          </div>
          <div class="right-stack">
            ${this.renderChart(result)}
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
