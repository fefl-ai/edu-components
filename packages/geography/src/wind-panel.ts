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
  WIND_DEFAULT_PARAMS,
  WIND_HEMISPHERES,
  WIND_SEASONS,
  evaluateWind,
  type WindHemisphere,
  type WindParams,
  type WindSeason,
} from "./wind.ts";

export interface GeographyWindState {
  mode: "interactive" | "demo";
  frame: number;
  params: WindParams;
}

export type GeographyWindInput = GeographyComponentInput<"edu-geo-wind">;

const DEMO_FRAMES: {
  id: string;
  label: string;
  question: string;
  params: WindParams;
}[] = [
  {
    id: "summer-north",
    label: "北半球夏季风",
    question: "夏季海洋气压高于陆地，风从哪吹向哪？山脉两侧降水如何分布？",
    params: { season: "summer", hemisphere: "north", mountainHeightM: 1800 },
  },
  {
    id: "winter-north",
    label: "北半球冬季风",
    question: "冬季陆地高压吹向海洋低压，为什么降水骤减？",
    params: { season: "winter", hemisphere: "north", mountainHeightM: 1800 },
  },
  {
    id: "south-coriolis",
    label: "南半球偏向对照",
    question: "同样吹向低压，南半球地转偏向力向左偏还是向右偏？",
    params: { season: "summer", hemisphere: "south", mountainHeightM: 1800 },
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

export class WindPanel extends withErrorCard(LitElement) {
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
      .field-label {
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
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
      .wind-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 620 / 260;
        max-height: 270px;
      }
      .sea {
        fill: var(--_edu-accent-soft);
      }
      .land {
        fill: var(--_edu-range-soft);
      }
      .mountain {
        fill: var(--_edu-surface-alt);
        stroke: var(--_edu-border);
        stroke-width: 2;
      }
      .wind-arrow {
        fill: none;
        stroke: var(--_edu-compare);
        stroke-width: 4;
        stroke-linecap: round;
      }
      .svg-text {
        fill: var(--_edu-stage-fg);
        font-family: var(--_edu-font);
        font-size: 13px;
        font-weight: 700;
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
  declare params: WindParams;

  private source: GeographyWindInput | null = null;
  private baseline: GeographyWindState = {
    mode: "interactive",
    frame: 0,
    params: { ...WIND_DEFAULT_PARAMS },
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
    this.params = { ...WIND_DEFAULT_PARAMS };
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
          id: this.source?.id ?? this.id ?? "edu-geo-wind",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): GeographyWindState {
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

  private applyState(next: GeographyWindState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  set input(value: GeographyWindInput) {
    const err = validateGeographyInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const params = { ...((value.state?.params ?? value.data) as WindParams) };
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
      evaluateWind(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "季风参数无效", {
          received: params,
          hint: "检查季节、半球与山脉高度",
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

  private commit(action: string, next: GeographyWindState) {
    try {
      evaluateWind(next.params);
    } catch (error) {
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "参数越界", {
          received: next.params,
          hint: "修正季风参数",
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

  restore(state: GeographyWindState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: { ...state, params: { ...state.params } },
      }) as GeographyWindInput;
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

  private updateParam<K extends keyof WindParams>(key: K, value: WindParams[K]) {
    if (this.mode !== "interactive") return;
    this.commit(String(key), {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  render() {
    const result = evaluateWind(this.params);
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];
    const peakY = 200 - (this.params.mountainHeightM / 3000) * 110;
    const isSummer = this.params.season === "summer";

    return html`
      <div class="panel" data-geo-wind-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">海陆热力季风与地形雨</h2>
            <div class="scene-note">
              比较冬夏海陆气压差、地转偏向力与山脉迎风坡/背风坡降水差异。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-geo-wind-mode="interactive"
                aria-pressed=${String(interactive)}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-geo-wind-mode="demo"
                aria-pressed=${String(!interactive)}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-geo-wind-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${!interactive
          ? html`
              <div class="demo-strip" data-geo-wind-demo>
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
          <section class="card" aria-label="季风与地形参数">
            <span class="field-label">季节</span>
            <div class="seg" role="group" aria-label="季节">
              ${WIND_SEASONS.map(
                (s) => html`
                  <button
                    data-geo-wind-season=${s}
                    aria-pressed=${String(this.params.season === s)}
                    ?disabled=${!interactive}
                    @click=${() => this.updateParam("season", s as WindSeason)}
                  >
                    ${s === "summer" ? "夏季" : "冬季"}
                  </button>
                `,
              )}
            </div>

            <span class="field-label">半球（地转偏向力）</span>
            <div class="seg" role="group" aria-label="半球">
              ${WIND_HEMISPHERES.map(
                (h) => html`
                  <button
                    data-geo-wind-hemi=${h}
                    aria-pressed=${String(this.params.hemisphere === h)}
                    ?disabled=${!interactive}
                    @click=${() =>
                      this.updateParam("hemisphere", h as WindHemisphere)}
                  >
                    ${h === "north" ? "北半球（右偏）" : "南半球（左偏）"}
                  </button>
                `,
              )}
            </div>

            <label class="slider">
              <span>山脉高度</span>
              <input
                class="edu-range"
                type="range"
                min="0"
                max="3000"
                step="200"
                data-geo-wind-mountain
                .value=${String(this.params.mountainHeightM)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "mountainHeightM",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.mountainHeightM} m</output>
            </label>
          </section>

          <section class="stage-shell" aria-label="海陆剖面图">
            <svg class="wind-svg" viewBox="0 0 620 260" role="img">
              <rect class="sea" x="20" y="200" width="230" height="44"></rect>
              <rect class="land" x="250" y="200" width="350" height="44"></rect>
              ${this.params.mountainHeightM > 0
                ? svg`<polygon class="mountain" points=${`330,200 415,${peakY} 500,200`}></polygon>`
                : null}
              <path
                class="wind-arrow"
                d=${isSummer
                  ? "M 95 150 Q 250 140 365 120"
                  : "M 520 120 Q 340 135 120 150"}
              ></path>
              <text class="svg-text" x="135" y="227">
                海洋 ${result.seaPressureHpa} hPa
              </text>
              <text class="svg-text" x="450" y="227">
                陆地 ${result.landPressureHpa} hPa
              </text>
              <text class="svg-text" x="310" y="62">
                ${result.flowDirectionLabel} · ${result.coriolisLabel}
              </text>
            </svg>

            <div class="metrics">
              <div class="metric">
                <small>迎风坡降水</small>
                <output data-geo-wind-windward=${String(result.windwardRainMm)}
                  >${result.windwardRainMm} mm</output
                >
              </div>
              <div class="metric">
                <small>背风坡（雨影）</small>
                <output data-geo-wind-leeward=${String(result.leewardRainMm)}
                  >${result.leewardRainMm} mm</output
                >
              </div>
              <div class="metric">
                <small>偏向方向</small>
                <output>${result.coriolisLabel}</output>
              </div>
            </div>
          </section>
        </div>

        <div class="status" data-geo-wind-summary aria-live="polite">
          ${result.summary}
        </div>
      </div>
    `;
  }
}

export function registerGeographyWind() {
  registerGeographyElement("edu-geo-wind", WindPanel);
}
