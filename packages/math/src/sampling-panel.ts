import { Sampling3DStage } from "./sampling-3d.ts";
import { themeFromHost } from "./core-3d.ts";
import { PlaybackController } from "./core-playback.ts";
import { withErrorCard } from "./core-error-card.ts";
import { LitElement, css, html, svg } from "lit";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import {
  simulateSampling,
  type SamplingPolicy,
} from "./sampling.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";

export interface MathSamplingState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    populationMean: number;
    biasStrength: number;
    sampleSize: number;
    seed: number;
    policy: SamplingPolicy;
  };
}

export type MathSamplingInput = MathComponentInput<"edu-math-sampling">;

export class MathSamplingPanel extends withErrorCard(LitElement) {
  static styles = [mathTokensStyles, css`
    .stage-3d { position: relative; height: clamp(230px, 32vw, 300px); border-radius: 12px; overflow: hidden; border: 1px solid var(--_edu-border); background: var(--_edu-stage); }
    .stage-3d-hint { position: absolute; left: 10px; top: 8px; padding: 3px 9px; border-radius: 999px; background: var(--_edu-control-bg); border: 1px solid var(--_edu-border); font-size: 11px; color: var(--_edu-muted); pointer-events: none; }
    .stage-3d-toggle { display: inline-flex; gap: 4px; align-items: center; }
    .stage-3d-toggle button { min-height: 28px; padding: 2px 9px; font-size: 12px; }
    :host([data-classroom]) .stage-3d { height: 220px; }
    :host([data-classroom]) .panel { padding: 10px 12px; gap: 6px; }
    :host([data-classroom]) .metrics { display: none; }
  `];

  static properties = {
    view3d: { state: true },
    webglFailed: { state: true },
    mode: { type: String },
    populationMean: { state: true },
    biasStrength: { state: true },
    sampleSize: { state: true },
    seed: { state: true },
    policy: { state: true },
    frame: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare populationMean: number;
  declare biasStrength: number;
  declare sampleSize: number;
  declare seed: number;
  declare policy: SamplingPolicy;
  declare frame: number;

  private source: MathSamplingInput | null = null;
  private seq = 0;
  private stage3d?: Sampling3DStage;
  private themeObs?: MutationObserver;
  private lastRes?: ReturnType<typeof simulateSampling>;
  declare view3d: boolean;
  declare webglFailed: boolean;
  private playback = new PlaybackController(this, {
    tick: () => {
      if (this.frame >= this.sampleSize - 1) return false;
      this.seek(this.frame + 1);
      return true;
    }, interval: 90,
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.populationMean = 60;
    this.biasStrength = 15;
    this.sampleSize = 120;
    this.seed = 42;
    this.policy = "uniform";
    this.frame = 119;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  private emit(kind: "intent" | "change" | "error", action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-math-sampling",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): MathSamplingState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        populationMean: this.populationMean,
        biasStrength: this.biasStrength,
        sampleSize: this.sampleSize,
        seed: this.seed,
        policy: this.policy,
      },
    };
  }

  set input(v: MathSamplingInput) {
    const err = validateMathInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const params = {
      populationMean: v.state?.params.populationMean ?? v.data.populationMean,
      biasStrength: v.state?.params.biasStrength ?? v.data.biasStrength,
      sampleSize: v.state?.params.sampleSize ?? v.data.sampleSize,
      seed: v.state?.params.seed ?? v.data.seed,
      policy: v.state?.params.policy ?? v.data.policy,
    };
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const nextFrame =
      v.state?.frame ?? (nextMode === "demo" ? 0 : params.sampleSize - 1);
    if (nextFrame >= params.sampleSize) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "帧超出样本范围",
      });
      return;
    }
    this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.populationMean = params.populationMean;
    this.biasStrength = params.biasStrength;
    this.sampleSize = params.sampleSize;
    this.seed = params.seed;
    this.policy = params.policy;
    this.frame = nextFrame;
  }

  private commit(action: string, next: MathSamplingState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.populationMean = next.params.populationMean;
    this.biasStrength = next.params.biasStrength;
    this.sampleSize = next.params.sampleSize;
    this.seed = next.params.seed;
    this.policy = next.params.policy;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: "interactive" | "demo") {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    this.commit("mode", {
      ...this.snapshot(),
      mode,
      frame: mode === "demo" ? 0 : this.sampleSize - 1,
    });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frame = Math.max(0, Math.min(Math.round(n), this.sampleSize - 1));
    this.commit("seek", { ...this.snapshot(), frame });
  }

  get playing() {
    return this.playback.playing;
  }

  play() {
    if (this.playback.playing || !this.isConnected) return;
    if (this.frame >= this.sampleSize - 1) this.seek(0);
    this.playback.play();
  }

  pause() {
    this.playback.pause();
  }

  reset() {
    this.pause();
    if (this.source) {
      this.input = this.source;
      return;
    }
    this.commit("reset", {
      mode: "interactive",
      frame: 119,
      params: {
        populationMean: 60,
        biasStrength: 15,
        sampleSize: 120,
        seed: 42,
        policy: "uniform",
      },
    });
  }

  private sync3D() {
    if (!this.view3d || this.webglFailed) {
      this.stage3d?.dispose();
      this.stage3d = undefined;
      return;
    }
    const host = this.renderRoot.querySelector("[data-edu-3d]") as HTMLElement | null;
    if (!host) return;
    if (!this.stage3d) {
      try {
        this.stage3d = new Sampling3DStage(host, themeFromHost(this));
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastRes) {
      this.stage3d.setData(this.lastRes, this.policy, this.frame);
    }
  }

  protected firstUpdated() {
    this.themeObs = new MutationObserver(() => this.stage3d?.setTheme(themeFromHost(this)));
    this.themeObs.observe(this, { attributes: true, attributeFilter: ["theme"] });
    this.sync3D();
  }

  protected updated() {
    this.sync3D();
  }

  dispose() {
    this.pause();
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
  }

  render() {
    const res = this.lastRes = simulateSampling({
      populationMean: this.populationMean,
      biasStrength: this.biasStrength,
      sampleSize: this.sampleSize,
      seed: this.seed,
      policy: this.policy,
    });
    const idx = Math.max(0, Math.min(this.frame, res.steps.length - 1));
    const current = res.steps[idx];

    const w = 640;
    const h = 220;
    const padL = 44;
    const padR = 16;
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const yMin = 0;
    const yMax = 110;
    const toX = (i: number) =>
      padL + (plotW * i) / Math.max(1, res.steps.length - 1);
    const toY = (v: number) =>
      padT + plotH - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;

    const polyPoints = res.steps
      .slice(0, idx + 1)
      .map((s, i) => `${toX(i).toFixed(1)},${toY(s.runningMean).toFixed(1)}`)
      .join(" ");
    const popY = toY(this.populationMean);
    const curX = toX(idx);
    const curY = toY(current.runningMean);
    const smallEnd = toX(Math.min(4, res.steps.length - 1));
    const biasedAlert = this.policy === "biased";

    return html`
      <div class="panel">
        <div class="bar">
          <div class="group" role="group" aria-label="抽样策略">
            <button
              data-policy="uniform"
              aria-pressed=${this.policy === "uniform"}
              @click=${() =>
                this.commit("policy", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, policy: "uniform" },
                })}
            >
              均匀随机抽样
            </button>
            <button
              data-policy="biased"
              aria-pressed=${this.policy === "biased"}
              @click=${() =>
                this.commit("policy", {
                  ...this.snapshot(),
                  params: { ...this.snapshot().params, policy: "biased" },
                })}
            >
              偏置抽样反例
            </button>
          </div>
          <div class="group">
            <button ?disabled=${idx <= 0} @click=${() => this.seek(idx - 1)}>
              上一步
            </button>
            <button @click=${() => (this.playing ? this.pause() : this.play())}>
              ${this.playing ? "暂停" : "播放"}
            </button>
            <button
              ?disabled=${idx >= res.steps.length - 1}
              @click=${() => this.seek(res.steps.length - 1)}
            >
              末帧
            </button>
          </div>
        </div>

        <div class="bar">
          <label class="slider">
            <span>总体均值</span>
            <input
              type="range"
              min="20"
              max="80"
              step="1"
              .value=${String(this.populationMean)}
              @input=${(e: Event) =>
                this.commit("populationMean", {
                  ...this.snapshot(),
                  params: {
                    ...this.snapshot().params,
                    populationMean: Number((e.target as HTMLInputElement).value),
                  },
                })}
            />
            <output>${this.populationMean}</output>
          </label>
          <label class="slider">
            <span>偏置强度</span>
            <input
              type="range"
              min="5"
              max="30"
              step="1"
              .value=${String(this.biasStrength)}
              @input=${(e: Event) =>
                this.commit("biasStrength", {
                  ...this.snapshot(),
                  params: {
                    ...this.snapshot().params,
                    biasStrength: Number((e.target as HTMLInputElement).value),
                  },
                })}
            />
            <output>+${this.biasStrength}</output>
          </label>
          <label class="slider">
            <span>样本量</span>
            <input
              type="range"
              min="20"
              max="200"
              step="10"
              .value=${String(this.sampleSize)}
              @input=${(e: Event) => {
                const sampleSize = Number((e.target as HTMLInputElement).value);
                this.commit("sampleSize", {
                  ...this.snapshot(),
                  frame: Math.min(idx, sampleSize - 1),
                  params: { ...this.snapshot().params, sampleSize },
                });
              }}
            />
            <output>${this.sampleSize}</output>
          </label>
        </div>

        ${this.webglFailed ? "" : html`
          <div class="bar" style="justify-content:flex-end;gap:6px">
            <div class="stage-3d-toggle">
              <button aria-pressed=${this.view3d} @click=${() => { this.view3d = true; }}>3D 视图</button>
              <button aria-pressed=${!this.view3d} @click=${() => { this.view3d = false; }}>2D 视图</button>
              ${this.view3d ? html`<button @click=${() => this.stage3d?.resetCamera()}>复位视角</button>` : ""}
            </div>
          </div>
          ${this.view3d ? html`<div class="stage-3d"><div data-edu-3d style="width:100%;height:100%"></div><span class="stage-3d-hint">3D 交互 · 拖拽旋转 · 滚轮缩放</span></div>` : ""}
        `}
        <div class="stage" style=${this.view3d && !this.webglFailed ? "display:none" : ""}>
          <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="样本累计均值收敛图">
            ${svg`
              <rect x=${padL} y=${padT} width=${Math.max(0, smallEnd - padL)} height=${plotH} fill="var(--_edu-warn-soft)" />
              <line x1=${padL} y1=${popY} x2=${w - padR} y2=${popY} stroke="var(--_edu-done)" stroke-width="2" stroke-dasharray="6 4" />
              <text x=${padL + 6} y=${popY - 6} fill="var(--_edu-done)" font-size="12">总体均值 ${this.populationMean}</text>
              <polyline fill="none" stroke=${biasedAlert ? "var(--_edu-err)" : "var(--_edu-accent-bright)"} stroke-width="2.5" points=${polyPoints} />
              <circle cx=${curX} cy=${curY} r="5" fill="var(--_edu-warn)" />
              <text x=${padL} y=${h - 6} fill="var(--_edu-muted)" font-size="11">前5次小样本波动区 · 步数 ${current.step}/${this.sampleSize}</text>
            `}
          </svg>
        </div>

        <div class="metrics">
          <div class="metric">
            <small>当前步 / 总样本</small>
            <output>${current.step} / ${this.sampleSize}</output>
          </div>
          <div class="metric">
            <small>本次抽样值</small>
            <output>${current.value.toFixed(1)}</output>
          </div>
          <div class="metric">
            <small>累计样本均值</small>
            <output>${current.runningMean.toFixed(2)}</output>
          </div>
          <div class="metric">
            <small>与总体均值偏差</small>
            <output>${current.deviation >= 0 ? "+" : ""}${current.deviation.toFixed(2)}</output>
          </div>
        </div>

        <div class=${biasedAlert ? "err" : "status"} data-sampling-status>
          <strong
            >${biasedAlert
              ? "偏置抽样反例：样本只在高值群体抽取，增大样本量仍系统性偏高"
              : current.step <= 5
                ? "小样本阶段：前 5 次均值波动大，不可过早下结论"
                : "大数定律：均匀抽样下，样本量越大累计均值越趋近总体均值"}</strong
          >
        </div>
      </div>
    `;
  }
}

export function registerMathSampling() {
  registerMathElement("edu-math-sampling", MathSamplingPanel);
}
