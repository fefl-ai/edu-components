import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html, svg } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { simulateControlLoop, type ControlMode } from "./control-loop";

export interface ControlLoopState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    controlMode: ControlMode;
    target: number;
    hysteresis: number;
  };
}

export interface ControlLoopInput {
  version: 1;
  id: string;
  kind: "edu-control-loop";
  config: { mode?: "interactive" | "demo" };
  data: {
    controlMode?: ControlMode;
    target?: number;
    hysteresis?: number;
  };
  state?: ControlLoopState;
}

export class ControlLoopPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    controlMode: { state: true },
    target: { state: true },
    hysteresis: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare controlMode: ControlMode;
  declare target: number;
  declare hysteresis: number;

  interval = 450;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: ControlLoopInput;

  static styles = [eduThemeVars, css`
    :host {
      display: block;
      color: var(--_edu-text);
      font-family: var(--_edu-font);
    }
    .panel {
      background: var(--_edu-surface);
      border: 1px solid var(--_edu-border);
      border-radius: var(--_edu-radius);
      padding: 16px;
      display: grid;
      gap: 12px;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    .group {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    button {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 10px;
      border-radius: 9px;
      border: 1px solid var(--_edu-border);
      background: var(--_edu-surface-alt);
      color: inherit;
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--_edu-accent);
      color: var(--_edu-on-accent);
      border-color: var(--_edu-accent);
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .stage {
      background: var(--_edu-stage);
      border-radius: 12px;
      padding: 10px;
    }
    svg {
      display: block;
      width: 100%;
      aspect-ratio: 560 / 240;
      height: auto;
    }
    .status {
      background: var(--_edu-surface-alt);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 13px;
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 19;
    this.playing = false;
    this.controlMode = "closed";
    this.target = 25;
    this.hysteresis = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as ControlLoopInput;
        } catch {
          this.emit("error", "parse", {
            code: "JSON",
            path: "input",
            message: "JSON 解析失败",
          });
        }
      }
    }
    this.emit("ready", "ready", this.snapshot());
  }

  disconnectedCallback() {
    this.dispose();
    super.disconnectedCallback();
  }

  private get controlled() {
    return !!this.source?.state;
  }

  snapshot(): ControlLoopState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        controlMode: this.controlMode,
        target: this.target,
        hysteresis: this.hysteresis,
      },
    };
  }

  private emit(name: string, action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent("edu:" + name, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id,
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  set input(v: ControlLoopInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const cm = v.state?.params.controlMode ?? v.data.controlMode ?? "closed";
    const t = v.state?.params.target ?? v.data.target ?? 25;
    const h = v.state?.params.hysteresis ?? v.data.hysteresis ?? 0;
    simulateControlLoop(cm, t, h);
    this.epoch++;
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = v.state?.frame ?? 19;
    this.controlMode = cm;
    this.target = t;
    this.hysteresis = h;
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: ControlLoopState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.controlMode = next.params.controlMode;
    this.target = next.params.target;
    this.hysteresis = next.params.hysteresis;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", {
      mode,
      frame: mode === "demo" ? 0 : 19,
      params: this.snapshot().params,
    });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), 19));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame >= 19) this.advance(0, this.epoch);
    else this.schedule();
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule() {
    this.playback?.pause();
    if (this.frame >= 19) {
      this.pause();
      return;
    }
    this.playback ??= new PlaybackController(this, {
      tick: () => {
        const t = this.epoch;
        this.advance(this.frame + 1, t);
        return this.playing && !this.controlled && t === this.epoch;
      },
      interval: this.interval,
    });
    this.playback.play();
  }

  private advance(frame: number, token: number) {
    if (token !== this.epoch || !this.isConnected || !this.playing) return;
    this.seek(frame);
    if (this.playing && !this.controlled && token === this.epoch) this.schedule();
  }

  reset() {
    this.epoch++;
    this.pause();
    const mode = this.source?.config.mode ?? "interactive";
    this.commit("reset", {
      mode,
      frame: mode === "demo" ? 0 : 19,
      params: {
        controlMode: this.source?.data.controlMode ?? "closed",
        target: this.source?.data.target ?? 25,
        hysteresis: this.source?.data.hysteresis ?? 0,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const res = simulateControlLoop(this.controlMode, this.target, this.hysteresis);
    const shown = res.points.slice(0, this.frame + 1);
    const y = (t: number) => 210 - ((t - 18) / 14) * 180;
    const poly = shown.map((p) => `${40 + p.step * 25},${y(p.temp)}`).join(" ");
    const cur = shown[shown.length - 1];

    return html`<div class="panel" part="panel">
      <div class="bar">
        <div class="group">
          <button
            aria-pressed=${this.mode === "interactive" ? "true" : "false"}
            @click=${() => this.setMode("interactive")}
          >
            交互
          </button>
          <button
            aria-pressed=${this.mode === "demo" ? "true" : "false"}
            @click=${() => this.setMode("demo")}
          >
            演示
          </button>
          <button
            data-ctrl-mode="open"
            aria-pressed=${this.controlMode === "open" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("ctrl-mode", {
                mode: this.mode,
                frame: this.frame,
                params: { ...this.snapshot().params, controlMode: "open" },
              })}
          >
            开环定时控制
          </button>
          <button
            data-ctrl-mode="closed"
            aria-pressed=${this.controlMode === "closed" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("ctrl-mode", {
                mode: this.mode,
                frame: this.frame,
                params: { ...this.snapshot().params, controlMode: "closed" },
              })}
          >
            闭环反馈控制
          </button>
          <button
            data-ctrl-hyst
            aria-pressed=${this.hysteresis > 0 ? "true" : "false"}
            ?disabled=${this.mode !== "interactive" || this.controlMode === "open"}
            @click=${() =>
              this.commit("hyst", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  ...this.snapshot().params,
                  hysteresis: this.hysteresis > 0 ? 0 : 1.5,
                },
              })}
          >
            ${this.hysteresis > 0 ? "关闭滞回 (±1.5℃)" : "开启滞回防抖 (±1.5℃)"}
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      <div class="stage">
        <svg viewBox="0 0 560 240" role="application" aria-label="过程与控制曲线">
          <line x1="40" y1=${y(this.target)} x2="520" y2=${y(this.target)} stroke="var(--_edu-compare)" stroke-dasharray="5 4" />
          ${this.hysteresis > 0
            ? svg`<rect
                x="40"
                y=${y(this.target + this.hysteresis)}
                width="480"
                height=${y(this.target - this.hysteresis) - y(this.target + this.hysteresis)}
                fill="rgba(251, 191, 36, 0.14)"
              />`
            : ""}
          <polyline points=${poly} fill="none" stroke="var(--_edu-accent-bright)" stroke-width="2.5" />
          ${shown.map(
            (p) => svg`<circle
              cx=${40 + p.step * 25}
              cy=${y(p.temp)}
              r="4"
              fill=${p.heaterOn ? "var(--_edu-compare)" : "var(--_edu-range)"}
            />`,
          )}
        </svg>
      </div>

      <div class="status">
        <strong data-ctrl-switches>执行器切换次数：${cur.switches} 次</strong>
        <span>当前温度：${cur.temp}℃ · 执行器：${cur.heaterOn ? "开启" : "关闭"}</span>
      </div>
    </div>`;
  }
}

export function registerControlLoop() {
  register("edu-control-loop", ControlLoopPanel);
}
