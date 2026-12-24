import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import { scienceTokensStyles, registerScienceElement } from "./tokens.ts";
import {
  validateScienceInput,
  type ScienceComponentInput,
} from "./contracts.ts";
import {
  SCI_CIRCUIT_DEFAULT_PARAMS,
  SCI_CIRCUIT_SAMPLES,
  SCI_CIRCUIT_SAMPLE_INFO,
  SCI_CIRCUIT_TOPOLOGIES,
  SciCircuitInputError,
  evaluateSciCircuit,
  type SciCircuitParams,
  type SciCircuitSample,
  type SciCircuitTopology,
} from "./sci-circuit.ts";

export interface ScienceCircuitState {
  mode: "interactive" | "demo";
  frame: number;
  params: SciCircuitParams;
}

export type ScienceCircuitInput = ScienceComponentInput<"edu-sci-circuit">;

interface CircuitDemoFrame {
  id: string;
  label: string;
  question: string;
  params: SciCircuitParams;
}

const DEMO_FRAMES: CircuitDemoFrame[] = [
  {
    id: "series-copper",
    label: "串联铜丝通路",
    question: "铜丝接入串联回路后两盏灯同时发亮，亮度如何？",
    params: {
      topology: "series",
      switchClosed: true,
      branchSwitchClosed: true,
      sample: "copper",
    },
  },
  {
    id: "insulator-rubber",
    label: "绝缘体阻断",
    question: "换成橡皮接入检测夹，灯泡还能继续亮吗？",
    params: {
      topology: "series",
      switchClosed: true,
      branchSwitchClosed: true,
      sample: "rubber",
    },
  },
  {
    id: "parallel-branch",
    label: "并联支路独立",
    question: "改接并联并断开支路 2 开关，1 号灯会跟着熄灭吗？",
    params: {
      topology: "parallel",
      switchClosed: true,
      branchSwitchClosed: false,
      sample: "copper",
    },
  },
  {
    id: "short-circuit",
    label: "电源短路反例",
    question: "导线直接跨接电源正负极，为什么灯泡反而不亮且出现高温告警？",
    params: {
      topology: "short",
      switchClosed: true,
      branchSwitchClosed: true,
      sample: "copper",
    },
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

const DEFAULT_STATE: ScienceCircuitState = {
  mode: "interactive",
  frame: 0,
  params: { ...SCI_CIRCUIT_DEFAULT_PARAMS },
};

function errorFromKernel(error: unknown): EduError {
  if (error instanceof SciCircuitInputError) return error.eduError;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "电路参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 edu-sci-circuit schema 修正输入",
    },
  );
}

export class ScienceCircuitPanel extends withErrorCard(LitElement) {
  static styles = [
    scienceTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel {
        padding: 12px;
        gap: 10px;
      }
      .panel-head,
      .demo-strip,
      .row {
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
        grid-template-columns: minmax(290px, 0.78fr) minmax(380px, 1.22fr);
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
      .sample-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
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
      .circuit-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 620 / 320;
        max-height: 330px;
      }
      .wire {
        fill: none;
        stroke: var(--_edu-muted);
        stroke-width: 4;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .wire.active {
        stroke: var(--_edu-accent-bright);
      }
      .wire.short {
        stroke: var(--_edu-swap);
        stroke-width: 5.5;
      }
      .box-node {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 2;
      }
      .bulb-glow {
        fill: var(--_edu-compare);
      }
      .bulb-off {
        fill: var(--_edu-surface-alt);
        stroke: var(--_edu-border);
        stroke-width: 2;
      }
      .svg-text {
        fill: var(--_edu-stage-fg);
        font-family: var(--_edu-font);
        font-size: 13px;
        font-weight: 700;
        text-anchor: middle;
      }
      .svg-sub {
        fill: var(--_edu-muted);
        font-family: var(--_edu-font);
        font-size: 11px;
        text-anchor: middle;
      }
      .metrics {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
        padding: 9px 12px;
        border-left: 4px solid var(--_edu-accent-bright);
      }
      .status.short {
        border-left-color: var(--_edu-swap);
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
      .tag.short {
        border-color: var(--_edu-swap);
        background: var(--_edu-swap-soft);
        color: var(--_edu-danger-fg);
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
      :host([data-classroom]) .scene-title {
        font-size: 21px;
      }
      :host([data-classroom]) .scene-note,
      :host([data-classroom]) .status {
        font-size: 16px;
      }
      :host([data-classroom]) .metric output {
        font-size: 21px;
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
  declare params: SciCircuitParams;

  private source: ScienceCircuitInput | null = null;
  private baseline: ScienceCircuitState = {
    mode: "interactive",
    frame: 0,
    params: { ...SCI_CIRCUIT_DEFAULT_PARAMS },
  };
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;

  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = DEFAULT_STATE.mode;
    this.frame = DEFAULT_STATE.frame;
    this.params = { ...DEFAULT_STATE.params };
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
          id: this.source?.id ?? this.id ?? "edu-sci-circuit",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): ScienceCircuitState {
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

  private applyState(next: ScienceCircuitState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  set input(value: ScienceCircuitInput) {
    const err = validateScienceInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const params = { ...((value.state?.params ?? value.data) as SciCircuitParams) };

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
      evaluateSciCircuit(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "range", errorFromKernel(error));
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

  private commit(action: string, next: ScienceCircuitState) {
    try {
      evaluateSciCircuit(next.params);
    } catch (error) {
      this.emit("error", "range", errorFromKernel(error));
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

  restore(state: ScienceCircuitState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: { ...state, params: { ...state.params } },
      }) as ScienceCircuitInput;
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

  private setTopology(topology: SciCircuitTopology) {
    if (this.mode !== "interactive" || this.params.topology === topology) return;
    this.commit("topology", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, topology },
    });
  }

  private toggleSwitch() {
    if (this.mode !== "interactive") return;
    this.commit("switch", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, switchClosed: !this.params.switchClosed },
    });
  }

  private toggleBranchSwitch() {
    if (this.mode !== "interactive") return;
    this.commit("branch-switch", {
      mode: "interactive",
      frame: 0,
      params: {
        ...this.params,
        branchSwitchClosed: !this.params.branchSwitchClosed,
      },
    });
  }

  private setSample(sample: SciCircuitSample) {
    if (this.mode !== "interactive" || this.params.sample === sample) return;
    this.commit("sample", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, sample },
    });
  }

  render() {
    const result = evaluateSciCircuit(this.params);
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    return html`
      <div class="panel" data-sci-circuit-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">简单电路与导体检测</h2>
            <div class="scene-note">
              切换串联、并联与短接方式，接入不同物体测试导电性与支路独立性。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-sci-circuit-mode="interactive"
                aria-pressed=${String(interactive)}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-sci-circuit-mode="demo"
                aria-pressed=${String(!interactive)}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-sci-circuit-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${!interactive
          ? html`
              <div class="demo-strip" data-sci-circuit-demo>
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
          <section class="card" aria-label="电路参数控制">
            <span class="field-label">连接方式</span>
            <div class="seg" role="group" aria-label="连接方式">
              ${SCI_CIRCUIT_TOPOLOGIES.map(
                (t) => html`
                  <button
                    data-sci-circuit-topology=${t}
                    aria-pressed=${String(this.params.topology === t)}
                    ?disabled=${!interactive}
                    @click=${() => this.setTopology(t)}
                  >
                    ${t === "series" ? "串联" : t === "parallel" ? "并联" : "电源短接"}
                  </button>
                `,
              )}
            </div>

            <span class="field-label">开关控制</span>
            <div class="row">
              <button
                data-sci-circuit-switch
                aria-pressed=${String(this.params.switchClosed)}
                ?disabled=${!interactive}
                @click=${() => this.toggleSwitch()}
              >
                总开关：${this.params.switchClosed ? "闭合" : "断开"}
              </button>
              <button
                data-sci-circuit-branch-switch
                aria-pressed=${String(this.params.branchSwitchClosed)}
                ?disabled=${!interactive || this.params.topology !== "parallel"}
                @click=${() => this.toggleBranchSwitch()}
              >
                支路2开关：${this.params.branchSwitchClosed ? "闭合" : "断开"}
              </button>
            </div>

            <span class="field-label">检测夹样品</span>
            <div class="sample-grid" role="group" aria-label="待测样品">
              ${SCI_CIRCUIT_SAMPLES.map((s) => {
                const info = SCI_CIRCUIT_SAMPLE_INFO[s];
                return html`
                  <button
                    data-sci-circuit-sample=${s}
                    aria-pressed=${String(this.params.sample === s)}
                    ?disabled=${!interactive}
                    @click=${() => this.setSample(s)}
                  >
                    ${info.label}
                  </button>
                `;
              })}
            </div>
          </section>

          <section class="stage-shell" aria-label="电路图解">
            <svg class="circuit-svg" viewBox="0 0 620 320" role="img">
              <rect
                class="wire ${result.isShortCircuit
                  ? "short"
                  : result.circuitClosed
                    ? "active"
                    : ""}"
                x="70"
                y="56"
                width="480"
                height="208"
                rx="18"
              ></rect>
              ${this.params.topology === "parallel"
                ? svg`<line class="wire ${result.bulb2Lit ? "active" : ""}" x1="220" y1="158" x2="480" y2="158"></line>`
                : null}
              ${this.params.topology === "short"
                ? svg`<line class="wire ${result.isShortCircuit ? "short" : ""}" x1="115" y1="56" x2="115" y2="264"></line>`
                : null}

              <rect class="box-node" x="34" y="126" width="72" height="68" rx="10"></rect>
              <text class="svg-text" x="70" y="156">电池组</text>
              <text class="svg-sub" x="70" y="176">3 V</text>

              <rect class="box-node" x="160" y="34" width="120" height="44" rx="10"></rect>
              <text class="svg-text" x="220" y="61">${result.sampleInfo.label}</text>

              <circle
                class=${result.bulb1Lit ? "bulb-glow" : "bulb-off"}
                opacity=${result.bulb1Lit ? String(0.45 + 0.55 * result.bulb1Brightness) : "1"}
                cx="390"
                cy="56"
                r="24"
              ></circle>
              <text class="svg-text" x="390" y="61">灯1</text>

              <circle
                class=${result.bulb2Lit ? "bulb-glow" : "bulb-off"}
                opacity=${result.bulb2Lit ? String(0.45 + 0.55 * result.bulb2Brightness) : "1"}
                cx="390"
                cy=${this.params.topology === "parallel" ? "158" : "264"}
                r="24"
              ></circle>
              <text
                class="svg-text"
                x="390"
                y=${this.params.topology === "parallel" ? "163" : "269"}
              >
                灯2
              </text>
            </svg>

            <div class="metrics">
              <div class="metric">
                <small>样品属性</small>
                <output data-sci-circuit-conductive=${String(result.sampleInfo.conductive)}
                  >${result.sampleInfo.categoryLabel}</output
                >
              </div>
              <div class="metric">
                <small>1 号灯亮度</small>
                <output data-sci-circuit-bulb1=${String(result.bulb1Brightness)}
                  >${Math.round(result.bulb1Brightness * 100)}%</output
                >
              </div>
              <div class="metric">
                <small>2 号灯亮度</small>
                <output data-sci-circuit-bulb2=${String(result.bulb2Brightness)}
                  >${Math.round(result.bulb2Brightness * 100)}%</output
                >
              </div>
            </div>
          </section>
        </div>

        <div
          class="status ${result.isShortCircuit ? "short" : ""}"
          data-sci-circuit-summary
          data-sci-circuit-short=${String(result.isShortCircuit)}
          aria-live="polite"
        >
          <span class="tag ${result.isShortCircuit ? "short" : ""}"
            >${result.statusTag}</span
          >
          <span>${result.summary}</span>
        </div>
      </div>
    `;
  }
}

export function registerScienceCircuit() {
  registerScienceElement("edu-sci-circuit", ScienceCircuitPanel);
}
