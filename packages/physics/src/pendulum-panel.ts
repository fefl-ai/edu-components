import { LitElement, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";

import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import {
  validatePhysicsInput,
  type PhysicsComponentInput,
} from "./contracts.ts";
import { pendulumPanelStyles } from "./pendulum-styles.ts";
import {
  evaluatePendulum,
  PENDULUM_LIMITS,
  PENDULUM_PRESETS,
  type PendulumParams,
  type PendulumResult,
} from "./pendulum.ts";
import type { Pendulum3DStage } from "./pendulum-3d.ts";

function themeFromHost(el: HTMLElement) {
  const theme = el.getAttribute("theme");
  return theme === "light" || theme === "projector" ? theme : "dark";
}

export interface PhysicsPendulumState {
  mode: "interactive" | "demo";
  frame: number;
  params: PendulumParams;
}

export type PhysicsPendulumInput = PhysicsComponentInput<"edu-phy-pendulum">;
type NumericParam = Exclude<keyof PendulumParams, "timeS">;

const DEMO_STEP_S = 0.05;
const DEMO_STEP_MS = 50;
const LAST_FRAME = 120;
const DEFAULT_PARAMS: PendulumParams = {
  lengthM: 1,
  massKg: 0.5,
  amplitudeDeg: 20,
  gravityMps2: 9.8,
  timeS: 0,
};

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function snap(
  value: number,
  limit: { min: number; max: number; step: number },
) {
  const bounded = clamp(value, limit.min, limit.max);
  const steps = Math.round((bounded - limit.min) / limit.step);
  return Number(
    clamp(limit.min + steps * limit.step, limit.min, limit.max).toFixed(4),
  );
}

function cloneState(state: PhysicsPendulumState): PhysicsPendulumState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: { ...state.params },
  };
}

function paramsAtFrame(base: PendulumParams, frame: number): PendulumParams {
  return {
    ...base,
    timeS: Number(clamp(frame * DEMO_STEP_S, 0, 6).toFixed(4)),
  };
}

function deltaText(percent: number) {
  if (Math.abs(percent) < 0.005) return "±0.00%";
  return `${percent > 0 ? "+" : ""}${percent.toFixed(percent >= 10 ? 1 : 2)}%`;
}

function demoCaption(res: PendulumResult) {
  const amplitudeRad = (res.params.amplitudeDeg * Math.PI) / 180;
  const maxSpeed = Math.sqrt(
    2 *
      res.params.gravityMps2 *
      res.params.lengthM *
      (1 - Math.cos(amplitudeRad)),
  );
  if (res.speedMps < maxSpeed * 0.09) {
    return {
      title: res.displacementDeg >= 0 ? "接近正向端点" : "接近负向端点",
      detail: "到达端点时瞬时速度为零，重力沿切线的分量使摆球向平衡位置加速。",
    };
  }
  if (res.speedMps >= maxSpeed * 0.96) {
    return {
      title: "经过最低点附近",
      detail: "摆球在最低点时重力势能为零，动能和速率达到最大。",
    };
  }
  const movingTowardEquilibrium =
    res.displacementDeg * res.angularVelocityRadS < 0;
  return movingTowardEquilibrium
    ? {
        title: "向平衡位置摆动",
        detail: "重力势能逐渐转化为动能，速度沿轨迹的切线方向，速率逐渐增大。",
      }
    : {
        title: "向振幅端点摆动",
        detail: "动能正在转化为重力势能，速率逐渐减小；到达端点瞬间速度为零。",
      };
}

function angleArcPath(
  pivotX: number,
  pivotY: number,
  radius: number,
  fromDeg: number,
  toDeg: number,
) {
  const steps = Math.max(2, Math.ceil(Math.abs(toDeg - fromDeg) / 2));
  const points: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const deg = fromDeg + ((toDeg - fromDeg) * i) / steps;
    const rad = (deg * Math.PI) / 180;
    points.push(
      `${(pivotX + radius * Math.sin(rad)).toFixed(2)} ${(pivotY + radius * Math.cos(rad)).toFixed(2)}`,
    );
  }
  return `M${points.join(" L")}`;
}

export class PhysicsPendulumPanel extends withErrorCard(LitElement) {
  static styles = [physicsTokensStyles, pendulumPanelStyles];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    view3d: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: PendulumParams;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: PhysicsPendulumInput | null = null;
  private baseline: PhysicsPendulumState = {
    mode: "interactive",
    frame: 0,
    params: { ...DEFAULT_PARAMS },
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage3d?: Pendulum3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: PendulumResult;

  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
    interval: DEMO_STEP_MS,
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.params = { ...DEFAULT_PARAMS };
    this.view3d = true;
    this.webglFailed = false;
  }

  private get controlled() {
    return Boolean(this.source?.state);
  }

  private get using3d() {
    return this.view3d && !this.webglFailed;
  }

  get playing() {
    return this.playback.playing || this.waitingForHost;
  }

  private emit(
    kind: "intent" | "change" | "error" | "ready",
    action: string,
    payload: unknown,
  ) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-phy-pendulum",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsPendulumState {
    return cloneState({
      mode: this.mode,
      frame: this.frame,
      params: this.params,
    });
  }

  private applyState(next: PhysicsPendulumState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  private emitEvaluationError(
    action: string,
    error: unknown,
    received: unknown,
  ) {
    this.emit(
      "error",
      action,
      rangeError(
        "data",
        error instanceof Error ? error.message : "单摆参数无法计算",
        {
          received,
          hint: "按 manifest.json 中 edu-phy-pendulum 的范围修正参数",
        },
      ),
    );
  }

  set input(value: PhysicsPendulumInput) {
    const err = validatePhysicsInput(value, this.localName);
    if (err) {
      this.pause();
      this.emit("error", "validate", err);
      return;
    }

    let params = value.state?.params ?? value.data;
    try {
      evaluatePendulum(params);
    } catch (error) {
      this.pause();
      this.emitEvaluationError("range", error, params);
      return;
    }

    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame =
      value.state?.frame ??
      (nextMode === "demo"
        ? clamp(Math.round(params.timeS / DEMO_STEP_S), 0, LAST_FRAME)
        : 0);

    if (nextMode === "demo" && !value.state)
      params = paramsAtFrame(params, nextFrame);
    const continuingControlledPlay =
      this.waitingForHost &&
      Boolean(value.state) &&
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

  private commit(action: string, next: PhysicsPendulumState) {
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
      evaluatePendulum(next.params);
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
    if (this.controlled && this.waitingForHost) return true;
    const frame = this.frame + 1;
    const next: PhysicsPendulumState = {
      mode: "demo",
      frame,
      params: paramsAtFrame(this.params, frame),
    };
    if (this.controlled) {
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", cloneState(next));
      return frame < LAST_FRAME;
    }
    this.commit("seek", next);
    return frame < LAST_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode)
      return;
    this.pause();
    if (mode === "demo") {
      this.commit("mode", {
        mode: "demo",
        frame: 0,
        params: paramsAtFrame(this.params, 0),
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
      params: paramsAtFrame(this.params, nextFrame),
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
          params: paramsAtFrame(this.params, 0),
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

  restore(state: PhysicsPendulumState) {
    this.pause();
    const err = validatePhysicsInput(
      {
        version: 1,
        id: "restore",
        kind: this.localName,
        config: {},
        data: DEFAULT_PARAMS,
        state,
      },
      this.localName,
    );
    if (err) {
      this.emit("error", "restore", err);
      return;
    }
    this.commit("restore", cloneState(state));
  }

  private updateParam(key: NumericParam, raw: number) {
    if (!Number.isFinite(raw)) return;
    const value = snap(raw, PENDULUM_LIMITS[key]);
    this.pause();
    this.commit(key, {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  private updateTime(raw: number) {
    if (!Number.isFinite(raw)) return;
    if (this.mode === "demo") {
      this.seek(raw / DEMO_STEP_S);
      return;
    }
    const timeS = snap(raw, PENDULUM_LIMITS.timeS);
    this.pause();
    this.commit("time", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, timeS },
    });
  }

  private applyPreset(params: PendulumParams) {
    this.pause();
    this.commit("preset", {
      mode: this.mode,
      frame: 0,
      params: { ...params, timeS: 0 },
    });
  }

  private setView3D(value: boolean) {
    if (value && this.webglFailed) this.webglFailed = false;
    this.view3d = value;
  }

  private mounting?: HTMLElement;
  private async sync3D() {
    if (!this.isConnected || !this.using3d) {
      this.mounting = undefined;
      this.stage3d?.dispose();
      this.stage3d = undefined;
      return;
    }
    const host = this.renderRoot.querySelector<HTMLElement>("[data-edu-3d]");
    if (!host || this.mounting === host) return;
    if (!this.stage3d) {
      this.mounting = host;
      try {
        const { Pendulum3DStage } = await import("./pendulum-3d.ts");
        if (this.mounting !== host || !this.isConnected || !this.using3d)
          return;
        this.stage3d = new Pendulum3DStage(host, themeFromHost(this));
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
        this.emit("ready", "mount", { view: "3d" });
      } catch {
        if (this.mounting !== host) return;
        this.webglFailed = true;
        this.view3d = false;
        this.emit("ready", "mount", { view: "2d" });
        return;
      } finally {
        if (this.mounting === host) this.mounting = undefined;
      }
    }
    if (this.lastRes) this.stage3d?.setData(this.lastRes);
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
  }

  protected updated() {
    void this.sync3D();
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const raw = this.querySelector(
        ':scope > script[type="application/json"]',
      )?.textContent;
      if (raw)
        try {
          this.input = JSON.parse(raw);
        } catch {
          this.emit("error", "parse", {
            code: "JSON",
            path: "input",
            message: "无法解析单摆输入",
          });
        }
    }
    if (this.renderRoot?.querySelector?.("[data-pendulum-panel]")) {
      this.observeTheme();
      void this.sync3D();
    }
  }

  dispose() {
    this.pause();
    this.mounting = undefined;
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
  }

  private renderSlider(
    key: NumericParam,
    label: string,
    unit: string,
    digits: number,
  ) {
    const limit = PENDULUM_LIMITS[key];
    const value = this.params[key];
    return html`<label class="control" data-pendulum-control=${key}>
      <span class="control-head">
        <span>${label}</span>
        <output data-pendulum-value=${key}
          >${value.toFixed(digits)} ${unit}</output
        >
      </span>
      <input
        data-pendulum-param=${key}
        type="range"
        aria-label=${label}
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
      <span class="control-limits">
        <span>${limit.min} ${unit}</span>
        <span>${limit.max} ${unit}</span>
      </span>
    </label>`;
  }

  private render2D(res: PendulumResult) {
    const width = 1000;
    const height = 450;
    const pivotX = 505;
    const pivotY = 66;
    const pxPerMeter = 106;
    const worldLength = res.params.lengthM * 1.35 * pxPerMeter;
    const radius = worldLength + 27;
    const bobX = pivotX + worldLength * Math.sin(res.displacementRad);
    const bobY = pivotY + worldLength * Math.cos(res.displacementRad);
    const thetaDeg = res.displacementDeg;
    const amplitudeDeg = res.params.amplitudeDeg;
    const arc = angleArcPath(pivotX, pivotY, radius, -48, 48);
    const sweep = angleArcPath(pivotX, pivotY, radius - 12, 0, thetaDeg);
    const ticks = Array.from({ length: 19 }, (_, index) => {
      const deg = -45 + index * 5;
      const major = deg % 15 === 0;
      const a = (deg * Math.PI) / 180;
      const r1 = radius - (major ? 15 : 8);
      return svg`<line x1="${pivotX + r1 * Math.sin(a)}" y1="${pivotY + r1 * Math.cos(a)}" x2="${pivotX + radius * Math.sin(a)}" y2="${pivotY + radius * Math.cos(a)}" stroke="var(--_edu-muted)" stroke-opacity="${major ? 0.9 : 0.46}" stroke-width="${major ? 1.8 : 1.1}"/>`;
    });
    const guide = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return `M${pivotX + 35 * Math.sin(a)} ${pivotY + 35 * Math.cos(a)} L${pivotX + radius * Math.sin(a)} ${pivotY + radius * Math.cos(a)}`;
    };
    const sign = res.angularVelocityRadS >= 0 ? 1 : -1;
    const tangentX = sign * Math.cos(res.displacementRad);
    const tangentY = -sign * Math.sin(res.displacementRad);
    const arrowStartX = bobX + tangentX * 24;
    const arrowStartY = bobY + tangentY * 24;
    const arrowLength = clamp(res.speedMps * 28, 10, 105);
    const arrowEndX = arrowStartX + tangentX * arrowLength;
    const arrowEndY = arrowStartY + tangentY * arrowLength;
    const normalX = -tangentY;
    const normalY = tangentX;
    const arrowHead = `${arrowEndX + tangentX * 11},${arrowEndY + tangentY * 11} ${arrowEndX + normalX * 6},${arrowEndY + normalY * 6} ${arrowEndX - normalX * 6},${arrowEndY - normalY * 6}`;
    const bobRadius = 17;
    const beamLeft = pivotX - 360;
    const beamTop = pivotY - 30;
    return html`<svg
      class="fallback-svg"
      viewBox="0 0 ${width} ${height}"
      role="img"
      aria-label="单摆二维示意：摆长 ${res.params.lengthM.toFixed(2)} 米，当前摆角 ${thetaDeg.toFixed(1)} 度"
    >
      <defs>
        <radialGradient id="pendulum-halo" cx="50%" cy="42%" r="56%">
          <stop
            offset="0"
            stop-color="var(--_edu-accent-bright)"
            stop-opacity="0.16"
          />
          <stop offset="1" stop-color="var(--_edu-stage)" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="pendulum-bob" cx="34%" cy="27%" r="72%">
          <stop offset="0" stop-color="rgb(255 224 156)" />
          <stop offset="0.38" stop-color="rgb(218 155 67)" />
          <stop offset="1" stop-color="rgb(103 59 19)" />
        </radialGradient>
        <linearGradient id="pendulum-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="rgb(129 147 168)" />
          <stop offset="1" stop-color="rgb(42 57 76)" />
        </linearGradient>
      </defs>
      <rect width=${width} height=${height} fill="url(#pendulum-halo)" />
      <g opacity="0.82">
        <rect
          x=${beamLeft}
          y=${pivotY + 319}
          width="350"
          height="20"
          rx="7"
          fill="url(#pendulum-metal)"
        />
        <rect
          x=${beamLeft + 20}
          y=${beamTop}
          width="26"
          height="352"
          rx="7"
          fill="url(#pendulum-metal)"
        />
        <rect
          x=${beamLeft + 20}
          y=${beamTop}
          width="376"
          height="26"
          rx="7"
          fill="url(#pendulum-metal)"
        />
        <circle
          cx=${pivotX}
          cy=${pivotY}
          r="14"
          fill="rgb(218 155 67)"
          stroke="rgb(255 224 156)"
          stroke-width="2"
        />
      </g>
      <path
        d=${arc}
        fill="none"
        stroke="var(--_edu-muted)"
        stroke-opacity="0.56"
        stroke-width="2"
      />
      <g>${ticks}</g>
      <path
        d=${guide(amplitudeDeg)}
        fill="none"
        stroke="var(--_edu-warn, rgb(217 119 6))"
        stroke-opacity="0.78"
        stroke-width="1.5"
        stroke-dasharray="5 6"
      />
      <path
        d=${guide(-amplitudeDeg)}
        fill="none"
        stroke="var(--_edu-warn, rgb(217 119 6))"
        stroke-opacity="0.78"
        stroke-width="1.5"
        stroke-dasharray="5 6"
      />
      <path
        d=${guide(0)}
        fill="none"
        stroke="var(--_edu-muted)"
        stroke-opacity="0.32"
        stroke-width="1.2"
        stroke-dasharray="4 7"
      />
      <path
        d=${sweep}
        fill="none"
        stroke="var(--_edu-accent-bright)"
        stroke-width="5"
        stroke-linecap="round"
      />
      <line
        x1=${pivotX}
        y1=${pivotY}
        x2=${bobX}
        y2=${bobY}
        stroke="var(--_edu-stage-fg)"
        stroke-opacity="0.88"
        stroke-width="3"
      />
      <circle
        cx=${bobX}
        cy=${bobY}
        r=${bobRadius}
        fill="url(#pendulum-bob)"
        stroke="rgb(255 224 156)"
        stroke-opacity="0.52"
        stroke-width="2"
      />
      <path
        d="M${bobX - bobRadius * 0.92} ${bobY} H${bobX + bobRadius * 0.92}"
        stroke="var(--_edu-accent-bright)"
        stroke-width="3"
        stroke-opacity="0.9"
      />
      <circle
        cx=${bobX - 6}
        cy=${bobY - 7}
        r="4.5"
        fill="white"
        fill-opacity="0.32"
      />
      ${
        res.speedMps > 0.04
          ? svg`<g data-pendulum-velocity-arrow>
              <line x1=${arrowStartX} y1=${arrowStartY} x2=${arrowEndX} y2=${arrowEndY} stroke="var(--_edu-accent-bright)" stroke-width="4" stroke-linecap="round" />
              <polygon points=${arrowHead} fill="var(--_edu-accent-bright)" />
            </g>`
          : ""
      }
      <g
        font-family="var(--_edu-font)"
        font-size="15"
        fill="var(--_edu-stage-fg)"
      >
        <text x="38" y="46" font-size="19" font-weight="700">单摆运动轨迹</text>
        <text x="38" y="74" fill="var(--_edu-muted)">
          L = ${res.params.lengthM.toFixed(2)} m　m =
          ${res.params.massKg.toFixed(1)} kg　g =
          ${res.params.gravityMps2.toFixed(1)} m/s²
        </text>
        <text
          x="38"
          y="${height - 62}"
          fill="var(--_edu-accent-text)"
          font-weight="700"
        >
          θ = ${thetaDeg.toFixed(1)}°　v = ${res.speedMps.toFixed(2)} m/s
        </text>
        <text x="38" y="${height - 36}" fill="var(--_edu-muted)">
          精确周期 ${res.periodS.toFixed(3)} s　小角度近似
          ${res.smallAnglePeriodS.toFixed(3)} s
        </text>
      </g>
    </svg>`;
  }

  render() {
    const res = (this.lastRes = evaluatePendulum(this.params));
    const using3d = this.using3d;
    const demo = this.mode === "demo";
    const caption = demoCaption(res);
    const kineticRatio =
      res.totalEnergyJ > 0
        ? clamp((res.kineticEnergyJ / res.totalEnergyJ) * 100, 0, 100)
        : 0;
    const potentialRatio = 100 - kineticRatio;
    const activePreset = PENDULUM_PRESETS.find(
      (preset) =>
        Math.abs(preset.params.lengthM - res.params.lengthM) < 1e-6 &&
        Math.abs(preset.params.massKg - res.params.massKg) < 1e-6 &&
        Math.abs(preset.params.amplitudeDeg - res.params.amplitudeDeg) < 1e-6 &&
        Math.abs(preset.params.gravityMps2 - res.params.gravityMps2) < 1e-6,
    );
    const accuracyCopy =
      res.params.amplitudeDeg <= 10
        ? `小角度近似成立：T₀=${res.smallAnglePeriodS.toFixed(3)} s，与非线性周期只差 ${deltaText(res.periodIncreasePercent)}。`
        : res.params.amplitudeDeg <= 20
          ? `振幅增大后开始偏离简谐运动：精确周期比小角度近似长 ${deltaText(res.periodIncreasePercent)}。`
          : `大振幅下等时性只是近似：精确周期比小角度近似长 ${deltaText(res.periodIncreasePercent)}，不能直接用 T₀=2π√(L/g)。`;

    return html`<div class="panel" data-pendulum-panel>
      <div class="topbar">
        <div class="title-group">
          <h2>单摆周期实验台</h2>
          <div class="subtitle">
            观察非线性摆动、动能与势能互换，检验质量、摆长、重力与振幅对周期的影响。
          </div>
        </div>
        <div class="group">
          <div class="seg" role="group" aria-label="运行模式">
            <button
              data-pendulum-mode="interactive"
              aria-pressed=${!demo}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button
              data-pendulum-mode="demo"
              aria-pressed=${demo}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
          <button data-pendulum-reset @click=${() => this.reset()}>重置</button>
        </div>
      </div>

      <div class="controls" role="group" aria-label="单摆参数">
        ${this.renderSlider("lengthM", "摆长 L", "m", 2)}
        ${this.renderSlider("massKg", "摆球质量 m", "kg", 1)}
        ${this.renderSlider("amplitudeDeg", "初始振幅 θ₀", "°", 0)}
        ${this.renderSlider("gravityMps2", "重力加速度 g", "m/s²", 1)}
      </div>

      ${
        demo
          ? html`<div class="demo-bar" data-pendulum-demo>
              <div class="demo-copy">
                <strong>${caption.title}</strong>
                <span>${caption.detail}</span>
              </div>
              <div class="group">
                <button
                  data-pendulum-step="prev"
                  ?disabled=${this.frame <= 0}
                  @click=${() => this.seek(this.frame - 1)}
                >
                  上一步
                </button>
                <button
                  class="primary"
                  data-pendulum-play
                  @click=${() => (this.playing ? this.pause() : this.play())}
                >
                  ${this.playing ? "暂停" : "播放"}
                </button>
                <button
                  data-pendulum-step="next"
                  ?disabled=${this.frame >= LAST_FRAME}
                  @click=${() => this.seek(this.frame + 1)}
                >
                  下一步
                </button>
                <span class="step-counter" data-pendulum-step-label>
                  ${this.frame + 1} / ${LAST_FRAME + 1}
                </span>
              </div>
            </div>`
          : ""
      }

      <div class="toolbar">
        <div class="toolbar-left group" role="group" aria-label="单摆预设">
          ${PENDULUM_PRESETS.map(
            (preset) =>
              html`<button
                class="preset"
                data-pendulum-preset=${preset.id}
                title=${preset.hint}
                aria-pressed=${activePreset?.id === preset.id}
                @click=${() => this.applyPreset(preset.params)}
              >
                ${preset.label}
              </button>`,
          )}
        </div>
        <div class="toolbar-right">
          ${
            this.webglFailed
              ? html`<span class="step-counter" data-pendulum-fallback>
                  WebGL 不可用 · 2D 回退
                </span>`
              : ""
          }
          <div class="seg" role="group" aria-label="视图模式">
            <button
              data-pendulum-view="3d"
              aria-pressed=${using3d}
              @click=${() => this.setView3D(true)}
            >
              3D
            </button>
            <button
              data-pendulum-view="2d"
              aria-pressed=${!using3d}
              @click=${() => this.setView3D(false)}
            >
              2D
            </button>
          </div>
        </div>
      </div>

      <div class="legend" aria-label="单摆图例">
        <span class="legend-item"
          ><i class="legend-swatch amplitude"></i>振幅边界 θ₀</span
        >
        <span class="legend-item"
          ><i class="legend-swatch vector"></i>当前角位移 / 速度 v</span
        >
        <span class="legend-item"
          ><i class="legend-swatch muted"></i>平衡位置与量角刻度</span
        >
      </div>

      ${
        using3d
          ? html`<div class="stage-3d" data-pendulum-stage="3d">
              <div data-edu-3d style="width:100%;height:100%"></div>
            </div>`
          : ""
      }
      ${
        !using3d
          ? html`<div class="stage stage-2d" data-pendulum-stage="2d">
              ${this.render2D(res)}
            </div>`
          : ""
      }

      <div class="timeline">
        <span class="timeline-label">时间 t · ${res.phaseLabel}</span>
        <input
          data-pendulum-time
          type="range"
          aria-label="当前时间"
          min=${PENDULUM_LIMITS.timeS.min}
          max=${PENDULUM_LIMITS.timeS.max}
          step=${demo ? DEMO_STEP_S : PENDULUM_LIMITS.timeS.step}
          .value=${String(res.params.timeS)}
          @input=${(event: Event) =>
            this.updateTime(Number((event.target as HTMLInputElement).value))}
        />
        <output data-pendulum-time-value
          >${res.params.timeS.toFixed(2)} s</output
        >
      </div>

      <div class="metrics">
        <div class="metric accent">
          <small>非线性周期 T</small>
          <output data-pendulum-metric="period"
            >${res.periodS.toFixed(3)} s</output
          >
        </div>
        <div class="metric">
          <small>小角度周期 T₀</small>
          <output data-pendulum-metric="small-period"
            >${res.smallAnglePeriodS.toFixed(3)} s</output
          >
        </div>
        <div class="metric">
          <small>周期偏差</small>
          <output data-pendulum-metric="period-delta"
            >${deltaText(res.periodIncreasePercent)}</output
          >
        </div>
        <div class="metric">
          <small>当前摆角 θ</small>
          <output data-pendulum-metric="angle"
            >${res.displacementDeg.toFixed(1)}°</output
          >
        </div>
        <div class="metric">
          <small>摆球速率 v</small>
          <output data-pendulum-metric="speed"
            >${res.speedMps.toFixed(2)} m/s</output
          >
        </div>
        <div class="metric">
          <small>机械能 E</small>
          <output data-pendulum-metric="energy"
            >${res.totalEnergyJ.toFixed(3)} J</output
          >
        </div>
      </div>

      <div class="energy" role="group" aria-label="机械能组成">
        <div class="energy-head">
          <strong>动能与重力势能的转换</strong>
          <span>无阻尼理想模型 · 总机械能保持不变</span>
        </div>
        <div class="energy-track">
          <span
            class="energy-kinetic"
            style="width:${kineticRatio.toFixed(2)}%"
          ></span>
          <span
            class="energy-potential"
            style="width:${potentialRatio.toFixed(2)}%"
          ></span>
        </div>
        <div class="energy-key">
          <span
            >动能 Eₖ
            <b data-pendulum-metric="kinetic"
              >${res.kineticEnergyJ.toFixed(3)} J</b
            >
            · ${kineticRatio.toFixed(0)}%</span
          >
          <span
            >重力势能 Eₚ
            <b data-pendulum-metric="potential"
              >${res.potentialEnergyJ.toFixed(3)} J</b
            >
            · ${potentialRatio.toFixed(0)}%</span
          >
        </div>
      </div>

      <div class="status" role="status" aria-live="polite">
        <span><strong>结论</strong>　${accuracyCopy}</span>
        <span class="step-counter"
          >${res.params.massKg.toFixed(1)} kg 摆球 · 周期与质量无关</span
        >
      </div>
      <p class="note">
        <strong>模型边界：</strong
        >摆球视为质点、摆线不可伸长且忽略空气阻力，从最大摆角处静止释放。
        精确运动满足 θ″ = −(g/L)sinθ，周期为
        4√(L/g)·K(sin(θ₀/2))；小角度时才贴近 T₀ = 2π√(L/g)。
        控制质量只改变总机械能，不改变周期。3D 场景中悬架与摆长按显示比例放大。
      </p>
    </div>`;
  }
}

export function registerPhysicsPendulum() {
  registerPhysicsElement("edu-phy-pendulum", PhysicsPendulumPanel);
}
