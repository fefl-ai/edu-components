import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { inspectBinary8421 } from "./binary";
import { renderByteCells } from "./bit-grid";
import { validateInput } from "./contracts";

export interface BinaryState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    bits: number[];
    flipped: number[];
  };
}

export interface BinaryInput {
  version: 1;
  id: string;
  kind: "edu-binary";
  config: { mode?: "interactive" | "demo" };
  data: {
    bits?: number[];
    flipped?: number[];
  };
  state?: BinaryState;
}

const WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];

export class BinaryPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    bits: { state: true },
    flipped: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare bits: number[];
  declare flipped: number[];

  interval = 900;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: BinaryInput;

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
    .weights {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: clamp(2px, 1vw, 6px);
    }
    .weights button {
      min-width: 0;
      padding-inline: 0;
      min-height: 44px;
    }
    .bit-btn {
      display: grid;
      gap: 2px;
      text-align: center;
      padding: 6px 4px;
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
    .err {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--_edu-err-soft);
      color: var(--_edu-danger-fg);
      font-size: 13px;
    }
    .bit-btn strong {
      transition: transform 300ms var(--_edu-ease);
      transform: perspective(200px) rotateX(0);
    }
    .bit-btn[aria-pressed="true"] strong { transform: perspective(200px) rotateX(360deg); }
    .bit-btn[data-flipped] { outline: 3px dashed var(--_edu-swap); outline-offset: -3px; }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.bits = [0, 0, 1, 0, 1, 0, 1, 0]; // 42
    this.flipped = [];
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as BinaryInput;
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

  snapshot(): BinaryState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { bits: this.bits.slice(), flipped: this.flipped.slice() },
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

  set input(v: BinaryInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextBits = v.state?.params.bits ?? v.data.bits ?? [0, 0, 1, 0, 1, 0, 1, 0];
    const nextFlipped = v.state?.params.flipped ?? v.data.flipped ?? [];
    inspectBinary8421(nextBits, nextFlipped);
    this.epoch++;
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = v.state?.frame ?? 0;
    this.bits = nextBits.slice();
    this.flipped = nextFlipped.slice();
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: BinaryState) {
    inspectBinary8421(next.params.bits, next.params.flipped);
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.bits = next.params.bits.slice();
    this.flipped = next.params.flipped.slice();
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), 2));
    const params =
      this.mode === "demo"
        ? {
            bits: [0, 0, 1, 0, 1, 0, 1, 0],
            flipped: frame === 0 ? [] : frame === 1 ? [7] : [6, 7],
          }
        : this.snapshot().params;
    this.commit("seek", { mode: this.mode, frame, params });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame >= 2) this.advance(0, this.epoch);
    else this.schedule();
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule() {
    this.playback?.pause();
    if (this.frame >= 2) {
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
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        bits: this.source?.data.bits ?? [0, 0, 1, 0, 1, 0, 1, 0],
        flipped: this.source?.data.flipped ?? [],
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const res = inspectBinary8421(this.bits, this.flipped);
    const rxVal = parseInt(res.receivedBits.join(""), 2);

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
            data-flip-1
            aria-pressed=${this.flipped.length === 1 ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("flip", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  bits: this.bits,
                  flipped: this.flipped.length === 1 ? [] : [7],
                },
              })}
          >
            模拟翻转 1 位
          </button>
          <button
            data-flip-2
            aria-pressed=${this.flipped.length === 2 ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("flip", {
                mode: this.mode,
                frame: this.frame,
                params: {
                  bits: this.bits,
                  flipped: this.flipped.length === 2 ? [] : [6, 7],
                },
              })}
          >
            模拟翻转 2 位（漏检反例）
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      <div class="weights" aria-label="8421 位权开关">
        ${this.bits.map(
          (b, i) => html`<button
            class="bit-btn"
            data-bit-idx=${i}
            ?data-flipped=${this.flipped.includes(i)}
            aria-pressed=${b ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() => {
              const next = this.bits.slice();
              next[i] = b ? 0 : 1;
              this.commit("bit", {
                mode: this.mode,
                frame: this.frame,
                params: { bits: next, flipped: this.flipped },
              });
            }}
          >
            <small>${WEIGHTS[i]}</small>
            <strong>${b}</strong>
          </button>`,
        )}
      </div>

      <div class="status">
        <strong data-bin-dec>十进制：${res.decimal}</strong>
        <span>二进制：${res.binary}</span>
        <span>十六进制：${res.hex}</span>
        <span>偶校验位：${res.expectedParity}</span>
      </div>

      ${renderByteCells(
        [
          { index: 0, byte: res.decimal, bits: res.binary, label: "发送端" },
          { index: 1, byte: rxVal, bits: res.receivedBits.join(""), label: "接收端" },
        ],
        null,
        () => {},
      )}

      <div class=${res.parityOk ? "status" : "err"} data-parity-status>
        <strong>${res.message}</strong>
      </div>
    </div>`;
  }
}

export function registerBinary() {
  register("edu-binary", BinaryPanel);
}
