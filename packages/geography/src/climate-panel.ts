import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { geographyTokensStyles, registerGeographyElement } from "./tokens.ts";
import {
  validateGeographyInput,
  type GeographyComponentInput,
} from "./contracts.ts";
import {
  CLIMATE_DEFAULT_PARAMS,
  CLIMATE_PRESETS,
  evaluateClimate,
  type ClimateParams,
  type ClimatePresetId,
} from "./climate.ts";

export interface GeographyClimateState {
  mode: "interactive" | "demo";
  frame: number;
  params: ClimateParams;
}

export type GeographyClimateInput = GeographyComponentInput<"edu-geo-climate">;

const PRESET_LABELS: Record<ClimatePresetId, string> = {
  "tropical-rainforest": "热带雨林",
  "mediterranean-north": "地中海(北)",
  "mediterranean-south": "地中海(南)",
  "temperate-monsoon": "温带季风",
  "temperate-maritime": "温带海洋",
  "tropical-desert": "热带沙漠",
};

const DEMO_FRAMES: {
  id: string;
  label: string;
  question: string;
  params: ClimateParams;
}[] = [
  {
    id: "med-north",
    label: "北半球地中海",
    question: "7 月高温少雨、1 月温和多雨，为何被称为“雨热不同期”？",
    params: { preset: "mediterranean-north", tempOffsetC: 0, rainScale: 1 },
  },
  {
    id: "med-south",
    label: "南半球地中海反例",
    question: "同为地中海气候，为什么 7 月气温最低且多雨？",
    params: { preset: "mediterranean-south", tempOffsetC: 0, rainScale: 1 },
  },
  {
    id: "monsoon",
    label: "温带季风对照",
    question: "7 月高温同时降水集中，与地中海气候有何本质差异？",
    params: { preset: "temperate-monsoon", tempOffsetC: 0, rainScale: 1 },
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

export class ClimatePanel extends withErrorCard(LitElement) {
  static styles = [
    geographyTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel {
        padding: 12px;
        gap: 10px;
      }
      .panel-head,
      .demo-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
      }
      .scene-title {
        margin: 0;
        font-size: 18px;
      }
      .scene-note {
        color: var(--_edu-muted);
        font-size: 13px;
      }
      .workspace {
        display: grid;
        grid-template-columns: minmax(280px, 0.78fr) minmax(380px, 1.22fr);
        gap: 12px;
        align-items: start;
      }
      .card {
        display: grid;
        gap: 10px;
        padding: 12px;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .preset-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .stage-shell {
        display: grid;
        gap: 8px;
        padding: 12px;
        border: 1px solid var(--_edu-border);
        border-radius: 14px;
        background: var(--_edu-stage);
        color: var(--_edu-stage-fg);
      }
      .chart-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 620 / 270;
        max-height: 280px;
      }
      .grid {
        stroke: var(--_edu-border);
        stroke-width: 1;
        opacity: 0.55;
      }
      .rain-bar {
        fill: var(--_edu-accent-bright);
        opacity: 0.75;
      }
      .temp-line {
        fill: none;
        stroke: var(--_edu-compare);
        stroke-width: 3;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .temp-dot {
        fill: var(--_edu-compare);
      }
      .axis-text {
        fill: var(--_edu-muted);
        font-family: var(--_edu-mono);
        font-size: 10.5px;
        text-anchor: middle;
      }
      .metrics {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .demo-strip {
        padding: 9px 11px;
        border: 1px solid var(--_edu-border);
        border-radius: 11px;
        background: var(--_edu-accent-soft);
      }
      .demo-copy {
        display: grid;
        gap: 2px;
        flex: 1 1 360px;
      }
      .status {
        padding: 9px 12px;
        border-left: 4px solid var(--_edu-accent-bright);
      }
      @container (max-width: 860px) {
        .workspace {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: ClimateParams;

  private source: GeographyClimateInput | null = null;
  private baseline: GeographyClimateState = {
    mode: "interactive",
    frame: 0,
    params: { ...CLIMATE_DEFAULT_PARAMS },
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;

  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.params = { ...CLIMATE_DEFAULT_PARAMS };
  }

  private get controlled(): boolean {
    return !!this.source?.state;
  }

  get playing(): boolean {
    return this.playback.playing || this.waitingForHost;
  }

  private emit(
    kind: "intent" | "change" | "error",
    action: string,
    payload: unknown,
  ) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-geo-climate",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): GeographyClimateState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: { ...this.params },
    };
  }

  private setWaitingForHost(frame: number | null) {
    this.pendingFrame = frame;
    this.waitingForHost = frame !== null;
    this.requestUpdate();
  }

  private applyState(next: GeographyClimateState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  set input(value: GeographyClimateInput) {
    const err = validateGeographyInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const params = { ...((value.state?.params ?? value.data) as ClimateParams) };
    if (!Number.isInteger(nextFrame) || nextFrame < 0 || nextFrame > LAST_DEMO_FRAME) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "validate",
        rangeError("state.frame", `须为 0–${LAST_DEMO_FRAME} 的整数`, {
          expected: { type: "integer", min: 0, max: LAST_DEMO_FRAME },
          received: nextFrame,
          hint: `将 state.frame 设为 0–${LAST_DEMO_FRAME}`,
        }),
      );
      return;
    }
    try {
      evaluateClimate(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "气候参数无效", {
          received: params,
          hint: "检查气候类型、气温偏移与降水倍率",
        }),
      );
      return;
    }

    const firstSource = !this.source;
    const continuingControlledPlay =
      this.waitingForHost &&
      !!value.state &&
      this.pendingFrame === nextFrame &&
      nextMode === "demo";

    if (!continuingControlledPlay) this.pause();
    else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }

    if (firstSource) {
      this.baseline = { mode: nextMode, frame: nextFrame, params: { ...params } };
    }
    this.source = structuredClone(value);
    this.applyState({ mode: nextMode, frame: nextFrame, params });

    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: GeographyClimateState) {
    try {
      evaluateClimate(next.params);
    } catch (error) {
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "参数越界", {
          received: next.params,
          hint: "修正气候参数",
        }),
      );
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, { ...next, params: { ...next.params } });
      return;
    }
    this.applyState(next);
    this.emit("change", action, this.snapshot());
  }

  private advanceDemo(): boolean {
    if (this.mode !== "demo" || this.frame >= LAST_DEMO_FRAME) return false;
    const nextFrame = this.frame + 1;
    const params = { ...DEMO_FRAMES[nextFrame].params };
    if (this.controlled) {
      this.setWaitingForHost(nextFrame);
      this.emit("intent", "seek", { mode: "demo", frame: nextFrame, params });
      return false;
    }
    this.commit("seek", { mode: "demo", frame: nextFrame, params });
    return nextFrame < LAST_DEMO_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode) return;
    this.pause();
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo"
          ? { ...DEMO_FRAMES[0].params }
          : { ...this.params },
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = Math.max(0, Math.min(LAST_DEMO_FRAME, Math.round(frame)));
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: { ...DEMO_FRAMES[nextFrame].params },
    });
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= LAST_DEMO_FRAME) {
        this.setWaitingForHost(0);
        this.emit("intent", "seek", {
          mode: "demo",
          frame: 0,
          params: { ...DEMO_FRAMES[0].params },
        });
        return;
      }
      this.playback.play();
      return;
    }
    if (this.frame >= LAST_DEMO_FRAME) this.seek(0);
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
    if (this.controlled) {
      this.emit("intent", "reset", {
        ...this.baseline,
        params: { ...this.baseline.params },
      });
      return;
    }
    this.commit("reset", {
      ...this.baseline,
      params: { ...this.baseline.params },
    });
  }

  restore(state: GeographyClimateState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: { ...state, params: { ...state.params } },
      }) as GeographyClimateInput;
      return;
    }
    this.commit("restore", { ...state, params: { ...state.params } });
  }

  dispose() {
    this.pause();
  }

  disconnectedCallback() {
    this.dispose();
    super.disconnectedCallback();
  }

  private updateParam<K extends keyof ClimateParams>(
    key: K,
    value: ClimateParams[K],
  ) {
    if (this.mode !== "interactive") return;
    this.commit(String(key), {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  render() {
    const result = evaluateClimate(this.params);
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    const plotLeft = 46;
    const plotWidth = 530;
    const plotTop = 24;
    const plotHeight = 205;
    const yTemp = (t: number) =>
      plotTop + (1 - Math.max(-15, Math.min(40, t) + 15) / 55) * plotHeight;
    const yRain = (r: number) =>
      plotTop + (1 - Math.min(350, r) / 350) * plotHeight;
    const tempPath = result.tempsC
      .map((t, i) => {
        const x = plotLeft + ((i + 0.5) / 12) * plotWidth;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${yTemp(t).toFixed(1)}`;
      })
      .join(" ");

    return html`
      <div class="panel" data-geo-climate-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">气温曲线与降水柱状图判读</h2>
            <div class="scene-note">
              依据 1 月与 7 月气温判读南北半球，按“以温定带、以水定型”识别气候特征。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-geo-climate-mode="interactive"
                aria-pressed=${String(interactive)}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-geo-climate-mode="demo"
                aria-pressed=${String(!interactive)}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-geo-climate-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${!interactive
          ? html`
              <div class="demo-strip" data-geo-climate-demo>
                <div class="demo-copy">
                  <span class="step-counter"
                    >步骤 ${this.frame + 1} / ${DEMO_FRAMES.length}</span
                  >
                  <strong>${currentDemo.label}</strong>
                  <span class="scene-note">${currentDemo.question}</span>
                </div>
                <div class="group">
                  <button
                    ?disabled=${this.frame <= 0}
                    @click=${() => this.seek(this.frame - 1)}
                  >
                    上一步
                  </button>
                  <button
                    class="primary"
                    @click=${() => (this.playing ? this.pause() : this.play())}
                  >
                    ${this.playing ? "暂停" : "播放"}
                  </button>
                  <button
                    ?disabled=${this.frame >= LAST_DEMO_FRAME}
                    @click=${() => this.seek(this.frame + 1)}
                  >
                    下一步
                  </button>
                </div>
              </div>
            `
          : null}

        <div class="workspace">
          <section class="card" aria-label="气候模板与微调">
            <div class="preset-grid" role="group" aria-label="典型气候">
              ${CLIMATE_PRESETS.map(
                (p) => html`
                  <button
                    data-geo-climate-preset=${p}
                    aria-pressed=${String(this.params.preset === p)}
                    ?disabled=${!interactive}
                    @click=${() => this.updateParam("preset", p)}
                  >
                    ${PRESET_LABELS[p]}
                  </button>
                `,
              )}
            </div>

            <label class="slider">
              <span>气温微调</span>
              <input
                class="edu-range"
                type="range"
                min="-5"
                max="5"
                step="1"
                .value=${String(this.params.tempOffsetC)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "tempOffsetC",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.tempOffsetC >= 0 ? "+" : ""}${this.params.tempOffsetC} ℃</output>
            </label>

            <label class="slider">
              <span>降水倍率</span>
              <input
                class="edu-range"
                type="range"
                min="0.5"
                max="1.5"
                step="0.1"
                .value=${String(this.params.rainScale)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "rainScale",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.rainScale.toFixed(1)}×</output>
            </label>
          </section>

          <section class="stage-shell" aria-label="气候直方折线图">
            <svg class="chart-svg" viewBox="0 0 620 270" role="img">
              ${[0, 0.25, 0.5, 0.75, 1].map((r) => {
                const y = plotTop + r * plotHeight;
                return svg`<line class="grid" x1=${plotLeft} y1=${y} x2=${plotLeft + plotWidth} y2=${y}></line>`;
              })}
              ${result.rainsMm.map((rain, i) => {
                const barW = plotWidth / 12 - 10;
                const x = plotLeft + (i / 12) * plotWidth + 5;
                const y = yRain(rain);
                const h = Math.max(2, plotTop + plotHeight - y);
                return svg`
                  <rect class="rain-bar" x=${x} y=${y} width=${barW} height=${h} rx="3"></rect>
                  <text class="axis-text" x=${x + barW / 2} y=${plotTop + plotHeight + 18}>${i + 1}</text>
                `;
              })}
              <path class="temp-line" d=${tempPath}></path>
              ${result.tempsC.map((t, i) => {
                const x = plotLeft + ((i + 0.5) / 12) * plotWidth;
                return svg`<circle class="temp-dot" cx=${x} cy=${yTemp(t)} r="4"></circle>`;
              })}
            </svg>

            <div class="metrics">
              <div class="metric">
                <small>所在半球</small>
                <output data-geo-climate-hemisphere=${result.hemisphere}
                  >${result.hemisphereLabel}</output
                >
              </div>
              <div class="metric">
                <small>最冷月均温</small>
                <output>${result.coldestTempC} ℃</output>
              </div>
              <div class="metric">
                <small>年降水量</small>
                <output data-geo-climate-rain=${String(result.annualRainMm)}
                  >${result.annualRainMm} mm</output
                >
              </div>
            </div>
          </section>
        </div>

        <div class="status" data-geo-climate-summary aria-live="polite">
          ${result.summary}
        </div>
      </div>
    `;
  }
}

export function registerGeographyClimate() {
  registerGeographyElement("edu-geo-climate", ClimatePanel);
}
