import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import { validatePhysicsInput, type PhysicsComponentInput } from "./contracts.ts";
import {
  BUOYANCY_DEFAULT_PARAMS,
  BUOYANCY_DEMO_STEPS,
  BUOYANCY_LIMITS,
  BuoyancyEvaluationError,
  LIQUID_PRESETS,
  evaluateBuoyancy,
  type BuoyancyParams,
  type LiquidPreset,
} from "./buoyancy.ts";

export interface PhysicsBuoyancyState {
  mode: "interactive" | "demo";
  frame: number;
  params: BuoyancyParams;
}

export type PhysicsBuoyancyInput = PhysicsComponentInput<"edu-phy-buoyancy">;
type ParamKey = keyof BuoyancyParams;
type LiquidPresetId = LiquidPreset["id"];

const VIEW_W = 1000;
const VIEW_H = 402;
const TANK_X = 64;
const TANK_W = 432;
const TANK_Y = 42;
const TANK_BOTTOM = 378;
const SURFACE_Y = 170;
const OBJECT_CX = 280;
const PX_PER_CM = 6.2;
const BAR_X = 690;
const BAR_WIDTH = 210;
const LAST_FRAME = BUOYANCY_DEMO_STEPS.length - 1;
const DEFAULT_PARAMS: BuoyancyParams = { ...BUOYANCY_DEFAULT_PARAMS };

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function snap(value: number, limit: { min: number; max: number; step: number }) {
  const bounded = clamp(value, limit.min, limit.max);
  const steps = Math.round((bounded - limit.min) / limit.step);
  return Number(clamp(limit.min + steps * limit.step, limit.min, limit.max).toFixed(4));
}

function sameDensity(a: number, b: number) {
  return Math.abs(a - b) <= BUOYANCY_LIMITS.tolerance;
}

export class PhysicsBuoyancyPanel extends withErrorCard(LitElement) {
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
      .scene-note strong {
        color: var(--_edu-accent-text);
      }
      .scene-note span {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .pill {
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        padding: 1px 8px;
      }
      .liquid-button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .liquid-button small {
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        padding: 1px 6px;
        color: var(--_edu-muted);
        font-size: 10px;
        line-height: 1.45;
      }
      .liquid-button[aria-pressed="true"] small {
        border-color: var(--_edu-on-accent);
        color: var(--_edu-on-accent);
      }
      .controls {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
      }
      .control-block {
        display: grid;
        gap: 6px;
        align-content: start;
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
        color: var(--_edu-text);
      }
      .control-block .slider {
        width: 100%;
        display: grid;
        grid-template-columns: minmax(72px, auto) minmax(72px, 1fr) 68px;
        gap: 8px;
      }
      .control-block input[type="range"] {
        width: 100%;
        min-width: 0;
      }
      .control-block output {
        text-align: right;
      }
      .stage {
        padding: 8px 10px;
      }
      .buoyancy-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 1000 / 402;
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
        border: 1px solid var(--_edu-border);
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
        flex: 1 1 420px;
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
      :host([data-classroom][mode="demo"]) [aria-label="液体预设"] {
        display: none;
      }
      :host([data-classroom]) .buoyancy-svg {
        max-height: 36vh;
      }
      :host([data-classroom][mode="demo"]) .buoyancy-svg {
        max-height: 42vh;
      }
      :host([data-classroom]) .metrics {
        grid-template-columns: repeat(5, minmax(0, 1fr));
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
      @container (max-width: 980px) {
        .controls {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @container (max-width: 560px) {
        .controls {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    areaCm2: { state: true },
    heightCm: { state: true },
    objectDensityGcm3: { state: true },
    liquidDensityGcm3: { state: true },
    immersionDepthCm: { state: true },
    dragPreview: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare areaCm2: number;
  declare heightCm: number;
  declare objectDensityGcm3: number;
  declare liquidDensityGcm3: number;
  declare immersionDepthCm: number;
  declare dragPreview: number | null;

  private source: PhysicsBuoyancyInput | null = null;
  private baseline: PhysicsBuoyancyState = {
    mode: "interactive",
    frame: 0,
    params: { ...DEFAULT_PARAMS },
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private drag?: {
    pointerId: number;
    originDepthCm: number;
    originViewY: number;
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
    this.areaCm2 = DEFAULT_PARAMS.areaCm2;
    this.heightCm = DEFAULT_PARAMS.heightCm;
    this.objectDensityGcm3 = DEFAULT_PARAMS.objectDensityGcm3;
    this.liquidDensityGcm3 = DEFAULT_PARAMS.liquidDensityGcm3;
    this.immersionDepthCm = DEFAULT_PARAMS.immersionDepthCm;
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
          id: this.source?.id ?? this.id ?? "edu-phy-buoyancy",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsBuoyancyState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        areaCm2: this.areaCm2,
        heightCm: this.heightCm,
        objectDensityGcm3: this.objectDensityGcm3,
        liquidDensityGcm3: this.liquidDensityGcm3,
        immersionDepthCm: this.immersionDepthCm,
      },
    };
  }

  private emitEvaluationError(action: string, error: unknown, received: unknown) {
    const eduError: EduError =
      error instanceof BuoyancyEvaluationError
        ? error.eduError
        : rangeError(
            "data",
            error instanceof Error ? error.message : "浮力参数越界",
            {
              received,
              hint: "按 manifest.json 中 edu-phy-buoyancy 的范围修正参数",
            },
          );
    this.emit("error", action, eduError);
  }

  set input(value: PhysicsBuoyancyInput) {
    const err = validatePhysicsInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }

    const params: BuoyancyParams = {
      ...(value.state?.params ?? value.data),
    };
    try {
      evaluateBuoyancy(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emitEvaluationError("range", error, params);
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
    this.areaCm2 = params.areaCm2;
    this.heightCm = params.heightCm;
    this.objectDensityGcm3 = params.objectDensityGcm3;
    this.liquidDensityGcm3 = params.liquidDensityGcm3;
    this.immersionDepthCm = params.immersionDepthCm;
    this.dragPreview = null;

    if (continuingControlledPlay) {
      if (nextFrame < LAST_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: PhysicsBuoyancyState) {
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
      evaluateBuoyancy(next.params);
    } catch (error) {
      this.emitEvaluationError("range", error, next.params);
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.areaCm2 = next.params.areaCm2;
    this.heightCm = next.params.heightCm;
    this.objectDensityGcm3 = next.params.objectDensityGcm3;
    this.liquidDensityGcm3 = next.params.liquidDensityGcm3;
    this.immersionDepthCm = next.params.immersionDepthCm;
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
    const params: BuoyancyParams = { ...BUOYANCY_DEMO_STEPS[frame].params };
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
    if (mode === "demo") {
      this.commit("mode", {
        mode: "demo",
        frame: 0,
        params: { ...BUOYANCY_DEMO_STEPS[0].params },
      });
      return;
    }
    this.commit("mode", { ...this.snapshot(), mode: "interactive" });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: { ...BUOYANCY_DEMO_STEPS[nextFrame].params },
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
          params: { ...BUOYANCY_DEMO_STEPS[0].params },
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
    const value = snap(raw, BUOYANCY_LIMITS[key]);
    const nextParams = { ...this.snapshot().params, [key]: value };
    this.pause();
    this.commit(key, { ...this.snapshot(), params: nextParams });
  }

  private applyLiquidPreset(id: LiquidPresetId) {
    if (this.mode !== "interactive") return;
    const preset = LIQUID_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    this.updateParam("liquidDensityGcm3", preset.densityGcm3);
  }

  private viewParams(): BuoyancyParams {
    const params = this.snapshot().params;
    if (this.dragPreview === null) return params;
    return { ...params, immersionDepthCm: this.dragPreview };
  }

  private eventToViewY(target: SVGSVGElement, event: PointerEvent) {
    const matrix = target.getScreenCTM();
    if (matrix) {
      return new DOMPoint(event.clientX, event.clientY).matrixTransform(
        matrix.inverse(),
      ).y;
    }
    const rect = target.getBoundingClientRect();
    return ((event.clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H;
  }

  private startDrag(event: PointerEvent) {
    if (this.mode !== "interactive" || this.drag || event.button !== 0) return;
    const handle = event.currentTarget as SVGElement;
    const target = handle.ownerSVGElement;
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    handle.focus({ preventScroll: true });
    if (target.setPointerCapture) target.setPointerCapture(event.pointerId);
    this.drag = {
      pointerId: event.pointerId,
      originDepthCm: this.immersionDepthCm,
      originViewY: this.eventToViewY(target, event),
      target,
    };
    this.dragPreview = this.immersionDepthCm;
  }

  private onPointerMove(event: PointerEvent) {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const deltaCm = (this.eventToViewY(drag.target, event) - drag.originViewY) / PX_PER_CM;
    const next = snap(
      drag.originDepthCm + deltaCm,
      BUOYANCY_LIMITS.immersionDepthCm,
    );
    if (this.dragPreview === next) return;
    this.dragPreview = next;
  }

  private finishDrag(cancel: boolean, event?: PointerEvent) {
    const drag = this.drag;
    if (!drag) return;
    if (event && event.pointerId !== drag.pointerId) return;
    const preview = this.dragPreview;
    this.drag = undefined;
    this.dragPreview = null;
    if (drag.target.hasPointerCapture?.(drag.pointerId)) {
      drag.target.releasePointerCapture(drag.pointerId);
    }
    if (cancel || preview === null || preview === drag.originDepthCm) {
      this.requestUpdate();
      return;
    }
    const nextParams = {
      ...this.snapshot().params,
      immersionDepthCm: preview,
    };
    this.pause();
    this.commit("immersion-depth", { ...this.snapshot(), params: nextParams });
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

  private onHandleKeyDown(event: KeyboardEvent) {
    if (this.mode !== "interactive" || this.drag) return;
    const { min, max, step } = BUOYANCY_LIMITS.immersionDepthCm;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next = this.immersionDepthCm - step;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next = this.immersionDepthCm + step;
        break;
      case "PageDown":
        next = this.immersionDepthCm - step * 4;
        break;
      case "PageUp":
        next = this.immersionDepthCm + step * 4;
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
    this.updateParam("immersionDepthCm", next);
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

  private renderSlider(
    key: ParamKey,
    label: string,
    unit: string,
    precision: number,
  ) {
    const value = this.snapshot().params[key];
    const limit = BUOYANCY_LIMITS[key];
    const locked = this.mode !== "interactive";
    return html`
      <label class="slider">
        <span>${label}</span>
        <input
          class="edu-range"
          type="range"
          data-buoyancy-control=${key}
          min=${limit.min}
          max=${limit.max}
          step=${limit.step}
          .value=${String(value)}
          ?disabled=${locked}
          aria-label=${`${label}，单位 ${unit}`}
          @input=${(event: Event) =>
            this.updateParam(key, Number((event.target as HTMLInputElement).value))}
        />
        <output>${value.toFixed(precision)} ${unit}</output>
      </label>
    `;
  }

  render() {
    const params = this.viewParams();
    const result = evaluateBuoyancy(params);
    const locked = this.mode !== "interactive";
    const activeLiquid = LIQUID_PRESETS.find((preset) =>
      sameDensity(params.liquidDensityGcm3, preset.densityGcm3),
    )?.id;
    const demoStep = BUOYANCY_DEMO_STEPS[Math.min(this.frame, LAST_FRAME)];
    const blockWidth = clamp(24 + Math.sqrt(params.areaCm2) * 9, 46, 112);
    const blockHeight = params.heightCm * PX_PER_CM;
    const bottomY = SURFACE_Y + params.immersionDepthCm * PX_PER_CM;
    const topY = bottomY - blockHeight;
    const blockX = OBJECT_CX - blockWidth / 2;
    const maxFullBuoyantForceN =
      ((params.liquidDensityGcm3 * result.totalVolumeCm3) / 1000) *
      BUOYANCY_LIMITS.gravityNPerKg;
    const gaugeMax =
      Math.max(result.weightN, maxFullBuoyantForceN, 0.01) * 1.08;
    const gravityBarWidth = clamp(
      (result.weightN / gaugeMax) * BAR_WIDTH,
      0,
      BAR_WIDTH,
    );
    const buoyancyBarWidth = clamp(
      (result.buoyantForceN / gaugeMax) * BAR_WIDTH,
      0,
      BAR_WIDTH,
    );
    const depthMarkerHeight = Math.max(0, bottomY - SURFACE_Y);
    const depthLabelY = (SURFACE_Y + bottomY) / 2;
    const regimeLabel =
      result.regime === "dry"
        ? "未浸入"
        : result.regime === "fully-submerged"
          ? "完全浸没"
          : "部分浸入";
    const regimeTagClass =
      result.regime === "fully-submerged" ? "tag ok" : "tag warn";
    const releasedLabel =
      result.releasedBehavior === "float"
        ? `漂浮 · ${result.floatingImmersionRatio?.toFixed(2)}`
        : result.releasedBehavior === "neutral"
          ? "悬浮"
          : "下沉";
    const releasedFormula =
      result.willFloat && result.floatingImmersionRatio !== null
        ? `浸入比 ρ物/ρ液 = ${result.floatingImmersionRatio.toFixed(2)}`
        : result.releasedBehavior === "neutral"
          ? "ρ物 = ρ液"
          : "ρ物 > ρ液";

    const depthTicks = [0, 5, 10, 15, 20, 25, 30];

    return html`
      <div class="panel" part="panel" data-buoyancy-root>
        <div class="scene-note">
          <strong>浮力 · 阿基米德原理</strong>
          <span>均匀不可压液体 · 规则柱体 A×h · 竖直悬挂准静态 · g = 9.8 N/kg</span>
          <span class="pill">忽略液面上升与溢出</span>
        </div>

        <div class="bar">
          <div class="group" role="group" aria-label="液体预设">
            ${LIQUID_PRESETS.map(
              (preset) => html`
                <button
                  class="liquid-button"
                  data-buoyancy-liquid=${preset.id}
                  aria-pressed=${activeLiquid === preset.id ? "true" : "false"}
                  ?disabled=${locked}
                  @click=${() => this.applyLiquidPreset(preset.id)}
                >
                  <span>${preset.label}</span>
                  <small>${preset.densityGcm3.toFixed(1)}</small>
                </button>
              `,
            )}
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="运行模式">
              <button
                data-buoyancy-mode="interactive"
                aria-pressed=${this.mode === "interactive" ? "true" : "false"}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-buoyancy-mode="demo"
                aria-pressed=${this.mode === "demo" ? "true" : "false"}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-buoyancy-reset @click=${this.reset}>重置</button>
          </div>
        </div>

        ${this.mode === "demo"
          ? html`
              <div class="bar">
                <div class="group">
                  <button
                    class="primary"
                    data-buoyancy-play
                    aria-pressed=${this.playing ? "true" : "false"}
                    @click=${() => (this.playing ? this.pause() : this.play())}
                  >
                    ${this.playing ? "暂停" : "播放"}
                  </button>
                  <button
                    data-buoyancy-step="prev"
                    ?disabled=${this.frame <= 0}
                    @click=${() => this.seek(this.frame - 1)}
                  >
                    上一步
                  </button>
                  <button
                    data-buoyancy-step="next"
                    ?disabled=${this.frame >= LAST_FRAME}
                    @click=${() => this.seek(this.frame + 1)}
                  >
                    下一步
                  </button>
                </div>
                <span class="step-counter" data-buoyancy-step-label>
                  第 ${this.frame + 1} / ${BUOYANCY_DEMO_STEPS.length} 步 · ${demoStep.label}
                </span>
              </div>
            `
          : ""}

        <div class="controls">
          <div class="control-block" role="group" aria-label="物体尺寸">
            <div class="control-head">
              <strong>物体尺寸</strong>
              <span>A × h</span>
            </div>
            ${this.renderSlider("areaCm2", "截面积 A", "cm²", 0)}
            ${this.renderSlider("heightCm", "高度 h", "cm", 1)}
          </div>
          <div class="control-block" role="group" aria-label="物体密度">
            <div class="control-head">
              <strong>物体密度</strong>
              <span>ρ物</span>
            </div>
            ${this.renderSlider("objectDensityGcm3", "ρ物", "g/cm³", 2)}
          </div>
          <div class="control-block" role="group" aria-label="液体密度">
            <div class="control-head">
              <strong>液体密度</strong>
              <span>ρ液</span>
            </div>
            ${this.renderSlider("liquidDensityGcm3", "ρ液", "g/cm³", 2)}
          </div>
          <div class="control-block" role="group" aria-label="浸入深度">
            <div class="control-head">
              <strong>浸入深度</strong>
              <span>底面到液面</span>
            </div>
            ${this.renderSlider("immersionDepthCm", "d", "cm", 1)}
          </div>
        </div>

        <div class="stage">
          <svg
            class="buoyancy-svg"
            data-buoyancy-stage
            viewBox="0 0 ${VIEW_W} ${VIEW_H}"
            role="application"
            aria-label="浮力与弹簧测力计交互画布"
            @pointermove=${this.onPointerMove}
            @pointerup=${(event: PointerEvent) => this.finishDrag(false, event)}
            @pointercancel=${(event: PointerEvent) => this.finishDrag(true, event)}
            @lostpointercapture=${(event: PointerEvent) => this.finishDrag(true, event)}
            @blur=${() => this.finishDrag(true)}
            @focusout=${this.onSvgFocusOut}
            @keydown=${this.onSvgKeyDown}
          >
            ${svg`
              <rect
                x=${TANK_X}
                y=${TANK_Y}
                width=${TANK_W}
                height=${TANK_BOTTOM - TANK_Y}
                rx="16"
                fill="var(--_edu-control-bg)"
                stroke="var(--_edu-border)"
                stroke-width="2"
              />
              <rect
                x=${TANK_X + 5}
                y=${SURFACE_Y}
                width=${TANK_W - 10}
                height=${TANK_BOTTOM - SURFACE_Y - 5}
                rx="10"
                fill="var(--_edu-range-soft)"
              />
              <text
                x=${TANK_X + 16}
                y="62"
                fill="var(--_edu-muted)"
                font-size="12"
                font-weight="700"
              >规则柱体 · 排开体积 V排 = A × min(d, h)</text>

              <rect
                x=${OBJECT_CX - 48}
                y="8"
                width="96"
                height="34"
                rx="9"
                fill="var(--_edu-surface-alt)"
                stroke="var(--_edu-accent-bright)"
                stroke-width="2"
              />
              <circle
                cx=${OBJECT_CX}
                cy="19"
                r="4"
                fill="var(--_edu-accent-bright)"
              />
              <line
                x1=${OBJECT_CX}
                y1="23"
                x2=${OBJECT_CX}
                y2="42"
                stroke="var(--_edu-accent-bright)"
                stroke-width="2.2"
              />
              <text
                x=${OBJECT_CX}
                y="37"
                text-anchor="middle"
                fill="var(--_edu-accent-text)"
                font-size="10"
                font-weight="700"
              >测力计</text>

              <line
                x1=${OBJECT_CX}
                y1="42"
                x2=${OBJECT_CX}
                y2=${Math.max(42, topY)}
                stroke="var(--_edu-stage-fg)"
                stroke-width="1.8"
                stroke-opacity="0.78"
              />
              <rect
                data-buoyancy-object
                x=${blockX}
                y=${topY}
                width=${blockWidth}
                height=${blockHeight}
                rx="7"
                fill="var(--_edu-compare-soft)"
                stroke="var(--_edu-compare)"
                stroke-width="2.6"
              />
              <rect
                x=${TANK_X + 5}
                y=${SURFACE_Y}
                width=${TANK_W - 10}
                height=${TANK_BOTTOM - SURFACE_Y - 5}
                rx="10"
                fill="var(--_edu-range)"
                fill-opacity="0.16"
              />
              <line
                x1=${TANK_X + 5}
                y1=${SURFACE_Y}
                x2=${TANK_X + TANK_W - 5}
                y2=${SURFACE_Y}
                stroke="var(--_edu-range)"
                stroke-width="2.6"
                stroke-dasharray="9 6"
              />
              <text
                x=${TANK_X + 12}
                y=${SURFACE_Y - 8}
                fill="var(--_edu-range)"
                font-size="12"
                font-weight="800"
              >液面 d = 0</text>

              <text
                x=${OBJECT_CX}
                y=${topY + blockHeight / 2 + 4}
                text-anchor="middle"
                fill="var(--_edu-stage-fg)"
                stroke="var(--_edu-stage)"
                stroke-width="4"
                paint-order="stroke"
                font-size="13"
                font-weight="800"
              >ρ物=${params.objectDensityGcm3.toFixed(2)}</text>
              ${blockHeight >= 50
                ? svg`
                    <text
                      x=${OBJECT_CX}
                      y=${topY + blockHeight / 2 + 21}
                      text-anchor="middle"
                      fill="var(--_edu-stage-fg)"
                      stroke="var(--_edu-stage)"
                      stroke-width="4"
                      paint-order="stroke"
                      font-size="11"
                      font-weight="700"
                    >A=${params.areaCm2.toFixed(0)} cm²</text>
                  `
                : ""}

              ${depthMarkerHeight > 0
                ? svg`
                    <line
                      x1=${blockX - 20}
                      y1=${SURFACE_Y}
                      x2=${blockX - 20}
                      y2=${bottomY}
                      stroke="var(--_edu-accent-bright)"
                      stroke-width="2"
                    />
                    <line
                      x1=${blockX - 25}
                      y1=${SURFACE_Y}
                      x2=${blockX - 15}
                      y2=${SURFACE_Y}
                      stroke="var(--_edu-accent-bright)"
                      stroke-width="2"
                    />
                    <line
                      x1=${blockX - 25}
                      y1=${bottomY}
                      x2=${blockX - 15}
                      y2=${bottomY}
                      stroke="var(--_edu-accent-bright)"
                      stroke-width="2"
                    />
                    <text
                      x=${blockX - 29}
                      y=${depthLabelY + 4}
                      text-anchor="end"
                      fill="var(--_edu-stage-fg)"
                      font-size="11"
                      font-weight="700"
                    >${params.immersionDepthCm.toFixed(1)} cm</text>
                  `
                : ""}

              <line
                x1=${TANK_X + TANK_W + 4}
                y1=${SURFACE_Y}
                x2=${TANK_X + TANK_W + 4}
                y2=${SURFACE_Y + 30 * PX_PER_CM}
                stroke="var(--_edu-border)"
                stroke-width="1.5"
              />
              ${depthTicks.map(
                (depth) => svg`
                  <line
                    x1=${TANK_X + TANK_W + 4}
                    y1=${SURFACE_Y + depth * PX_PER_CM}
                    x2=${TANK_X + TANK_W + 14}
                    y2=${SURFACE_Y + depth * PX_PER_CM}
                    stroke="var(--_edu-border)"
                    stroke-width="1.2"
                  />
                  <text
                    x=${TANK_X + TANK_W + 19}
                    y=${SURFACE_Y + depth * PX_PER_CM + 4}
                    fill="var(--_edu-muted)"
                    font-size="10"
                  >${depth}</text>
                `,
              )}
              <text
                x=${TANK_X + TANK_W + 20}
                y=${SURFACE_Y - 20}
                fill="var(--_edu-muted)"
                font-size="10"
                font-weight="700"
              >深度/cm</text>

              <text
                x=${TANK_X + TANK_W - 14}
                y=${TANK_BOTTOM - 14}
                text-anchor="end"
                fill="var(--_edu-range)"
                font-size="12"
                font-weight="800"
              >ρ液=${params.liquidDensityGcm3.toFixed(2)} g/cm³</text>

              <g
                class="handle"
                data-buoyancy-handle
                role="slider"
                tabindex=${locked ? "-1" : "0"}
                aria-label="浸入深度拖动柄"
                aria-orientation="vertical"
                aria-valuemin=${BUOYANCY_LIMITS.immersionDepthCm.min}
                aria-valuemax=${BUOYANCY_LIMITS.immersionDepthCm.max}
                aria-valuenow=${params.immersionDepthCm}
                aria-valuetext=${`浸入深度 ${params.immersionDepthCm.toFixed(1)} 厘米`}
                aria-disabled=${locked ? "true" : "false"}
                @pointerdown=${this.startDrag}
                @keydown=${this.onHandleKeyDown}
              >
                <rect
                  x=${blockX}
                  y=${topY}
                  width=${blockWidth}
                  height=${blockHeight}
                  rx="7"
                  fill="var(--_edu-control-bg)"
                  fill-opacity="0"
                />
                <circle
                  class="handle-ring"
                  cx=${OBJECT_CX}
                  cy=${topY + 17}
                  r="7"
                  fill="var(--_edu-surface-alt)"
                  stroke="var(--_edu-accent-bright)"
                  stroke-width="2.6"
                />
                <circle
                  cx=${OBJECT_CX}
                  cy=${topY + 17}
                  r="2.4"
                  fill="var(--_edu-accent-bright)"
                />
              </g>

              <line
                x1="590"
                y1="42"
                x2="590"
                y2=${VIEW_H - 22}
                stroke="var(--_edu-border)"
                stroke-width="1"
              />
              <text
                x="610"
                y="46"
                fill="var(--_edu-muted)"
                font-size="12"
                font-weight="700"
              >同一标尺力比较 · N</text>

              <text
                x="610"
                y="88"
                fill="var(--_edu-stage-fg)"
                font-size="13"
                font-weight="800"
              >重力 G</text>
              <rect
                x=${BAR_X}
                y="96"
                width=${BAR_WIDTH}
                height="18"
                rx="9"
                fill="var(--_edu-control-bg)"
                stroke="var(--_edu-border)"
                stroke-width="1"
              />
              <rect
                data-buoyancy-bar="gravity"
                x=${BAR_X}
                y="96"
                width=${gravityBarWidth}
                height="18"
                rx="9"
                fill="var(--_edu-compare)"
              />
              <text
                x="975"
                y="109"
                text-anchor="end"
                fill="var(--_edu-stage-fg)"
                font-size="12"
                font-weight="800"
              >${result.weightN.toFixed(2)} N</text>

              <text
                x="610"
                y="146"
                fill="var(--_edu-stage-fg)"
                font-size="13"
                font-weight="800"
              >浮力 F浮</text>
              <rect
                x=${BAR_X}
                y="154"
                width=${BAR_WIDTH}
                height="18"
                rx="9"
                fill="var(--_edu-control-bg)"
                stroke="var(--_edu-border)"
                stroke-width="1"
              />
              <rect
                data-buoyancy-bar="buoyant"
                x=${BAR_X}
                y="154"
                width=${buoyancyBarWidth}
                height="18"
                rx="9"
                fill="var(--_edu-accent-bright)"
              />
              <text
                x="975"
                y="167"
                text-anchor="end"
                fill="var(--_edu-stage-fg)"
                font-size="12"
                font-weight="800"
              >${result.buoyantForceN.toFixed(2)} N</text>

              <text
                x="610"
                y="216"
                fill="var(--_edu-muted)"
                font-size="12"
                font-weight="700"
              >G = ρ物 V g</text>
              <text
                x="610"
                y="242"
                fill="var(--_edu-muted)"
                font-size="12"
                font-weight="700"
              >F浮 = ρ液 g V排</text>
              <text
                x="610"
                y="268"
                fill="var(--_edu-muted)"
                font-size="12"
                font-weight="700"
              >V排 = ${result.displacedVolumeCm3.toFixed(1)} cm³</text>

              <rect
                x="610"
                y="294"
                width="366"
                height="62"
                rx="10"
                fill="var(--_edu-control-bg)"
                stroke="var(--_edu-border)"
                stroke-width="1"
              />
              <text
                x="626"
                y="317"
                fill="var(--_edu-muted)"
                font-size="11"
                font-weight="700"
              >弹簧测力计示数</text>
              <text
                x="960"
                y="317"
                text-anchor="end"
                fill="var(--_edu-muted)"
                font-size="11"
              >T = G − F浮</text>
              <text
                x="960"
                y="344"
                text-anchor="end"
                fill="var(--_edu-accent-text)"
                font-size="22"
                font-weight="900"
              >${result.springScaleReadingN.toFixed(2)} N</text>
              <text
                x="626"
                y="344"
                fill="var(--_edu-muted)"
                font-size="11"
              >${result.lineSlack
                ? `代数差 ${result.tensionN.toFixed(2)} N · 细线松弛`
                : `代数差 ${result.tensionN.toFixed(2)} N`}</text>
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric" data-buoyancy-metric="buoyant">
            <small>浮力 F浮</small>
            <output>${result.buoyantForceN.toFixed(2)} N</output>
            <small class="formula">ρ液 g V排</small>
          </div>
          <div class="metric" data-buoyancy-metric="weight">
            <small>重力 G</small>
            <output>${result.weightN.toFixed(2)} N</output>
            <small class="formula">ρ物 V g</small>
          </div>
          <div class="metric" data-buoyancy-metric="reading">
            <small>测力计示数 T</small>
            <output>${result.springScaleReadingN.toFixed(2)} N</output>
            <small class="formula">${result.lineSlack
              ? `代数差 ${result.tensionN.toFixed(2)} N · 细线松弛`
              : "T = G − F浮"}</small>
          </div>
          <div class="metric" data-buoyancy-metric="volume">
            <small>排开体积 V排</small>
            <output>${result.displacedVolumeCm3.toFixed(1)} cm³</output>
            <small class="formula">A × min(d, h)</small>
          </div>
          <div class="metric" data-buoyancy-metric="released">
            <small>松线后</small>
            <output>${releasedLabel}</output>
            <small class="formula">${releasedFormula}</small>
          </div>
        </div>

        <div
          class=${result.lineSlack ? "warn" : "status"}
          data-buoyancy-status
          data-regime=${result.regime}
          data-will-float=${result.willFloat ? "true" : "false"}
          aria-live="polite"
        >
          <span class=${regimeTagClass}>${regimeLabel}</span>
          <strong data-buoyancy-summary>${result.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerPhysicsBuoyancy() {
  registerPhysicsElement("edu-phy-buoyancy", PhysicsBuoyancyPanel);
}
