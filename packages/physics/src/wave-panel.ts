import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { validatePhysicsInput, type PhysicsComponentInput } from "./contracts.ts";
import { physicsTokensStyles, registerPhysicsElement } from "./tokens.ts";
import {
  WAVE_DEFAULT_PARAMS,
  WAVE_LIMITS,
  WAVE_PROBE_X,
  WaveInputError,
  evaluateWave,
  waveDisplacement,
  waveProfile,
  type WaveParams,
} from "./wave.ts";

export interface PhysicsWaveState {
  mode: "interactive" | "demo";
  frame: number;
  params: WaveParams;
}
export type PhysicsWaveInput = PhysicsComponentInput<"edu-phy-wave">;
type NumericKey = Exclude<keyof WaveParams, "superpose">;

const LAST_FRAME = 6;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export class PhysicsWavePanel extends withErrorCard(LitElement) {
  static styles = [physicsTokensStyles, css`
    * { box-sizing: border-box; }
    .panel { display: grid; gap: 10px; padding: 12px; }
    .panel-head, .bar, .graph-head, .legend, .playback { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
    h2, h3, p { margin: 0; }
    h2 { font-size: 20px; letter-spacing: 0; }
    h3 { font-size: 14px; }
    .note, .muted { color: var(--_edu-muted); font-size: var(--_edu-fs-sm); }
    .controls { display: grid; grid-template-columns: repeat(5, minmax(120px, 1fr)); gap: 8px; }
    .control { padding: 7px 9px; border: 1px solid var(--_edu-border); border-radius: 8px; background: var(--_edu-control-bg); }
    .control .slider { grid-template-columns: minmax(66px, auto) minmax(60px, 1fr) 58px; }
    .control output { text-align: right; font: 12px var(--_edu-mono); }
    .graphs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .graph { min-width: 0; padding: 9px 10px; border: 1px solid var(--_edu-border); border-radius: 10px; background: var(--_edu-stage); }
    .graph-head { color: var(--_edu-stage-fg); }
    .axis-note { color: var(--_edu-muted); font: 11px var(--_edu-mono); }
    .wave-svg { display: block; width: 100%; height: auto; aspect-ratio: 700 / 250; }
    .grid { stroke: var(--_edu-border); stroke-width: 1; opacity: .55; }
    .axis { stroke: var(--_edu-muted); stroke-width: 1.4; }
    .axis-label { fill: var(--_edu-muted); font: 11px var(--_edu-mono); }
    .wave-a { fill: none; stroke: var(--_edu-accent-bright); stroke-width: 3; }
    .wave-b { fill: none; stroke: var(--_edu-compare); stroke-width: 2; stroke-dasharray: 7 5; opacity: .82; }
    .wave-sum { fill: none; stroke: var(--_edu-stage-fg); stroke-width: 3.5; }
    .probe-line { stroke: var(--_edu-warn); stroke-width: 1.5; stroke-dasharray: 4 4; }
    .particle { fill: var(--_edu-accent-bright); stroke: var(--_edu-stage); stroke-width: 1.5; }
    .particle.probe { fill: var(--_edu-warn); r: 6px; }
    .legend { justify-content: flex-start; font-size: 11px; color: var(--_edu-muted); }
    .legend i { width: 18px; height: 3px; display: inline-block; background: var(--_edu-accent-bright); }
    .legend i.b { background: var(--_edu-compare); }
    .legend i.sum { background: var(--_edu-stage-fg); }
    .playback { padding: 8px 10px; border: 1px solid var(--_edu-border); border-radius: 9px; background: var(--_edu-control-bg); }
    .playback .slider { flex: 1 1 280px; }
    .metrics { grid-template-columns: repeat(5, minmax(0, 1fr)); }
    .status { border-left: 4px solid var(--_edu-accent-bright); }
    :host([data-classroom]) .panel { padding: 8px 12px; gap: 7px; }
    :host([data-classroom]) h2 { font-size: 23px; }
    :host([data-classroom]) .note, :host([data-classroom]) .muted, :host([data-classroom]) .status { font-size: 16px; }
    :host([data-classroom]) .wave-svg { max-height: 31vh; }
    @container (max-width: 1050px) { .controls { grid-template-columns: repeat(3, minmax(120px, 1fr)); } .metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @container (max-width: 820px) { .graphs { grid-template-columns: 1fr; } }
    @container (max-width: 560px) { .controls { grid-template-columns: 1fr; } }
  `];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
  };
  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: WaveParams;

  private source: PhysicsWaveInput | null = null;
  private baseline: PhysicsWaveState = { mode: "interactive", frame: 0, params: { ...WAVE_DEFAULT_PARAMS } };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private pendingTime: number | null = null;
  private restartAfterHost = false;
  private playback = new PlaybackController(this, { interval: 80, tick: () => this.advance() });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.params = { ...WAVE_DEFAULT_PARAMS };
  }

  private get controlled() { return !!this.source?.state; }
  get playing() { return this.playback.playing || this.waitingForHost || this.restartAfterHost; }

  private emit(kind: "intent" | "change" | "error", action: string, payload: unknown) {
    this.dispatchEvent(new CustomEvent(`edu:${kind}`, {
      bubbles: true,
      composed: true,
      detail: { version: 1, id: this.source?.id ?? this.id ?? "edu-phy-wave", kind: this.localName, seq: ++this.seq, action, payload },
    }));
  }
  snapshot(): PhysicsWaveState { return { mode: this.mode, frame: this.frame, params: { ...this.params } }; }
  private applyState(next: PhysicsWaveState) {
    evaluateWave(next.params);
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }
  private demoParams(frame: number): WaveParams {
    const base = { ...this.params, timeS: 0, superpose: false, phaseDifferenceDeg: 0 };
    if (frame === 1 || frame === 2) return { ...base, timeS: frame * 0.25 };
    if (frame === 3 || frame === 4) return { ...base, superpose: true, timeS: frame === 4 ? 0.25 : 0 };
    if (frame >= 5) return { ...base, superpose: true, phaseDifferenceDeg: 180, timeS: frame === 6 ? 0.25 : 0 };
    return base;
  }

  set input(value: PhysicsWaveInput) {
    const err = validatePhysicsInput(value, this.localName);
    if (err) { this.pause(); this.emit("error", "validate", err); return; }
    const params = (value.state?.params ?? value.data) as WaveParams;
    try { evaluateWave(params); }
    catch (error) {
      this.pause();
      this.emit("error", "range", error instanceof WaveInputError ? error.eduError : rangeError("data", "机械波参数无法计算", { received: params }));
      return;
    }
    const mode = value.state?.mode ?? value.config.mode ?? "interactive";
    const frame = value.state?.frame ?? 0;
    if (!Number.isInteger(frame) || frame < 0 || frame > LAST_FRAME) {
      this.pause();
      this.emit("error", "validate", rangeError("state.frame", `须为 0–${LAST_FRAME} 的整数`, { received: frame, hint: "修正演示步骤" }));
      return;
    }
    const continuing = this.waitingForHost && !!value.state && (this.pendingFrame === frame || this.pendingTime === params.timeS);
    const restarting = this.restartAfterHost && !!value.state && frame === 0 && params.timeS === 0;
    if (!continuing && !restarting) this.pause();
    this.waitingForHost = false;
    this.pendingFrame = null;
    this.pendingTime = null;
    this.restartAfterHost = false;
    if (!this.source) this.baseline = { mode, frame, params: { ...params } };
    this.source = structuredClone(value);
    this.applyState({ mode, frame, params });
    if ((continuing || restarting) && (mode === "interactive" ? params.timeS < 8 : frame < LAST_FRAME)) this.playback.play();
  }

  private commit(action: string, next: PhysicsWaveState) {
    try { evaluateWave(next.params); }
    catch (error) {
      this.emit("error", "range", error instanceof WaveInputError ? error.eduError : rangeError("data", "机械波参数越界", { received: next.params }));
      return;
    }
    if (this.controlled) { this.emit("intent", action, next); return; }
    this.applyState(next);
    this.emit("change", action, this.snapshot());
  }

  private advance(): boolean {
    if (this.mode === "demo") {
      if (this.frame >= LAST_FRAME) return false;
      const frame = this.frame + 1;
      const next = { mode: "demo" as const, frame, params: this.demoParams(frame) };
      if (this.controlled) {
        this.waitingForHost = true;
        this.pendingFrame = frame;
        this.emit("intent", "seek", next);
        return false;
      }
      this.commit("seek", next);
      return frame < LAST_FRAME;
    }
    if (this.params.timeS >= 8) return false;
    const timeS = Number(Math.min(8, this.params.timeS + 0.05).toFixed(2));
    const next = { ...this.snapshot(), params: { ...this.params, timeS } };
    if (this.controlled) {
      this.waitingForHost = true;
      this.pendingTime = timeS;
      this.emit("intent", "time", next);
      return false;
    }
    this.commit("time", next);
    return timeS < 8;
  }

  play() {
    if (!this.isConnected || this.playing) return;
    const ended = this.mode === "demo" ? this.frame >= LAST_FRAME : this.params.timeS >= 8;
    if (ended) {
      if (this.controlled) {
        this.restartAfterHost = true;
        const next = this.mode === "demo" ? { mode: "demo" as const, frame: 0, params: this.demoParams(0) } : { ...this.snapshot(), params: { ...this.params, timeS: 0 } };
        this.emit("intent", "seek", next);
        return;
      }
      if (this.mode === "demo") this.applyState({ mode: "demo", frame: 0, params: this.demoParams(0) });
      else this.applyState({ ...this.snapshot(), params: { ...this.params, timeS: 0 } });
    }
    this.playback.play();
  }
  pause() {
    this.playback.pause();
    this.waitingForHost = false;
    this.pendingFrame = null;
    this.pendingTime = null;
    this.restartAfterHost = false;
    this.requestUpdate();
  }
  seek(frame: number) {
    if (!Number.isFinite(frame)) return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_FRAME);
    this.commit("seek", { mode: "demo", frame: nextFrame, params: this.demoParams(nextFrame) });
  }
  reset() {
    this.pause();
    if (this.controlled) { this.emit("intent", "reset", this.baseline); return; }
    this.commit("reset", this.baseline);
  }
  restore(state: PhysicsWaveState) {
    this.pause();
    if (this.source) { this.input = { ...this.source, state } as PhysicsWaveInput; return; }
    this.commit("restore", state);
  }
  setMode(mode: "interactive" | "demo") {
    if (mode === this.mode) return;
    this.pause();
    this.commit("mode", { mode, frame: 0, params: mode === "demo" ? this.demoParams(0) : { ...this.params, timeS: 0 } });
  }
  private updateParam(key: NumericKey, raw: number) {
    if (this.mode !== "interactive" || !Number.isFinite(raw)) return;
    const limit = WAVE_LIMITS[key];
    const value = clamp(raw, limit.min, limit.max);
    this.pause();
    this.commit(key, { ...this.snapshot(), params: { ...this.params, [key]: value } });
  }
  private toggleSuperpose(checked: boolean) {
    if (this.mode !== "interactive") return;
    this.pause();
    this.commit("superpose", { ...this.snapshot(), params: { ...this.params, superpose: checked } });
  }
  disconnectedCallback() { this.pause(); super.disconnectedCallback(); }
  dispose() { this.pause(); }

  private path(points: ReturnType<typeof waveProfile>, key: "a" | "b" | "sum", yScale: number) {
    return points.map((point, index) => {
      const px = 44 + (index / (points.length - 1)) * 640;
      const py = 120 - point[key] * yScale;
      return `${index ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`;
    }).join(" ");
  }

  private renderGraph(axis: "space" | "time", params: WaveParams) {
    const points = waveProfile(params, axis);
    const cursor = axis === "space" ? WAVE_PROBE_X : params.timeS;
    const cursorX = 44 + (cursor / (axis === "space" ? 10 : 8)) * 640;
    const probe = waveDisplacement(params, WAVE_PROBE_X, params.timeS);
    const particleCoords = axis === "space" ? Array.from({ length: 11 }, (_, i) => i) : [WAVE_PROBE_X];
    const yScale = 100 / Math.max(10, 2 * params.amplitudeCm);
    const yTicks = [-100 / yScale, -50 / yScale, 0, 50 / yScale, 100 / yScale];
    return html`<section class="graph">
      <div class="graph-head"><div><h3>${axis === "space" ? "空间波形图" : "观察点振动图"}</h3><span class="axis-note">${axis === "space" ? `t = ${params.timeS.toFixed(2)} s · 横轴 x / m` : `x = ${WAVE_PROBE_X} m · 横轴 t / s`}</span></div><div class="legend"><i></i>A${params.superpose ? html`<i class="b"></i>B<i class="sum"></i>合` : ""}</div></div>
      <svg class="wave-svg" data-wave-graph=${axis} viewBox="0 0 700 250" role="img" aria-label=${axis === "space" ? "空间波形图" : "观察点振动图"}>
        ${yTicks.map((value) => svg`<line class="grid" x1="44" y1=${120 - value * yScale} x2="684" y2=${120 - value * yScale}/><text class="axis-label" x="35" y=${124 - value * yScale} text-anchor="end">${value.toFixed(0)}</text>`)}
        ${Array.from({ length: 11 }, (_, i) => i).map((i) => svg`<line class="grid" x1=${44 + i * 64} y1="26" x2=${44 + i * 64} y2="214"/>`)}
        <line class="axis" x1="44" y1="120" x2="684" y2="120"/><line class="axis" x1="44" y1="22" x2="44" y2="216"/>
        <text class="axis-label" x="675" y="234" text-anchor="end">${axis === "space" ? "x / m" : "t / s"}</text><text class="axis-label" x="14" y="28">y / cm</text>
        <path class="wave-a" d=${this.path(points, "a", yScale)}/>
        ${params.superpose ? svg`<path class="wave-b" d=${this.path(points, "b", yScale)}/><path class="wave-sum" d=${this.path(points, "sum", yScale)}/>` : ""}
        <line class="probe-line" x1=${cursorX} y1="24" x2=${cursorX} y2="214"/>
        ${axis === "space" ? particleCoords.map((x) => {
          const point = waveDisplacement(params, x, params.timeS);
          return svg`<circle class="particle ${x === WAVE_PROBE_X ? "probe" : ""}" data-wave-particle=${x} cx=${44 + x * 64} cy=${120 - point.sum * yScale} r=${x === WAVE_PROBE_X ? 6 : 4}/>`;
        }) : svg`<circle class="particle probe" cx=${cursorX} cy=${120 - probe.sum * yScale} r="6"/>`}
        ${axis === "space" ? svg`<text class="axis-label" x="490" y="18">波形向 +x 传播，质点只在竖直方向振动</text>` : ""}
      </svg>
    </section>`;
  }

  private renderSlider(key: NumericKey, label: string, unit: string, digits = 1) {
    const limit = WAVE_LIMITS[key];
    return html`<label class="control slider"><span>${label}</span><input class="edu-range" data-wave-control=${key} type="range" min=${limit.min} max=${limit.max} step=${limit.step} .value=${String(this.params[key])} ?disabled=${this.mode !== "interactive"} @input=${(event: Event) => this.updateParam(key, Number((event.target as HTMLInputElement).value))}/><output>${this.params[key].toFixed(digits)} ${unit}</output></label>`;
  }

  render() {
    const result = evaluateWave(this.params);
    const probe = waveDisplacement(this.params, WAVE_PROBE_X, this.params.timeS);
    return html`<div class="panel" data-wave-panel>
      <div class="panel-head"><div><h2>机械波与叠加</h2><div class="note">同一状态联动空间波形与固定质点的振动图。</div></div><div class="group"><div class="seg" role="group" aria-label="运行模式"><button data-wave-mode="interactive" aria-pressed=${this.mode === "interactive"} @click=${() => this.setMode("interactive")}>交互</button><button data-wave-mode="demo" aria-pressed=${this.mode === "demo"} @click=${() => this.setMode("demo")}>演示</button></div><button data-wave-reset @click=${this.reset}>重置</button></div></div>
      <div class="controls">
        ${this.renderSlider("amplitudeCm", "振幅 A", "cm")}${this.renderSlider("wavelengthM", "波长 λ", "m")}${this.renderSlider("frequencyHz", "频率 f", "Hz")}${this.renderSlider("phaseDifferenceDeg", "相位差 Δφ", "°", 0)}
        <label class="control toggle"><span>双波叠加</span><input data-wave-superpose type="checkbox" .checked=${this.params.superpose} ?disabled=${this.mode !== "interactive"} @change=${(event: Event) => this.toggleSuperpose((event.target as HTMLInputElement).checked)}/></label>
      </div>
      <div class="playback"><div class="group"><button class="primary" data-wave-play @click=${() => this.playing ? this.pause() : this.play()}>${this.playing ? "暂停" : "播放"}</button>${this.mode === "demo" ? html`<button data-wave-step="prev" ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>上一步</button><button data-wave-step="next" ?disabled=${this.frame >= LAST_FRAME} @click=${() => this.seek(this.frame + 1)}>下一步</button><span class="step-counter">${this.frame + 1} / ${LAST_FRAME + 1}</span>` : ""}</div><label class="slider"><span>时间</span><input class="edu-range" data-wave-control="timeS" type="range" min="0" max="8" step="0.05" .value=${String(this.params.timeS)} ?disabled=${this.mode !== "interactive"} @input=${(event: Event) => this.updateParam("timeS", Number((event.target as HTMLInputElement).value))}/><output>${this.params.timeS.toFixed(2)} s</output></label></div>
      <div class="graphs">${this.renderGraph("space", this.params)}${this.renderGraph("time", this.params)}</div>
      <div class="metrics"><div class="metric"><small>波速 fλ</small><output data-wave-speed>${result.waveSpeedMps.toFixed(2)} m/s</output></div><div class="metric"><small>周期 T</small><output>${result.periodS.toFixed(2)} s</output></div><div class="metric"><small>合振幅</small><output data-wave-amplitude>${result.resultantAmplitudeCm.toFixed(2)} cm</output></div><div class="metric"><small>观察点 x</small><output data-wave-probe-x>${WAVE_PROBE_X.toFixed(1)} m</output></div><div class="metric"><small>观察点合位移</small><output data-wave-probe-y>${probe.sum.toFixed(2)} cm</output></div></div>
      <div class="status" data-wave-summary><strong>${result.summary}</strong></div>
    </div>`;
  }
}

export function registerPhysicsWave() {
  registerPhysicsElement("edu-phy-wave", PhysicsWavePanel);
}
