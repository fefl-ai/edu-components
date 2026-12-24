import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { rangeError } from "./core-errors.ts";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";
import {
  evaluateTransform,
  TRANSFORM_ANGLES,
  TRANSFORM_DEMO_FRAME_MAX,
  TRANSFORM_GRID_MAX,
  TRANSFORM_GRID_MIN,
  TRANSFORM_GRID_SIZE,
  TRANSFORM_TRANSLATION_MAX,
  TRANSFORM_TRANSLATION_MIN,
  type TransformAngle,
  type TransformDirection,
  type TransformGridPoint,
  type TransformParams,
  type TransformResult,
  type TransformTranslation,
} from "./transform.ts";

export interface MathTransformState {
  mode: "interactive" | "demo";
  frame: number;
  params: TransformParams;
}

export type MathTransformInput = MathComponentInput<"edu-math-transform">;

const DEFAULT_PARAMS: TransformParams = {
  vertices: [
    { x: 2, y: 2 },
    { x: 5, y: 2 },
    { x: 5, y: 4 },
    { x: 3, y: 4 },
    { x: 3, y: 6 },
    { x: 2, y: 6 },
  ],
  rotationCenter: { x: 6, y: 5 },
  angle: 90,
  direction: "counterclockwise",
  translation: { dx: 1, dy: 0 },
};

const VIEW = 640;
const GRID_STEP = 48;
const GRID_ORIGIN = (VIEW - (TRANSFORM_GRID_SIZE - 1) * GRID_STEP) / 2;
const GRID_COORDINATES = Array.from(
  { length: TRANSFORM_GRID_SIZE },
  (_, index) => index,
);
const LAST_DEMO_FRAME = TRANSFORM_DEMO_FRAME_MAX;
const DEMO_STEPS = [
  { label: "原图", detail: "确认旋转中心与多边形顶点。" },
  { label: "旋转", detail: "绕格点旋转，顶点仍落在整数格点。" },
  { label: "平移", detail: "按整数向量平移，面积保持不变。" },
] as const;

function clonePoint(source: TransformGridPoint): TransformGridPoint {
  return { x: source.x, y: source.y };
}

function cloneParams(source: TransformParams): TransformParams {
  return {
    vertices: source.vertices.map(clonePoint),
    rotationCenter: clonePoint(source.rotationCenter),
    angle: source.angle,
    direction: source.direction,
    translation: {
      dx: source.translation.dx,
      dy: source.translation.dy,
    },
  };
}

function cloneState(state: MathTransformState): MathTransformState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneParams(state.params),
  };
}

function samePoint(
  first: TransformGridPoint,
  second: TransformGridPoint,
): boolean {
  return first.x === second.x && first.y === second.y;
}

function sameTranslation(
  first: TransformTranslation,
  second: TransformTranslation,
): boolean {
  return first.dx === second.dx && first.dy === second.dy;
}

function clampInteger(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function toSvgX(value: number): number {
  return GRID_ORIGIN + value * GRID_STEP;
}

function toSvgY(value: number): number {
  return GRID_ORIGIN + (TRANSFORM_GRID_MAX - value) * GRID_STEP;
}

function polygonPoints(vertices: readonly TransformGridPoint[]): string {
  return vertices
    .map((current) => `${toSvgX(current.x)},${toSvgY(current.y)}`)
    .join(" ");
}

function polygonCenter(
  vertices: readonly TransformGridPoint[],
): TransformGridPoint {
  if (vertices.length === 0) return { x: 0, y: 0 };
  const total = vertices.reduce(
    (sum, current) => ({
      x: sum.x + current.x,
      y: sum.y + current.y,
    }),
    { x: 0, y: 0 },
  );
  return {
    x: total.x / vertices.length,
    y: total.y / vertices.length,
  };
}

function formatArea(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function signedInteger(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

function directionLabel(direction: TransformDirection): string {
  return direction === "counterclockwise" ? "逆时针" : "顺时针";
}

export class MathTransformPanel extends withErrorCard(LitElement) {
  static styles = [
    mathTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 14px;
      }
      .title-copy {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .scene-title {
        font-size: 17px;
        line-height: 1.25;
      }
      .subtitle {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
        line-height: 1.4;
      }
      .demo-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-accent-soft);
      }
      .demo-copy {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 10px;
        min-width: 0;
      }
      .demo-copy strong {
        color: var(--_edu-text);
      }
      .demo-copy span {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .workspace {
        display: grid;
        grid-template-columns: minmax(0, 1.45fr) minmax(280px, 0.85fr);
        gap: 12px;
        align-items: start;
      }
      .stage-column,
      .control-column {
        display: grid;
        gap: 10px;
        min-width: 0;
      }
      .transform-stage {
        padding: 8px;
      }
      .transform-svg {
        width: 100%;
        height: auto;
        max-height: 560px;
        aspect-ratio: 1 / 1;
        touch-action: none;
        user-select: none;
        outline: none;
      }
      .transform-svg text {
        font-family: var(--_edu-mono);
        pointer-events: none;
      }
      .grid-line {
        stroke: var(--_edu-stage-grid);
        stroke-width: 1;
        vector-effect: non-scaling-stroke;
      }
      .grid-border {
        fill: none;
        stroke: var(--_edu-border);
        stroke-width: 1.5;
        vector-effect: non-scaling-stroke;
      }
      .grid-tick {
        fill: var(--_edu-muted);
        font-size: 10px;
      }
      .shape {
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
      }
      .shape.original {
        fill: var(--_edu-accent-soft);
        stroke: var(--_edu-accent-bright);
        stroke-width: 3;
      }
      .shape.rotated {
        fill: var(--_edu-range-soft);
        stroke: var(--_edu-range);
        stroke-width: 2.4;
        stroke-dasharray: 8 6;
      }
      .shape.image {
        fill: var(--_edu-compare-soft);
        stroke: var(--_edu-compare);
        stroke-width: 3.2;
      }
      :host([mode="interactive"]) .shape.image {
        cursor: grab;
      }
      :host([mode="interactive"]) .shape.image:active {
        cursor: grabbing;
      }
      .mapping-link {
        stroke: var(--_edu-muted);
        stroke-width: 1.5;
        stroke-dasharray: 4 5;
        stroke-opacity: 0.86;
        pointer-events: none;
        vector-effect: non-scaling-stroke;
      }
      .vertex-original {
        fill: var(--_edu-accent-bright);
        stroke: var(--_edu-stage);
        stroke-width: 2;
      }
      .vertex-image {
        fill: var(--_edu-compare);
        stroke: var(--_edu-stage);
        stroke-width: 2;
      }
      .vertex-label {
        font-size: 13px;
        font-weight: 800;
        paint-order: stroke;
        stroke: var(--_edu-stage);
        stroke-width: 4px;
      }
      .vertex-label.original {
        fill: var(--_edu-accent-bright);
      }
      .vertex-label.image {
        fill: var(--_edu-compare);
      }
      .center-target {
        fill: var(--_edu-stage);
        fill-opacity: 0;
        pointer-events: all;
        cursor: crosshair;
      }
      :host([mode="demo"]) .center-target {
        pointer-events: none;
        cursor: default;
      }
      .center-ring {
        fill: var(--_edu-stage);
        stroke: var(--_edu-warn);
        stroke-width: 3;
        pointer-events: none;
      }
      .center-cross {
        stroke: var(--_edu-warn);
        stroke-width: 2;
        pointer-events: none;
      }
      .center-label {
        fill: var(--_edu-warn);
        font-size: 13px;
        font-weight: 800;
        paint-order: stroke;
        stroke: var(--_edu-stage);
        stroke-width: 5px;
      }
      .translation-line {
        stroke: var(--_edu-range);
        stroke-width: 2.6;
        fill: none;
        pointer-events: none;
      }
      .drag-handle {
        cursor: grab;
        outline: none;
      }
      .drag-handle:active {
        cursor: grabbing;
      }
      .drag-handle:focus-visible .drag-handle-ring {
        stroke-width: 4.5;
      }
      :host([mode="demo"]) .drag-handle {
        cursor: default;
        pointer-events: none;
      }
      .drag-handle-ring {
        fill: var(--_edu-surface-alt);
        stroke: var(--_edu-compare);
        stroke-width: 2.6;
      }
      .drag-handle-mark {
        fill: none;
        stroke: var(--_edu-compare);
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .control-card {
        display: grid;
        gap: 8px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-control-bg);
      }
      .control-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .control-head strong {
        color: var(--_edu-text);
      }
      .angle-options button {
        min-width: 62px;
      }
      .stepper-row {
        display: grid;
        grid-template-columns: 54px minmax(0, 1fr);
        gap: 8px;
        align-items: center;
      }
      .axis-label {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
        font-weight: 700;
      }
      .stepper {
        display: grid;
        grid-template-columns: 36px minmax(44px, 1fr) 36px;
        gap: 4px;
        align-items: center;
      }
      .stepper output {
        text-align: center;
      }
      .icon-btn {
        min-width: 36px;
        min-height: 36px;
        padding: 0;
        line-height: 1;
        font-size: 18px;
      }
      .vector-readout {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .vector-readout output {
        color: var(--_edu-text);
        font-weight: 800;
      }
      .mapping-list {
        display: grid;
        gap: 4px;
        max-height: 150px;
        overflow: auto;
        padding-right: 2px;
      }
      .mapping-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 8px;
        align-items: center;
        padding: 4px 7px;
        border-radius: 7px;
        background: var(--_edu-surface);
        border: 1px solid var(--_edu-border);
        font-family: var(--_edu-mono);
        font-size: 11px;
        color: var(--_edu-text);
        font-variant-numeric: tabular-nums;
      }
      .mapping-row small {
        color: var(--_edu-muted);
        font-size: 10px;
      }
      .area-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      .preserve-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .badge {
        display: inline-flex;
        align-items: center;
        padding: 3px 9px;
        border-radius: 999px;
        border: 1px solid var(--_edu-done);
        background: var(--_edu-done-soft);
        color: var(--_edu-done);
        font-size: var(--_edu-fs-sm);
        font-weight: 800;
      }
      .badge.warn {
        border-color: var(--_edu-warn);
        background: var(--_edu-warn-soft);
        color: var(--_edu-text);
      }
      .status .tag {
        flex: none;
        padding: 2px 9px;
        border-radius: 999px;
        border: 1px solid currentColor;
        font-size: var(--_edu-fs-sm);
        font-weight: 800;
        color: var(--_edu-accent-text);
      }
      .status strong {
        flex: 1 1 260px;
        line-height: 1.5;
      }
      .control-note {
        color: var(--_edu-muted);
        font-size: 11px;
        line-height: 1.45;
      }
      :host([data-classroom]) .panel {
        padding: 10px 12px;
        gap: 8px;
      }
      :host([data-classroom]) .scene-title {
        font-size: 22px;
      }
      :host([data-classroom]) .subtitle,
      :host([data-classroom]) .control-note,
      :host([data-classroom]) .demo-copy span {
        display: none;
      }
      :host([data-classroom]) .workspace {
        grid-template-columns: minmax(0, 1.5fr) minmax(310px, 0.8fr);
        gap: 10px;
      }
      :host([data-classroom]) .control-card .seg,
      :host([data-classroom]) .control-card .stepper-row,
      :host([data-classroom]) .vector-readout span {
        display: none;
      }
      :host([data-classroom]) .transform-svg {
        max-height: 58vh;
      }
      :host([data-classroom]) .control-card {
        padding: 7px 9px;
        gap: 6px;
      }
      :host([data-classroom]) .mapping-list {
        max-height: 118px;
      }
      :host([data-classroom]) .status {
        padding: 7px 10px;
      }
      @container (max-width: 880px) {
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
    dragPreview: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: TransformParams;
  declare dragPreview: TransformTranslation | null;

  private source: MathTransformInput | null = null;
  private baseline: MathTransformState = {
    mode: "interactive",
    frame: 0,
    params: cloneParams(DEFAULT_PARAMS),
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private drag?: {
    pointerId: number;
    origin: TransformTranslation;
    start: TransformGridPoint;
    preview: TransformTranslation;
    target: SVGSVGElement;
  };
  private cancelDragOnWindowBlur = () => this.finishDrag(true);
  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.params = cloneParams(DEFAULT_PARAMS);
    this.dragPreview = null;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  get playing() {
    return this.playback.playing || this.waitingForHost;
  }

  private get viewParams(): TransformParams {
    const current = cloneParams(this.params);
    if (this.dragPreview) {
      current.translation = { ...this.dragPreview };
    }
    return current;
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
          id: this.source?.id ?? this.id ?? "edu-math-transform",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): MathTransformState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: cloneParams(this.params),
    };
  }

  set input(value: MathTransformInput) {
    const err = validateMathInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }

    const params = cloneParams(
      (value.state?.params ?? value.data) as TransformParams,
    );
    let evaluation: TransformResult;
    try {
      evaluation = evaluateTransform(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "range",
        rangeError(
          "data",
          error instanceof Error ? error.message : "图形参数无效",
          {
            received: params,
            hint: "检查顶点顺序、旋转中心、角度、方向与平移向量",
          },
        ),
      );
      return;
    }
    if (!evaluation.bounds.inBounds) {
      if (this.waitingForHost) this.pause();
      this.reportBoundsError(evaluation, "validate");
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
            expected: { min: 0, max: LAST_DEMO_FRAME },
            received: nextFrame,
            hint: "把 state.frame 调整为演示步骤 0–2",
          },
        ),
      );
      return;
    }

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

    if (!this.source) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: cloneParams(params),
      };
    }

    this.source = structuredClone(value);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.params = params;
    this.dragPreview = null;

    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private reportBoundsError(result: TransformResult, action: string) {
    const first = result.bounds.outOfBounds[0];
    const path = first?.stage === "rotated" ? "rotationCenter" : "translation";
    const label =
      first === undefined
        ? ""
        : `顶点 ${String.fromCharCode(65 + first.vertexIndex)} `;
    this.emit(
      "error",
      action,
      rangeError(
        path,
        `${first?.stage === "rotated" ? "旋转" : "平移"}后${label}超出 ${TRANSFORM_GRID_MIN}–${TRANSFORM_GRID_MAX} 格点范围`,
        {
          expected: {
            min: TRANSFORM_GRID_MIN,
            max: TRANSFORM_GRID_MAX,
          },
          received: first?.point,
          hint: "调整旋转中心、角度或平移向量，使全部顶点仍落在 0–11 格点内",
        },
      ),
    );
  }

  private commit(action: string, next: MathTransformState): boolean {
    if (
      !Number.isInteger(next.frame) ||
      next.frame < 0 ||
      next.frame > LAST_DEMO_FRAME
    ) {
      this.emit(
        "error",
        action,
        rangeError("frame", `须为 0–${LAST_DEMO_FRAME} 的整数`, {
          expected: { min: 0, max: LAST_DEMO_FRAME },
          received: next.frame,
        }),
      );
      return false;
    }

    let evaluation: TransformResult;
    try {
      evaluation = evaluateTransform(next.params);
    } catch (error) {
      this.emit(
        "error",
        action,
        rangeError(
          "params",
          error instanceof Error ? error.message : "图形参数无效",
          {
            received: next.params,
            hint: "检查顶点顺序、旋转中心、角度、方向与平移向量",
          },
        ),
      );
      return false;
    }
    if (!evaluation.bounds.inBounds) {
      this.reportBoundsError(evaluation, action);
      return false;
    }

    this.clearEduError();
    if (this.controlled) {
      this.emit("intent", action, cloneState(next));
      return true;
    }

    this.mode = next.mode;
    this.frame = next.frame;
    this.params = cloneParams(next.params);
    this.dragPreview = null;
    this.emit("change", action, this.snapshot());
    return true;
  }

  private commitEdit(action: string, nextParams: TransformParams): boolean {
    this.pause();
    this.finishDrag(true);
    return this.commit(action, {
      mode: "interactive",
      frame: 0,
      params: cloneParams(nextParams),
    });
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

  private advanceDemo(): boolean {
    if (this.mode !== "demo" || this.frame >= LAST_DEMO_FRAME) return false;
    const nextFrame = this.frame + 1;
    const next: MathTransformState = {
      mode: "demo",
      frame: nextFrame,
      params: cloneParams(this.params),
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
    this.finishDrag(true);
    this.commit("mode", {
      mode,
      frame: 0,
      params: cloneParams(this.params),
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clampInteger(frame, 0, LAST_DEMO_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: cloneParams(this.params),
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
          params: cloneParams(this.params),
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

  private selectCenter(nextCenter: TransformGridPoint) {
    if (this.mode !== "interactive") return;
    const center = {
      x: clampInteger(nextCenter.x, TRANSFORM_GRID_MIN, TRANSFORM_GRID_MAX),
      y: clampInteger(nextCenter.y, TRANSFORM_GRID_MIN, TRANSFORM_GRID_MAX),
    };
    if (samePoint(center, this.params.rotationCenter)) return;
    const params = cloneParams(this.params);
    params.rotationCenter = center;
    this.commitEdit("rotationCenter", params);
  }

  private stepCenterAxis(axis: "x" | "y", delta: number) {
    if (this.mode !== "interactive") return;
    const current = { ...this.params.rotationCenter };
    const nextValue = clampInteger(
      current[axis] + delta,
      TRANSFORM_GRID_MIN,
      TRANSFORM_GRID_MAX,
    );
    if (nextValue === current[axis]) return;
    current[axis] = nextValue;
    const params = cloneParams(this.params);
    params.rotationCenter = current;
    this.commitEdit("rotationCenter", params);
  }

  private setAngle(angle: TransformAngle) {
    if (this.mode !== "interactive" || angle === this.params.angle) return;
    const params = cloneParams(this.params);
    params.angle = angle;
    this.commitEdit("angle", params);
  }

  private setDirection(direction: TransformDirection) {
    if (
      this.mode !== "interactive" ||
      direction === this.params.direction
    ) {
      return;
    }
    const params = cloneParams(this.params);
    params.direction = direction;
    this.commitEdit("direction", params);
  }

  private stepTranslation(
    axis: "dx" | "dy",
    delta: number,
  ) {
    if (this.mode !== "interactive") return;
    const translation = { ...this.params.translation };
    const nextValue = clampInteger(
      translation[axis] + delta,
      TRANSFORM_TRANSLATION_MIN,
      TRANSFORM_TRANSLATION_MAX,
    );
    if (nextValue === translation[axis]) return;
    translation[axis] = nextValue;
    const params = cloneParams(this.params);
    params.translation = translation;
    this.commitEdit("translation", params);
  }

  private clientToGrid(
    target: SVGSVGElement,
    event: PointerEvent,
  ): TransformGridPoint {
    const matrix = target.getScreenCTM();
    let viewX: number;
    let viewY: number;
    if (matrix) {
      const converted = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      );
      viewX = converted.x;
      viewY = converted.y;
    } else {
      const rect = target.getBoundingClientRect();
      const scale = Math.min(
        rect.width / VIEW,
        rect.height / VIEW,
      );
      const offsetX = (rect.width - VIEW * scale) / 2;
      const offsetY = (rect.height - VIEW * scale) / 2;
      viewX = (event.clientX - rect.left - offsetX) / Math.max(scale, 0.001);
      viewY = (event.clientY - rect.top - offsetY) / Math.max(scale, 0.001);
    }
    return {
      x: clampInteger(
        (viewX - GRID_ORIGIN) / GRID_STEP,
        TRANSFORM_GRID_MIN,
        TRANSFORM_GRID_MAX,
      ),
      y: clampInteger(
        TRANSFORM_GRID_MAX - (viewY - GRID_ORIGIN) / GRID_STEP,
        TRANSFORM_GRID_MIN,
        TRANSFORM_GRID_MAX,
      ),
    };
  }

  private startDrag(event: PointerEvent) {
    if (this.mode !== "interactive" || this.drag || event.button !== 0) return;
    const handle = event.currentTarget as SVGElement;
    const target = handle.ownerSVGElement;
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    target.focus({ preventScroll: true });
    if (target.setPointerCapture) target.setPointerCapture(event.pointerId);
    const origin = { ...this.params.translation };
    this.drag = {
      pointerId: event.pointerId,
      origin,
      start: this.clientToGrid(target, event),
      preview: { ...origin },
      target,
    };
    this.dragPreview = { ...origin };
  }

  private onPointerMove(event: PointerEvent) {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const current = this.clientToGrid(drag.target, event);
    const candidate: TransformTranslation = {
      dx: clampInteger(
        drag.origin.dx + current.x - drag.start.x,
        TRANSFORM_TRANSLATION_MIN,
        TRANSFORM_TRANSLATION_MAX,
      ),
      dy: clampInteger(
        drag.origin.dy + current.y - drag.start.y,
        TRANSFORM_TRANSLATION_MIN,
        TRANSFORM_TRANSLATION_MAX,
      ),
    };
    if (sameTranslation(candidate, drag.preview)) return;
    const params = cloneParams(this.params);
    params.translation = candidate;
    const evaluation = evaluateTransform(params);
    if (!evaluation.bounds.inBounds) return;
    drag.preview = candidate;
    this.dragPreview = { ...candidate };
  }

  private finishDrag(cancel: boolean, event?: PointerEvent) {
    const drag = this.drag;
    if (!drag) return;
    if (event && event.pointerId !== drag.pointerId) return;
    const preview = drag.preview;
    this.drag = undefined;
    this.dragPreview = null;
    if (drag.target.hasPointerCapture(drag.pointerId)) {
      drag.target.releasePointerCapture(drag.pointerId);
    }
    if (cancel || sameTranslation(preview, drag.origin)) {
      this.requestUpdate();
      return;
    }
    const params = cloneParams(this.params);
    params.translation = { ...preview };
    this.pause();
    this.commit("translation", {
      mode: "interactive",
      frame: 0,
      params,
    });
  }

  private onStageFocusOut(event: FocusEvent) {
    if (!this.drag) return;
    const stage = event.currentTarget as SVGSVGElement;
    const next = event.relatedTarget as Node | null;
    if (!next || !stage.contains(next)) this.finishDrag(true);
  }

  private onStageKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && this.drag) {
      event.preventDefault();
      this.finishDrag(true);
      return;
    }
    if (this.mode !== "interactive" || this.drag) return;
    const delta =
      event.key === "ArrowLeft"
        ? { x: -1, y: 0 }
        : event.key === "ArrowRight"
          ? { x: 1, y: 0 }
          : event.key === "ArrowUp"
            ? { x: 0, y: 1 }
            : event.key === "ArrowDown"
              ? { x: 0, y: -1 }
              : null;
    if (!delta) return;
    event.preventDefault();
    if (event.shiftKey) {
      if (delta.x !== 0) {
        this.stepTranslation("dx", delta.x);
      } else {
        this.stepTranslation("dy", delta.y);
      }
      return;
    }
    if (delta.x !== 0) {
      this.stepCenterAxis("x", delta.x);
    } else {
      this.stepCenterAxis("y", delta.y);
    }
  }

  private onHandleKeyDown(event: KeyboardEvent) {
    if (this.mode !== "interactive" || this.drag) return;
    const delta =
      event.key === "ArrowLeft"
        ? { dx: -1, dy: 0 }
        : event.key === "ArrowRight"
          ? { dx: 1, dy: 0 }
          : event.key === "ArrowUp"
            ? { dx: 0, dy: 1 }
            : event.key === "ArrowDown"
              ? { dx: 0, dy: -1 }
              : null;
    if (!delta) return;
    event.preventDefault();
    event.stopPropagation();
    if (delta.dx !== 0) {
      this.stepTranslation("dx", delta.dx);
    } else {
      this.stepTranslation("dy", delta.dy);
    }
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

  private renderGrid() {
    const gridStart = GRID_ORIGIN;
    const gridEnd = GRID_ORIGIN + (TRANSFORM_GRID_SIZE - 1) * GRID_STEP;
    const axisStart = gridStart - 28;
    const axisEnd = gridEnd + 26;
    return svg`
      <rect
        x="0"
        y="0"
        width=${VIEW}
        height=${VIEW}
        fill="var(--_edu-stage)"
      />
      ${GRID_COORDINATES.map(
        (index) => svg`
          <line
            class="grid-line"
            x1=${toSvgX(index)}
            y1=${gridStart}
            x2=${toSvgX(index)}
            y2=${gridEnd}
          />
          <line
            class="grid-line"
            x1=${gridStart}
            y1=${toSvgY(index)}
            x2=${gridEnd}
            y2=${toSvgY(index)}
          />
          <text
            class="grid-tick"
            x=${toSvgX(index)}
            y=${axisEnd}
            text-anchor="middle"
          >${index}</text>
          <text
            class="grid-tick"
            x=${axisStart}
            y=${toSvgY(index) + 3}
            text-anchor="end"
          >${index}</text>
        `,
      )}
      <rect
        class="grid-border"
        x=${gridStart}
        y=${gridStart}
        width=${(TRANSFORM_GRID_SIZE - 1) * GRID_STEP}
        height=${(TRANSFORM_GRID_SIZE - 1) * GRID_STEP}
        rx="2"
      />
    `;
  }

  private renderCenterTargets(result: TransformResult) {
    return svg`
      ${GRID_COORDINATES.flatMap((y) =>
        GRID_COORDINATES.map(
          (x) => svg`
            <circle
              class="center-target"
              data-transform-center="${x}:${y}"
              cx=${toSvgX(x)}
              cy=${toSvgY(y)}
              r="14"
              aria-label=${`旋转中心 (${x}, ${y})`}
              @click=${() => this.selectCenter({ x, y })}
            />
          `,
        ),
      )}
      <g data-transform-center-marker>
        <circle
          class="center-ring"
          cx=${toSvgX(result.rotationCenter.x)}
          cy=${toSvgY(result.rotationCenter.y)}
          r="9"
        />
        <line
          class="center-cross"
          x1=${toSvgX(result.rotationCenter.x) - 13}
          y1=${toSvgY(result.rotationCenter.y)}
          x2=${toSvgX(result.rotationCenter.x) + 13}
          y2=${toSvgY(result.rotationCenter.y)}
        />
        <line
          class="center-cross"
          x1=${toSvgX(result.rotationCenter.x)}
          y1=${toSvgY(result.rotationCenter.y) - 13}
          x2=${toSvgX(result.rotationCenter.x)}
          y2=${toSvgY(result.rotationCenter.y) + 13}
        />
        <text
          class="center-label"
          x=${toSvgX(result.rotationCenter.x) + 15}
          y=${toSvgY(result.rotationCenter.y) - 11}
        >O (${result.rotationCenter.x}, ${result.rotationCenter.y})</text>
      </g>
    `;
  }

  private renderVertices(
    points: readonly TransformGridPoint[],
    kind: "original" | "image",
  ) {
    const labelSuffix = kind === "image" ? "′" : "";
    const offsetX = kind === "image" ? 7 : -7;
    const offsetY = kind === "image" ? 10 : -8;
    const anchor = kind === "image" ? "start" : "end";
    return svg`
      ${points.map(
        (current, index) => svg`
          <circle
            class=${`vertex-${kind}`}
            cx=${toSvgX(current.x)}
            cy=${toSvgY(current.y)}
            r="4.2"
          />
          <text
            class=${`vertex-label ${kind}`}
            x=${toSvgX(current.x) + offsetX}
            y=${toSvgY(current.y) + offsetY}
            text-anchor=${anchor}
          >${String.fromCharCode(65 + index)}${labelSuffix}</text>
        `,
      )}
    `;
  }

  private renderMappingLinks(
    result: TransformResult,
    targets: readonly TransformGridPoint[],
  ) {
    return svg`
      ${result.correspondences.map(
        (item, index) => svg`
          <line
            class="mapping-link"
            data-transform-link=${index}
            x1=${toSvgX(item.original.x)}
            y1=${toSvgY(item.original.y)}
            x2=${toSvgX(targets[index].x)}
            y2=${toSvgY(targets[index].y)}
          />
        `,
      )}
    `;
  }

  private renderButtonStepper(
    kind: "center-axis" | "translate",
    value: number,
    min: number,
    max: number,
    onStep: (delta: number) => void,
    labels: { decrement: string; increment: string; value: string },
  ) {
    const decrementButton =
      kind === "center-axis"
        ? html`
            <button
              class="icon-btn"
              data-transform-center-axis="${labels.value}:dec"
              aria-label=${labels.decrement}
              title=${labels.decrement}
              ?disabled=${this.mode !== "interactive" || value <= min}
              @click=${() => onStep(-1)}
            >
              −
            </button>
          `
        : html`
            <button
              class="icon-btn"
              data-transform-translate="${labels.value}:dec"
              aria-label=${labels.decrement}
              title=${labels.decrement}
              ?disabled=${this.mode !== "interactive" || value <= min}
              @click=${() => onStep(-1)}
            >
              −
            </button>
          `;
    const incrementButton =
      kind === "center-axis"
        ? html`
            <button
              class="icon-btn"
              data-transform-center-axis="${labels.value}:inc"
              aria-label=${labels.increment}
              title=${labels.increment}
              ?disabled=${this.mode !== "interactive" || value >= max}
              @click=${() => onStep(1)}
            >
              +
            </button>
          `
        : html`
            <button
              class="icon-btn"
              data-transform-translate="${labels.value}:inc"
              aria-label=${labels.increment}
              title=${labels.increment}
              ?disabled=${this.mode !== "interactive" || value >= max}
              @click=${() => onStep(1)}
            >
              +
            </button>
          `;
    return html`
      <div class="stepper-row">
        <span class="axis-label">${labels.value}</span>
        <div class="stepper" role="group" aria-label=${labels.value}>
          ${decrementButton}
          <output data-transform-value=${kind}>${value}</output>
          ${incrementButton}
        </div>
      </div>
    `;
  }

  render() {
    const params = this.viewParams;
    const result = evaluateTransform(params);
    const demoStage = this.mode === "demo" ? this.frame : LAST_DEMO_FRAME;
    const showRotated = demoStage >= 1;
    const showImage = demoStage >= 2;
    const linkTargets =
      demoStage === 1 ? result.rotatedVertices : result.imageVertices;
    const showLinks = demoStage >= 1;
    const rotatedCenter = polygonCenter(result.rotatedVertices);
    const imageCenter = polygonCenter(result.imageVertices);
    const translationLength =
      Math.abs(params.translation.dx) + Math.abs(params.translation.dy);
    const step =
      DEMO_STEPS[
        Math.max(0, Math.min(this.frame, DEMO_STEPS.length - 1))
      ];
    const directionText = directionLabel(params.direction);
    const summary = `绕 O(${params.rotationCenter.x}, ${params.rotationCenter.y}) ${directionText}旋转 ${params.angle}°，再平移 (${signedInteger(params.translation.dx)}, ${signedInteger(params.translation.dy)})：${result.correspondences.length} 个顶点一一对应，面积保持 ${formatArea(result.areas.before)}。`;

    return html`
      <div class="panel" part="panel" data-transform-root>
        <div class="panel-head">
          <div class="title-copy">
            <strong class="scene-title">方格纸上的图形运动</strong>
            <span class="subtitle">先绕格点旋转，再按整数向量平移。</span>
          </div>
          <div class="seg" role="group" aria-label="显示模式">
            <button
              data-transform-mode="interactive"
              aria-pressed=${String(this.mode === "interactive")}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button
              data-transform-mode="demo"
              aria-pressed=${String(this.mode === "demo")}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
        </div>

        ${this.mode === "demo"
          ? html`
              <div class="demo-strip" data-transform-demo>
                <div class="demo-copy">
                  <span class="step-counter" data-transform-step-label>
                    步骤 ${this.frame + 1} / ${DEMO_STEPS.length}
                  </span>
                  <strong>${step.label}</strong>
                  <span>${step.detail}</span>
                </div>
                <div class="group">
                  <button
                    data-transform-step="prev"
                    ?disabled=${this.frame <= 0}
                    @click=${() => this.seek(this.frame - 1)}
                  >
                    上一步
                  </button>
                  <button
                    class="primary"
                    data-transform-step="play"
                    aria-pressed=${String(this.playing)}
                    @click=${() => (this.playing ? this.pause() : this.play())}
                  >
                    ${this.playing ? "暂停" : "播放"}
                  </button>
                  <button
                    data-transform-step="next"
                    ?disabled=${this.frame >= LAST_DEMO_FRAME}
                    @click=${() => this.seek(this.frame + 1)}
                  >
                    下一步
                  </button>
                </div>
              </div>
            `
          : null}

        <div class="workspace">
          <div class="stage-column">
            <div class="stage transform-stage">
              <svg
                class="transform-svg"
                data-transform-stage
                viewBox="0 0 ${VIEW} ${VIEW}"
                role="application"
                tabindex="0"
                aria-label="12×12 整数格点方格纸，显示原图、旋转像、最终像及对应顶点连线"
                @pointermove=${this.onPointerMove}
                @pointerup=${(event: PointerEvent) =>
                  this.finishDrag(false, event)}
                @pointercancel=${(event: PointerEvent) =>
                  this.finishDrag(true, event)}
                @lostpointercapture=${(event: PointerEvent) =>
                  this.finishDrag(true, event)}
                @blur=${() => this.finishDrag(true)}
                @focusout=${this.onStageFocusOut}
                @keydown=${this.onStageKeyDown}
              >
                <defs>
                  <marker
                    id="transform-arrow"
                    markerWidth="9"
                    markerHeight="9"
                    refX="7"
                    refY="4.5"
                    orient="auto"
                  >
                    <path
                      d="M 0 0 L 9 4.5 L 0 9 Z"
                      fill="var(--_edu-range)"
                    />
                  </marker>
                </defs>
                ${this.renderGrid()}
                <polygon
                  class="shape original"
                  data-transform-original
                  points=${polygonPoints(result.originalVertices)}
                />
                ${showRotated
                  ? svg`
                      <polygon
                        class="shape rotated"
                        data-transform-rotated
                        points=${polygonPoints(result.rotatedVertices)}
                      />
                    `
                  : null}
                ${showImage
                  ? svg`
                      <polygon
                        class="shape image"
                        data-transform-image
                        points=${polygonPoints(result.imageVertices)}
                        @pointerdown=${this.startDrag}
                      />
                    `
                  : null}
                ${showLinks
                  ? this.renderMappingLinks(result, linkTargets)
                  : null}
                ${demoStage >= 2 && translationLength > 0
                  ? svg`
                      <line
                        class="translation-line"
                        x1=${toSvgX(rotatedCenter.x)}
                        y1=${toSvgY(rotatedCenter.y)}
                        x2=${toSvgX(imageCenter.x)}
                        y2=${toSvgY(imageCenter.y)}
                        marker-end="url(#transform-arrow)"
                      />
                    `
                  : null}
                ${this.renderVertices(result.originalVertices, "original")}
                ${showImage
                  ? this.renderVertices(result.imageVertices, "image")
                  : null}
                ${this.renderCenterTargets(result)}
                ${showImage
                  ? svg`
                      <g
                        class="drag-handle"
                        data-transform-drag-handle
                        role="button"
                        tabindex=${this.mode === "interactive" ? "0" : "-1"}
                        aria-label=${`拖动平移向量，当前 (${params.translation.dx}, ${params.translation.dy})`}
                        aria-disabled=${this.mode === "interactive"
                          ? "false"
                          : "true"}
                        @pointerdown=${this.startDrag}
                        @keydown=${this.onHandleKeyDown}
                      >
                        <circle
                          class="drag-handle-ring"
                          cx=${toSvgX(imageCenter.x)}
                          cy=${toSvgY(imageCenter.y)}
                          r="17"
                        />
                        <path
                          class="drag-handle-mark"
                          d=${`M ${toSvgX(imageCenter.x) - 7} ${toSvgY(imageCenter.y)} H ${toSvgX(imageCenter.x) + 7} M ${toSvgX(imageCenter.x)} ${toSvgY(imageCenter.y) - 7} V ${toSvgY(imageCenter.y) + 7} M ${toSvgX(imageCenter.x) - 5} ${toSvgY(imageCenter.y) - 5} L ${toSvgX(imageCenter.x) - 7} ${toSvgY(imageCenter.y)} L ${toSvgX(imageCenter.x) - 5} ${toSvgY(imageCenter.y) + 5} M ${toSvgX(imageCenter.x) + 5} ${toSvgY(imageCenter.y) - 5} L ${toSvgX(imageCenter.x) + 7} ${toSvgY(imageCenter.y)} L ${toSvgX(imageCenter.x) + 5} ${toSvgY(imageCenter.y) + 5} M ${toSvgX(imageCenter.x) - 5} ${toSvgY(imageCenter.y) - 5} L ${toSvgX(imageCenter.x)} ${toSvgY(imageCenter.y) - 7} L ${toSvgX(imageCenter.x) + 5} ${toSvgY(imageCenter.y) - 5} M ${toSvgX(imageCenter.x) - 5} ${toSvgY(imageCenter.y) + 5} L ${toSvgX(imageCenter.x)} ${toSvgY(imageCenter.y) + 7} L ${toSvgX(imageCenter.x) + 5} ${toSvgY(imageCenter.y) + 5}`}
                        />
                      </g>
                    `
                  : null}
              </svg>
            </div>
          </div>

          <div class="control-column">
            <section class="control-card" aria-label="旋转设置">
              <div class="control-head">
                <strong>旋转</strong>
                <span>${params.angle}° · ${directionText}</span>
              </div>
              <div class="seg angle-options" role="group" aria-label="旋转角度">
                ${TRANSFORM_ANGLES.map(
                  (angle) => html`
                    <button
                      data-transform-angle=${angle}
                      aria-pressed=${String(params.angle === angle)}
                      ?disabled=${this.mode !== "interactive"}
                      @click=${() => this.setAngle(angle)}
                    >
                      ${angle}°
                    </button>
                  `,
                )}
              </div>
              <div class="seg" role="group" aria-label="旋转方向">
                <button
                  data-transform-direction="counterclockwise"
                  aria-pressed=${String(
                    params.direction === "counterclockwise",
                  )}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.setDirection("counterclockwise")}
                >
                  逆时针
                </button>
                <button
                  data-transform-direction="clockwise"
                  aria-pressed=${String(params.direction === "clockwise")}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() => this.setDirection("clockwise")}
                >
                  顺时针
                </button>
              </div>
              ${this.renderButtonStepper(
                "center-axis",
                params.rotationCenter.x,
                TRANSFORM_GRID_MIN,
                TRANSFORM_GRID_MAX,
                (delta) => this.stepCenterAxis("x", delta),
                {
                  value: "x",
                  decrement: "旋转中心横坐标减 1",
                  increment: "旋转中心横坐标加 1",
                },
              )}
              ${this.renderButtonStepper(
                "center-axis",
                params.rotationCenter.y,
                TRANSFORM_GRID_MIN,
                TRANSFORM_GRID_MAX,
                (delta) => this.stepCenterAxis("y", delta),
                {
                  value: "y",
                  decrement: "旋转中心纵坐标减 1",
                  increment: "旋转中心纵坐标加 1",
                },
              )}
            </section>

            <section class="control-card" aria-label="平移向量">
              <div class="control-head">
                <strong>平移向量</strong>
                <output data-transform-vector
                  >(${signedInteger(params.translation.dx)},
                  ${signedInteger(params.translation.dy)})</output
                >
              </div>
              ${this.renderButtonStepper(
                "translate",
                params.translation.dx,
                TRANSFORM_TRANSLATION_MIN,
                TRANSFORM_TRANSLATION_MAX,
                (delta) => this.stepTranslation("dx", delta),
                {
                  value: "dx",
                  decrement: "横向平移减 1 格",
                  increment: "横向平移加 1 格",
                },
              )}
              ${this.renderButtonStepper(
                "translate",
                params.translation.dy,
                TRANSFORM_TRANSLATION_MIN,
                TRANSFORM_TRANSLATION_MAX,
                (delta) => this.stepTranslation("dy", delta),
                {
                  value: "dy",
                  decrement: "纵向平移减 1 格",
                  increment: "纵向平移加 1 格",
                },
              )}
              <div class="vector-readout">
                <span>拖动最终像或圆形手柄，按整数格点吸附。</span>
                <button data-transform-reset @click=${() => this.reset()}>
                  重置
                </button>
              </div>
            </section>

            <section class="control-card" aria-label="面积判据">
              <div class="area-grid">
                <div class="metric">
                  <small>变换前面积</small>
                  <output data-transform-area="before"
                    >${formatArea(result.areas.before)}</output
                  >
                </div>
                <div class="metric">
                  <small>变换后面积</small>
                  <output data-transform-area="after"
                    >${formatArea(result.areas.after)}</output
                  >
                </div>
              </div>
              <div class="preserve-line">
                <span>鞋带公式精确判定</span>
                <span
                  class=${result.areas.preserved ? "badge" : "badge warn"}
                  data-transform-area-preserved=${String(
                    result.areas.preserved,
                  )}
                >
                  ${result.areas.preserved ? "面积不变" : "面积改变"}
                </span>
              </div>
            </section>

            <section class="control-card" aria-label="对应顶点">
              <div class="control-head">
                <strong>对应顶点</strong>
                <span>${result.correspondences.length} 对一一映射</span>
              </div>
              <div class="mapping-list">
                ${result.correspondences.map(
                  (item) => html`
                    <div
                      class="mapping-row"
                      data-transform-correspondence=${item.index}
                    >
                      <span
                        >${item.label} (${item.original.x}, ${item.original.y})
                        → ${item.label}′ (${item.image.x}, ${item.image.y})</span
                      >
                      <small
                        >旋后 (${item.rotated.x}, ${item.rotated.y})</small
                      >
                    </div>
                  `,
                )}
              </div>
            </section>
          </div>
        </div>

        <div
          class=${result.areas.preserved ? "status" : "err"}
          data-transform-status
          data-area-preserved=${String(result.areas.preserved)}
          aria-live="polite"
        >
          <span class="tag">面积守恒</span>
          <strong data-transform-summary>${summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerMathTransform() {
  registerMathElement("edu-math-transform", MathTransformPanel);
}
