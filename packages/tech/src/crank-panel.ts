import { LitElement, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";

import { techTokensStyles, registerTechElement } from "./tokens.ts";
import { validateTechInput, type TechComponentInput } from "./contracts.ts";
import { crankPanelStyles } from "./crank-styles.ts";
import {
  CRANK_DEFAULT_PARAMS,
  CRANK_DEMO_STEP_DEG,
  CRANK_LAST_FRAME,
  CRANK_LIMITS,
  CRANK_PRESETS,
  crankParamsAtFrame,
  evaluateCrank,
  normalizeCrankAngleDeg,
  type CrankParams,
  type CrankResult,
} from "./crank.ts";
import type { Crank3DStage } from "./crank-3d.ts";

function themeFromHost(el: HTMLElement) {
  const theme = el.getAttribute("theme");
  return theme === "light" || theme === "projector" ? theme : "dark";
}

export interface TechCrankState {
  mode: "interactive" | "demo";
  frame: number;
  params: CrankParams;
}

export type TechCrankInput = TechComponentInput<"edu-tech-crank">;
type ParamKey = keyof CrankParams;

const DEMO_STEP_MS = 80;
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

function cloneState(state: TechCrankState): TechCrankState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: { ...state.params },
  };
}

function paramsAtFrame(base: CrankParams, frame: number): CrankParams {
  return crankParamsAtFrame(base, frame);
}

function offsetText(res: CrankResult) {
  if (res.offsetDirection === "at-midpoint") return "正好在中点";
  const side = res.offsetDirection === "left" ? "偏左" : "偏右";
  return `${side} ${Math.abs(res.sliderOffsetFromMidpointCm).toFixed(2)} cm`;
}

function demoCaption(res: CrankResult) {
  const angle = normalizeCrankAngleDeg(res.params.crankAngleDeg);
  if (Math.abs(Math.sin(res.crankAngleRad)) <= 1e-9) {
    return res.crankPinXM > 0
      ? {
          title: "外止点 0°",
          detail: "滑块距曲柄轴最远，瞬时速度为零；继续转动后向左返回。",
        }
      : {
          title: "内止点 180°",
          detail: "滑块距曲柄轴最近，瞬时速度为零；再转下去开始向右伸出。",
        };
  }
  if (res.isRightAngle) {
    return {
      title: `反例检验 ${angle.toFixed(0)}°`,
      detail: `曲柄竖直时滑块在行程中点左侧 ${Math.abs(res.sliderOffsetFromMidpointCm).toFixed(2)} cm，占行程 ${res.sliderOffsetPercentStroke.toFixed(1)}%。`,
    };
  }
  return res.sliderVelocityMps < 0
    ? {
        title: "滑块向左运动",
        detail: "曲柄销带动连杆，把旋转运动转换为滑块的往复直线运动。",
      }
    : {
        title: "滑块向右运动",
        detail: "越过内止点后，连杆推动滑块向右侧外止点返回。",
      };
}

function angleArcPath(
  centerX: number,
  centerY: number,
  radius: number,
  fromDeg: number,
  toDeg: number,
) {
  const sweep = toDeg - fromDeg;
  if (Math.abs(sweep) < 0.05) return "";
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / 4));
  const points: string[] = [];
  for (let index = 0; index <= steps; index++) {
    const rad = ((fromDeg + (sweep * index) / steps) * Math.PI) / 180;
    points.push(
      `${(centerX + radius * Math.cos(rad)).toFixed(2)} ${(centerY - radius * Math.sin(rad)).toFixed(2)}`,
    );
  }
  return `M${points.join(" L")}`;
}

export class TechCrankPanel extends withErrorCard(LitElement) {
  static styles = [techTokensStyles, crankPanelStyles];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    view3d: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: CrankParams;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: TechCrankInput | null = null;
  private baseline: TechCrankState = {
    mode: "interactive",
    frame: 0,
    params: { ...CRANK_DEFAULT_PARAMS },
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage3d?: Crank3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: CrankResult;

  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
    interval: DEMO_STEP_MS,
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.params = { ...CRANK_DEFAULT_PARAMS };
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
          id: this.source?.id ?? this.id ?? "edu-tech-crank",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): TechCrankState {
    return cloneState({
      mode: this.mode,
      frame: this.frame,
      params: this.params,
    });
  }

  private applyState(next: TechCrankState) {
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
        error instanceof Error ? error.message : "曲柄滑块参数无法计算",
        {
          received,
          hint: "按 manifest.json 中 edu-tech-crank 的范围修正参数",
        },
      ),
    );
  }

  set input(value: TechCrankInput) {
    const err = validateTechInput(value, this.localName);
    if (err) {
      this.pause();
      this.emit("error", "validate", err);
      return;
    }

    let params = value.state?.params ?? value.data;
    try {
      evaluateCrank(params);
    } catch (error) {
      this.pause();
      this.emitEvaluationError("range", error, params);
      return;
    }

    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame =
      value.state?.frame ??
      (nextMode === "demo"
        ? clamp(
            Math.round(params.crankAngleDeg / CRANK_DEMO_STEP_DEG),
            0,
            CRANK_LAST_FRAME,
          )
        : 0);

    if (nextMode === "demo" && !value.state) {
      params = paramsAtFrame(params, nextFrame);
    }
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
    if (continuingControlledPlay && nextFrame < CRANK_LAST_FRAME) {
      this.playback.play();
    }
  }

  private commit(action: string, next: TechCrankState) {
    if (
      !Number.isInteger(next.frame) ||
      next.frame < 0 ||
      next.frame > CRANK_LAST_FRAME
    ) {
      this.emit(
        "error",
        "range",
        rangeError("frame", `须为 0–${CRANK_LAST_FRAME} 的整数`, {
          expected: { min: 0, max: CRANK_LAST_FRAME },
          received: next.frame,
        }),
      );
      return;
    }
    try {
      evaluateCrank(next.params);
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
    if (this.mode !== "demo" || this.frame >= CRANK_LAST_FRAME) return false;
    if (this.controlled && this.waitingForHost) return true;
    const frame = this.frame + 1;
    const next: TechCrankState = {
      mode: "demo",
      frame,
      params: paramsAtFrame(this.params, frame),
    };
    if (this.controlled) {
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", cloneState(next));
      return frame < CRANK_LAST_FRAME;
    }
    this.commit("seek", next);
    return frame < CRANK_LAST_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode) {
      return;
    }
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
    const nextFrame = clamp(Math.round(frame), 0, CRANK_LAST_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: paramsAtFrame(this.params, nextFrame),
    });
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= CRANK_LAST_FRAME) {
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
    if (this.frame >= CRANK_LAST_FRAME) this.seek(0);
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

  restore(state: TechCrankState) {
    this.pause();
    const err = validateTechInput(
      {
        version: 1,
        id: "restore",
        kind: this.localName,
        config: {},
        data: CRANK_DEFAULT_PARAMS,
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

  private updateParam(key: ParamKey, raw: number) {
    if (!Number.isFinite(raw)) return;
    const value = snap(raw, CRANK_LIMITS[key]);
    this.pause();
    this.commit(key, {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  private updateAngle(raw: number) {
    if (!Number.isFinite(raw)) return;
    if (this.mode === "demo") {
      const frame = clamp(
        Math.round(raw / CRANK_DEMO_STEP_DEG),
        0,
        CRANK_LAST_FRAME,
      );
      if (frame !== this.frame) this.seek(frame);
      return;
    }
    this.pause();
    const value = snap(raw, CRANK_LIMITS.crankAngleDeg);
    this.commit("crankAngleDeg", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, crankAngleDeg: value },
    });
  }

  private applyPreset(params: CrankParams) {
    this.pause();
    if (this.mode === "demo") {
      this.commit("preset", {
        mode: "demo",
        frame: Math.round(params.crankAngleDeg / CRANK_DEMO_STEP_DEG),
        params: { ...params },
      });
      return;
    }
    this.commit("preset", {
      mode: "interactive",
      frame: 0,
      params: { ...params },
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
        const { Crank3DStage } = await import("./crank-3d.ts");
        if (this.mounting !== host || !this.isConnected || !this.using3d) {
          return;
        }
        this.stage3d = new Crank3DStage(host, themeFromHost(this), (angleDeg) =>
          this.updateAngle(angleDeg),
        );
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
      if (raw) {
        try {
          this.input = JSON.parse(raw);
        } catch {
          this.emit("error", "parse", {
            code: "JSON",
            path: "input",
            message: "无法解析曲柄滑块输入",
          });
        }
      }
    }
    if (this.renderRoot?.querySelector?.("[data-crank-panel]")) {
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
    key: ParamKey,
    label: string,
    unit: string,
    digits: number,
    factor = 1,
  ) {
    const limit = CRANK_LIMITS[key];
    const value = this.params[key];
    return html`<label class="control" data-crank-control=${key}>
      <span class="control-head">
        <span>${label}</span>
        <output data-crank-value=${key}
          >${(value * factor).toFixed(digits)} ${unit}</output
        >
      </span>
      <input
        data-crank-param=${key}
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
        <span
          >${(limit.min * factor).toFixed(factor === 1 ? 0 : digits)}
          ${unit}</span
        >
        <span
          >${(limit.max * factor).toFixed(factor === 1 ? 0 : digits)}
          ${unit}</span
        >
      </span>
    </label>`;
  }

  private render2D(res: CrankResult) {
    const width = 1000;
    const height = 470;
    const originX = 245;
    const centerY = 225;
    const spanPx = 465;
    const pxPerM = spanPx / (res.params.rodLengthM + res.params.crankRadiusM);
    const radiusPx = res.params.crankRadiusM * pxPerM;
    const rodPx = res.params.rodLengthM * pxPerM;
    const pinAX = originX + radiusPx * Math.cos(res.crankAngleRad);
    const pinAY = centerY - radiusPx * Math.sin(res.crankAngleRad);
    const sliderX = originX + res.sliderXM * pxPerM;
    const innerX = originX + res.params.rodLengthM * pxPerM - radiusPx;
    const middleX = originX + rodPx;
    const outerX = originX + spanPx;
    const rightAngleX = originX + res.rightAngleSliderXM * pxPerM;
    const railTop = centerY - 56;
    const railBottom = centerY + 56;
    const baseY = 406;
    const rulerY = 444;
    const arcPath = angleArcPath(
      originX,
      centerY,
      clamp(radiusPx * 0.55, 34, 78),
      0,
      res.params.crankAngleDeg,
    );
    const currentMarkerX = sliderX;
    const velocityPositive = res.sliderVelocityMps >= 0;
    const velocitySign = velocityPositive ? 1 : -1;
    const arrowStartX = sliderX + velocitySign * 39;
    const arrowY = centerY - 49;
    const arrowLength = clamp(Math.abs(res.sliderVelocityMps) * 130, 18, 150);
    const arrowEndX = arrowStartX + velocitySign * arrowLength;
    const headBaseX = arrowEndX - velocitySign * 11;
    const arrowHead = `${arrowEndX},${arrowY} ${headBaseX},${arrowY - 6} ${headBaseX},${arrowY + 6}`;
    const sliderWidth = 68;
    const sliderHeight = 54;
    const rulerTicks = Array.from(
      {
        length:
          Math.round((res.params.rodLengthM + res.params.crankRadiusM) / 0.05) +
          1,
      },
      (_, index) => {
        const x = originX + index * 0.05 * pxPerM;
        const major = index % 2 === 0;
        return svg`<line x1=${x} y1=${rulerY - (major ? 8 : 4)} x2=${x} y2=${rulerY} stroke="var(--_edu-muted)" stroke-opacity=${major ? 0.8 : 0.42} stroke-width=${major ? 1.7 : 1.1}/>`;
      },
    );

    return html`<svg
      class="fallback-svg"
      viewBox="0 0 ${width} ${height}"
      role="img"
      aria-label="曲柄滑块二维示意：曲柄半径 ${(res.params.crankRadiusM * 100).toFixed(1)} 厘米，连杆 ${(res.params.rodLengthM * 100).toFixed(1)} 厘米，当前转角 ${res.params.crankAngleDeg.toFixed(0)} 度，滑块位置 ${(res.sliderXM * 100).toFixed(1)} 厘米"
    >
      <defs>
        <radialGradient id="crank-halo" cx="52%" cy="42%" r="62%">
          <stop
            offset="0"
            stop-color="var(--_edu-accent-bright)"
            stop-opacity="0.14"
          />
          <stop offset="1" stop-color="var(--_edu-stage)" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="crank-steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="rgb(207 220 235)" />
          <stop offset="0.55" stop-color="rgb(126 145 168)" />
          <stop offset="1" stop-color="rgb(55 70 91)" />
        </linearGradient>
        <linearGradient id="crank-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="rgb(255 224 156)" />
          <stop offset="0.48" stop-color="rgb(218 155 67)" />
          <stop offset="1" stop-color="rgb(120 73 22)" />
        </linearGradient>
        <linearGradient id="crank-slider" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="rgb(102 148 214)" />
          <stop offset="1" stop-color="rgb(34 62 112)" />
        </linearGradient>
      </defs>
      <rect width=${width} height=${height} fill="var(--_edu-stage)" />
      <rect width=${width} height=${height} fill="url(#crank-halo)" />

      <g>
        <rect
          x="165"
          y=${baseY}
          width="610"
          height="23"
          rx="8"
          fill="url(#crank-steel)"
          opacity="0.9"
        />
        <rect
          x="188"
          y=${baseY - 9}
          width="564"
          height="8"
          rx="4"
          fill="var(--_edu-muted)"
          opacity="0.28"
        />
        <rect
          x=${originX - 22}
          y=${centerY - 6}
          width="44"
          height=${baseY - centerY + 8}
          rx="11"
          fill="url(#crank-steel)"
          opacity="0.82"
        />
        <rect
          x=${originX - 70}
          y=${baseY - 23}
          width="108"
          height="15"
          rx="5"
          fill="var(--_edu-muted)"
          opacity="0.46"
        />
        <rect
          x="318"
          y=${railTop - 10}
          width="438"
          height="12"
          rx="5"
          fill="url(#crank-steel)"
          opacity="0.74"
        />
        <rect
          x="318"
          y=${railBottom - 2}
          width="438"
          height="12"
          rx="5"
          fill="url(#crank-steel)"
          opacity="0.74"
        />
        <rect
          x="312"
          y=${railTop - 26}
          width="18"
          height="100"
          rx="5"
          fill="var(--_edu-muted)"
          opacity="0.36"
        />
        <rect
          x="748"
          y=${railTop - 26}
          width="18"
          height="100"
          rx="5"
          fill="var(--_edu-muted)"
          opacity="0.36"
        />
      </g>

      <circle
        cx=${originX}
        cy=${centerY}
        r=${radiusPx}
        fill="none"
        stroke="var(--_edu-muted)"
        stroke-opacity="0.34"
        stroke-width="1.6"
        stroke-dasharray="5 7"
      />
      <circle
        cx=${originX}
        cy=${centerY}
        r=${Math.max(34, radiusPx * 0.56)}
        fill="none"
        stroke="var(--_edu-muted)"
        stroke-opacity="0.2"
        stroke-width="1.2"
        stroke-dasharray="3 6"
      />
      <path
        d=${angleArcPath(originX, centerY, clamp(radiusPx + 26, 50, 102), 0, res.params.crankAngleDeg)}
        fill="none"
        stroke="var(--_edu-warn, rgb(217 119 6))"
        stroke-width="3.2"
        stroke-linecap="round"
        opacity="0.74"
      />
      ${arcPath ? svg`<path d=${arcPath} fill="none" stroke="var(--_edu-accent-bright)" stroke-width="4" stroke-linecap="round" />` : ""}

      <line
        x1=${innerX}
        y1="64"
        x2=${innerX}
        y2=${baseY - 8}
        stroke="var(--_edu-muted)"
        stroke-opacity="0.34"
        stroke-width="1.6"
        stroke-dasharray="6 7"
      />
      <line
        x1=${middleX}
        y1="64"
        x2=${middleX}
        y2=${baseY - 8}
        stroke="var(--_edu-warn, rgb(217 119 6))"
        stroke-opacity="0.56"
        stroke-width="1.8"
        stroke-dasharray="5 7"
      />
      <line
        x1=${outerX}
        y1="64"
        x2=${outerX}
        y2=${baseY - 8}
        stroke="var(--_edu-muted)"
        stroke-opacity="0.34"
        stroke-width="1.6"
        stroke-dasharray="6 7"
      />

      <line
        x1=${originX}
        y1=${centerY}
        x2=${pinAX}
        y2=${pinAY}
        stroke="url(#crank-brass)"
        stroke-width="14"
        stroke-linecap="round"
      />
      <line
        x1=${pinAX}
        y1=${pinAY}
        x2=${sliderX}
        y2=${centerY}
        stroke="url(#crank-steel)"
        stroke-width="11"
        stroke-linecap="round"
      />
      <line
        x1=${pinAX}
        y1=${pinAY}
        x2=${sliderX}
        y2=${centerY}
        stroke="var(--_edu-stage-fg)"
        stroke-opacity="0.32"
        stroke-width="2.5"
        stroke-linecap="round"
      />

      <rect
        x=${sliderX - sliderWidth / 2}
        y=${centerY - sliderHeight / 2}
        width=${sliderWidth}
        height=${sliderHeight}
        rx="11"
        fill="url(#crank-slider)"
        stroke="rgb(154 194 255)"
        stroke-opacity="0.45"
        stroke-width="2"
      />
      <rect
        x=${sliderX - sliderWidth / 2 + 8}
        y=${centerY - sliderHeight / 2 - 7}
        width=${sliderWidth - 16}
        height="8"
        rx="4"
        fill="url(#crank-brass)"
        opacity="0.82"
      />
      <rect
        x=${sliderX - sliderWidth / 2 + 8}
        y=${centerY + sliderHeight / 2 - 1}
        width=${sliderWidth - 16}
        height="8"
        rx="4"
        fill="url(#crank-brass)"
        opacity="0.82"
      />
      <rect
        x=${sliderX - 22}
        y=${centerY - 11}
        width="44"
        height="22"
        rx="6"
        fill="rgb(14 23 38)"
        fill-opacity="0.62"
      />
      <rect
        x=${sliderX - 17}
        y=${centerY + 18}
        width="34"
        height="4"
        rx="2"
        fill="var(--_edu-accent-bright)"
      />

      <circle
        cx=${originX}
        cy=${centerY}
        r="16"
        fill="url(#crank-brass)"
        stroke="rgb(255 224 156)"
        stroke-opacity="0.56"
        stroke-width="2"
      />
      <circle cx=${originX} cy=${centerY} r="6" fill="rgb(30 41 59)" />
      <circle
        cx=${pinAX}
        cy=${pinAY}
        r="10"
        fill="url(#crank-steel)"
        stroke="rgb(255 224 156)"
        stroke-width="2.5"
      />
      <circle
        cx=${sliderX}
        cy=${centerY}
        r="10"
        fill="url(#crank-steel)"
        stroke="rgb(255 224 156)"
        stroke-width="2.5"
      />

      ${
        Math.abs(res.sliderVelocityMps) > 0.025
          ? svg`<g data-crank-velocity-arrow>
              <line x1=${arrowStartX} y1=${arrowY} x2=${arrowEndX} y2=${arrowY} stroke="var(--_edu-accent-bright)" stroke-width="4" stroke-linecap="round" />
              <polygon points=${arrowHead} fill="var(--_edu-accent-bright)" />
            </g>`
          : ""
      }

      <g aria-hidden="true">
        <line
          x1=${innerX}
          y1=${rulerY}
          x2=${outerX}
          y2=${rulerY}
          stroke="var(--_edu-muted)"
          stroke-opacity="0.5"
          stroke-width="2"
        />
        ${rulerTicks}
        <line
          x1=${rightAngleX}
          y1=${rulerY - 20}
          x2=${rightAngleX}
          y2=${rulerY + 10}
          stroke="var(--_edu-warn, rgb(217 119 6))"
          stroke-width="2.4"
          stroke-dasharray="4 4"
        />
        <rect
          x=${rightAngleX - 5}
          y=${rulerY - 9}
          width="10"
          height="10"
          rx="2"
          fill="none"
          stroke="var(--_edu-warn, rgb(217 119 6))"
          stroke-width="2"
          transform="rotate(45 ${rightAngleX} ${rulerY - 4})"
        />
        <rect
          x=${currentMarkerX - 2.5}
          y=${rulerY - 25}
          width="5"
          height="31"
          rx="2.5"
          fill="var(--_edu-accent-bright)"
        />
        <circle
          cx=${currentMarkerX}
          cy=${rulerY - 25}
          r="5"
          fill="var(--_edu-accent-bright)"
        />
        <line
          x1=${middleX}
          y1=${rulerY - 16}
          x2=${middleX}
          y2=${rulerY + 10}
          stroke="var(--_edu-warn, rgb(217 119 6))"
          stroke-opacity="0.86"
          stroke-width="2"
        />
        <text
          x=${innerX}
          y=${rulerY + 25}
          text-anchor="middle"
          fill="var(--_edu-muted)"
          font-size="11"
        >
          内止点
        </text>
        <text
          x=${middleX}
          y=${rulerY + 25}
          text-anchor="middle"
          fill="var(--_edu-warn, rgb(217 119 6))"
          font-size="11"
        >
          中点
        </text>
        <text
          x=${outerX}
          y=${rulerY + 25}
          text-anchor="middle"
          fill="var(--_edu-muted)"
          font-size="11"
        >
          外止点
        </text>
      </g>

      <g font-family="var(--_edu-font)" fill="var(--_edu-stage-fg)">
        <text x="34" y="42" font-size="20" font-weight="700">
          曲柄滑块 · 同一转角下的位置
        </text>
        <text x="34" y="67" font-size="13" fill="var(--_edu-muted)">
          r = ${(res.params.crankRadiusM * 100).toFixed(1)} cm　L =
          ${(res.params.rodLengthM * 100).toFixed(1)} cm　n =
          ${res.params.speedRpm.toFixed(0)} r/min
        </text>
        <text x="775" y="42" font-size="15" font-weight="700">
          当前位置与反例对照
        </text>
        <g transform="translate(762 58)">
          <rect
            width="212"
            height="292"
            rx="14"
            fill="var(--_edu-control-bg)"
            stroke="var(--_edu-border)"
          />
          <text x="16" y="30" font-size="12" fill="var(--_edu-muted)">
            曲柄转角 θ
          </text>
          <text
            x="16"
            y="54"
            font-size="22"
            font-weight="700"
            fill="var(--_edu-warn, rgb(217 119 6))"
          >
            ${res.params.crankAngleDeg.toFixed(0)}°
          </text>
          <line x1="16" y1="68" x2="196" y2="68" stroke="var(--_edu-border)" />
          <text x="16" y="92" font-size="12" fill="var(--_edu-muted)">
            滑块到曲柄轴 x
          </text>
          <text x="16" y="114" font-size="20" font-weight="700">
            ${(res.sliderXM * 100).toFixed(2)} cm
          </text>
          <text x="16" y="140" font-size="12" fill="var(--_edu-muted)">
            相对行程中点
          </text>
          <text
            x="16"
            y="162"
            font-size="17"
            font-weight="700"
            fill="var(--_edu-accent-text)"
          >
            ${offsetText(res)}
          </text>
          <text x="16" y="188" font-size="12" fill="var(--_edu-muted)">
            滑块速度 v
          </text>
          <text x="16" y="208" font-size="15" font-weight="600">
            ${res.sliderVelocityMps.toFixed(3)} m/s
          </text>
          <line
            x1="16"
            y1="222"
            x2="196"
            y2="222"
            stroke="var(--_edu-border)"
          />
          <text x="16" y="244" font-size="12" fill="var(--_edu-muted)">
            90° 位置偏差
          </text>
          <text
            x="16"
            y="266"
            font-size="16"
            font-weight="700"
            fill="var(--_edu-warn, rgb(217 119 6))"
          >
            左 ${Math.abs(res.rightAngleDeviationCm).toFixed(2)} cm
          </text>
          <text x="16" y="283" font-size="11" fill="var(--_edu-muted)">
            占行程 ${res.rightAngleDeviationPercentStroke.toFixed(1)}%
          </text>
        </g>
        <text x="34" y="${height - 18}" font-size="13" fill="var(--_edu-muted)">
          v = ${res.sliderVelocityMps.toFixed(3)} m/s　a =
          ${res.sliderAccelerationMps2.toFixed(2)} m/s²　连杆摆角 φ =
          ${res.rodAngleDeg.toFixed(1)}°
        </text>
      </g>
    </svg>`;
  }

  render() {
    const res = (this.lastRes = evaluateCrank(this.params));
    const using3d = this.using3d;
    const demo = this.mode === "demo";
    const caption = demoCaption(res);
    const activePreset = CRANK_PRESETS.find(
      (preset) =>
        Math.abs(preset.params.crankRadiusM - res.params.crankRadiusM) < 1e-6 &&
        Math.abs(preset.params.rodLengthM - res.params.rodLengthM) < 1e-6 &&
        Math.abs(preset.params.crankAngleDeg - res.params.crankAngleDeg) <
          1e-6 &&
        Math.abs(preset.params.speedRpm - res.params.speedRpm) < 1e-6,
    );
    const currentPercent = clamp(
      ((res.sliderXM - (res.params.rodLengthM - res.params.crankRadiusM)) /
        res.strokeM) *
        100,
      0,
      100,
    );
    const rightAnglePercent = clamp(
      ((res.rightAngleSliderXM -
        (res.params.rodLengthM - res.params.crankRadiusM)) /
        res.strokeM) *
        100,
      0,
      100,
    );
    const insightTone = res.isRightAngle
      ? "counterexample"
      : res.isAtMidpoint
        ? "midpoint"
        : "offset";
    const insightTitle = res.isRightAngle
      ? "反例成立"
      : res.isAtMidpoint
        ? "此刻经过中点"
        : "位置对照";

    return html`<div class="panel" data-crank-panel>
      <div class="topbar">
        <div class="title-group">
          <h2>曲柄滑块机构实验台</h2>
          <div class="subtitle">
            转动曲柄，检验滑块位置、速度与 90°
            反例，观察旋转运动如何变成往复直线运动。
          </div>
        </div>
        <div class="group">
          <div class="seg" role="group" aria-label="运行模式">
            <button
              data-crank-mode="interactive"
              aria-pressed=${!demo}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button
              data-crank-mode="demo"
              aria-pressed=${demo}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
          <button data-crank-reset @click=${() => this.reset()}>重置</button>
        </div>
      </div>

      ${
        demo
          ? html`<div class="demo-bar" data-crank-demo>
              <div class="demo-copy">
                <strong>${caption.title}</strong>
                <span>${caption.detail}</span>
              </div>
              <div class="group">
                <button
                  data-crank-step="prev"
                  ?disabled=${this.frame <= 0}
                  @click=${() => this.seek(this.frame - 1)}
                >
                  上一步
                </button>
                <button
                  class="primary"
                  data-crank-play
                  @click=${() => (this.playing ? this.pause() : this.play())}
                >
                  ${this.playing ? "暂停" : "播放"}
                </button>
                <button
                  data-crank-step="next"
                  ?disabled=${this.frame >= CRANK_LAST_FRAME}
                  @click=${() => this.seek(this.frame + 1)}
                >
                  下一步
                </button>
                <span class="step-counter" data-crank-step-label>
                  ${this.frame + 1} / ${CRANK_LAST_FRAME + 1}
                </span>
              </div>
            </div>`
          : ""
      }

      <div class="toolbar">
        <div class="toolbar-left group" role="group" aria-label="曲柄滑块预设">
          ${CRANK_PRESETS.map(
            (preset) =>
              html`<button
                class="preset"
                data-crank-preset=${preset.id}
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
              ? html`<span class="step-counter" data-crank-fallback>
                  WebGL 不可用 · 2D 回退
                </span>`
              : ""
          }
          <div class="seg" role="group" aria-label="视图模式">
            <button
              data-crank-view="3d"
              aria-pressed=${using3d}
              @click=${() => this.setView3D(true)}
            >
              3D
            </button>
            <button
              data-crank-view="2d"
              aria-pressed=${!using3d}
              @click=${() => this.setView3D(false)}
            >
              2D
            </button>
          </div>
        </div>
      </div>

      ${
        using3d
          ? html`<div class="stage-3d" data-crank-stage="3d">
              <div data-edu-3d style="width:100%;height:100%"></div>
            </div>`
          : ""
      }
      ${
        !using3d
          ? html`<div class="stage stage-2d" data-crank-stage="2d">
              ${this.render2D(res)}
            </div>`
          : ""
      }

      <div class="timeline">
        <span class="timeline-label">曲柄转角 θ · ${res.phaseLabel}</span>
        <input
          data-crank-angle
          type="range"
          aria-label="曲柄转角"
          min=${CRANK_LIMITS.crankAngleDeg.min}
          max=${CRANK_LIMITS.crankAngleDeg.max}
          step=${demo ? CRANK_DEMO_STEP_DEG : CRANK_LIMITS.crankAngleDeg.step}
          .value=${String(res.params.crankAngleDeg)}
          @input=${(event: Event) => {
            const raw = Number((event.target as HTMLInputElement).value);
            if (demo) this.seek(raw / CRANK_DEMO_STEP_DEG);
            else this.updateAngle(raw);
          }}
        />
        <output data-crank-angle-value
          >${res.params.crankAngleDeg.toFixed(0)}°</output
        >
      </div>

      <div class="controls" role="group" aria-label="曲柄滑块参数">
        ${this.renderSlider("crankRadiusM", "曲柄半径 r", "cm", 1, 100)}
        ${this.renderSlider("rodLengthM", "连杆长度 L", "cm", 1, 100)}
        ${this.renderSlider("speedRpm", "曲柄转速 n", "r/min", 0)}
        ${this.renderSlider("crankAngleDeg", "曲柄转角 θ", "°", 0)}
      </div>

      <div class="legend" aria-label="曲柄滑块图例">
        <span class="legend-item"
          ><i class="legend-swatch crank"></i>曲柄 r 与转角 θ</span
        >
        <span class="legend-item"
          ><i class="legend-swatch rod"></i>连杆 L 与两端销轴</span
        >
        <span class="legend-item"
          ><i class="legend-swatch slider"></i>滑块当前位置与速度</span
        >
        <span class="legend-item"
          ><i class="legend-swatch right-angle"></i>90° 对应位置</span
        >
      </div>

      <div class="metrics">
        <div class="metric accent">
          <small>滑块到曲柄轴 x</small>
          <output data-crank-metric="position"
            >${(res.sliderXM * 100).toFixed(2)} cm</output
          >
        </div>
        <div class="metric">
          <small>相对行程中点</small>
          <output data-crank-metric="midpoint" data-side=${res.offsetDirection}
            >${offsetText(res)}</output
          >
        </div>
        <div class="metric">
          <small>滑块速度 v</small>
          <output data-crank-metric="velocity"
            >${res.sliderVelocityMps.toFixed(3)} m/s</output
          >
        </div>
        <div class="metric">
          <small>滑块加速度 a</small>
          <output data-crank-metric="acceleration"
            >${res.sliderAccelerationMps2.toFixed(2)} m/s²</output
          >
        </div>
        <div class="metric">
          <small>连杆摆角 φ</small>
          <output data-crank-metric="rod-angle"
            >${res.rodAngleDeg.toFixed(1)}°</output
          >
        </div>
        <div class="metric">
          <small>90° 偏差</small>
          <output data-crank-metric="right-angle"
            >${Math.abs(res.rightAngleDeviationCm).toFixed(2)} cm</output
          >
        </div>
      </div>

      <div
        class="stroke-board"
        data-crank-stroke
        data-current-percent=${currentPercent.toFixed(3)}
        data-right-angle-percent=${rightAnglePercent.toFixed(3)}
        style="--crank-current:${currentPercent.toFixed(3)}%;--crank-right:${rightAnglePercent.toFixed(3)}%"
      >
        <div class="stroke-head">
          <strong
            >行程标尺 S = 2r = ${(res.strokeM * 100).toFixed(1)} cm</strong
          >
          <span
            >内止点
            ${((res.params.rodLengthM - res.params.crankRadiusM) * 100).toFixed(1)}
            cm · 中点 ${(res.params.rodLengthM * 100).toFixed(1)} cm · 外止点
            ${((res.params.rodLengthM + res.params.crankRadiusM) * 100).toFixed(1)}
            cm</span
          >
        </div>
        <div
          class="stroke-track"
          role="img"
          aria-label="行程标尺：当前滑块位置 ${currentPercent.toFixed(1)}%，90 度标记位置 ${rightAnglePercent.toFixed(1)}%，行程中点 50%"
        >
          <span class="stroke-midpoint"></span>
          <span class="stroke-right-angle"></span>
          <span class="stroke-current"></span>
        </div>
        <div class="stroke-key">
          <span
            ><i class="key-dot"></i>当前滑块 ${currentPercent.toFixed(1)}%</span
          >
          <span
            ><i class="key-dot right-angle"></i>90° 位置
            ${rightAnglePercent.toFixed(1)}%</span
          >
          <span><i class="key-dot midpoint"></i>行程中点 50%</span>
        </div>
      </div>

      <div
        class="insight ${insightTone}"
        role="status"
        aria-live="polite"
        data-crank-insight=${insightTone}
      >
        <strong>${insightTitle}</strong>
        <span>${res.summary}</span>
      </div>

      <p class="note">
        <strong>模型边界：</strong
        >对心曲柄滑块、刚性连杆、无摩擦且曲柄匀速转动，滑块限定在过曲柄轴的水平导轨上。
        位置 x = r cosθ + √(L² − r² sin²θ)，行程恒为
        2r，转速只影响速度与加速度，不改变位置和行程。 曲柄转到 90°
        时连杆倾斜，滑块位于 √(L² −
        r²)，因此总在行程中点左侧；连杆越短，偏差越明显。3D
        舞台按机构总长等比显示，读数始终使用真实米制尺寸。
      </p>
    </div>`;
  }
}

export function registerTechCrank() {
  registerTechElement("edu-tech-crank", TechCrankPanel);
}
