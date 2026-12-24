import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import {
  DEFAULT_STREAM_EVENTS,
  simulateStream,
  type StreamEvent,
  type StreamPolicy,
} from "./stream";

export interface StreamState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    events?: StreamEvent[];
    rate: number;
    capacity: number;
    policy: StreamPolicy;
  };
}

export interface StreamInput {
  version: 1;
  id: string;
  kind: "edu-stream-sampling";
  config: { mode?: "interactive" | "demo" };
  data: {
    events: StreamEvent[];
    rate?: number;
    capacity?: number;
    policy?: StreamPolicy;
  };
  state?: StreamState;
}

export class StreamSamplingPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    events: { state: true },
    rate: { state: true },
    capacity: { state: true },
    policy: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare events: StreamEvent[];
  declare rate: number;
  declare capacity: number;
  declare policy: StreamPolicy;

  interval = 650;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: StreamInput;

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
      padding: 4px 11px;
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
    .metrics {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 10px;
    }
    .metric {
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 12px;
      padding: 10px 12px;
    }
    .metric small {
      display: block;
      color: var(--_edu-muted);
      font-size: 12px;
    }
    .metric output {
      display: block;
      font-size: 18px;
      font-weight: 700;
      color: var(--_edu-accent-text);
      margin-top: 2px;
    }
    .bins {
      display: grid;
      gap: 8px;
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 12px;
      padding: 12px;
    }
    .bin-row {
      display: grid;
      grid-template-columns: 72px 1fr 120px;
      gap: 8px;
      align-items: center;
      font-size: 13px;
    }
    .bin-track {
      height: 12px;
      background: var(--_edu-border);
      border-radius: 999px;
      overflow: hidden;
    }
    .bin-fill {
      height: 100%;
      background: var(--_edu-accent);
    }
    .events {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-height: 88px;
      overflow: auto;
    }
    .event-chip {
      padding: 2px 7px;
      border-radius: 6px;
      border: 1px solid var(--_edu-border);
      background: var(--_edu-control-bg);
      color: var(--_edu-muted);
      font: 600 11px/1.5 var(--_edu-mono);
    }
    .event-chip[data-status="retained"] {
      color: var(--_edu-done);
      background: var(--_edu-done-soft);
      border-color: var(--_edu-done);
    }
    .event-chip[data-status="discarded"] {
      color: var(--_edu-swap);
      background: var(--_edu-swap-soft);
      border-color: var(--_edu-swap);
    }
    .event-chip[data-status="queued"] {
      color: var(--_edu-warn);
      background: var(--_edu-warn-soft);
      border-color: var(--_edu-warn);
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.events = DEFAULT_STREAM_EVENTS.slice();
    this.rate = 3;
    this.capacity = 1;
    this.policy = "uniform";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as StreamInput;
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

  snapshot(): StreamState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        events: this.events.map((event) => ({ ...event })),
        rate: this.rate,
        capacity: this.capacity,
        policy: this.policy,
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

  set input(v: StreamInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextRate = v.state?.params.rate ?? v.data.rate ?? 3;
    const nextCap = v.state?.params.capacity ?? v.data.capacity ?? 1;
    const nextPolicy = v.state?.params.policy ?? v.data.policy ?? "uniform";
    let frames;
    try {
      frames = simulateStream(v.data.events, nextRate, nextCap, nextPolicy);
    } catch (e) {
      this.emit("error", "validate", {
        code: "STREAM",
        path: "input",
        message: e instanceof Error ? e.message : "流参数非法",
      });
      return;
    }
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? frames.length - 1;
    if (nextFrame >= frames.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "帧超出范围",
      });
      return;
    }
    this.epoch++;
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.events = v.data.events.slice();
    this.rate = nextRate;
    this.capacity = nextCap;
    this.policy = nextPolicy;
    this.mode = nextMode;
    this.frame = nextFrame;
    if (this.playing) this.schedule(frames.length);
  }

  private commit(action: string, next: StreamState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    if (next.params.events) {
      this.events = next.params.events.map((event) => ({ ...event }));
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.rate = next.params.rate;
    this.capacity = next.params.capacity;
    this.policy = next.params.policy;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", {
      mode,
      frame: mode === "demo" ? 0 : this.frame,
      params: this.snapshot().params,
    });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frames = simulateStream(this.events, this.rate, this.capacity, this.policy);
    const frame = Math.max(0, Math.min(Math.round(n), frames.length - 1));
    this.commit("seek", {
      mode: this.mode,
      frame,
      params: this.snapshot().params,
    });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = simulateStream(this.events, this.rate, this.capacity, this.policy).length;
    this.playing = true;
    if (this.frame >= total - 1) this.advance(0, this.epoch);
    else this.schedule(total);
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule(total: number) {
    this.playback?.pause();
    if (this.frame >= total - 1) {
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
    const total = simulateStream(this.events, this.rate, this.capacity, this.policy).length;
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule(total);
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    const rate = this.source?.data.rate ?? 3;
    const capacity = this.source?.data.capacity ?? 1;
    const policy = this.source?.data.policy ?? "uniform";
    const frames = simulateStream(this.events, rate, capacity, policy);
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: frames.length - 1,
      params: { rate, capacity, policy },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  private updateParam(patch: Partial<StreamState["params"]>) {
    if (this.mode !== "interactive") return;
    const nextParams = { ...this.snapshot().params, ...patch };
    const frames = simulateStream(
      this.events,
      nextParams.rate,
      nextParams.capacity,
      nextParams.policy,
    );
    this.commit("param", {
      mode: this.mode,
      frame: frames.length - 1,
      params: nextParams,
    });
  }

  render() {
    const frames = simulateStream(this.events, this.rate, this.capacity, this.policy);
    const f = frames[Math.min(this.frame, frames.length - 1)];
    const total = this.events.length;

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
            data-policy="uniform"
            aria-pressed=${this.policy === "uniform" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => this.updateParam({ policy: "uniform" })}
          >
            均匀采样
          </button>
          <button
            data-policy="biased"
            aria-pressed=${this.policy === "biased" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => this.updateParam({ policy: "biased" })}
          >
            偏置采样
          </button>
          <label>
            速率 ${this.rate}
            <input
              type="range"
              min="1"
              max="6"
              .value=${String(this.rate)}
              ?disabled=${this.mode !== "interactive"}
              @input=${(e: Event) =>
                this.updateParam({ rate: Number((e.target as HTMLInputElement).value) })}
            />
          </label>
          <label>
            窗口 ${this.capacity}
            <input
              type="range"
              min="1"
              max="6"
              .value=${String(this.capacity)}
              ?disabled=${this.mode !== "interactive"}
              @input=${(e: Event) =>
                this.updateParam({ capacity: Number((e.target as HTMLInputElement).value) })}
            />
          </label>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      <div class="metrics">
        <div class="metric">
          <small>已到达 / 总数</small>
          <output data-stream-counts>${f.arrivedCount} / ${total}（保留 ${f.keptCount} + 丢弃 ${f.droppedCount}）</output>
        </div>
        <div class="metric">
          <small>总体真实均值</small>
          <output>${f.trueMean.toFixed(1)}</output>
        </div>
        <div class="metric">
          <small>采样均值与偏差</small>
          <output data-stream-bias>
            ${f.sampleMean === null
              ? "—"
              : `${f.sampleMean.toFixed(1)}（${f.biasDelta! >= 0 ? "+" : ""}${f.biasDelta!.toFixed(1)}）`}
          </output>
        </div>
      </div>

      <div class="bins" aria-label="分组保留分布">
        ${f.bins.map((b) => {
          const pct = total ? (b.keptCount / total) * 100 : 0;
          return html`<div class="bin-row" data-stream-bin=${b.group}>
            <span>组 ${b.group}</span>
            <div class="bin-track">
              <div class="bin-fill" style="width:${pct}%"></div>
            </div>
            <span>保留 ${b.keptCount} / 原 ${b.trueCount}</span>
          </div>`;
        })}
      </div>

      <div class="events" aria-label="逐事件去向">
        ${f.eventStates.map(
          (event) =>
            html`<span
              class="event-chip"
              data-stream-event=${event.id}
              data-status=${event.status}
              title=${`${event.id} · ${event.status}`}
              >${event.id}</span
            >`,
        )}
      </div>

      <div class="bar">
        <div class="group">
          <button
            ?disabled=${this.frame <= 0}
            @click=${() => this.seek(this.frame - 1)}
          >
            上一步
          </button>
          <button
            ?disabled=${this.frame >= frames.length - 1}
            @click=${() => this.seek(this.frame + 1)}
          >
            下一步
          </button>
          ${this.mode === "demo"
            ? html`<button @click=${() => (this.playing ? this.pause() : this.play())}>
                ${this.playing ? "暂停" : "播放"}
              </button>`
            : ""}
        </div>
        <span>第 ${this.frame + 1} / ${frames.length} 步${f.drained ? " · 无积压结束" : ""}</span>
      </div>
    </div>`;
  }
}

export function registerStreamSampling() {
  register("edu-stream-sampling", StreamSamplingPanel);
}
