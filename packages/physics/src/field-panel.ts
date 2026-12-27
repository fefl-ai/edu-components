import { LitElement, html } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";

import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import {
  validatePhysicsInput,
  type PhysicsComponentInput,
} from "./contracts.ts";
import { fieldPanelStyles } from "./field-styles.ts";
import { renderStraightWire2D } from "./field-render.ts";
import {
  evaluateStraightWireField,
  STRAIGHT_WIRE_DEMO_STEP_S,
  STRAIGHT_WIRE_FIELD_LIMITS,
  STRAIGHT_WIRE_FIELD_PRESETS,
  STRAIGHT_WIRE_LAST_FRAME,
  straightWireFieldAtFrame,
  type CurrentDirection,
  type StraightWireFieldParams,
  type StraightWireFieldResult,
} from "./field.ts";
import type { StraightWireField3DStage } from "./field-3d.ts";

function themeFromHost(el: HTMLElement) {
  const theme = el.getAttribute("theme");
  return theme === "light" || theme === "projector" ? theme : "dark";
}

export interface PhysicsFieldState {
  mode: "interactive" | "demo";
  frame: number;
  params: StraightWireFieldParams;
  demoBase?: StraightWireFieldParams;
}

export type PhysicsFieldInput = PhysicsComponentInput<"edu-phy-field">;
type NumericParam = "currentA" | "distanceM" | "angleDeg";

const DEMO_STEP_S = STRAIGHT_WIRE_DEMO_STEP_S;
const DEMO_STEP_MS = 50;
const LAST_FRAME = STRAIGHT_WIRE_LAST_FRAME;
const DEFAULT_PARAMS: StraightWireFieldParams = {
  ...STRAIGHT_WIRE_FIELD_PRESETS[0].params,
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

function cloneState(state: PhysicsFieldState): PhysicsFieldState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: { ...state.params },
    ...(state.demoBase && { demoBase: { ...state.demoBase } }),
  };
}

function demoState(
  base: StraightWireFieldParams,
  frame: number,
): PhysicsFieldState {
  return {
    mode: "demo",
    frame,
    params: straightWireFieldAtFrame(base, frame),
    demoBase: { ...base },
  };
}

function demoCaption(
  res: StraightWireFieldResult,
  frame: number,
  base: StraightWireFieldParams,
) {
  const hasCurrent = res.params.currentA > 0;
  if (frame <= 20) {
    return {
      title: hasCurrent
        ? `电流${res.directionLabel}：右手螺旋定则`
        : "电流为零：导线周围无磁场",
      detail: hasCurrent
        ? `${res.rightHandRule}。磁感线在水平面内闭合，方向始终与半径垂直。`
        : "增加电流后，导线周围才会出现闭合磁感线；反转电流不会改变磁感应强度的大小。",
    };
  }
  if (frame <= 40) {
    return {
      title: "测点沿磁感线移动",
      detail: hasCurrent
        ? `测点现在位于 φ = ${res.params.angleDeg.toFixed(0)}°。B 沿圆周切线并与半径垂直，大小只由 I 和 r 决定。`
        : "测点可以绕导线移动，但电流为 0 A 时，各点的磁感应强度都为 0。",
    };
  }
  if (frame <= 60) {
    return {
      title: hasCurrent ? "电流反向，场向反转" : "电流为零，磁场保持为零",
      detail: hasCurrent
        ? `保持 I、r、φ 不变，只把电流反向：B 的大小为 ${res.magnitudeUT.toFixed(2)} μT，方向完全相反，俯视环绕方向变为${res.circulationLabel}。`
        : "无电流时，电流方向的选择不会产生磁场；恢复电流后再比较反向前后的切线箭头。",
    };
  }
  return {
    title: "改变测点到导线的距离",
    detail:
      base.distanceM <= 2
        ? `当前 r = ${res.params.distanceM.toFixed(1)} m，B = ${res.magnitudeUT.toFixed(2)} μT。距离变为原来的 2 倍时，B 减为原来的一半。`
        : `当前 r = ${res.params.distanceM.toFixed(1)} m，B = ${res.magnitudeUT.toFixed(2)} μT。距离缩小为原来的一半时，B 变为原来的 2 倍。`,
  };
}

export class PhysicsFieldPanel extends withErrorCard(LitElement) {
  static styles = [physicsTokensStyles, fieldPanelStyles];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    view3d: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: StraightWireFieldParams;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: PhysicsFieldInput | null = null;
  private baseline: PhysicsFieldState = {
    mode: "interactive",
    frame: 0,
    params: { ...DEFAULT_PARAMS },
  };
  private demoBase: StraightWireFieldParams = { ...DEFAULT_PARAMS };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage3d?: StraightWireField3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: StraightWireFieldResult;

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
          id: this.source?.id ?? this.id ?? "edu-phy-field",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): PhysicsFieldState {
    return cloneState({
      mode: this.mode,
      frame: this.frame,
      params: this.params,
      demoBase: this.mode === "demo" ? this.demoBase : undefined,
    });
  }

  private applyState(next: PhysicsFieldState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
    this.demoBase = { ...(next.demoBase ?? next.params) };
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
        error instanceof Error ? error.message : "直导线磁场参数无法计算",
        {
          received,
          hint: "按 manifest.json 中 edu-phy-field 的范围修正参数",
        },
      ),
    );
  }

  set input(value: PhysicsFieldInput) {
    const err = validatePhysicsInput(value, this.localName);
    if (err) {
      this.pause();
      this.emit("error", "validate", err);
      return;
    }

    const params = value.state?.params ?? value.data;
    try {
      evaluateStraightWireField(params);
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

    // A late frame cannot encode whether a distance was doubled or halved.
    // Keep the initial experiment in the snapshot, even if the host mirrors params into data.
    const next: PhysicsFieldState =
      nextMode === "demo"
        ? demoState(value.state?.demoBase ?? value.data, nextFrame)
        : { mode: nextMode, frame: nextFrame, params };
    if (!this.source) this.baseline = cloneState(next);
    this.source = structuredClone(value);
    this.applyState(next);
    if (continuingControlledPlay && nextFrame < LAST_FRAME) {
      this.playback.play();
    }
  }

  private commit(action: string, next: PhysicsFieldState) {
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
      evaluateStraightWireField(next.params);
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
    const next = demoState(this.demoBase, frame);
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
      this.commit("mode", demoState({ ...this.params, timeS: 0 }, 0));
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
    this.commit("seek", demoState(this.demoBase, nextFrame));
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= LAST_FRAME) {
        this.setWaitingForHost(0);
        this.emit("intent", "seek", demoState(this.demoBase, 0));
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

  restore(state: PhysicsFieldState) {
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
    this.commit(
      "restore",
      state.mode === "demo"
        ? demoState(state.demoBase ?? DEFAULT_PARAMS, state.frame)
        : cloneState(state),
    );
  }

  private updateParam(key: NumericParam, raw: number) {
    if (!Number.isFinite(raw)) return;
    const value = snap(raw, STRAIGHT_WIRE_FIELD_LIMITS[key]);
    this.pause();
    this.commit(key, {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  private updateDirection(direction: CurrentDirection) {
    if (direction === this.params.direction) return;
    this.pause();
    this.commit("direction", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, direction },
    });
  }

  private updateTime(raw: number) {
    if (!Number.isFinite(raw)) return;
    if (this.mode === "demo") {
      this.seek(raw / DEMO_STEP_S);
      return;
    }
    const timeS = snap(raw, STRAIGHT_WIRE_FIELD_LIMITS.timeS);
    this.pause();
    this.commit("time", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, timeS },
    });
  }

  private applyPreset(params: StraightWireFieldParams) {
    this.pause();
    this.commit(
      "preset",
      this.mode === "demo"
        ? demoState(params, 0)
        : { mode: "interactive", frame: 0, params: { ...params } },
    );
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
        const { StraightWireField3DStage } = await import("./field-3d.ts");
        if (this.mounting !== host || !this.isConnected || !this.using3d)
          return;
        this.stage3d = new StraightWireField3DStage(host, themeFromHost(this));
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
            message: "无法解析直导线磁场输入",
          });
        }
    }
    if (this.renderRoot?.querySelector?.("[data-field-panel]")) {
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
    const limit = STRAIGHT_WIRE_FIELD_LIMITS[key];
    const value = this.params[key];
    return html`<label class="control" data-field-control=${key}>
      <span class="control-head">
        <span>${label}</span>
        <output data-field-value=${key}
          >${value.toFixed(digits)} ${unit}</output
        >
      </span>
      <input
        data-field-param=${key}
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

  render() {
    const res = (this.lastRes = evaluateStraightWireField(this.params));
    const using3d = this.using3d;
    const demo = this.mode === "demo";
    const caption = demoCaption(res, this.frame, this.demoBase);
    const compareUp = evaluateStraightWireField({
      ...this.params,
      direction: "up",
    });
    const compareDown = evaluateStraightWireField({
      ...this.params,
      direction: "down",
    });
    const hasCurrent = this.params.currentA > 0;
    const sameMagnitude =
      Math.abs(compareUp.magnitudeT - compareDown.magnitudeT) < 1e-15;
    const reversedDirection =
      hasCurrent &&
      Math.abs(compareUp.fieldX + compareDown.fieldX) < 1e-15 &&
      Math.abs(compareUp.fieldZ + compareDown.fieldZ) < 1e-15;
    const activePreset = STRAIGHT_WIRE_FIELD_PRESETS.find(
      (preset) =>
        Math.abs(preset.params.currentA - res.params.currentA) < 1e-6 &&
        preset.params.direction === res.params.direction &&
        Math.abs(preset.params.distanceM - res.params.distanceM) < 1e-6 &&
        Math.abs(preset.params.angleDeg - res.params.angleDeg) < 1e-6,
    );
    const statusCopy =
      this.params.currentA === 0
        ? "I = 0 A 时，导线周围这部分磁场为 0；B 与电流 I 成正比。"
        : `B = 0.200 × I/r = ${res.magnitudeUT.toFixed(2)} μT；只把电流反向时，B 大小不变、方向相反。`;

    return html`<div class="panel" data-field-panel>
      <div class="topbar">
        <div class="title-group">
          <h2>直导线磁场实验台</h2>
          <div class="subtitle">
            改变电流、方向、距离与测点方位，交叉核对磁感线方向、切向磁场和 B =
            μ₀I/(2πr)。
          </div>
        </div>
        <div class="group">
          <div class="seg" role="group" aria-label="运行模式">
            <button
              data-field-mode="interactive"
              aria-pressed=${!demo}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button
              data-field-mode="demo"
              aria-pressed=${demo}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
          <button data-field-reset @click=${() => this.reset()}>重置</button>
        </div>
      </div>

      ${
        demo
          ? html`<div class="demo-bar" data-field-demo>
              <div class="demo-copy">
                <strong>${caption.title}</strong>
                <span>${caption.detail}</span>
              </div>
              <div class="group">
                <button
                  data-field-step="prev"
                  ?disabled=${this.frame <= 0}
                  @click=${() => this.seek(this.frame - 1)}
                >
                  上一步
                </button>
                <button
                  class="primary"
                  data-field-play
                  @click=${() => (this.playing ? this.pause() : this.play())}
                >
                  ${this.playing ? "暂停" : "播放"}
                </button>
                <button
                  data-field-step="next"
                  ?disabled=${this.frame >= LAST_FRAME}
                  @click=${() => this.seek(this.frame + 1)}
                >
                  下一步
                </button>
                <span class="step-counter" data-field-step-label>
                  ${this.frame + 1} / ${LAST_FRAME + 1}
                </span>
              </div>
            </div>`
          : ""
      }

      <div class="toolbar">
        <div class="toolbar-left group" role="group" aria-label="磁场预设">
          ${STRAIGHT_WIRE_FIELD_PRESETS.map(
            (preset) =>
              html`<button
                class="preset"
                data-field-preset=${preset.id}
                title=${preset.hint}
                aria-pressed=${activePreset?.id === preset.id}
                @click=${() => this.applyPreset(preset.params)}
              >
                ${preset.label}
              </button>`,
          )}
        </div>
        <div class="toolbar-right group">
          ${
            this.webglFailed
              ? html`<span class="step-counter" data-field-fallback>
                  WebGL 不可用 · 2D 回退
                </span>`
              : ""
          }
          <div class="seg" role="group" aria-label="视图模式">
            <button
              data-field-view="3d"
              aria-pressed=${using3d}
              @click=${() => this.setView3D(true)}
            >
              3D
            </button>
            <button
              data-field-view="2d"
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
          ? html`<div class="stage-3d" data-field-stage="3d">
              <div data-edu-3d style="width:100%;height:100%"></div>
            </div>`
          : ""
      }
      ${
        !using3d
          ? html`<div class="stage-2d" data-field-stage="2d">
              ${renderStraightWire2D(res)}
            </div>`
          : ""
      }

      <div class="timeline">
        <span class="timeline-label">时间 t · 观察电流粒子与演示阶段</span>
        <input
          data-field-time
          type="range"
          aria-label="当前时间"
          min=${STRAIGHT_WIRE_FIELD_LIMITS.timeS.min}
          max=${STRAIGHT_WIRE_FIELD_LIMITS.timeS.max}
          step=${demo ? DEMO_STEP_S : STRAIGHT_WIRE_FIELD_LIMITS.timeS.step}
          .value=${String(res.params.timeS)}
          @input=${(event: Event) =>
            this.updateTime(Number((event.target as HTMLInputElement).value))}
        />
        <output data-field-time-value>${res.params.timeS.toFixed(2)} s</output>
      </div>

      <div class="controls" role="group" aria-label="直导线磁场参数">
        ${this.renderSlider("currentA", "电流 I", "A", 1)}
        ${this.renderSlider("distanceM", "测点距离 r", "m", 1)}
        ${this.renderSlider("angleDeg", "测点方位 φ", "°", 0)}
        <div class="control direction">
          <div class="direction-copy">
            <strong>电流方向</strong>
            <span>${res.rightHandRule}</span>
          </div>
          <div class="seg direction-options" role="group" aria-label="电流方向">
            <button
              data-field-direction="up"
              aria-pressed=${this.params.direction === "up"}
              ?disabled=${demo}
              @click=${() => this.updateDirection("up")}
            >
              向上 ↑
            </button>
            <button
              data-field-direction="down"
              aria-pressed=${this.params.direction === "down"}
              ?disabled=${demo}
              @click=${() => this.updateDirection("down")}
            >
              向下 ↓
            </button>
          </div>
        </div>
      </div>

      <div class="legend" aria-label="磁场图例">
        <span class="legend-item"
          ><i class="legend-swatch current"></i>常规电流 I 与导线</span
        >
        <span class="legend-item"
          ><i class="legend-swatch"></i>磁感线与测点 B</span
        >
        <span class="legend-item"
          ><i class="legend-swatch radial"></i>测点到导线距离 r</span
        >
      </div>

      <div class="metrics">
        <div class="metric accent">
          <small>磁感应强度 B</small>
          <output data-field-metric="magnitude"
            >${res.magnitudeUT.toFixed(2)} μT</output
          >
        </div>
        <div class="metric">
          <small>俯视环绕方向</small>
          <output data-field-metric="sense">${res.circulationLabel}</output>
        </div>
        <div class="metric">
          <small>测点距离 r</small>
          <output data-field-metric="distance"
            >${res.params.distanceM.toFixed(1)} m</output
          >
        </div>
        <div class="metric">
          <small
            >电流 I ·
            ${!hasCurrent ? "断开" : res.params.direction === "up" ? "↑" : "↓"}</small
          >
          <output data-field-metric="current"
            >${res.params.currentA.toFixed(1)} A</output
          >
        </div>
      </div>

      <div
        class="compare"
        data-field-compare
        data-field-same-magnitude=${sameMagnitude}
        data-field-direction-check=${
          hasCurrent ? (reversedDirection ? "reversed" : "invalid") : "zero"
        }
      >
        <div class="compare-head">
          <strong>同值对照 · 相同 I、r、φ</strong>
          <span data-field-compare-result
            >${hasCurrent ? "大小相同 · 方向相反" : "电流为零 · 两边均无磁场"}</span
          >
        </div>
        <div class="compare-grid">
          <div
            class="compare-card"
            data-field-compare-card="up"
            data-active=${this.params.direction === "up"}
          >
            <span>电流向上 ↑</span>
            <strong>B = ${compareUp.magnitudeUT.toFixed(2)} μT</strong>
            <small>俯视${compareUp.circulationLabel}</small>
          </div>
          <div
            class="compare-card"
            data-field-compare-card="down"
            data-active=${this.params.direction === "down"}
          >
            <span>电流向下 ↓</span>
            <strong>B = ${compareDown.magnitudeUT.toFixed(2)} μT</strong>
            <small>俯视${compareDown.circulationLabel}</small>
          </div>
        </div>
      </div>

      <div
        class="status"
        role="status"
        aria-live="polite"
        data-field-status
        data-field-sense=${res.circulation}
        data-field-reversed=${this.params.direction === "down"}
      >
        <span><strong>结论</strong>　${statusCopy}</span>
        <span class="step-counter"
          >${this.params.currentA.toFixed(1)} A ·
          ${res.params.direction === "up" ? "向上" : "向下"} ·
          ${res.circulationLabel}</span
        >
      </div>
      <p class="note">
        <strong>模型边界：</strong>理想无限长直导线、稳恒电流、真空或空气（μ ≈
        μ₀），忽略地磁场与其他电流。 磁场大小 B = μ₀I/(2πr) = 0.200·I/r
        μT，方向由右手螺旋定则给出；3D
        画面只截取有限一段导线。电流方向指常规电流，金属中自由电子的定向移动方向与之相反。
      </p>
    </div>`;
  }
}

export function registerPhysicsField() {
  registerPhysicsElement("edu-phy-field", PhysicsFieldPanel);
}
