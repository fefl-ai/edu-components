import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { sequenceTrace } from "./sequence";

export interface SequenceState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    first: string;
    second: string;
    convertInt: boolean;
  };
}

export interface SequenceInput {
  version: 1;
  id: string;
  kind: "edu-sequence";
  config: { mode?: "interactive" | "demo" };
  data: {
    first?: string;
    second?: string;
    convertInt?: boolean;
  };
  state?: SequenceState;
}

export class SequencePanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    first: { state: true },
    second: { state: true },
    convertInt: { state: true },
    errorText: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare first: string;
  declare second: string;
  declare convertInt: boolean;
  declare errorText: string;

  interval = 750;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: SequenceInput;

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
    button,
    input {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 10px;
      border-radius: 9px;
      border: 1px solid var(--_edu-border);
      background: var(--_edu-surface-alt);
      color: inherit;
    }
    button {
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--_edu-accent);
      color: var(--_edu-on-accent);
      border-color: var(--_edu-accent);
    }
    button:disabled,
    input:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .grid {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 12px;
      align-items: start;
    }
    @media (max-width: 820px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    pre {
      margin: 0;
      padding: 12px;
      border-radius: 12px;
      background: var(--_edu-stage);
      color: var(--_edu-stage-fg);
      font: 13px/1.7 ui-monospace, Consolas, monospace;
    }
    .code-line {
      display: block;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .code-line.is-active {
      background: var(--_edu-accent-soft);
      color: var(--_edu-stage-fg);
    }
    .aside {
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 12px;
      padding: 12px;
      display: grid;
      gap: 8px;
      font-size: 13px;
    }
    .err {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--_edu-err-soft);
      color: var(--_edu-danger-fg);
      font-size: 13px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.first = "12";
    this.second = "3";
    this.convertInt = false;
    this.errorText = "";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as SequenceInput;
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

  snapshot(): SequenceState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        first: this.first,
        second: this.second,
        convertInt: this.convertInt,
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

  set input(v: SequenceInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.errorText = err.message;
      this.emit("error", "validate", err);
      return;
    }
    const nextFirst = v.state?.params.first ?? v.data.first ?? "12";
    const nextSecond = v.state?.params.second ?? v.data.second ?? "3";
    const nextConvert = v.state?.params.convertInt ?? v.data.convertInt ?? false;
    let trace;
    try {
      trace = sequenceTrace([nextFirst, nextSecond], nextConvert);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "输入非法";
      this.errorText = msg;
      this.emit("error", "validate", { code: "INPUT", path: "data", message: msg });
      return;
    }
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame = v.state?.frame ?? 0;
    if (nextFrame >= trace.length) {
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
    this.first = nextFirst;
    this.second = nextSecond;
    this.convertInt = nextConvert;
    this.mode = nextMode;
    this.frame = nextFrame;
    this.errorText = "";
    if (this.playing) this.schedule(trace.length);
  }

  private commit(action: string, next: SequenceState) {
    try {
      sequenceTrace(
        [next.params.first, next.params.second],
        next.params.convertInt,
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : "输入不能为空";
      this.errorText = msg;
      this.emit("error", action, { code: "INPUT", path: "params", message: msg });
      return;
    }
    this.errorText = "";
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.first = next.params.first;
    this.second = next.params.second;
    this.convertInt = next.params.convertInt;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const trace = sequenceTrace([this.first, this.second], this.convertInt);
    const frame = Math.max(0, Math.min(Math.round(n), trace.length - 1));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = sequenceTrace([this.first, this.second], this.convertInt).length;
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
    const total = sequenceTrace([this.first, this.second], this.convertInt).length;
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule(total);
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        first: this.source?.data.first ?? "12",
        second: this.source?.data.second ?? "3",
        convertInt: this.source?.data.convertInt ?? false,
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const trace = sequenceTrace([this.first, this.second], this.convertInt);
    const f = trace[Math.min(this.frame, trace.length - 1)];
    const lines = [
      "a = input()",
      "b = input()",
      this.convertInt ? "ans = int(a) + int(b)" : "ans = a + b",
      "print(ans)",
    ];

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
          <label>
            输入 1
            <input
              data-seq-a
              size="6"
              ?disabled=${this.mode !== "interactive"}
              .value=${this.first}
              @change=${(e: Event) =>
                this.commit("param", {
                  mode: this.mode,
                  frame: 0,
                  params: {
                    ...this.snapshot().params,
                    first: (e.target as HTMLInputElement).value,
                  },
                })}
            />
          </label>
          <label>
            输入 2
            <input
              data-seq-b
              size="6"
              ?disabled=${this.mode !== "interactive"}
              .value=${this.second}
              @change=${(e: Event) =>
                this.commit("param", {
                  mode: this.mode,
                  frame: 0,
                  params: {
                    ...this.snapshot().params,
                    second: (e.target as HTMLInputElement).value,
                  },
                })}
            />
          </label>
          <button
            data-seq-convert
            aria-pressed=${this.convertInt ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("convert", {
                mode: this.mode,
                frame: 0,
                params: {
                  ...this.snapshot().params,
                  convertInt: !this.convertInt,
                },
              })}
          >
            ${this.convertInt ? "已启用 int() 数值相加" : "字符串拼接 (启用 int())"}
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${this.errorText ? html`<div class="err" role="alert">${this.errorText}</div>` : ""}

      <div class="grid">
        <pre>${lines.map(
          (line, idx) => html`<span
            class="code-line ${f.line === idx ? "is-active" : ""}"
          >${f.line === idx ? "▶ " : "  "}${idx + 1}. ${line}</span>`,
        )}</pre>
        <div class="aside">
          <strong>${f.label}</strong>
          <div data-seq-queue>
            待消费输入队列：${f.remainingInputs.length ? f.remainingInputs.join(", ") : "（已全部消费）"}
          </div>
          <div data-seq-vars>
            变量绑定：${Object.entries(f.vars).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(" · ") || "—"}
          </div>
          <div data-seq-out>
            标准输出：${f.out.length ? f.out.join("\n") : "—"}
          </div>
          ${f.error ? html`<div class="err">${f.error}</div>` : ""}
        </div>
      </div>

      <div class="bar">
        <div class="group">
          <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
            上一步
          </button>
          <button
            ?disabled=${this.frame >= trace.length - 1}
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
        <span>第 ${this.frame + 1} / ${trace.length} 步</span>
      </div>
    </div>`;
  }
}

export function registerSequence() {
  register("edu-sequence", SequencePanel);
}
