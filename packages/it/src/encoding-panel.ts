import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { renderByteCells } from "./bit-grid";
import { validateInput } from "./contracts";
import { inspectBitmap, inspectUtf8 } from "./encoding";

export interface EncodingState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    adapter: "utf8" | "bitmap";
    text: string;
    width: number;
    height: number;
    bitDepth: 1 | 8 | 24;
    selectedByte: number;
    dots?: number[];
  };
}

export interface EncodingInput {
  version: 1;
  id: string;
  kind: "edu-encoding";
  config: { mode?: "interactive" | "demo" };
  data: {
    adapter?: "utf8" | "bitmap";
    text?: string;
    width?: number;
    height?: number;
    bitDepth?: 1 | 8 | 24;
    dots?: number[];
  };
  state?: EncodingState;
}

const DEFAULT_DOTS = [
  1, 1, 1, 1,
  1, 0, 0, 1,
  1, 0, 0, 1,
  1, 1, 1, 1,
];

export class EncodingPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    adapter: { state: true },
    text: { state: true },
    width: { state: true },
    height: { state: true },
    bitDepth: { state: true },
    selectedByte: { state: true },
    dots: { state: true },
    errorText: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare adapter: "utf8" | "bitmap";
  declare text: string;
  declare width: number;
  declare height: number;
  declare bitDepth: 1 | 8 | 24;
  declare selectedByte: number;
  declare dots: number[];
  declare errorText: string;

  interval = 900;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: EncodingInput;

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
    .status {
      background: var(--_edu-surface-alt);
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 13px;
      display: grid;
      gap: 4px;
    }
    .err {
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--_edu-err-soft);
      color: var(--_edu-danger-fg);
      font-size: 13px;
    }
    .dots {
      display: grid;
      grid-template-columns: repeat(4, 34px);
      gap: 4px;
    }
    .dot-cell {
      width: 34px;
      height: 34px;
      min-height: 34px;
      padding: 0;
      border-radius: 6px;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.adapter = "utf8";
    this.text = "中";
    this.width = 4;
    this.height = 4;
    this.bitDepth = 1;
    this.selectedByte = 0;
    this.dots = DEFAULT_DOTS.slice();
    this.errorText = "";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as EncodingInput;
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

  snapshot(): EncodingState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        adapter: this.adapter,
        text: this.text,
        width: this.width,
        height: this.height,
        bitDepth: this.bitDepth,
        selectedByte: this.selectedByte,
        dots: this.dots.slice(),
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

  set input(v: EncodingInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.errorText = err.message;
      this.emit("error", "validate", err);
      return;
    }
    const nextAdapter = v.state?.params.adapter ?? v.data.adapter ?? "utf8";
    const nextText = v.state?.params.text ?? v.data.text ?? "中";
    const nextW = v.state?.params.width ?? v.data.width ?? 4;
    const nextH = v.state?.params.height ?? v.data.height ?? 4;
    const nextDepth = v.state?.params.bitDepth ?? v.data.bitDepth ?? 1;
    const nextDots = (v.state?.params.dots ?? v.data.dots ?? DEFAULT_DOTS).slice();
    try {
      inspectUtf8(nextText);
      inspectBitmap(nextW, nextH, nextDepth, nextDots);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "编码参数非法";
      this.errorText = msg;
      this.emit("error", "validate", { code: "ENCODING", path: "data", message: msg });
      return;
    }
    this.epoch++;
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = v.state?.frame ?? 0;
    this.adapter = nextAdapter;
    this.text = nextText;
    this.width = nextW;
    this.height = nextH;
    this.bitDepth = nextDepth;
    this.selectedByte = v.state?.params.selectedByte ?? 0;
    this.dots = nextDots;
    this.errorText = "";
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: EncodingState) {
    try {
      inspectUtf8(next.params.text);
      inspectBitmap(
        next.params.width,
        next.params.height,
        next.params.bitDepth,
        next.params.dots,
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : "编码输入非法";
      this.errorText = msg;
      this.emit("error", action, { code: "ENCODING", path: "params", message: msg });
      return;
    }
    this.errorText = "";
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.adapter = next.params.adapter;
    this.text = next.params.text;
    this.width = next.params.width;
    this.height = next.params.height;
    this.bitDepth = next.params.bitDepth;
    this.selectedByte = next.params.selectedByte;
    if (next.params.dots) this.dots = next.params.dots.slice();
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
        ? frame === 0
          ? { adapter: "utf8" as const, text: "中", width: 4, height: 4, bitDepth: 1 as const, selectedByte: 0, dots: DEFAULT_DOTS.slice() }
          : frame === 1
            ? { adapter: "bitmap" as const, text: "中", width: 4, height: 4, bitDepth: 1 as const, selectedByte: 0, dots: DEFAULT_DOTS.slice() }
            : { adapter: "bitmap" as const, text: "中", width: 8, height: 8, bitDepth: 24 as const, selectedByte: 0, dots: DEFAULT_DOTS.slice() }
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
    this.dots = (this.source?.data.dots ?? DEFAULT_DOTS).slice();
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        adapter: this.source?.data.adapter ?? "utf8",
        text: this.source?.data.text ?? "中",
        width: this.source?.data.width ?? 4,
        height: this.source?.data.height ?? 4,
        bitDepth: this.source?.data.bitDepth ?? 1,
        selectedByte: 0,
        dots: this.dots.slice(),
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const utf8 = inspectUtf8(this.text, this.selectedByte);
    const bmp = inspectBitmap(this.width, this.height, this.bitDepth, this.dots);
    const cells =
      this.adapter === "utf8"
        ? utf8.bytes.map((b, i) => ({
            index: i,
            byte: b,
            bits: utf8.bits[i],
            label: utf8.singleByteDecodeOk ? "可单字节解码" : "多字节片段",
          }))
        : bmp.sampleBytes.map((b, i) => ({
            index: i,
            byte: b,
            bits: b.toString(2).padStart(8, "0"),
            label: `${this.bitDepth}bpp`,
          }));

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
            data-adapter="utf8"
            aria-pressed=${this.adapter === "utf8" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("adapter", {
                mode: this.mode,
                frame: this.frame,
                params: { ...this.snapshot().params, adapter: "utf8", selectedByte: 0 },
              })}
          >
            字符适配器 (UTF-8)
          </button>
          <button
            data-adapter="bitmap"
            aria-pressed=${this.adapter === "bitmap" ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("adapter", {
                mode: this.mode,
                frame: this.frame,
                params: { ...this.snapshot().params, adapter: "bitmap", selectedByte: 0 },
              })}
          >
            像素适配器 (位图)
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${this.errorText ? html`<div class="err" role="alert">${this.errorText}</div>` : ""}

      ${this.adapter === "utf8"
        ? html`<div class="group">
              <label>
                输入文本
                <input
                  data-utf8-input
                  size="10"
                  ?disabled=${this.mode !== "interactive"}
                  .value=${this.text}
                  @change=${(e: Event) =>
                    this.commit("text", {
                      mode: this.mode,
                      frame: this.frame,
                      params: {
                        ...this.snapshot().params,
                        text: (e.target as HTMLInputElement).value,
                        selectedByte: 0,
                      },
                    })}
                />
              </label>
              <span data-utf8-count>共 ${utf8.byteCount} 字节（${utf8.byteCount * 8} 位）</span>
            </div>
            ${renderByteCells(cells, this.selectedByte, (i) =>
              this.commit("select-byte", {
                mode: this.mode,
                frame: this.frame,
                params: { ...this.snapshot().params, selectedByte: i },
              }),
            )}
            <div class="status">
              ${utf8.singleByteError
                ? html`<div class="err" data-utf8-error>${utf8.singleByteError}</div>`
                : html`<strong>单字节 ASCII 解码成功</strong>`}
            </div>`
        : html`<div class="group">
              ${([1, 8, 24] as const).map(
                (d) => html`<button
                  data-depth=${d}
                  aria-pressed=${this.bitDepth === d ? "true" : "false"}
                  ?disabled=${this.mode !== "interactive"}
                  @click=${() =>
                    this.commit("depth", {
                      mode: this.mode,
                      frame: this.frame,
                      params: {
                        ...this.snapshot().params,
                        bitDepth: d,
                        width: d === 1 ? 4 : 8,
                        height: d === 1 ? 4 : 8,
                      },
                    })}
                >
                  ${d}-bit ${d === 1 ? "黑白点阵" : d === 8 ? "灰度" : "RGB 彩色"}
                </button>`,
              )}
            </div>
            ${this.bitDepth === 1 && this.width === 4 && this.height === 4
              ? html`<div class="dots" aria-label="4x4 黑白点阵">
                  ${this.dots.map(
                    (v, idx) => html`<button
                      class="dot-cell"
                      aria-pressed=${v ? "true" : "false"}
                      ?disabled=${this.mode !== "interactive"}
                      style="background:${v ? "var(--_edu-stage)" : "var(--_edu-surface)"};color:${v ? "var(--_edu-stage-fg)" : "var(--_edu-text)"}"
                      @click=${() => {
                        const next = this.dots.slice();
                        next[idx] = v ? 0 : 1;
                        this.commit("dots", {
                          ...this.snapshot(),
                          params: { ...this.snapshot().params, dots: next },
                        });
                      }}
                    >
                      ${v}
                    </button>`,
                  )}
                </div>`
              : ""}
            ${renderByteCells(cells, this.selectedByte, (i) =>
              this.commit("select-byte", {
                mode: this.mode,
                frame: this.frame,
                params: { ...this.snapshot().params, selectedByte: i },
              }),
            )}
            <div class="status" data-bitmap-summary>
              <strong>${bmp.width}×${bmp.height} · ${bmp.bitDepth} 位深</strong>
              <span>总像素 ${bmp.totalPixels} · 总位数 ${bmp.totalBits} bit · 总字节 ${bmp.totalBytes} B</span>
            </div>`}
    </div>`;
  }
}

export function registerEncoding() {
  register("edu-encoding", EncodingPanel);
}
