import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { techTokensStyles, registerTechElement } from "./tokens.ts";
import { validateTechInput, type TechComponentInput } from "./contracts.ts";
import {
  TECH_CONTROL_DEFAULT_PARAMS,
  TECH_CONTROL_MODES,
  evaluateTechControl,
  type TechControlMode,
  type TechControlParams,
} from "./control.ts";

export interface TechControlState {
  mode: "interactive" | "demo";
  frame: number;
  params: TechControlParams;
}

export type TechControlInput = TechComponentInput<"edu-tech-control">;

const DEMO_FRAMES: {
  id: string;
  label: string;
  question: string;
  params: TechControlParams;
}[] = [
  {
    id: "open-disturb",
    label: "开环抗干扰失败",
    question: "开环控制遇到 +20 外部干扰时，输出为什么无法回到目标 60？",
    params: { controlMode: "open", target: 60, disturbance: 20, gain: 1.0 },
  },
  {
    id: "closed-negative",
    label: "闭环负反馈纠偏",
    question: "接入负反馈后，系统如何不断减小偏差并抵抗干扰？",
    params: {
      controlMode: "closed-negative",
      target: 60,
      disturbance: 20,
      gain: 1.0,
    },
  },
  {
    id: "closed-positive",
    label: "正反馈发散反例",
    question: "把反馈极性接反成正反馈后，输出为什么会失控跑飞？",
    params: {
      controlMode: "closed-positive",
      target: 60,
      disturbance: 10,
      gain: 1.0,
    },
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

export class TechControlPanel extends withErrorCard(LitElement) {
  static styles = [
    techTokensStyles,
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
      .chart-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 620 / 260;
        max-height: 270px;
      }
      .grid {
        stroke: var(--_edu-border);
        stroke-width: 1;
        opacity: 0.55;
      }
      .target-line {
        stroke: var(--_edu-compare);
        stroke-width: 2;
        stroke-dasharray: 6 5;
      }
      .curve {
        fill: none;
        stroke: var(--_edu-accent-bright);
        stroke-width: 3.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .curve.diverge {
        stroke: var(--_edu-swap);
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
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        padding: 9px 12px;
        border-left: 4px solid var(--_edu-accent-bright);
      }
      .tag {
        padding: 2px 9px;
        border-radius: 999px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-accent-soft);
        color: var(--_edu-accent-text);
        font-size: 12px;
        font-weight: 700;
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
  declare params: TechControlParams;

  private source: TechControlInput | null = null;
  private baseline: TechControlState = {
    mode: "interactive",
    frame: 0,
    params: { ...TECH_CONTROL_DEFAULT_PARAMS },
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
    this.params = { ...TECH_CONTROL_DEFAULT_PARAMS };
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
          id: this.source?.id ?? this.id ?? "edu-tech-control",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): TechControlState {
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

  private applyState(next: TechControlState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  set input(value: TechControlInput) {
    const err = validateTechInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const params = { ...((value.state?.params ?? value.data) as TechControlParams) };
    if (
      !Number.isInteger(nextFrame) ||
      nextFrame < 0 ||
      nextFrame > LAST_DEMO_FRAME
    ) {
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
      evaluateTechControl(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "range",
        rangeError(
          "data",
          error instanceof Error ? error.message : "控制参数无效",
          { received: params, hint: "修正控制模式、目标值、干扰或增益范围" },
        ),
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

  private commit(action: string, next: TechControlState) {
    try {
      evaluateTechControl(next.params);
    } catch (error) {
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "参数越界", {
          received: next.params,
          hint: "修正控制参数范围",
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

  restore(state: TechControlState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: { ...state, params: { ...state.params } },
      }) as TechControlInput;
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

  private updateParam<K extends keyof TechControlParams>(
    key: K,
    value: TechControlParams[K],
  ) {
    if (this.mode !== "interactive") return;
    this.commit(String(key), {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  render() {
    const result = evaluateTechControl(this.params);
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    const yFor = (v: number) => {
      const clamped = Math.max(-20, Math.min(180, v));
      return 230 - ((clamped + 20) / 200) * 200;
    };
    const pathD = result.series
      .map((pt, i) => {
        const x = 44 + (i / (result.series.length - 1)) * 540;
        const y = yFor(pt.value);
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");

    return html`
      <div class="panel" data-tech-control-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">控制系统干扰与反馈</h2>
            <div class="scene-note">
              对照开环、闭环负反馈与正反馈在外部干扰下的稳态偏差与稳定性。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-tech-control-mode="interactive"
                aria-pressed=${String(interactive)}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-tech-control-mode="demo"
                aria-pressed=${String(!interactive)}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-tech-control-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${!interactive
          ? html`
              <div class="demo-strip" data-tech-control-demo>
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
          <section class="card" aria-label="控制参数">
            <span class="field-label">控制方式</span>
            <div class="seg" role="group" aria-label="控制方式">
              ${TECH_CONTROL_MODES.map(
                (m) => html`
                  <button
                    data-tech-control-type=${m}
                    aria-pressed=${String(this.params.controlMode === m)}
                    ?disabled=${!interactive}
                    @click=${() => this.updateParam("controlMode", m as TechControlMode)}
                  >
                    ${m === "open"
                      ? "开环"
                      : m === "closed-negative"
                        ? "闭环负反馈"
                        : "正反馈"}
                  </button>
                `,
              )}
            </div>

            <label class="slider">
              <span>目标值</span>
              <input
                class="edu-range"
                type="range"
                min="20"
                max="100"
                step="5"
                .value=${String(this.params.target)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "target",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.target}</output>
            </label>

            <label class="slider">
              <span>外部干扰</span>
              <input
                class="edu-range"
                type="range"
                min="-40"
                max="40"
                step="5"
                data-tech-control-disturbance
                .value=${String(this.params.disturbance)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "disturbance",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.disturbance}</output>
            </label>

            <label class="slider">
              <span>增益系数</span>
              <input
                class="edu-range"
                type="range"
                min="0.2"
                max="2.2"
                step="0.2"
                .value=${String(this.params.gain)}
                ?disabled=${!interactive || this.params.controlMode === "open"}
                @input=${(e: Event) =>
                  this.updateParam(
                    "gain",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.gain.toFixed(1)}</output>
            </label>
          </section>

          <section class="stage-shell" aria-label="时域响应曲线">
            <svg class="chart-svg" viewBox="0 0 620 260" role="img">
              <line class="grid" x1="44" y1="30" x2="584" y2="30"></line>
              <line class="grid" x1="44" y1="130" x2="584" y2="130"></line>
              <line class="grid" x1="44" y1="230" x2="584" y2="230"></line>
              <line
                class="target-line"
                x1="44"
                y1=${yFor(this.params.target)}
                x2="584"
                y2=${yFor(this.params.target)}
              ></line>
              <path
                class="curve ${result.diverging ? "diverge" : ""}"
                d=${pathD}
              ></path>
            </svg>

            <div class="metrics">
              <div class="metric">
                <small>末态输出</small>
                <output data-tech-control-steady=${String(result.steadyValue)}
                  >${result.steadyValue}</output
                >
              </div>
              <div class="metric">
                <small>稳态误差</small>
                <output data-tech-control-error=${String(result.steadyError)}
                  >${result.steadyError}</output
                >
              </div>
              <div class="metric">
                <small>稳定性判定</small>
                <output>${result.diverging ? "发散" : result.oscillating ? "振荡" : "稳定"}</output>
              </div>
            </div>
          </section>
        </div>

        <div class="status" data-tech-control-summary aria-live="polite">
          <span class="tag">${result.statusTag}</span>
          <span>${result.summary}</span>
        </div>
      </div>
    `;
  }
}

export function registerTechControl() {
  registerTechElement("edu-tech-control", TechControlPanel);
}
