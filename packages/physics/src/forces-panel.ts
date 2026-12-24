import { LitElement, css, html, svg } from "lit";
import { Forces3DStage } from "./forces-3d.ts";
import { themeFromHost } from "@cleverfengliang/core/3d";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import { validatePhysicsInput, type PhysicsComponentInput } from "./contracts.ts";
import {
  FORCES_DEFAULT_PARAMS,
  FORCES_LIMITS,
  ForcesInputError,
  evaluateForces,
  type ForcesParams,
  type ForcesResult,
} from "./forces.ts";

export interface PhysicsForcesState {
  mode: "interactive" | "demo";
  frame: number;
  params: ForcesParams;
}

export type PhysicsForcesInput = PhysicsComponentInput<"edu-phy-forces">;
type ParamKey = keyof ForcesParams;

const LAST_FRAME = 3;
const DEMO_CRITICAL_ANGLE = (Math.atan(0.5) * 180) / Math.PI;
const DEMO_FRAMES: Array<{
  params: ForcesParams;
  title: string;
  detail: string;
}> = [
  {
    params: { massKg: 4, angleDeg: 20, staticFriction: 0.5, kineticFriction: 0.3 },
    title: "低于临界角：静摩擦按需取值",
    detail: "物块保持静止，f 与下滑分量平衡，并不等于 μsN。",
  },
  {
    params: {
      massKg: 4,
      angleDeg: DEMO_CRITICAL_ANGLE,
      staticFriction: 0.5,
      kineticFriction: 0.3,
    },
    title: "恰好达到临界角：最大静摩擦",
    detail: "θ = θc 时 f = mg sinθ = μsN，加速度仍为 0。",
  },
  {
    params: { massKg: 4, angleDeg: 35, staticFriction: 0.5, kineticFriction: 0.3 },
    title: "越过临界角：切换为滑动摩擦",
    detail: "摩擦由静摩擦需求值突变为 μkN，物块沿斜面下滑。",
  },
  {
    params: { massKg: 8, angleDeg: 35, staticFriction: 0.5, kineticFriction: 0.3 },
    title: "质量加倍对照：加速度不变",
    detail: "m 变为 2 倍时各力同比例增大，理想加速度保持不变。",
  },
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function snap(value: number, limit: { min: number; max: number; step: number }) {
  const bounded = clamp(value, limit.min, limit.max);
  const steps = Math.round((bounded - limit.min) / limit.step);
  return Number(
    clamp(limit.min + steps * limit.step, limit.min, limit.max).toFixed(4),
  );
}

function cloneState(state: PhysicsForcesState): PhysicsForcesState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: { ...state.params },
  };
}

export class PhysicsForcesPanel extends withErrorCard(LitElement) {
  static styles = [
    physicsTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel {
        display: grid;
        gap: 10px;
        padding: 14px;
      }
      .topbar,
      .demo-bar,
      .toolbar,
      .toolbar-left,
      .toolbar-right {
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
      h2 {
        margin: 0;
        font-size: 20px;
        line-height: 1.2;
        letter-spacing: 0;
      }
      .subtitle {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
        line-height: 1.45;
      }
      .controls {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      .control {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 8px 10px;
        border: 1px solid var(--_edu-border);
        border-radius: 10px;
        background: var(--_edu-control-bg);
      }
      .control-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .control-head strong {
        color: var(--_edu-text);
        font-weight: 600;
      }
      .control input[type="range"] {
        width: 100%;
        min-width: 0;
        margin: 0;
        accent-color: var(--_edu-accent-bright);
        cursor: pointer;
      }
      .control input[type="range"]:disabled {
        opacity: 0.42;
        cursor: not-allowed;
      }
      .control output {
        color: var(--_edu-accent-text);
        font: 700 var(--_edu-fs-sm) var(--_edu-mono);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
      .toolbar {
        min-height: 36px;
      }
      .toolbar-left,
      .toolbar-right {
        justify-content: flex-start;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 10px;
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
      }
      .legend-swatch {
        display: inline-block;
        width: 18px;
        height: 3px;
        border-radius: 999px;
        background: var(--_edu-accent-bright);
      }
      .legend-swatch.warn {
        background: var(--_edu-warn);
      }
      .legend-swatch.range {
        background: var(--_edu-range);
      }
      .legend-swatch.dashed {
        height: 0;
        border-radius: 0;
        border-top: 2px dashed var(--_edu-warn);
        background: transparent;
      }
      .fallback {
        padding: 2px 8px;
        border: 1px solid var(--_edu-warn);
        border-radius: 999px;
        color: var(--_edu-warn);
        background: var(--_edu-warn-soft);
        font-size: var(--_edu-fs-sm);
      }
      .demo-bar {
        padding: 7px 10px;
        border: 1px solid var(--_edu-border);
        border-radius: 10px;
        background: var(--_edu-control-bg);
      }
      .demo-copy {
        display: grid;
        gap: 1px;
        min-width: 0;
        flex: 1 1 320px;
      }
      .demo-copy strong {
        font-size: var(--_edu-fs-sm);
      }
      .demo-copy span {
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
      }
      .stage-3d {
        position: relative;
        height: clamp(300px, 42vh, 440px);
        overflow: hidden;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-stage);
      }
      .stage-2d {
        padding: 6px 8px;
      }
      .forces-svg {
        display: block;
        width: 100%;
        height: clamp(300px, 36vh, 370px);
      }
      .svg-label {
        fill: var(--_edu-stage-fg);
        font: 700 13px var(--_edu-mono);
      }
      .svg-label.muted {
        fill: var(--_edu-muted);
        font-size: 12px;
        font-weight: 500;
      }
      .svg-inset-title {
        fill: var(--_edu-stage-fg);
        font: 700 13px var(--_edu-font);
      }
      .svg-inset-note {
        fill: var(--_edu-muted);
        font: 12px var(--_edu-mono);
      }
      .metrics {
        grid-template-columns: repeat(6, minmax(0, 1fr));
      }
      .metric {
        padding: 7px 9px;
        border-left: 3px solid var(--_edu-border);
      }
      .metric.normal {
        border-left-color: var(--_edu-accent-bright);
      }
      .metric.downslope {
        border-left-color: var(--_edu-warn);
      }
      .metric.max-static {
        border-left-color: var(--_edu-err);
      }
      .metric.friction {
        border-left-color: var(--_edu-range);
      }
      .metric.acceleration {
        border-left-color: var(--_edu-done);
      }
      .metric.critical {
        border-left-color: var(--_edu-muted);
      }
      .metric output {
        font-size: 14px;
      }
      .status,
      .warn {
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) minmax(260px, 0.75fr);
        gap: 8px 14px;
        align-items: start;
      }
      .summary-wrap {
        display: grid;
        gap: 4px;
      }
      .tag {
        width: max-content;
        padding: 1px 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        color: var(--_edu-accent-text);
        background: var(--_edu-accent-soft);
        font-size: var(--_edu-fs-sm);
        font-weight: 700;
      }
      .warn .tag {
        color: var(--_edu-warn);
        border-color: var(--_edu-warn);
        background: var(--_edu-warn-soft);
      }
      .status[data-forces-critical="true"] .tag {
        color: var(--_edu-done);
        border-color: var(--_edu-done);
        background: var(--_edu-done-soft);
      }
      .counterexample {
        display: grid;
        gap: 2px;
        padding-left: 12px;
        border-left: 1px solid var(--_edu-border);
        color: var(--_edu-muted);
        font-size: var(--_edu-fs-sm);
        line-height: 1.4;
      }
      .counterexample strong {
        color: var(--_edu-text);
      }
      :host([data-classroom]) .panel {
        gap: 7px;
        padding: 10px 12px;
      }
      :host([data-classroom]) h2 {
        font-size: 22px;
      }
      :host([data-classroom]) .subtitle {
        display: none;
      }
      :host([data-classroom]) .controls {
        gap: 6px;
      }
      :host([data-classroom]) .control {
        gap: 3px;
        padding: 5px 8px;
      }
      :host([data-classroom]) .control-head {
        font-size: 15px;
      }
      :host([data-classroom]) .control output {
        font-size: 15px;
      }
      :host([data-classroom]) .stage-3d {
        height: 250px;
      }
      :host([data-classroom]) .forces-svg {
        height: 250px;
      }
      :host([data-classroom][mode="demo"]) .controls {
        display: none;
      }
      :host([data-classroom]) .metrics {
        gap: 6px;
      }
      :host([data-classroom]) .metric {
        padding: 5px 7px;
      }
      :host([data-classroom]) .metric small {
        font-size: 13px;
      }
      :host([data-classroom]) .metric output {
        font-size: 15px;
      }
      :host([data-classroom]) .status,
      :host([data-classroom]) .warn {
        gap: 4px 10px;
        padding: 7px 10px;
      }
      :host([data-classroom]) .status strong,
      :host([data-classroom]) .warn strong,
      :host([data-classroom]) .counterexample {
        font-size: 14px;
      }
      @container (max-width: 940px) {
        .controls {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .metrics {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .status,
        .warn {
          grid-template-columns: 1fr;
        }
        .counterexample {
          padding-left: 0;
          padding-top: 6px;
          border-left: 0;
          border-top: 1px solid var(--_edu-border);
        }
        :host([data-classroom]) .metrics {
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }
        :host([data-classroom]) .status,
        :host([data-classroom]) .warn {
          grid-template-columns: minmax(0, 1fr) minmax(250px, 0.72fr);
        }
        :host([data-classroom]) .counterexample {
          padding-top: 0;
          padding-left: 10px;
          border-top: 0;
          border-left: 1px solid var(--_edu-border);
        }
      }
      @container (max-width: 580px) {
        .controls {
          grid-template-columns: 1fr;
        }
        .metrics {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        :host([data-classroom]) .metrics {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        :host([data-classroom]) .status,
        :host([data-classroom]) .warn {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    view3d: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: ForcesParams;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: PhysicsForcesInput | null = null;
  private baseline: PhysicsForcesState = {
    mode: "interactive",
    frame: 0,
    params: { ...FORCES_DEFAULT_PARAMS },
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage3d?: Forces3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ForcesResult;

  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.params = { ...FORCES_DEFAULT_PARAMS };
    this.view3d = true;
    this.webglFailed = false;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  private get using3d() {
    return this.view3d && !this.webglFailed;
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
          id: this.source?.id ?? this.id ?? "edu-phy-forces",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsForcesState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { ...this.params },
    };
  }

  private applyState(next: PhysicsForcesState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  private emitEvaluationError(
    action: string,
    error: unknown,
    received: unknown,
  ) {
    const eduError: EduError =
      error instanceof ForcesInputError
        ? error.eduError
        : rangeError(
            "data",
            error instanceof Error ? error.message : "斜面摩擦参数无法计算",
            {
              received,
              hint: "按 manifest.json 中 edu-phy-forces 的范围修正参数",
            },
          );
    this.emit("error", action, eduError);
  }

  set input(value: PhysicsForcesInput) {
    const err = validatePhysicsInput(value, this.localName);
    if (err) {
      this.pause();
      this.emit("error", "validate", err);
      return;
    }

    const params = (value.state?.params ?? value.data) as ForcesParams;
    try {
      evaluateForces(params);
    } catch (error) {
      this.pause();
      this.emitEvaluationError("range", error, params);
      return;
    }

    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    if (
      !Number.isInteger(nextFrame) ||
      nextFrame < 0 ||
      nextFrame > LAST_FRAME
    ) {
      this.pause();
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

    const continuingControlledPlay =
      this.waitingForHost &&
      !!value.state &&
      this.pendingFrame === nextFrame &&
      nextMode === "demo";

    if (continuingControlledPlay) {
      this.waitingForHost = false;
      this.pendingFrame = null;
    } else {
      this.pause();
    }

    if (!this.source) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: { ...params },
      };
    }

    this.source = structuredClone(value);
    this.applyState({ mode: nextMode, frame: nextFrame, params });

    if (continuingControlledPlay && nextFrame < LAST_FRAME) {
      this.playback.play();
    }
  }

  private commit(action: string, next: PhysicsForcesState) {
    if (
      !Number.isInteger(next.frame) ||
      next.frame < 0 ||
      next.frame > LAST_FRAME
    ) {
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
      evaluateForces(next.params);
    } catch (error) {
      this.emitEvaluationError("range", error, next.params);
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, cloneState(next));
      return;
    }
    this.applyState(next);
    this.emit("change", action, this.snapshot());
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
    if (this.mode !== "demo" || this.frame >= LAST_FRAME) return false;
    const frame = this.frame + 1;
    const next: PhysicsForcesState = {
      mode: "demo",
      frame,
      params: { ...DEMO_FRAMES[frame].params },
    };
    if (this.controlled) {
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", cloneState(next));
      return false;
    }
    this.commit("seek", next);
    return frame < LAST_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode) return;
    this.pause();
    if (mode === "demo") {
      this.commit("mode", {
        mode: "demo",
        frame: 0,
        params: { ...DEMO_FRAMES[0].params },
      });
      return;
    }
    this.commit("mode", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params },
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame)) return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: { ...DEMO_FRAMES[nextFrame].params },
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
          params: { ...DEMO_FRAMES[0].params },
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
    this.commit("reset", cloneState(this.baseline));
  }

  restore(state: PhysicsForcesState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: cloneState(state),
      }) as PhysicsForcesInput;
      return;
    }
    this.commit("restore", cloneState(state));
  }

  private updateParam(key: ParamKey, raw: number) {
    if (this.mode !== "interactive" || !Number.isFinite(raw)) return;
    const value = snap(raw, FORCES_LIMITS[key]);
    const nextParams: ForcesParams = { ...this.params, [key]: value };
    if (key === "staticFriction" && nextParams.kineticFriction > value) {
      nextParams.kineticFriction = value;
    }
    if (key === "kineticFriction" && value > nextParams.staticFriction) {
      nextParams.kineticFriction = nextParams.staticFriction;
    }
    this.pause();
    this.commit(key, { mode: "interactive", frame: 0, params: nextParams });
  }

  private applyCriticalAngle(criticalAngleDeg: number) {
    if (this.mode !== "interactive" || !Number.isFinite(criticalAngleDeg)) return;
    const limit = FORCES_LIMITS.angleDeg;
    const angleDeg = clamp(criticalAngleDeg, limit.min, limit.max);
    this.pause();
    this.commit("critical-angle", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, angleDeg },
    });
  }

  private setView3D(value: boolean) {
    if (value && this.webglFailed) this.webglFailed = false;
    this.view3d = value;
  }

  private sync3D() {
    if (!this.using3d) {
      this.stage3d?.dispose();
      this.stage3d = undefined;
      return;
    }
    const host = this.renderRoot.querySelector("[data-edu-3d]") as HTMLElement | null;
    if (!host) return;
    if (!this.stage3d) {
      try {
        this.stage3d = new Forces3DStage(host, themeFromHost(this), () => {
          this.view3d = false;
        });
        this.stage3d.renderer.domElement.addEventListener(
          "webglcontextlost",
          (event) => {
            event.preventDefault();
            this.webglFailed = true;
            this.view3d = false;
            this.stage3d?.dispose();
            this.stage3d = undefined;
          },
          { once: true },
        );
      } catch {
        this.webglFailed = true;
        this.view3d = false;
        return;
      }
    }
    if (this.lastRes) this.stage3d.setData(this.lastRes);
  }

  private observeTheme() {
    if (this.themeObs) return;
    this.themeObs = new MutationObserver(() => {
      this.stage3d?.setTheme(themeFromHost(this));
    });
    this.themeObs.observe(this, {
      attributes: true,
      attributeFilter: ["theme"],
    });
  }

  protected firstUpdated() {
    this.observeTheme();
    this.sync3D();
  }

  protected updated() {
    this.sync3D();
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.renderRoot?.querySelector?.("[data-forces-panel]")) {
      this.observeTheme();
      this.sync3D();
    }
  }

  dispose() {
    this.pause();
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
  }

  private counterexampleText(res: ForcesResult, atCritical: boolean) {
    const critical = res.criticalAngleDeg.toFixed(1);
    if (atCritical) {
      return `θ = θc = ${critical}°：f = mg sinθ = μsN = ${res.maxStaticFrictionN.toFixed(2)} N，a = 0；略增角就切换为 μkN。`;
    }
    if (res.regime === "sliding") {
      return `θ = ${res.params.angleDeg.toFixed(1)}° > θc = ${critical}°：f 突变为 μkN = ${res.frictionN.toFixed(2)} N（小于 μsN = ${res.maxStaticFrictionN.toFixed(2)} N）；m 加倍时 a 仍为 ${res.accelerationMps2.toFixed(2)} m/s²。`;
    }
    return `静摩擦不恒等于 μsN：当前 f = ${res.frictionN.toFixed(2)} N < μsN = ${res.maxStaticFrictionN.toFixed(2)} N；θ 超过 θc = ${critical}° 才会滑动。`;
  }

  private render2D(
    res: ForcesResult,
    atCritical: boolean,
    regimeLabel: string,
  ) {
    const width = 1200;
    const height = 340;
    const floorY = 268;
    const centerX = 600;
    const rampLength = 336;
    const rad = (res.params.angleDeg * Math.PI) / 180;
    const sin = Math.sin(rad);
    const cos = Math.cos(rad);
    const base = rampLength * cos;
    const rise = rampLength * sin;
    const leftX = centerX - base / 2;
    const rightX = centerX + base / 2;
    const topY = floorY - rise;
    const midX = centerX;
    const midY = floorY - rise / 2;

    const tangentX = cos;
    const tangentY = sin;
    const normalX = sin;
    const normalY = -cos;
    const blockWidth = 78;
    const blockHeight = 42;
    const slab = 6;
    const blockOffset = -30;
    const blockX =
      midX + tangentX * blockOffset + normalX * (slab + blockHeight / 2);
    const blockY =
      midY + tangentY * blockOffset + normalY * (slab + blockHeight / 2);

    const weightLength = clamp(res.weightN * 1.75, 24, 136);
    const pixelsPerNewton = weightLength / res.weightN;
    const normalLength = res.normalN * pixelsPerNewton;
    const downslopeLength = res.downslopeN * pixelsPerNewton;
    const frictionLength = res.frictionN * pixelsPerNewton;

    const gravityTipX = blockX;
    const gravityTipY = blockY + weightLength;
    const normalTipX = blockX + normalX * normalLength;
    const normalTipY = blockY + normalY * normalLength;
    const frictionTipX = blockX - tangentX * frictionLength;
    const frictionTipY = blockY - tangentY * frictionLength;
    const downslopeTipX = blockX + tangentX * downslopeLength;
    const downslopeTipY = blockY + tangentY * downslopeLength;
    const perpendicularTipX = blockX - normalX * normalLength;
    const perpendicularTipY = blockY - normalY * normalLength;

    const axisOriginX = midX + tangentX * -110 + normalX * 10;
    const axisOriginY = midY + tangentY * -110 + normalY * 10;

    const gravityColor = "var(--_edu-warn)";
    const normalColor = "var(--_edu-accent-bright)";
    const frictionColor = "var(--_edu-range)";
    const mutedColor = "var(--_edu-muted)";

    const arrow = (
      x1: number,
      y1: number,
      dx: number,
      dy: number,
      length: number,
      color: string,
      strokeWidth = 3.2,
      dash = "none",
      opacity = 1,
    ) => {
      if (length < 1.2) return svg``;
      const x2 = x1 + dx * length;
      const y2 = y1 + dy * length;
      const headLength = Math.min(12, Math.max(7, length * 0.3));
      const headWidth = Math.max(5, Math.min(8, strokeWidth * 2.15));
      const baseX = x2 - dx * headLength;
      const baseY = y2 - dy * headLength;
      const sideX = -dy;
      const sideY = dx;
      const points = `${x2},${y2} ${baseX + sideX * (headWidth / 2)},${baseY + sideY * (headWidth / 2)} ${baseX - sideX * (headWidth / 2)},${baseY - sideY * (headWidth / 2)}`;
      return svg`<g opacity=${opacity}>
        <line x1=${x1} y1=${y1} x2=${baseX} y2=${baseY} stroke=${color} stroke-width=${strokeWidth} stroke-linecap="round" stroke-dasharray=${dash}/>
        <polygon points=${points} fill=${color}/>
      </g>`;
    };

    const maxScale = Math.max(
      res.downslopeN,
      res.maxStaticFrictionN,
      1e-6,
    ) * 1.12;
    const trackWidth = 204;
    const currentBarWidth =
      clamp(res.downslopeN / maxScale, 0, 1) * trackWidth;
    const thresholdX =
      12 + clamp(res.maxStaticFrictionN / maxScale, 0, 1) * trackWidth;

    const arcRadius = 48;
    const arcStartX = rightX - arcRadius;
    const arcEndX = rightX - Math.cos(rad) * arcRadius;
    const arcEndY = floorY - Math.sin(rad) * arcRadius;
    const arcPath = `M ${arcStartX} ${floorY} A ${arcRadius} ${arcRadius} 0 0 1 ${arcEndX} ${arcEndY}`;

    const gravityLabelX = clamp(gravityTipX + 6, 16, width - 92);
    const gravityLabelY = clamp(gravityTipY + 18, 22, height - 12);
    const normalLabelX = clamp(normalTipX + 8, 16, width - 84);
    const normalLabelY = clamp(normalTipY - 8, 18, height - 18);
    const frictionLabelX = clamp(
      frictionTipX + normalX * 14,
      44,
      width - 16,
    );
    const frictionLabelY = clamp(
      frictionTipY + normalY * 14 - 4,
      18,
      height - 18,
    );
    const downslopeLabelX = clamp(downslopeTipX + 8, 16, width - 130);
    const downslopeLabelY = clamp(downslopeTipY + 17, 22, height - 12);

    const axisXTextX = clamp(axisOriginX + tangentX * 48, 16, width - 16);
    const axisXTextY = clamp(axisOriginY + tangentY * 48 + 4, 16, height - 16);
    const axisYTextX = clamp(axisOriginX + normalX * 48, 16, width - 16);
    const axisYTextY = clamp(axisOriginY + normalY * 48 - 4, 16, height - 16);

    return svg`<svg
      class="forces-svg"
      data-forces-2d
      viewBox="0 0 ${width} ${height}"
      role="img"
      aria-label="斜面物块受力与正交分解图"
    >
      <line x1="44" y1=${floorY} x2="1156" y2=${floorY} stroke=${mutedColor} stroke-width="1.4" opacity="0.45"/>
      ${Array.from({ length: 29 }, (_, index) =>
        svg`<line
          x1=${76 + index * 37}
          y1=${floorY + 1}
          x2=${68 + index * 37}
          y2=${floorY + 11}
          stroke=${mutedColor}
          stroke-width="1"
          opacity="0.26"
        />`,
      )}
      <path
        d="M ${leftX} ${floorY} L ${leftX} ${topY} L ${rightX} ${floorY} Z"
        fill="var(--_edu-surface-alt)"
        stroke="var(--_edu-border)"
        stroke-width="1.4"
      />
      <line
        x1=${leftX}
        y1=${topY}
        x2=${rightX}
        y2=${floorY}
        stroke="var(--_edu-accent)"
        stroke-width="8"
        stroke-linecap="round"
        opacity="0.3"
      />
      <line
        x1=${leftX}
        y1=${topY}
        x2=${rightX}
        y2=${floorY}
        stroke="var(--_edu-accent-bright)"
        stroke-width="2.2"
        stroke-linecap="round"
        opacity="0.72"
      />
      ${Array.from({ length: 11 }, (_, index) => {
        const along = -rampLength / 2 + (index / 10) * rampLength;
        const x = midX + tangentX * along;
        const y = midY + tangentY * along;
        const tick = index % 5 === 0 ? 8 : 4;
        return svg`<line
          x1=${x}
          y1=${y}
          x2=${x - normalX * tick}
          y2=${y - normalY * tick}
          stroke=${mutedColor}
          stroke-width="1"
          opacity="0.42"
        />`;
      })}
      ${
        rise > 3
          ? svg`<path
              d=${arcPath}
              fill="none"
              stroke="var(--_edu-warn)"
              stroke-width="1.6"
              opacity="0.86"
            />
            <text
              x=${clamp(rightX - 66, 20, width - 70)}
              y=${clamp(floorY - 18, 20, height - 18)}
              fill="var(--_edu-warn)"
              font-size="13"
              font-weight="700"
            >θ ${res.params.angleDeg.toFixed(1)}°</text>`
          : svg``
      }
      ${arrow(axisOriginX, axisOriginY, tangentX, tangentY, 44, mutedColor, 1.6, "none", 0.72)}
      ${arrow(axisOriginX, axisOriginY, normalX, normalY, 44, mutedColor, 1.6, "none", 0.72)}
      <text class="svg-label muted" x=${axisXTextX} y=${axisXTextY}>x′</text>
      <text class="svg-label muted" x=${axisYTextX} y=${axisYTextY}>y′</text>

      <g transform="translate(${blockX} ${blockY}) rotate(${res.params.angleDeg})">
        <rect
          x=${-blockWidth / 2}
          y=${-blockHeight / 2}
          width=${blockWidth}
          height=${blockHeight}
          rx="7"
          fill="var(--_edu-surface)"
          stroke="var(--_edu-accent-bright)"
          stroke-width="2.2"
        />
        <line
          x1=${-blockWidth / 2 + 8}
          y1=${-blockHeight / 2 + 8}
          x2=${blockWidth / 2 - 8}
          y2=${-blockHeight / 2 + 8}
          stroke="var(--_edu-accent)"
          stroke-width="3"
          stroke-linecap="round"
          opacity="0.7"
        />
        <rect
          x=${-blockWidth / 2 + 11}
          y=${blockHeight / 2 - 5.5}
          width=${blockWidth - 22}
          height="4"
          rx="2"
          fill="var(--_edu-border)"
        />
      </g>

      ${
        downslopeLength > 1.2
          ? svg`<line
            x1=${downslopeTipX}
            y1=${downslopeTipY}
            x2=${gravityTipX}
            y2=${gravityTipY}
            stroke=${gravityColor}
            stroke-width="1.2"
            stroke-dasharray="3 4"
            opacity="0.24"
          />`
          : svg``
      }
      ${
        normalLength > 1.2
          ? svg`<line
            x1=${perpendicularTipX}
            y1=${perpendicularTipY}
            x2=${gravityTipX}
            y2=${gravityTipY}
            stroke=${gravityColor}
            stroke-width="1.2"
            stroke-dasharray="3 4"
            opacity="0.24"
          />`
          : svg``
      }

      ${arrow(blockX, blockY, tangentX, tangentY, downslopeLength, gravityColor, 2.1, "6 4", 0.86)}
      ${arrow(blockX, blockY, -normalX, -normalY, normalLength, gravityColor, 2.1, "4 4", 0.4)}
      ${arrow(blockX, blockY, 0, 1, weightLength, gravityColor, 3.4)}
      ${arrow(blockX, blockY, normalX, normalY, normalLength, normalColor, 3.4)}
      ${arrow(blockX, blockY, -tangentX, -tangentY, frictionLength, frictionColor, 3.2)}

      <text class="svg-label" x=${gravityLabelX} y=${gravityLabelY}>mg</text>
      <text class="svg-label" x=${normalLabelX} y=${normalLabelY}>N</text>
      ${
        frictionLength > 1.2
          ? svg`<text
              class="svg-label"
              x=${frictionLabelX}
              y=${frictionLabelY}
              text-anchor="middle"
            >f</text>`
          : svg``
      }
      ${
        downslopeLength > 1.2
          ? svg`<text
              class="svg-label"
              x=${downslopeLabelX}
              y=${downslopeLabelY}
            >mg sinθ</text>`
          : svg``
      }

      <g transform="translate(40 18)">
        <rect
          width="228"
          height="78"
          rx="10"
          fill="var(--_edu-control-bg)"
          stroke="var(--_edu-border)"
        />
        <text class="svg-inset-title" x="12" y="20">临界判据</text>
        <text class="svg-inset-note" x="216" y="20" text-anchor="end">θc ${res.criticalAngleDeg.toFixed(1)}°</text>
        <line
          x1="12"
          y1="42"
          x2="216"
          y2="42"
          stroke="var(--_edu-stage-grid)"
          stroke-width="9"
          stroke-linecap="round"
        />
        <line
          x1="12"
          y1="42"
          x2=${12 + currentBarWidth}
          y2="42"
          stroke="var(--_edu-warn)"
          stroke-width="9"
          stroke-linecap="round"
        />
        <line
          x1=${thresholdX}
          y1="29"
          x2=${thresholdX}
          y2="55"
          stroke="var(--_edu-err)"
          stroke-width="2"
          stroke-dasharray="4 3"
        />
        <text class="svg-inset-note" x="12" y="69">mg sinθ ${res.downslopeN.toFixed(1)} N</text>
        <text class="svg-inset-note" x="216" y="69" text-anchor="end">μsN ${res.maxStaticFrictionN.toFixed(1)} N</text>
      </g>

      <g transform="translate(920 18)">
        <rect
          width="240"
          height="56"
          rx="10"
          fill="var(--_edu-control-bg)"
          stroke=${
            res.regime === "sliding"
              ? "var(--_edu-warn)"
              : atCritical
                ? "var(--_edu-done)"
                : "var(--_edu-border)"
          }
        />
        <text class="svg-inset-title" x="12" y="22">${regimeLabel}</text>
        <text class="svg-inset-note" x="12" y="43">a ${res.accelerationMps2.toFixed(2)} m/s² · f ${res.frictionN.toFixed(1)} N</text>
      </g>
    </svg>`;
  }

  private renderSlider(
    key: ParamKey,
    label: string,
    unit: string,
    digits: number,
  ) {
    const limit = FORCES_LIMITS[key];
    const value = this.params[key];
    return html`<label class="control">
      <span class="control-head">
        <strong>${label}</strong>
        <output>${value.toFixed(digits)} ${unit}</output>
      </span>
      <input
        data-forces-control=${key}
        type="range"
        min=${limit.min}
        max=${limit.max}
        step=${limit.step}
        .value=${String(value)}
        ?disabled=${this.mode !== "interactive"}
        @input=${(event: Event) =>
          this.updateParam(
            key,
            Number((event.target as HTMLInputElement).value),
          )}
      />
    </label>`;
  }

  render() {
    const res = (this.lastRes = evaluateForces(this.params));
    const atCritical =
      res.regime === "static" &&
      Math.abs(res.downslopeN - res.maxStaticFrictionN) <= 1e-5;
    const sliding = res.regime === "sliding";
    const regimeLabel = sliding
      ? "沿面下滑"
      : atCritical
        ? "临界平衡"
        : "静止平衡";
    const using3d = this.using3d;
    const demoFrame = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    return html`<div class="panel" data-forces-panel>
      <div class="topbar">
        <div class="title-group">
          <h2>斜面摩擦与临界角</h2>
          <div class="subtitle">
            比较下滑分量与最大静摩擦，观察 θ 超过临界角后静摩擦需求值切换为 μkN。
          </div>
        </div>
        <div class="group">
          <div class="seg" role="group" aria-label="运行模式">
            <button
              data-forces-mode="interactive"
              aria-pressed=${this.mode === "interactive"}
              @click=${() => this.setMode("interactive")}
            >交互</button>
            <button
              data-forces-mode="demo"
              aria-pressed=${this.mode === "demo"}
              @click=${() => this.setMode("demo")}
            >演示</button>
          </div>
          <button data-forces-reset @click=${() => this.reset()}>重置</button>
        </div>
      </div>

      <div class="controls" role="group" aria-label="斜面参数">
        ${this.renderSlider("massKg", "质量 m", "kg", 1)}
        ${this.renderSlider("angleDeg", "倾角 θ", "°", 1)}
        ${this.renderSlider("staticFriction", "静摩擦 μs", "", 2)}
        ${this.renderSlider("kineticFriction", "动摩擦 μk", "", 2)}
      </div>

      ${
        this.mode === "demo"
          ? html`<div class="demo-bar" data-forces-demo>
              <div class="demo-copy">
                <strong>${demoFrame.title}</strong>
                <span>${demoFrame.detail}</span>
              </div>
              <div class="group">
                <button
                  data-forces-step="prev"
                  ?disabled=${this.frame <= 0}
                  @click=${() => this.seek(this.frame - 1)}
                >上一步</button>
                <button
                  class="primary"
                  data-forces-play
                  @click=${() => (this.playing ? this.pause() : this.play())}
                >${this.playing ? "暂停" : "播放"}</button>
                <button
                  data-forces-step="next"
                  ?disabled=${this.frame >= LAST_FRAME}
                  @click=${() => this.seek(this.frame + 1)}
                >下一步</button>
                <span class="step-counter" data-forces-step-label>${this.frame + 1} / ${LAST_FRAME + 1}</span>
              </div>
            </div>`
          : ""
      }

      <div class="toolbar">
        <div class="toolbar-left">
          <button
            data-forces-preset="critical"
            aria-pressed=${this.mode === "interactive" && atCritical}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => this.applyCriticalAngle(res.criticalAngleDeg)}
          >临界角预设 ${res.criticalAngleDeg.toFixed(1)}°</button>
          <div class="legend" aria-label="力的颜色图例">
            <span class="legend-item"><i class="legend-swatch warn"></i>重力 / 分力</span>
            <span class="legend-item"><i class="legend-swatch"></i>支持力 N</span>
            <span class="legend-item"><i class="legend-swatch range"></i>摩擦 f</span>
            <span class="legend-item"><i class="legend-swatch dashed"></i>mg sinθ</span>
          </div>
        </div>
        <div class="toolbar-right">
          ${
            this.webglFailed
              ? html`<span class="fallback" data-forces-fallback>WebGL 不可用 · 2D 回退</span>`
              : ""
          }
          <div class="seg" role="group" aria-label="视图模式">
            <button
              data-forces-view="3d"
              aria-pressed=${using3d}
              @click=${() => this.setView3D(true)}
            >3D</button>
            <button
              data-forces-view="2d"
              aria-pressed=${!using3d}
              @click=${() => this.setView3D(false)}
            >2D</button>
          </div>
        </div>
      </div>

      ${
        using3d
          ? html`<div class="stage-3d" data-forces-stage="3d">
              <div data-edu-3d style="width:100%;height:100%"></div>
            </div>`
          : ""
      }
      <div
        class="stage stage-2d"
        data-forces-stage="2d"
        style=${using3d ? "display:none" : ""}
      >
        ${this.render2D(res, atCritical, regimeLabel)}
      </div>

      <div class="metrics">
        <div class="metric normal">
          <small>支持力 N</small>
          <output data-forces-metric="normal" data-forces-value="normal">${res.normalN.toFixed(2)} N</output>
        </div>
        <div class="metric downslope">
          <small>下滑分量 mg sinθ</small>
          <output data-forces-metric="downslope" data-forces-value="downslope">${res.downslopeN.toFixed(2)} N</output>
        </div>
        <div class="metric max-static">
          <small>最大静摩擦 μsN</small>
          <output data-forces-metric="max-static" data-forces-value="max-static">${res.maxStaticFrictionN.toFixed(2)} N</output>
        </div>
        <div class="metric friction">
          <small>当前摩擦 f</small>
          <output data-forces-metric="friction" data-forces-value="friction">${res.frictionN.toFixed(2)} N</output>
        </div>
        <div class="metric acceleration">
          <small>加速度 a</small>
          <output data-forces-metric="acceleration" data-forces-value="acceleration">${res.accelerationMps2.toFixed(2)} m/s²</output>
        </div>
        <div class="metric critical">
          <small>临界角 θc</small>
          <output data-forces-metric="critical-angle" data-forces-value="critical-angle">${res.criticalAngleDeg.toFixed(1)}°</output>
        </div>
      </div>

      <div
        class=${sliding ? "warn" : "status"}
        data-forces-status
        data-forces-regime=${res.regime}
        data-forces-critical=${atCritical ? "true" : "false"}
      >
        <div class="summary-wrap">
          <span class="tag">${regimeLabel}</span>
          <strong data-forces-summary>${res.summary}</strong>
        </div>
        <div class="counterexample" data-forces-counterexample>
          <strong>临界反例</strong>
          <span>${this.counterexampleText(res, atCritical)}</span>
        </div>
      </div>
    </div>`;
  }
}

export function registerPhysicsForces() {
  registerPhysicsElement("edu-phy-forces", PhysicsForcesPanel);
}
