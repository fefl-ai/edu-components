import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import { validatePhysicsInput, type PhysicsComponentInput } from "./contracts.ts";
import {
  evaluateLever,
  LEVER_LIMITS,
  LEVER_PRESETS,
  type LeverParams,
  type LeverPresetId,
} from "./lever.ts";

export interface PhysicsLeverState {
  mode: "interactive" | "demo";
  frame: number;
  params: LeverParams;
}

export type PhysicsLeverInput = PhysicsComponentInput<"edu-phy-lever">;
type LeverSide = "left" | "right";
type ParamKey = keyof LeverParams;

const VIEW_W = 1000;
const VIEW_H = 384;
const CENTER_X = 500;
const BEAM_Y = 128;
const BEAM_HALF = 350;
const ARM_SCALE = 200;
const WEIGHT_TOP = 184;
const TORQUE_BAR_MAX = 600;
const TICK_ARMS = [0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6];
const LAST_FRAME = LEVER_PRESETS.length - 1;

const DEFAULT_PARAMS: LeverParams = { ...LEVER_PRESETS[0].params };
const LEFT_COLOR = "var(--_edu-accent-bright)";
const RIGHT_COLOR = "var(--_edu-compare)";
const LEFT_SOFT = "var(--_edu-accent-soft)";
const RIGHT_SOFT = "var(--_edu-compare-soft)";

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function snap(value: number, limit: { min: number; max: number; step: number }) {
  const bounded = clamp(value, limit.min, limit.max);
  const steps = Math.round((bounded - limit.min) / limit.step);
  return Number(clamp(limit.min + steps * limit.step, limit.min, limit.max).toFixed(4));
}

function limitFor(key: ParamKey) {
  return key.endsWith("Force") ? LEVER_LIMITS.force : LEVER_LIMITS.arm;
}

function sameParams(a: LeverParams, b: LeverParams) {
  return (Object.keys(a) as ParamKey[]).every(
    (key) => Math.abs(a[key] - b[key]) <= LEVER_LIMITS.tolerance,
  );
}

function weightHeight(force: number) {
  const ratio =
    (force - LEVER_LIMITS.force.min) /
    (LEVER_LIMITS.force.max - LEVER_LIMITS.force.min);
  return 32 + ratio * 34;
}

export class PhysicsLeverPanel extends withErrorCard(LitElement) {
  static styles = [
    physicsTokensStyles,
    css`
      .scene-note {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        align-items: baseline;
        padding: 8px 12px;
        border: 1px solid var(--_edu-border);
        border-radius: 10px;
        background: var(--_edu-control-bg);
      }
      .scene-note span {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .preset-button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .preset-button small {
        padding: 1px 6px;
        border-radius: 999px;
        border: 1px solid currentColor;
        font-size: 10px;
        line-height: 1.45;
        opacity: 0.86;
      }
      .controls {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }
      .control-block {
        display: grid;
        gap: 6px;
        padding: 10px 12px;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .control-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .control-head strong {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        color: var(--_edu-text);
      }
      .side-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        display: inline-block;
        flex: none;
      }
      .side-dot.left {
        background: var(--_edu-accent-bright);
      }
      .side-dot.right {
        background: var(--_edu-compare);
      }
      .control-block .slider {
        width: 100%;
        display: grid;
        grid-template-columns: minmax(76px, auto) minmax(90px, 1fr) 64px;
        gap: 9px;
      }
      .control-block input[type="range"] {
        width: 100%;
        min-width: 0;
      }
      .control-block output {
        text-align: right;
      }
      .stage {
        padding: 10px;
      }
      .lever-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 1000 / 384;
        touch-action: none;
        user-select: none;
      }
      .handle {
        cursor: grab;
        outline: none;
      }
      .handle:active {
        cursor: grabbing;
      }
      .handle:focus-visible .handle-ring {
        stroke-width: 4.5;
      }
      :host([mode="demo"]) .handle {
        cursor: default;
      }
      .metric .formula {
        overflow-wrap: anywhere;
      }
      .status .tag {
        flex: none;
        padding: 2px 9px;
        border-radius: 999px;
        border: 1px solid currentColor;
        font-size: var(--_edu-fs-sm);
        font-weight: 700;
      }
      .status .tag.ok {
        color: var(--_edu-done);
        background: var(--_edu-done-soft);
      }
      .status .tag.warn {
        color: var(--_edu-warn);
        background: var(--_edu-warn-soft);
      }
      .status strong {
        flex: 1 1 360px;
      }
      :host([data-classroom]) .panel {
        padding: 10px 12px;
        gap: 7px;
      }
      :host([data-classroom]) .scene-note {
        padding: 5px 9px;
      }
      :host([data-classroom]) .control-block {
        padding: 6px 9px;
      }
      :host([data-classroom][mode="demo"]) .controls,
      :host([data-classroom][mode="demo"]) [aria-label="教学预设"] {
        display: none;
      }
      :host([data-classroom]) .lever-svg {
        max-height: 38vh;
      }
      :host([data-classroom][mode="demo"]) .lever-svg {
        max-height: 44vh;
      }
      :host([data-classroom]) .metrics {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
      :host([data-classroom]) .metric {
        padding: 5px 8px;
      }
      :host([data-classroom]) .metric .formula {
        display: none;
      }
      :host([data-classroom]) .status {
        padding: 6px 10px;
      }
      @container (max-width: 720px) {
        .controls {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    leftForce: { state: true },
    leftArm: { state: true },
    rightForce: { state: true },
    rightArm: { state: true },
    activeSide: { state: true },
    dragPreview: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare leftForce: number;
  declare leftArm: number;
  declare rightForce: number;
  declare rightArm: number;
  declare activeSide: LeverSide | null;
  declare dragPreview: { side: LeverSide; arm: number } | null;

  private source: PhysicsLeverInput | null = null;
  private baseline: PhysicsLeverState = {
    mode: "interactive",
    frame: 0,
    params: { ...DEFAULT_PARAMS },
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private drag?: {
    pointerId: number;
    side: LeverSide;
    originArm: number;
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
    this.leftForce = DEFAULT_PARAMS.leftForce;
    this.leftArm = DEFAULT_PARAMS.leftArm;
    this.rightForce = DEFAULT_PARAMS.rightForce;
    this.rightArm = DEFAULT_PARAMS.rightArm;
    this.activeSide = null;
    this.dragPreview = null;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  get playing() {
    return this.playback.playing || this.waitingForHost;
  }

  private emit(kind: "intent" | "change" | "error", action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-phy-lever",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsLeverState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        leftForce: this.leftForce,
        leftArm: this.leftArm,
        rightForce: this.rightForce,
        rightArm: this.rightArm,
      },
    };
  }

  set input(value: PhysicsLeverInput) {
    const err = validatePhysicsInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }

    const params: LeverParams = {
      ...(value.state?.params ?? value.data),
    };
    try {
      evaluateLever(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "range",
        rangeError(
          "data",
          error instanceof Error ? error.message : "杠杆参数越界",
          {
            received: params,
            hint: "按 manifest.json 中 edu-phy-lever 的范围修正四个杠杆参数",
          },
        ),
      );
      return;
    }

    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    if (!Number.isInteger(nextFrame) || nextFrame < 0 || nextFrame > LAST_FRAME) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "validate",
        rangeError(
          "state.frame",
          `须为 0–${LAST_FRAME} 的整数`,
          {
            expected: { min: 0, max: LAST_FRAME },
            received: nextFrame,
            hint: `把 state.frame 设为 0–${LAST_FRAME} 的演示步骤序号`,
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
        params: { ...params },
      };
    }

    this.source = structuredClone(value);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.leftForce = params.leftForce;
    this.leftArm = params.leftArm;
    this.rightForce = params.rightForce;
    this.rightArm = params.rightArm;
    this.dragPreview = null;

    if (continuingControlledPlay) {
      if (nextFrame < LAST_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: PhysicsLeverState) {
    if (!Number.isInteger(next.frame) || next.frame < 0 || next.frame > LAST_FRAME) {
      this.emit(
        "error",
        "range",
        rangeError("frame", `须为 0–${LAST_FRAME} 的整数`, {
          expected: { min: 0, max: LAST_FRAME },
          received: next.frame,
        }),
      );
      return;
    }
    try {
      evaluateLever(next.params);
    } catch (error) {
      this.emit(
        "error",
        "range",
        rangeError("params", error instanceof Error ? error.message : "参数越界", {
          received: next.params,
        }),
      );
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.leftForce = next.params.leftForce;
    this.leftArm = next.params.leftArm;
    this.rightForce = next.params.rightForce;
    this.rightArm = next.params.rightArm;
    this.emit("change", action, this.snapshot());
  }

  private setWaitingForHost(frame: number | null) {
    if (this.pendingFrame === frame && this.waitingForHost === (frame !== null)) return;
    this.pendingFrame = frame;
    this.waitingForHost = frame !== null;
    this.requestUpdate();
  }

  private advanceDemo() {
    if (this.mode !== "demo" || this.frame >= LAST_FRAME) return false;
    const frame = this.frame + 1;
    const params: LeverParams = { ...LEVER_PRESETS[frame].params };
    if (this.controlled) {
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", { mode: "demo", frame, params });
      return false;
    }
    this.commit("seek", { mode: "demo", frame, params });
    return frame < LAST_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode) return;
    this.pause();
    this.finishDrag(true);
    this.commit("mode", { ...this.snapshot(), mode });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: { ...LEVER_PRESETS[nextFrame].params },
    });
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= LAST_FRAME) {
        this.setWaitingForHost(0);
        this.emit("intent", "seek", {
          mode: "demo",
          frame: 0,
          params: { ...LEVER_PRESETS[0].params },
        });
        return;
      }
      this.playback.play();
      return;
    }
    if (this.frame >= LAST_FRAME) this.seek(0);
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
      this.emit("intent", "reset", {});
      return;
    }
    this.commit("reset", {
      mode: this.baseline.mode,
      frame: this.baseline.frame,
      params: { ...this.baseline.params },
    });
  }

  private updateParam(key: ParamKey, raw: number) {
    if (this.mode !== "interactive") return;
    const value = snap(raw, limitFor(key));
    const nextParams = { ...this.snapshot().params, [key]: value };
    this.pause();
    this.commit(key, { ...this.snapshot(), params: nextParams });
  }

  private applyPreset(id: LeverPresetId) {
    if (this.mode !== "interactive") return;
    const preset = LEVER_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    this.pause();
    this.finishDrag(true);
    this.commit("preset", {
      mode: "interactive",
      frame: 0,
      params: { ...preset.params },
    });
  }

  private viewParams(): LeverParams {
    const params = this.snapshot().params;
    const preview = this.dragPreview;
    if (!preview) return params;
    if (preview.side === "left") return { ...params, leftArm: preview.arm };
    return { ...params, rightArm: preview.arm };
  }

  private eventToArm(target: SVGSVGElement, event: PointerEvent, side: LeverSide) {
    const matrix = target.getScreenCTM();
    let viewX: number;
    if (matrix) {
      viewX = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      ).x;
    } else {
      const rect = target.getBoundingClientRect();
      viewX = ((event.clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W;
    }
    const distance =
      side === "left" ? CENTER_X - viewX : viewX - CENTER_X;
    return snap(distance / ARM_SCALE, LEVER_LIMITS.arm);
  }

  private startDrag(event: PointerEvent, side: LeverSide) {
    if (this.mode !== "interactive" || this.drag || event.button !== 0) return;
    const handle = event.currentTarget as SVGElement;
    const target = handle.ownerSVGElement;
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    handle.focus({ preventScroll: true });
    if (target.setPointerCapture) target.setPointerCapture(event.pointerId);
    const originArm = side === "left" ? this.leftArm : this.rightArm;
    this.drag = {
      pointerId: event.pointerId,
      side,
      originArm,
      target,
    };
    this.activeSide = side;
    this.dragPreview = { side, arm: originArm };
  }

  private onPointerMove(event: PointerEvent) {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const arm = this.eventToArm(drag.target, event, drag.side);
    if (this.dragPreview?.arm === arm) return;
    this.dragPreview = { side: drag.side, arm };
  }

  private finishDrag(cancel: boolean, event?: PointerEvent) {
    const drag = this.drag;
    if (!drag) return;
    if (event && event.pointerId !== drag.pointerId) return;
    const preview = this.dragPreview;
    this.drag = undefined;
    this.dragPreview = null;
    this.activeSide = null;
    if (drag.target.hasPointerCapture?.(drag.pointerId)) {
      drag.target.releasePointerCapture(drag.pointerId);
    }
    if (cancel || !preview || preview.arm === drag.originArm) {
      this.requestUpdate();
      return;
    }
    const params = this.snapshot().params;
    const nextParams =
      drag.side === "left"
        ? { ...params, leftArm: preview.arm }
        : { ...params, rightArm: preview.arm };
    this.pause();
    this.commit("arm", { ...this.snapshot(), params: nextParams });
  }

  private onSvgKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && this.drag) {
      event.preventDefault();
      this.finishDrag(true);
    }
  }

  private onSvgFocusOut(event: FocusEvent) {
    if (!this.drag) return;
    const target = event.currentTarget as SVGSVGElement;
    const next = event.relatedTarget as Node | null;
    if (!next || !target.contains(next)) this.finishDrag(true);
  }

  private onHandleKeyDown(event: KeyboardEvent, side: LeverSide) {
    if (this.mode !== "interactive" || this.drag) return;
    const key = `${side}Arm` as const;
    const current = key === "leftArm" ? this.leftArm : this.rightArm;
    const { min, max, step } = LEVER_LIMITS.arm;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next = current - step;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next = current + step;
        break;
      case "PageDown":
        next = current - step * 2;
        break;
      case "PageUp":
        next = current + step * 2;
        break;
      case "Home":
        next = min;
        break;
      case "End":
        next = max;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.updateParam(key, next);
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

  private renderForceControl(
    side: LeverSide,
    forceKey: "leftForce" | "rightForce",
    armKey: "leftArm" | "rightArm",
  ) {
    const force = forceKey === "leftForce" ? this.leftForce : this.rightForce;
    const arm = armKey === "leftArm" ? this.leftArm : this.rightArm;
    const title = side === "left" ? "左侧" : "右侧";
    const locked = this.mode !== "interactive";
    return html`
      <div class="control-block" role="group" aria-label=${`${title}力与力臂`}>
        <div class="control-head">
          <strong><i class="side-dot ${side}"></i>${title}</strong>
          <span>F·l</span>
        </div>
        <label class="slider">
          <span>${side === "left" ? "F左" : "F右"} 竖直力</span>
          <input
            class="edu-range"
            type="range"
            data-lever-control=${side === "left" ? "left-force" : "right-force"}
            min=${LEVER_LIMITS.force.min}
            max=${LEVER_LIMITS.force.max}
            step=${LEVER_LIMITS.force.step}
            .value=${String(force)}
            ?disabled=${locked}
            aria-label=${`${title}竖直向下的力`}
            @input=${(event: Event) =>
              this.updateParam(forceKey, Number((event.target as HTMLInputElement).value))}
          />
          <output>${force.toFixed(1)} N</output>
        </label>
        <label class="slider">
          <span>${side === "left" ? "l左" : "l右"} 力臂</span>
          <input
            class="edu-range"
            type="range"
            data-lever-control=${side === "left" ? "left-arm" : "right-arm"}
            min=${LEVER_LIMITS.arm.min}
            max=${LEVER_LIMITS.arm.max}
            step=${LEVER_LIMITS.arm.step}
            .value=${String(arm)}
            ?disabled=${locked}
            aria-label=${`${title}挂点到支点的力臂`}
            @input=${(event: Event) =>
              this.updateParam(armKey, Number((event.target as HTMLInputElement).value))}
          />
          <output>${arm.toFixed(1)} m</output>
        </label>
      </div>
    `;
  }

  render() {
    const params = this.viewParams();
    const result = evaluateLever(params);
    const locked = this.mode !== "interactive";
    const activePreset =
      this.mode === "demo"
        ? LEVER_PRESETS[Math.min(this.frame, LAST_FRAME)].id
        : LEVER_PRESETS.find((preset) => sameParams(params, preset.params))?.id;
    const leftX = CENTER_X - params.leftArm * ARM_SCALE;
    const rightX = CENTER_X + params.rightArm * ARM_SCALE;
    const maxTorque = Math.max(1, result.leftTorque, result.rightTorque) * 1.15;
    const leftBarWidth = (result.leftTorque / maxTorque) * TORQUE_BAR_MAX;
    const rightBarWidth = (result.rightTorque / maxTorque) * TORQUE_BAR_MAX;
    const stateLabel = result.balanced
      ? "平衡"
      : result.tendency === "left-down"
        ? "左端下沉趋势"
        : "右端下沉趋势";
    const demoStep = LEVER_PRESETS[Math.min(this.frame, LAST_FRAME)];

    const handle = (
      side: LeverSide,
      x: number,
      arm: number,
      force: number,
      color: string,
      soft: string,
    ) => {
      const height = weightHeight(force);
      const dimensionLabelX =
        arm >= 0.5
          ? (CENTER_X + x) / 2
          : side === "left"
            ? x - 38
            : x + 38;
      const dimensionAnchor =
        arm >= 0.5 ? "middle" : side === "left" ? "end" : "start";
      return svg`
        <line
          x1=${x}
          y1="66"
          x2=${CENTER_X}
          y2="66"
          stroke=${color}
          stroke-width="1.6"
          stroke-opacity="0.72"
        />
        <path
          d="M ${x} 66 l ${side === "left" ? 8 : -8} -4 v 8 z"
          fill=${color}
          fill-opacity="0.82"
        />
        <path
          d="M ${CENTER_X} 66 l ${side === "left" ? -8 : 8} -4 v 8 z"
          fill=${color}
          fill-opacity="0.82"
        />
        <text
          x=${dimensionLabelX}
          y="53"
          text-anchor=${dimensionAnchor}
          fill="var(--_edu-stage-fg)"
          stroke="var(--_edu-stage)"
          stroke-width="5"
          paint-order="stroke"
          font-size="13"
          font-weight="700"
        >l${side === "left" ? "左" : "右"}=${arm.toFixed(1)} m</text>
        <line
          x1=${x}
          y1="138"
          x2=${x}
          y2="274"
          stroke=${color}
          stroke-width="2.8"
        />
        <path
          d="M ${x - 7} 266 L ${x} 281 L ${x + 7} 266 Z"
          fill=${color}
        />
        <rect
          x=${x - 32}
          y=${WEIGHT_TOP}
          width="64"
          height=${height}
          rx="10"
          fill=${soft}
          stroke=${color}
          stroke-width="2.2"
        />
        <rect
          x=${x - 22}
          y=${WEIGHT_TOP + 7}
          width="44"
          height="5"
          rx="2.5"
          fill=${color}
          fill-opacity="0.34"
        />
        <text
          x=${x}
          y=${WEIGHT_TOP + height / 2 + 5}
          text-anchor="middle"
          fill="var(--_edu-stage-fg)"
          font-size="14"
          font-weight="800"
        >${force.toFixed(1)} N</text>
        <text
          x=${x}
          y="296"
          text-anchor="middle"
          fill="var(--_edu-stage-fg)"
          font-size="12"
          font-weight="700"
        >F${side === "left" ? "左" : "右"} 竖直向下</text>
        <g
          class="handle"
          data-lever-handle=${side}
          role="slider"
          tabindex=${locked ? "-1" : "0"}
          aria-label=${`${side === "left" ? "左" : "右"}侧挂点`}
          aria-orientation="horizontal"
          aria-valuemin=${LEVER_LIMITS.arm.min}
          aria-valuemax=${LEVER_LIMITS.arm.max}
          aria-valuenow=${arm}
          aria-valuetext=${`${side === "left" ? "左" : "右"}力臂 ${arm.toFixed(1)} 米`}
          aria-disabled=${locked ? "true" : "false"}
          @pointerdown=${(event: PointerEvent) => this.startDrag(event, side)}
          @keydown=${(event: KeyboardEvent) => this.onHandleKeyDown(event, side)}
        >
          <circle cx=${x} cy=${BEAM_Y} r="30" fill="transparent" />
          <circle
            class="handle-ring"
            cx=${x}
            cy=${BEAM_Y}
            r="10"
            fill="var(--_edu-surface-alt)"
            stroke=${color}
            stroke-width="3"
          />
          <circle cx=${x} cy=${BEAM_Y} r="3.4" fill=${color} />
        </g>
      `;
    };

    return html`
      <div class="panel" part="panel" data-lever-root>
        <div class="scene-note">
          <strong>理想水平杠杆</strong>
          <span>支点两侧只受竖直向下的力，比较两侧力矩 F·l。</span>
        </div>

        <div class="bar">
          <div class="group" role="group" aria-label="教学预设">
            ${LEVER_PRESETS.map(
              (preset) => html`
                <button
                  class="preset-button"
                  data-lever-preset=${preset.id}
                  aria-pressed=${activePreset === preset.id ? "true" : "false"}
                  ?disabled=${locked}
                  @click=${() => this.applyPreset(preset.id)}
                >
                  <span>${preset.label}</span>
                  <small>${preset.verdict}</small>
                </button>
              `,
            )}
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="运行模式">
              <button
                data-lever-mode="interactive"
                aria-pressed=${this.mode === "interactive" ? "true" : "false"}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-lever-mode="demo"
                aria-pressed=${this.mode === "demo" ? "true" : "false"}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-lever-reset @click=${this.reset}>重置</button>
          </div>
        </div>

        ${this.mode === "demo"
          ? html`
              <div class="bar">
                <div class="group">
                  <button
                    class="primary"
                    data-lever-play
                    aria-pressed=${this.playing ? "true" : "false"}
                    @click=${() => (this.playing ? this.pause() : this.play())}
                  >
                    ${this.playing ? "暂停" : "播放"}
                  </button>
                  <button
                    data-lever-step="prev"
                    ?disabled=${this.frame <= 0}
                    @click=${() => this.seek(this.frame - 1)}
                  >
                    上一步
                  </button>
                  <button
                    data-lever-step="next"
                    ?disabled=${this.frame >= LAST_FRAME}
                    @click=${() => this.seek(this.frame + 1)}
                  >
                    下一步
                  </button>
                </div>
                <span class="step-counter" data-lever-step-label>
                  第 ${this.frame + 1} / ${LEVER_PRESETS.length} 步 · ${demoStep.label}
                </span>
              </div>
            `
          : ""}

        <div class="controls">
          ${this.renderForceControl("left", "leftForce", "leftArm")}
          ${this.renderForceControl("right", "rightForce", "rightArm")}
        </div>

        <div class="stage">
          <svg
            class="lever-svg"
            data-lever-stage
            viewBox="0 0 ${VIEW_W} ${VIEW_H}"
            role="application"
            aria-label="杠杆平衡交互画布"
            @pointermove=${this.onPointerMove}
            @pointerup=${(event: PointerEvent) => this.finishDrag(false, event)}
            @pointercancel=${(event: PointerEvent) => this.finishDrag(true, event)}
            @lostpointercapture=${(event: PointerEvent) => this.finishDrag(true, event)}
            @blur=${() => this.finishDrag(true)}
            @focusout=${this.onSvgFocusOut}
            @keydown=${this.onSvgKeyDown}
          >
            <defs>
              <linearGradient id="lever-beam-gradient" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0"
                  stop-color="var(--_edu-accent-bright)"
                  stop-opacity="0.72"
                />
                <stop
                  offset="0.55"
                  stop-color="var(--_edu-accent)"
                  stop-opacity="0.96"
                />
                <stop
                  offset="1"
                  stop-color="var(--_edu-surface)"
                  stop-opacity="0.95"
                />
              </linearGradient>
            </defs>
            ${svg`
              <text
                x="28"
                y="23"
                fill="var(--_edu-muted)"
                font-size="12"
                font-weight="600"
              >理想水平杠杆 · 两侧竖直力</text>
              <ellipse
                cx=${CENTER_X}
                cy="248"
                rx="92"
                ry="8"
                fill="var(--_edu-stage-glow)"
              />
              <path
                d="M 460 142 L ${CENTER_X} 244 L 540 142 Z"
                fill="var(--_edu-surface-alt)"
                stroke="var(--_edu-accent-bright)"
                stroke-opacity="0.72"
                stroke-width="2"
              />
              <rect
                x="410"
                y="240"
                width="180"
                height="12"
                rx="6"
                fill="var(--_edu-surface-alt)"
                stroke="var(--_edu-border)"
                stroke-width="1.5"
              />
              <text
                x=${CENTER_X}
                y="268"
                text-anchor="middle"
                fill="var(--_edu-muted)"
                font-size="12"
                font-weight="700"
              >支点 O</text>
              <rect
                x=${CENTER_X - BEAM_HALF}
                y=${BEAM_Y - 6}
                width=${BEAM_HALF * 2}
                height="12"
                rx="6"
                fill="url(#lever-beam-gradient)"
                stroke="var(--_edu-stage-fg)"
                stroke-opacity="0.28"
                stroke-width="1.5"
              />
              ${TICK_ARMS.map((arm) => {
                const dx = arm * ARM_SCALE;
                const showLabel = Math.abs(arm * 10 - Math.round(arm * 10)) < 1e-6 &&
                  Math.round(arm * 10) % 4 === 0;
                return svg`
                  <line
                    x1=${CENTER_X + dx}
                    y1="111"
                    x2=${CENTER_X + dx}
                    y2="122"
                    stroke="var(--_edu-stage-fg)"
                    stroke-opacity="0.4"
                    stroke-width="1.2"
                  />
                  <line
                    x1=${CENTER_X - dx}
                    y1="111"
                    x2=${CENTER_X - dx}
                    y2="122"
                    stroke="var(--_edu-stage-fg)"
                    stroke-opacity="0.4"
                    stroke-width="1.2"
                  />
                  ${showLabel
                    ? svg`
                        <text
                          x=${CENTER_X + dx}
                          y="103"
                          text-anchor="middle"
                          fill="var(--_edu-muted)"
                          font-size="10"
                        >${arm.toFixed(1)}</text>
                        <text
                          x=${CENTER_X - dx}
                          y="103"
                          text-anchor="middle"
                          fill="var(--_edu-muted)"
                          font-size="10"
                        >${arm.toFixed(1)}</text>
                      `
                    : ""}
                `;
              })}
              <circle
                cx=${CENTER_X}
                cy=${BEAM_Y}
                r="9"
                fill="var(--_edu-stage)"
                stroke="var(--_edu-accent-bright)"
                stroke-width="3"
              />
              <circle cx=${CENTER_X} cy=${BEAM_Y} r="3" fill="var(--_edu-accent-bright)" />
              ${handle(
                "left",
                leftX,
                params.leftArm,
                params.leftForce,
                LEFT_COLOR,
                LEFT_SOFT,
              )}
              ${handle(
                "right",
                rightX,
                params.rightArm,
                params.rightForce,
                RIGHT_COLOR,
                RIGHT_SOFT,
              )}
              <line
                x1="28"
                y1="307"
                x2="972"
                y2="307"
                stroke="var(--_edu-border)"
                stroke-width="1"
              />
              <text
                x="104"
                y="326"
                fill="var(--_edu-muted)"
                font-size="11"
                font-weight="700"
              >力矩比较（同一标尺 · N·m）</text>
              <text
                x="88"
                y="348"
                text-anchor="end"
                fill="var(--_edu-stage-fg)"
                font-size="13"
                font-weight="800"
              >M左</text>
              <rect
                x="100"
                y="333"
                width=${TORQUE_BAR_MAX}
                height="16"
                rx="8"
                fill="var(--_edu-control-bg)"
                stroke="var(--_edu-border)"
                stroke-width="1"
              />
              <rect
                data-lever-torque-bar="left"
                x="100"
                y="333"
                width=${leftBarWidth}
                height="16"
                rx="8"
                fill=${LEFT_COLOR}
              />
              <text
                x="716"
                y="347"
                fill="var(--_edu-stage-fg)"
                font-size="13"
                font-weight="800"
              >${result.leftTorque.toFixed(2)} N·m</text>
              <text
                x="88"
                y="374"
                text-anchor="end"
                fill="var(--_edu-stage-fg)"
                font-size="13"
                font-weight="800"
              >M右</text>
              <rect
                x="100"
                y="359"
                width=${TORQUE_BAR_MAX}
                height="16"
                rx="8"
                fill="var(--_edu-control-bg)"
                stroke="var(--_edu-border)"
                stroke-width="1"
              />
              <rect
                data-lever-torque-bar="right"
                x="100"
                y="359"
                width=${rightBarWidth}
                height="16"
                rx="8"
                fill=${RIGHT_COLOR}
              />
              <text
                x="716"
                y="373"
                fill="var(--_edu-stage-fg)"
                font-size="13"
                font-weight="800"
              >${result.rightTorque.toFixed(2)} N·m</text>
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric" data-lever-metric="left-torque">
            <small>左力矩 M左</small>
            <output>${result.leftTorque.toFixed(2)} N·m</output>
            <small class="formula">${params.leftForce.toFixed(1)} N × ${params.leftArm.toFixed(1)} m</small>
          </div>
          <div class="metric" data-lever-metric="right-torque">
            <small>右力矩 M右</small>
            <output>${result.rightTorque.toFixed(2)} N·m</output>
            <small class="formula">${params.rightForce.toFixed(1)} N × ${params.rightArm.toFixed(1)} m</small>
          </div>
          <div class="metric" data-lever-metric="difference">
            <small>力矩差 |M左 − M右|</small>
            <output>${result.torqueDifference.toFixed(2)} N·m</output>
            <small class="formula">比较同一单位下的 F·l</small>
          </div>
          <div class="metric" data-lever-metric="state">
            <small>平衡状态</small>
            <output>${stateLabel}</output>
            <small class="formula">${result.balanced ? "F·l 两侧相等" : "F·l 两侧不等"}</small>
          </div>
        </div>

        <div
          class=${result.balanced ? "status" : "warn"}
          data-lever-status
          data-balanced=${result.balanced ? "true" : "false"}
          aria-live="polite"
        >
          <span class=${result.balanced ? "tag ok" : "tag warn"}>
            ${result.balanced ? "平衡" : "力矩不等"}
          </span>
          <strong data-lever-summary>${result.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerPhysicsLever() {
  registerPhysicsElement("edu-phy-lever", PhysicsLeverPanel);
}
