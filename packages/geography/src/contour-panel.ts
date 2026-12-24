import { LitElement, css, html, svg } from "lit";
import { themeFromHost } from "./core-3d.ts";
import { withErrorCard } from "./core-error-card.ts";
import { rangeError, type EduError } from "./core-errors.ts";
import { PlaybackController } from "./core-playback.ts";
import {
  validateGeographyInput,
  type GeographyComponentInput,
} from "./contracts.ts";
import {
  CONTOUR_DEFAULT_PARAMS,
  CONTOUR_GRID_SIZE,
  CONTOUR_INTERVALS_M,
  ContourInputError,
  cloneContourParams,
  evaluateContour,
  type ContourHill,
  type ContourIntervalM,
  type ContourParams,
  type ContourResult,
} from "./contour.ts";
import {
  Contour3DStage,
  type ContourEndpoint,
} from "./contour-3d.ts";
import { geographyTokensStyles, registerGeographyElement } from "./tokens.ts";

export interface GeographyContourState {
  mode: "interactive" | "demo";
  frame: number;
  params: ContourParams;
}

export type GeographyContourInput = GeographyComponentInput<"edu-geo-contour">;

interface ContourDemoFrame {
  id: string;
  label: string;
  question: string;
  params: ContourParams;
}

type ContourPresetName = "twin" | "single" | "three";

const LAST_DEMO_FRAME = 3;
const GRID_MAX = CONTOUR_GRID_SIZE - 1;
const MAP_SIZE = 240;
const MAP_PAD = 12;
const MAP_PLOT = MAP_SIZE - MAP_PAD * 2;
const PROFILE_WIDTH = 520;
const PROFILE_HEIGHT = 276;
const PROFILE_LEFT = 52;
const PROFILE_RIGHT = 16;
const PROFILE_TOP = 20;
const PROFILE_BOTTOM = 40;
const PROFILE_PLOT_WIDTH = PROFILE_WIDTH - PROFILE_LEFT - PROFILE_RIGHT;
const PROFILE_PLOT_HEIGHT = PROFILE_HEIGHT - PROFILE_TOP - PROFILE_BOTTOM;

const PRESETS: Record<ContourPresetName, ContourHill[]> = {
  twin: structuredClone(CONTOUR_DEFAULT_PARAMS.hills),
  single: [
    { centerX: 11.5, centerY: 11.5, peakHeightM: 930, width: 4.8 },
  ],
  three: [
    { centerX: 5, centerY: 6, peakHeightM: 720, width: 3.2 },
    { centerX: 12.5, centerY: 13, peakHeightM: 880, width: 4 },
    { centerX: 18, centerY: 7, peakHeightM: 620, width: 3.1 },
  ],
};

const DEMO_FRAMES: ContourDemoFrame[] = [
  {
    id: "same-terrain",
    label: "先认读同一地形",
    question: "等高距 100 m。先看 A、B 两端高程和真实坡度，记住这两个量。",
    params: cloneContourParams(CONTOUR_DEFAULT_PARAMS),
  },
  {
    id: "fifty-metres",
    label: "等高距加密到 50 m",
    question: "同一地形、同一剖面：等高线变多了，A/B 高程和坡度变了吗？",
    params: {
      ...cloneContourParams(CONTOUR_DEFAULT_PARAMS),
      contourIntervalM: 50,
    },
  },
  {
    id: "two-hundred-metres",
    label: "等高距改为 200 m",
    question: "等高线变稀了，但真实坡度仍由高差 ÷ 水平距离决定。",
    params: {
      ...cloneContourParams(CONTOUR_DEFAULT_PARAMS),
      contourIntervalM: 200,
    },
  },
  {
    id: "new-profile",
    label: "更换剖面线",
    question: "只有改变地形或剖面位置，坡度才会变化。对照前后两条剖面。",
    params: {
      ...cloneContourParams(CONTOUR_DEFAULT_PARAMS),
      contourIntervalM: 50,
      profileStart: [4, 16],
      profileEnd: [17, 6],
    },
  },
];

const DEFAULT_STATE: GeographyContourState = {
  mode: "interactive",
  frame: 0,
  params: cloneContourParams(CONTOUR_DEFAULT_PARAMS),
};

function cloneState(state: GeographyContourState): GeographyContourState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneContourParams(state.params),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function errorFromKernel(error: unknown): EduError {
  if (error instanceof ContourInputError) return error.eduError;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "等高线参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 manifest.json 中 edu-geo-contour 的参数范围修正输入",
    },
  );
}

function mapCoordinate(index: number) {
  return MAP_PAD + (index / GRID_MAX) * MAP_PLOT;
}

function profilePath(result: ContourResult) {
  return result.profile.samples
    .map((sample, index) => {
      const x = PROFILE_LEFT + sample.t * PROFILE_PLOT_WIDTH;
      const y =
        PROFILE_TOP +
        (1 - sample.elevationM / 1000) * PROFILE_PLOT_HEIGHT;
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function profileAreaPath(result: ContourResult) {
  const bottom = PROFILE_TOP + PROFILE_PLOT_HEIGHT;
  return `${profilePath(result)} L${(
    PROFILE_LEFT + PROFILE_PLOT_WIDTH
  ).toFixed(2)} ${bottom.toFixed(2)} L${PROFILE_LEFT.toFixed(2)} ${bottom.toFixed(2)} Z`;
}

function contourPath(result: ContourResult, levelIndex: number) {
  return result.contourLevels[levelIndex].segments
    .map(
      (segment) =>
        `M${mapCoordinate(segment.start[0]).toFixed(2)} ${mapCoordinate(
          segment.start[1],
        ).toFixed(2)} L${mapCoordinate(segment.end[0]).toFixed(2)} ${mapCoordinate(
          segment.end[1],
        ).toFixed(2)}`,
    )
    .join(" ");
}

export class ContourPanel extends withErrorCard(LitElement) {
  static styles = [
    geographyTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel {
        padding: 12px;
        gap: 10px;
      }
      .panel-head,
      .stage-head,
      .toolbar,
      .editor-row,
      .demo-strip,
      .profile-head,
      .summary-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
      }
      .title-group {
        display: grid;
        gap: 2px;
        min-width: 0;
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
      .editor,
      .profile-shell,
      .readout-card,
      .insight-strip {
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .editor {
        display: grid;
        gap: 8px;
        padding: 9px 10px;
      }
      .editor-row {
        justify-content: flex-start;
      }
      .editor-label {
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
      }
      .coord-group {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .coord-field {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 7px;
        border: 1px solid var(--_edu-border);
        border-radius: 8px;
        background: var(--_edu-surface);
        color: var(--_edu-muted);
        font-family: var(--_edu-mono);
        font-size: 12px;
      }
      .coord-field input {
        width: 48px;
        min-height: 28px;
        padding: 2px 4px;
        border: 1px solid var(--_edu-border);
        border-radius: 6px;
        background: var(--_edu-control-bg);
        color: var(--_edu-text);
        font: inherit;
        text-align: center;
      }
      .workspace {
        display: grid;
        grid-template-columns: minmax(0, 1.18fr) minmax(330px, 0.82fr);
        gap: 10px;
        align-items: start;
        min-width: 0;
      }
      .left-stack,
      .right-stack {
        display: grid;
        gap: 9px;
        min-width: 0;
      }
      .stage-card {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 14px;
        background: var(--_edu-stage);
        color: var(--_edu-stage-fg);
      }
      .stage-title {
        font-size: 14px;
        font-weight: 700;
      }
      .stage-3d {
        position: relative;
        height: clamp(280px, 31vw, 360px);
        overflow: hidden;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-stage);
      }
      .stage-3d > div {
        width: 100%;
        height: 100%;
      }
      .map-svg,
      .profile-svg {
        display: block;
        width: 100%;
        height: auto;
        touch-action: none;
        user-select: none;
      }
      .map-svg {
        max-height: 350px;
        aspect-ratio: 1;
        margin: 0 auto;
        cursor: crosshair;
      }
      :host([mode="demo"]) .map-svg {
        cursor: default;
      }
      .map-bg,
      .plot-bg {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .map-grid,
      .grid-line {
        stroke: var(--_edu-border);
        stroke-width: 1;
        opacity: 0.55;
      }
      .contour-level {
        fill: none;
        stroke: var(--_edu-compare);
        stroke-width: 1.7;
        stroke-linecap: round;
        vector-effect: non-scaling-stroke;
      }
      .map-profile {
        stroke: var(--_edu-accent-bright);
        stroke-width: 3;
        stroke-linecap: round;
      }
      .map-handle {
        fill: var(--_edu-accent-bright);
        stroke: var(--_edu-stage-fg);
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
      }
      .map-handle.end {
        fill: var(--_edu-compare);
      }
      .profile-shell {
        display: grid;
        gap: 6px;
        padding: 9px;
        min-width: 0;
      }
      .profile-title {
        font-size: 14px;
        font-weight: 700;
      }
      .profile-slope {
        color: var(--_edu-accent-text);
        font-family: var(--_edu-mono);
        font-size: 12px;
        font-weight: 700;
      }
      .profile-svg {
        max-height: 245px;
        aspect-ratio: 520 / 276;
      }
      .axis-line {
        stroke: var(--_edu-muted);
        stroke-width: 1.2;
      }
      .curve-area {
        fill: var(--_edu-accent-soft);
        opacity: 0.72;
      }
      .curve {
        fill: none;
        stroke: var(--_edu-accent-bright);
        stroke-width: 4;
        stroke-linecap: round;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
      }
      .end-dot {
        fill: var(--_edu-accent-bright);
        stroke: var(--_edu-stage);
        stroke-width: 3;
      }
      .end-dot.end {
        fill: var(--_edu-compare);
      }
      .axis-label {
        fill: var(--_edu-muted);
        font-family: var(--_edu-mono);
        font-size: 10.5px;
      }
      .axis-title {
        fill: var(--_edu-muted);
        font-size: 11.5px;
        font-weight: 700;
      }
      .point-label {
        fill: var(--_edu-stage-fg);
        font-size: 11px;
        font-weight: 700;
      }
      .metrics {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px;
      }
      .metric {
        min-width: 0;
        padding: 7px 9px;
      }
      .metric output {
        font-size: 16px;
        line-height: 1.2;
      }
      .insight-strip {
        padding: 8px 10px;
        border-left: 4px solid var(--_edu-compare);
        font-size: 12.5px;
        line-height: 1.45;
      }
      .insight-strip strong {
        color: var(--_edu-text);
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
        flex: 1 1 430px;
        min-width: 0;
      }
      .demo-copy strong {
        font-size: 14px;
      }
      .demo-question {
        color: var(--_edu-muted);
        font-size: 12.5px;
        line-height: 1.45;
      }
      .demo-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .summary-strip {
        align-items: flex-start;
        padding: 9px 12px;
        border: 1px solid var(--_edu-border);
        border-left: 4px solid var(--_edu-done);
        border-radius: 10px;
        background: var(--_edu-control-bg);
        font-size: 13px;
        line-height: 1.5;
      }
      :host([data-classroom]) .panel {
        padding: 8px 12px;
        gap: 6px;
      }
      :host([data-classroom]) .scene-title {
        font-size: 21px;
      }
      :host([data-classroom]) .scene-note,
      :host([data-classroom]) .demo-question,
      :host([data-classroom]) .insight-strip,
      :host([data-classroom]) .summary-strip {
        font-size: 16px;
      }
      :host([data-classroom]) .stage-3d {
        height: clamp(240px, 25vw, 300px);
      }
      :host([data-classroom]) .profile-svg {
        max-height: 195px;
      }
      :host([data-classroom]) .profile-title,
      :host([data-classroom]) .stage-title {
        font-size: 17px;
      }
      :host([data-classroom]) .profile-slope,
      :host([data-classroom]) .coord-field {
        font-size: 15px;
      }
      :host([data-classroom]) .metric output {
        font-size: 19px;
      }
      :host([data-classroom]) .metric small {
        font-size: 14px;
      }
      @container (max-width: 900px) {
        .workspace {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    previewParams: { state: true },
    view3d: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: ContourParams;
  declare previewParams: ContourParams | null;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: GeographyContourInput | null = null;
  private baseline: GeographyContourState = cloneState(DEFAULT_STATE);
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage3d?: Contour3DStage;
  private themeObs?: MutationObserver;
  private lastResult?: ContourResult;
  private mapDrag:
    | {
        pointerId: number;
        target: SVGSVGElement;
        endpoint: ContourEndpoint;
        initial: [number, number];
        last: [number, number];
      }
    | undefined;
  private cancelOnWindowBlur = () => {
    this.finishMapDrag(true);
    this.stage3d?.cancelInteraction();
    if (this.previewParams) {
      this.previewParams = null;
      this.requestUpdate();
    }
  };
  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = DEFAULT_STATE.mode;
    this.frame = DEFAULT_STATE.frame;
    this.params = cloneContourParams(DEFAULT_STATE.params);
    this.previewParams = null;
    this.view3d = true;
    this.webglFailed = false;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  get playing() {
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
          id: this.source?.id ?? this.id ?? "edu-geo-contour",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): GeographyContourState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: cloneContourParams(this.params),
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

  private applyState(next: GeographyContourState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = cloneContourParams(next.params);
    this.previewParams = null;
  }

  set input(value: GeographyContourInput) {
    const err = validateGeographyInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const params = (value.state?.params ?? value.data) as ContourParams;
    try {
      evaluateContour(params);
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
        rangeError("state.frame", `须为 0–${LAST_DEMO_FRAME} 的整数`, {
          expected: { type: "integer", min: 0, max: LAST_DEMO_FRAME },
          received: nextFrame,
          hint: `把 state.frame 设为 0–${LAST_DEMO_FRAME} 的演示步骤序号`,
        }),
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
      this.finishMapDrag(true);
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }
    if (firstSource) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: cloneContourParams(params),
      };
    }
    this.source = structuredClone(value);
    this.applyState({ mode: nextMode, frame: nextFrame, params });
    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: GeographyContourState) {
    try {
      evaluateContour(next.params);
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
    const params = cloneContourParams(DEMO_FRAMES[frame].params);
    if (this.controlled) {
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", { mode: "demo", frame, params });
      return false;
    }
    this.commit("seek", { mode: "demo", frame, params });
    return frame < LAST_DEMO_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode) {
      return;
    }
    this.pause();
    this.finishMapDrag(true);
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo"
          ? cloneContourParams(DEMO_FRAMES[0].params)
          : cloneContourParams(this.params),
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_DEMO_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: cloneContourParams(DEMO_FRAMES[nextFrame].params),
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
          params: cloneContourParams(DEMO_FRAMES[0].params),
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
    this.finishMapDrag(true);
    if (this.controlled) {
      this.emit("intent", "reset", cloneState(this.baseline));
      return;
    }
    this.commit("reset", cloneState(this.baseline));
  }

  restore(state: GeographyContourState) {
    this.pause();
    this.finishMapDrag(true);
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: cloneState(state),
      }) as GeographyContourInput;
      return;
    }
    this.commit("restore", cloneState(state));
  }

  private chooseInterval(interval: ContourIntervalM) {
    if (this.mode !== "interactive" || this.params.contourIntervalM === interval) {
      return;
    }
    this.pause();
    this.finishMapDrag(true);
    const next = cloneContourParams(this.params);
    next.contourIntervalM = interval;
    this.commit("contour-interval", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private applyPreset(name: ContourPresetName) {
    if (this.mode !== "interactive") return;
    this.pause();
    this.finishMapDrag(true);
    const next = cloneContourParams(this.params);
    next.hills = structuredClone(PRESETS[name]);
    this.commit("terrain-preset", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private updateEndpoint(
    endpoint: ContourEndpoint,
    axis: 0 | 1,
    rawValue: number,
  ) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const value = clamp(Math.round(rawValue), 0, GRID_MAX);
    const next = cloneContourParams(this.params);
    const key = endpoint === "start" ? "profileStart" : "profileEnd";
    const otherKey = endpoint === "start" ? "profileEnd" : "profileStart";
    next[key][axis] = value;
    if (
      next[key][0] === next[otherKey][0] &&
      next[key][1] === next[otherKey][1]
    ) {
      return;
    }
    if (next[key][0] === this.params[key][0] && next[key][1] === this.params[key][1]) {
      return;
    }
    this.pause();
    this.finishMapDrag(true);
    this.commit("profile-endpoint", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private previewEndpoint(endpoint: ContourEndpoint, point: [number, number]) {
    if (this.mode !== "interactive") return;
    const next = cloneContourParams(this.params);
    const key = endpoint === "start" ? "profileStart" : "profileEnd";
    const otherKey = endpoint === "start" ? "profileEnd" : "profileStart";
    next[key] = [point[0], point[1]];
    if (
      next[key][0] === next[otherKey][0] &&
      next[key][1] === next[otherKey][1]
    ) {
      return;
    }
    this.previewParams = next;
    this.requestUpdate();
  }

  private endEndpoint(endpoint: ContourEndpoint, point: [number, number]) {
    if (this.mode !== "interactive") return;
    const next = cloneContourParams(this.params);
    const key = endpoint === "start" ? "profileStart" : "profileEnd";
    const otherKey = endpoint === "start" ? "profileEnd" : "profileStart";
    next[key] = [point[0], point[1]];
    this.previewParams = null;
    if (
      next[key][0] === next[otherKey][0] &&
      next[key][1] === next[otherKey][1]
    ) {
      this.requestUpdate();
      return;
    }
    this.pause();
    this.commit("profile-endpoint", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private cancelEndpointPreview() {
    if (!this.previewParams) return;
    this.previewParams = null;
    this.requestUpdate();
  }

  private eventToGrid(target: SVGSVGElement, event: PointerEvent): [number, number] {
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return this.params.profileStart;
    const viewX = ((event.clientX - rect.left) / rect.width) * MAP_SIZE;
    const viewY = ((event.clientY - rect.top) / rect.height) * MAP_SIZE;
    return [
      clamp(Math.round(((viewX - MAP_PAD) / MAP_PLOT) * GRID_MAX), 0, GRID_MAX),
      clamp(Math.round(((viewY - MAP_PAD) / MAP_PLOT) * GRID_MAX), 0, GRID_MAX),
    ];
  }

  private onMapPointerDown(event: PointerEvent) {
    if (this.mode !== "interactive" || event.button !== 0 || this.mapDrag) {
      return;
    }
    const target = event.currentTarget as SVGSVGElement;
    const point = this.eventToGrid(target, event);
    const start = this.params.profileStart;
    const end = this.params.profileEnd;
    const startDistance = Math.hypot(point[0] - start[0], point[1] - start[1]);
    const endDistance = Math.hypot(point[0] - end[0], point[1] - end[1]);
    if (Math.min(startDistance, endDistance) > 2.5) return;
    const endpoint: ContourEndpoint =
      startDistance <= endDistance ? "start" : "end";
    const initial = endpoint === "start" ? start : end;
    target.focus({ preventScroll: true });
    target.setPointerCapture?.(event.pointerId);
    this.mapDrag = {
      pointerId: event.pointerId,
      target,
      endpoint,
      initial: [initial[0], initial[1]],
      last: [initial[0], initial[1]],
    };
    event.preventDefault();
  }

  private onMapPointerMove(event: PointerEvent) {
    if (!this.mapDrag || event.pointerId !== this.mapDrag.pointerId) return;
    const point = this.eventToGrid(this.mapDrag.target, event);
    const other =
      this.mapDrag.endpoint === "start"
        ? this.params.profileEnd
        : this.params.profileStart;
    if (point[0] === other[0] && point[1] === other[1]) return;
    if (
      point[0] === this.mapDrag.last[0] &&
      point[1] === this.mapDrag.last[1]
    ) {
      return;
    }
    this.mapDrag.last = point;
    this.previewEndpoint(this.mapDrag.endpoint, point);
    event.preventDefault();
  }

  private onMapPointerUp(event: PointerEvent) {
    if (!this.mapDrag || event.pointerId !== this.mapDrag.pointerId) return;
    const point = this.eventToGrid(this.mapDrag.target, event);
    const other =
      this.mapDrag.endpoint === "start"
        ? this.params.profileEnd
        : this.params.profileStart;
    if (point[0] !== other[0] || point[1] !== other[1]) {
      this.mapDrag.last = point;
    }
    this.finishMapDrag(false);
    event.preventDefault();
  }

  private finishMapDrag(cancel: boolean) {
    const drag = this.mapDrag;
    if (!drag) {
      if (this.previewParams) {
        this.previewParams = null;
        this.requestUpdate();
      }
      return;
    }
    const preview = this.previewParams;
    this.mapDrag = undefined;
    this.previewParams = null;
    if (drag.target.hasPointerCapture?.(drag.pointerId)) {
      drag.target.releasePointerCapture(drag.pointerId);
    }
    if (
      cancel ||
      !preview ||
      (drag.last[0] === drag.initial[0] && drag.last[1] === drag.initial[1])
    ) {
      this.requestUpdate();
      return;
    }
    this.commit("profile-endpoint", {
      mode: "interactive",
      frame: 0,
      params: preview,
    });
  }

  private onMapFocusOut(event: FocusEvent) {
    if (!this.mapDrag) return;
    const target = event.currentTarget as SVGSVGElement;
    const next = event.relatedTarget as Node | null;
    if (!next || !target.contains(next)) this.finishMapDrag(true);
  }

  private onMapKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && this.mapDrag) {
      event.preventDefault();
      this.finishMapDrag(true);
    }
  }

  private sync3D() {
    if (!this.view3d || this.webglFailed) {
      this.stage3d?.dispose();
      this.stage3d = undefined;
      return;
    }
    const host = this.renderRoot.querySelector(
      "[data-edu-3d]",
    ) as HTMLElement | null;
    if (!host) return;
    if (!this.stage3d) {
      try {
        this.stage3d = new Contour3DStage(host, themeFromHost(this), {
          on2D: () => {
            this.view3d = false;
          },
          onEndpointPreview: (endpoint, point) =>
            this.previewEndpoint(endpoint, point),
          onEndpointEnd: (endpoint, point) =>
            this.endEndpoint(endpoint, point),
          onEndpointCancel: () => this.cancelEndpointPreview(),
        });
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastResult) this.stage3d.setData(this.lastResult);
  }

  protected firstUpdated() {
    this.themeObs = new MutationObserver(() =>
      this.stage3d?.setTheme(themeFromHost(this)),
    );
    this.themeObs.observe(this, { attributes: true, attributeFilter: ["theme"] });
    this.sync3D();
  }

  protected updated() {
    this.sync3D();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("blur", this.cancelOnWindowBlur);
  }

  disconnectedCallback() {
    window.removeEventListener("blur", this.cancelOnWindowBlur);
    this.pause();
    this.finishMapDrag(true);
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
    super.disconnectedCallback();
  }

  private renderEditor(params: ContourParams) {
    const presetName: ContourPresetName | null =
      params.hills.length === 1
        ? "single"
        : params.hills.length === 3
          ? "three"
          : "twin";
    return html`
      <section class="editor" data-contour-controls aria-label="等高线参数">
        <div class="editor-row">
          <span class="editor-label">地形</span>
          <div class="group" role="group" aria-label="地形预设">
            ${(
              [
                ["twin", "双峰"],
                ["single", "单峰"],
                ["three", "三峰"],
              ] as const
            ).map(
              ([name, label]) => html`
                <button
                  data-contour-preset=${name}
                  aria-pressed=${String(presetName === name)}
                  @click=${() => this.applyPreset(name)}
                >
                  ${label}
                </button>
              `,
            )}
          </div>
          <span class="editor-label">等高距</span>
          <div class="seg" role="group" aria-label="等高距">
            ${CONTOUR_INTERVALS_M.map(
              (interval) => html`
                <button
                  data-contour-interval=${interval}
                  aria-pressed=${String(params.contourIntervalM === interval)}
                  @click=${() => this.chooseInterval(interval)}
                >
                  ${interval} m
                </button>
              `,
            )}
          </div>
        </div>
        <div class="editor-row">
          <span class="editor-label">剖面 A</span>
          <div class="coord-group">
            <label class="coord-field">
              x
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="start-x"
                .value=${String(params.profileStart[0])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "start",
                    0,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
            <label class="coord-field">
              y
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="start-y"
                .value=${String(params.profileStart[1])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "start",
                    1,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
          </div>
          <span class="editor-label">剖面 B</span>
          <div class="coord-group">
            <label class="coord-field">
              x
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="end-x"
                .value=${String(params.profileEnd[0])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "end",
                    0,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
            <label class="coord-field">
              y
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="end-y"
                .value=${String(params.profileEnd[1])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "end",
                    1,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
          </div>
        </div>
      </section>
    `;
  }

  private renderDemoStrip(frame: number) {
    const current = DEMO_FRAMES[frame] ?? DEMO_FRAMES[0];
    return html`
      <div
        class="demo-strip"
        data-contour-demo
        data-contour-frame=${frame}
        data-contour-frame-id=${current.id}
      >
        <div class="demo-copy">
          <div class="group">
            <span class="step-counter">
              步骤 ${frame + 1} / ${DEMO_FRAMES.length}
            </span>
            <strong>${current.label}</strong>
          </div>
          <span class="demo-question">${current.question}</span>
        </div>
        <div class="demo-controls" role="group" aria-label="演示播放控制">
          <button
            data-contour-step="prev"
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
            data-contour-step="play"
            @click=${() => (this.playing ? this.pause() : this.play())}
          >
            ${this.playing ? "暂停" : "播放"}
          </button>
          <button
            data-contour-step="next"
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

  private renderMap(result: ContourResult) {
    const { profileStart, profileEnd } = result.params;
    const gridTicks = [0, 0.25, 0.5, 0.75, 1];
    return html`
      <svg
        class="map-svg"
        data-contour-map
        viewBox=${`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
        role="img"
        aria-label="等高线平面图，可拖动 A、B 端点"
        tabindex=${this.mode === "interactive" ? "0" : "-1"}
        @pointerdown=${this.onMapPointerDown}
        @pointermove=${this.onMapPointerMove}
        @pointerup=${this.onMapPointerUp}
        @pointercancel=${() => this.finishMapDrag(true)}
        @focusout=${this.onMapFocusOut}
        @keydown=${this.onMapKeyDown}
      >
        <rect
          class="map-bg"
          x="0"
          y="0"
          width=${MAP_SIZE}
          height=${MAP_SIZE}
          rx="10"
        ></rect>
        ${gridTicks.map((tick) => {
          const p = MAP_PAD + tick * MAP_PLOT;
          return svg`
            <line
              class="map-grid"
              x1=${p}
              x2=${p}
              y1=${MAP_PAD}
              y2=${MAP_SIZE - MAP_PAD}
            ></line>
            <line
              class="map-grid"
              x1=${MAP_PAD}
              x2=${MAP_SIZE - MAP_PAD}
              y1=${p}
              y2=${p}
            ></line>
          `;
        })}
        ${result.contourLevels.map(
          (level, index) => svg`
            <path
              class="contour-level"
              data-contour-level=${level.levelM}
              d=${contourPath(result, index)}
            ></path>
          `,
        )}
        <line
          class="map-profile"
          x1=${mapCoordinate(profileStart[0])}
          y1=${mapCoordinate(profileStart[1])}
          x2=${mapCoordinate(profileEnd[0])}
          y2=${mapCoordinate(profileEnd[1])}
        ></line>
        <circle
          class="map-handle"
          cx=${mapCoordinate(profileStart[0])}
          cy=${mapCoordinate(profileStart[1])}
          r="6"
        ></circle>
        <circle
          class="map-handle end"
          cx=${mapCoordinate(profileEnd[0])}
          cy=${mapCoordinate(profileEnd[1])}
          r="6"
        ></circle>
        <text
          class="point-label"
          x=${mapCoordinate(profileStart[0]) + 9}
          y=${mapCoordinate(profileStart[1]) - 8}
        >
          A
        </text>
        <text
          class="point-label"
          x=${mapCoordinate(profileEnd[0]) + 9}
          y=${mapCoordinate(profileEnd[1]) - 8}
        >
          B
        </text>
      </svg>
    `;
  }

  private renderProfile(result: ContourResult) {
    const profile = result.profile;
    const yTicks = [0, 250, 500, 750, 1000];
    const xTicks = [0, 0.5, 1];
    const bottom = PROFILE_TOP + PROFILE_PLOT_HEIGHT;
    const startY =
      PROFILE_TOP + (1 - profile.startElevationM / 1000) * PROFILE_PLOT_HEIGHT;
    const endY =
      PROFILE_TOP + (1 - profile.endElevationM / 1000) * PROFILE_PLOT_HEIGHT;
    return html`
      <section class="profile-shell" aria-label="地形剖面曲线">
        <div class="profile-head">
          <span class="profile-title">剖面曲线 · 同屏 2D 对照</span>
          <span class="profile-slope" data-contour-profile-slope>
            ${profile.slopePercent.toFixed(1)}% · ${profile.angleDeg.toFixed(1)}°
          </span>
        </div>
        <svg
          class="profile-svg"
          data-contour-profile
          viewBox=${`0 0 ${PROFILE_WIDTH} ${PROFILE_HEIGHT}`}
          role="img"
          aria-label="A 到 B 的地形剖面曲线"
        >
          <rect
            class="plot-bg"
            x=${PROFILE_LEFT}
            y=${PROFILE_TOP}
            width=${PROFILE_PLOT_WIDTH}
            height=${PROFILE_PLOT_HEIGHT}
            rx="8"
          ></rect>
          ${yTicks.map((elevation) => {
            const y =
              PROFILE_TOP +
              (1 - elevation / 1000) * PROFILE_PLOT_HEIGHT;
            return svg`
              <line
                class="grid-line"
                x1=${PROFILE_LEFT}
                x2=${PROFILE_LEFT + PROFILE_PLOT_WIDTH}
                y1=${y}
                y2=${y}
              ></line>
              <text
                class="axis-label"
                x=${PROFILE_LEFT - 7}
                y=${y + 3.5}
                text-anchor="end"
              >
                ${elevation}
              </text>
            `;
          })}
          ${xTicks.map((tick) => {
            const x = PROFILE_LEFT + tick * PROFILE_PLOT_WIDTH;
            const distance = Math.round(tick * profile.horizontalDistanceM);
            const label =
              distance >= 1000
                ? `${(distance / 1000).toFixed(2)} km`
                : `${distance} m`;
            return svg`
              <line
                class="grid-line"
                x1=${x}
                x2=${x}
                y1=${PROFILE_TOP}
                y2=${bottom}
              ></line>
              <text
                class="axis-label"
                x=${x}
                y=${bottom + 17}
                text-anchor="middle"
              >
                ${label}
              </text>
            `;
          })}
          <line
            class="axis-line"
            x1=${PROFILE_LEFT}
            x2=${PROFILE_LEFT}
            y1=${PROFILE_TOP}
            y2=${bottom}
          ></line>
          <line
            class="axis-line"
            x1=${PROFILE_LEFT}
            x2=${PROFILE_LEFT + PROFILE_PLOT_WIDTH}
            y1=${bottom}
            y2=${bottom}
          ></line>
          <path class="curve-area" d=${profileAreaPath(result)}></path>
          <path class="curve" d=${profilePath(result)}></path>
          <circle
            class="end-dot"
            data-contour-profile-start
            cx=${PROFILE_LEFT}
            cy=${startY}
            r="5.5"
          ></circle>
          <circle
            class="end-dot end"
            data-contour-profile-end
            cx=${PROFILE_LEFT + PROFILE_PLOT_WIDTH}
            cy=${endY}
            r="5.5"
          ></circle>
          <text
            class="point-label"
            x=${PROFILE_LEFT + 9}
            y=${Math.max(PROFILE_TOP + 13, startY - 8)}
          >
            A
          </text>
          <text
            class="point-label"
            x=${PROFILE_LEFT + PROFILE_PLOT_WIDTH - 9}
            y=${Math.max(PROFILE_TOP + 13, endY - 8)}
            text-anchor="end"
          >
            B
          </text>
          <text
            class="axis-title"
            x=${PROFILE_LEFT + PROFILE_PLOT_WIDTH / 2}
            y=${PROFILE_HEIGHT - 8}
            text-anchor="middle"
          >
            水平距离
          </text>
          <text
            class="axis-title"
            x="14"
            y=${PROFILE_TOP + PROFILE_PLOT_HEIGHT / 2}
            text-anchor="middle"
            transform=${`rotate(-90 14 ${PROFILE_TOP + PROFILE_PLOT_HEIGHT / 2})`}
          >
            海拔 / m
          </text>
        </svg>
      </section>
    `;
  }

  render() {
    const viewParams = this.previewParams ?? this.params;
    const result = evaluateContour(viewParams);
    this.lastResult = result;
    const profile = result.profile;
    const interactive = this.mode === "interactive";
    return html`
      <div class="panel" data-contour-panel>
        <div class="panel-head">
          <div class="title-group">
            <h2 class="scene-title">等高线与地形剖面</h2>
            <div class="scene-note">
              拖动 A、B 端点比较剖面；改变等高距观察线密度是否影响真实坡度。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-contour-mode="interactive"
                aria-pressed=${String(this.mode === "interactive")}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-contour-mode="demo"
                aria-pressed=${String(this.mode === "demo")}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-contour-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${interactive
          ? this.renderEditor(viewParams)
          : this.renderDemoStrip(this.frame)}

        <div class="workspace">
          <div class="left-stack">
            <section class="stage-card">
              <div class="stage-head">
                <span class="stage-title">地形与贴地等高线</span>
                <div class="seg" role="group" aria-label="视图切换">
                  <button
                    data-contour-view="3d"
                    aria-pressed=${String(this.view3d && !this.webglFailed)}
                    @click=${() => {
                      this.view3d = true;
                    }}
                  >
                    3D 地形
                  </button>
                  <button
                    data-contour-view="2d"
                    aria-pressed=${String(!this.view3d || this.webglFailed)}
                    @click=${() => {
                      this.view3d = false;
                    }}
                  >
                    2D 地图
                  </button>
                </div>
              </div>
              ${this.view3d && !this.webglFailed
                ? html`<div class="stage-3d">
                    <div data-edu-3d></div>
                  </div>`
                : this.renderMap(result)}
            </section>
          </div>

          <div class="right-stack">
            ${this.renderProfile(result)}
            <div class="metrics" aria-label="剖面与等高线读数">
              <div class="metric">
                <small>A 点高程</small>
                <output data-contour-start>
                  ${profile.startElevationM.toFixed(0)} m
                </output>
              </div>
              <div class="metric">
                <small>B 点高程</small>
                <output data-contour-end>
                  ${profile.endElevationM.toFixed(0)} m
                </output>
              </div>
              <div class="metric">
                <small>真实坡度</small>
                <output data-contour-slope>
                  ${profile.slopePercent.toFixed(1)}% · ${profile.angleDeg.toFixed(1)}°
                </output>
              </div>
              <div class="metric">
                <small>等高线段</small>
                <output data-contour-contour-count>
                  ${result.contourSegmentCount} 段
                </output>
              </div>
            </div>
            <div class="insight-strip" data-contour-interval-note>
              <strong>等高距 ${viewParams.contourIntervalM} m</strong>
              · 高差 ${profile.riseM.toFixed(0)} m ÷ 水平距离
              ${profile.horizontalDistanceM.toFixed(0)} m =
              ${profile.slopePercent.toFixed(1)}%。改变等高距只改变线段数量。
            </div>
          </div>
        </div>

        <div class="summary-strip" data-contour-summary aria-live="polite">
          <strong>${result.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerGeographyContour() {
  registerGeographyElement("edu-geo-contour", ContourPanel);
}
