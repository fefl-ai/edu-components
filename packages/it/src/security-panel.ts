import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html } from "lit";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import { inspectSecurity } from "./security";

export interface SecurityState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    plaintext: string;
    shift: number;
    tampered: boolean;
    password: string;
  };
}

export interface SecurityInput {
  version: 1;
  id: string;
  kind: "edu-security";
  config: { mode?: "interactive" | "demo" };
  data: {
    plaintext?: string;
    shift?: number;
    tampered?: boolean;
    password?: string;
  };
  state?: SecurityState;
}

export class SecurityPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    plaintext: { state: true },
    shift: { state: true },
    tampered: { state: true },
    password: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare plaintext: string;
  declare shift: number;
  declare tampered: boolean;
  declare password: string;

  interval = 900;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: SecurityInput;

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
    .card {
      background: var(--_edu-surface-alt);
      border: 1px solid var(--_edu-border);
      border-radius: 12px;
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
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.plaintext = "Hello";
    this.shift = 3;
    this.tampered = false;
    this.password = "Abc@2026";
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as SecurityInput;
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

  snapshot(): SecurityState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        plaintext: this.plaintext,
        shift: this.shift,
        tampered: this.tampered,
        password: this.password,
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

  set input(v: SecurityInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const p = v.state?.params.plaintext ?? v.data.plaintext ?? "Hello";
    const s = v.state?.params.shift ?? v.data.shift ?? 3;
    const t = v.state?.params.tampered ?? v.data.tampered ?? false;
    const pw = v.state?.params.password ?? v.data.password ?? "Abc@2026";
    inspectSecurity(p, s, t, pw);
    this.epoch++;
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = v.state?.frame ?? 0;
    this.plaintext = p;
    this.shift = s;
    this.tampered = t;
    this.password = pw;
    if (this.playing) this.schedule();
  }

  private commit(action: string, next: SecurityState) {
    inspectSecurity(
      next.params.plaintext,
      next.params.shift,
      next.params.tampered,
      next.params.password,
    );
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.plaintext = next.params.plaintext;
    this.shift = next.params.shift;
    this.tampered = next.params.tampered;
    this.password = next.params.password;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), 1));
    const params =
      this.mode === "demo"
        ? { ...this.snapshot().params, tampered: frame === 1 }
        : this.snapshot().params;
    this.commit("seek", { mode: this.mode, frame, params });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame >= 1) this.advance(0, this.epoch);
    else this.schedule();
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule() {
    this.playback?.pause();
    if (this.frame >= 1) {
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
        plaintext: this.source?.data.plaintext ?? "Hello",
        shift: this.source?.data.shift ?? 3,
        tampered: this.source?.data.tampered ?? false,
        password: this.source?.data.password ?? "Abc@2026",
      },
    });
  }

  dispose() {
    this.epoch++;
    this.pause();
  }

  render() {
    const res = inspectSecurity(
      this.plaintext,
      this.shift,
      this.tampered,
      this.password,
    );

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
            明文
            <input
              data-sec-plain
              size="10"
              ?disabled=${this.mode !== "interactive"}
              .value=${this.plaintext}
              @change=${(e: Event) => {
                const v = (e.target as HTMLInputElement).value.trim() || "Hello";
                this.commit("plain", {
                  mode: this.mode,
                  frame: this.frame,
                  params: { ...this.snapshot().params, plaintext: v },
                });
              }}
            />
          </label>
          <button
            data-sec-tamper
            aria-pressed=${this.tampered ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${() =>
              this.commit("tamper", {
                mode: this.mode,
                frame: this.frame,
                params: { ...this.snapshot().params, tampered: !this.tampered },
              })}
          >
            ${this.tampered ? "取消中间人篡改" : "模拟中间人篡改 (+!)"}
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      <div class="card">
        <strong>密码强度估算（${this.password}）：${res.strengthLabel}（约 ${res.strengthBits} bit 熵）</strong>
        <span>凯撒移位 (${this.shift}) 密文：<code>${res.caesarCipher}</code></span>
        <span>非对称公钥密文：<code>${res.publicEncrypted}</code> · 仅用公钥无法解密（需配套私钥还原为 ${res.privateKeyDecrypts}）</span>
      </div>

      <div class=${res.signatureValid ? "card" : "err"} data-sec-verify>
        <div>原始摘要 (FNV-1a)：<code>${res.digestHex}</code></div>
        <div>收到摘要：<code>${res.tamperedDigestHex}</code></div>
        <strong>${res.signatureValid ? "验签通过：消息未被篡改" : "验签失败：检测到 1 字符篡改，摘要雪崩变化！"}</strong>
      </div>
    </div>`;
  }
}

export function registerSecurity() {
  register("edu-security", SecurityPanel);
}
