import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { techTokensStyles, registerTechElement } from "./tokens.ts";
import { validateTechInput, type TechComponentInput } from "./contracts.ts";
import {
  TECH_SYSTEM_DEFAULT_PARAMS,
  evaluateTechSystem,
  type TechSystemParams,
} from "./system.ts";

export interface TechSystemState {
  mode: "interactive" | "demo";
  frame: number;
  params: TechSystemParams;
}

export type TechSystemInput = TechComponentInput<"edu-tech-system">;

const DEMO_FRAMES: {
  id: string;
  label: string;
  question: string;
  params: TechSystemParams;
}[] = [
  {
    id: "optimal",
    label: "整体协同",
    question: "前端供水 80%、阀门 100%、环境负载 20%，系统是否满足需求？",
    params: { supplyGain: 80, valveHealth: 100, redundantPump: false, envLoad: 20 },
  },
  {
    id: "local-overload",
    label: "局部过载反例",
    question: "把供水强行拉高到 120%，为什么系统整体评分反而下降？",
    params: { supplyGain: 120, valveHealth: 100, redundantPump: false, envLoad: 20 },
  },
  {
    id: "series-fail",
    label: "关键节点失效",
    question: "串联调节阀健康度降为 0% 时，其余子系统正常还能供水吗？",
    params: { supplyGain: 80, valveHealth: 0, redundantPump: true, envLoad: 20 },
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

export class TechSystemPanel extends withErrorCard(LitElement) {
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
      .stage-shell {
        display: grid;
        gap: 8px;
        padding: 12px;
        border: 1px solid var(--_edu-border);
        border-radius: 14px;
        background: var(--_edu-stage);
        color: var(--_edu-stage-fg);
      }
      .sys-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 620 / 260;
        max-height: 270px;
      }
      .link {
        fill: none;
        stroke: var(--_edu-accent-bright);
        stroke-width: 4;
      }
      .link.broken {
        stroke: var(--_edu-swap);
        stroke-dasharray: 6 5;
      }
      .link.overload {
        stroke: var(--_edu-warn);
        stroke-width: 5.5;
      }
      .node-box {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 2;
      }
      .node-box.fail {
        stroke: var(--_edu-swap);
      }
      .node-box.warn {
        stroke: var(--_edu-warn);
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
        font-family: var(--_edu-mono);
        font-size: 11px;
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
  declare params: TechSystemParams;

  private source: TechSystemInput | null = null;
  private baseline: TechSystemState = {
    mode: "interactive",
    frame: 0,
    params: { ...TECH_SYSTEM_DEFAULT_PARAMS },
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
    this.params = { ...TECH_SYSTEM_DEFAULT_PARAMS };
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
          id: this.source?.id ?? this.id ?? "edu-tech-system",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): TechSystemState {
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

  private applyState(next: TechSystemState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  set input(value: TechSystemInput) {
    const err = validateTechInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const params = { ...((value.state?.params ?? value.data) as TechSystemParams) };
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
      evaluateTechSystem(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "range",
        rangeError(
          "data",
          error instanceof Error ? error.message : "系统参数无效",
          { received: params, hint: "检查供水增益、阀门健康度与环境负载范围" },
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

  private commit(action: string, next: TechSystemState) {
    try {
      evaluateTechSystem(next.params);
    } catch (error) {
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "参数越界", {
          received: next.params,
          hint: "修正系统参数范围",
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

  restore(state: TechSystemState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: { ...state, params: { ...state.params } },
      }) as TechSystemInput;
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

  private updateParam<K extends keyof TechSystemParams>(
    key: K,
    value: TechSystemParams[K],
  ) {
    if (this.mode !== "interactive") return;
    this.commit(String(key), {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  render() {
    const result = evaluateTechSystem(this.params);
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    return html`
      <div class="panel" data-tech-system-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">系统分析与子系统协调</h2>
            <div class="scene-note">
              观察整体性、相关性、环境适应性与“局部最优不等于整体最优”的反例。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-tech-system-mode="interactive"
                aria-pressed=${String(interactive)}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-tech-system-mode="demo"
                aria-pressed=${String(!interactive)}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-tech-system-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${!interactive
          ? html`
              <div class="demo-strip" data-tech-system-demo>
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
          <section class="card" aria-label="子系统参数">
            <label class="slider">
              <span>前端供水</span>
              <input
                class="edu-range"
                type="range"
                min="20"
                max="120"
                step="5"
                data-tech-system-supply
                .value=${String(this.params.supplyGain)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "supplyGain",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.supplyGain}%</output>
            </label>

            <label class="slider">
              <span>调节阀健康</span>
              <input
                class="edu-range"
                type="range"
                min="0"
                max="100"
                step="10"
                data-tech-system-valve
                .value=${String(this.params.valveHealth)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "valveHealth",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.valveHealth}%</output>
            </label>

            <label class="slider">
              <span>环境负载</span>
              <input
                class="edu-range"
                type="range"
                min="0"
                max="60"
                step="5"
                data-tech-system-env
                .value=${String(this.params.envLoad)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateParam(
                    "envLoad",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.envLoad}%</output>
            </label>

            <button
              data-tech-system-redundant
              aria-pressed=${String(this.params.redundantPump)}
              ?disabled=${!interactive}
              @click=${() =>
                this.updateParam("redundantPump", !this.params.redundantPump)}
            >
              冗余备用泵：${this.params.redundantPump ? "已启用" : "未启用"}
            </button>
          </section>

          <section class="stage-shell" aria-label="系统结构框图">
            <svg class="sys-svg" viewBox="0 0 620 260" role="img">
              <line
                class="link ${result.seriesFailed
                  ? "broken"
                  : result.overloaded
                    ? "overload"
                    : ""}"
                x1="150"
                y1="100"
                x2="470"
                y2="100"
              ></line>
              ${this.params.redundantPump
                ? svg`<path class="link" d="M 110 132 L 110 195 L 310 195 L 310 132"></path>`
                : null}
              <rect
                class="node-box ${result.overloaded ? "warn" : ""}"
                x="40"
                y="68"
                width="130"
                height="64"
                rx="10"
              ></rect>
              <text class="svg-text" x="105" y="96">供水泵站</text>
              <text class="svg-sub" x="105" y="116">${this.params.supplyGain}%</text>

              <rect
                class="node-box ${result.seriesFailed ? "fail" : ""}"
                x="245"
                y="68"
                width="130"
                height="64"
                rx="10"
              ></rect>
              <text class="svg-text" x="310" y="96">串联调节阀</text>
              <text class="svg-sub" x="310" y="116">${this.params.valveHealth}%</text>

              <rect
                class="node-box ${result.overloaded ? "warn" : ""}"
                x="450"
                y="68"
                width="130"
                height="64"
                rx="10"
              ></rect>
              <text class="svg-text" x="515" y="96">终端管网</text>
              <text class="svg-sub" x="515" y="116">需 ${result.demand}%</text>
            </svg>

            <div class="metrics">
              <div class="metric">
                <small>有效输出</small>
                <output data-tech-system-output=${String(result.effectiveOutput)}
                  >${result.effectiveOutput}%</output
                >
              </div>
              <div class="metric">
                <small>环境需求</small>
                <output>${result.demand}%</output>
              </div>
              <div class="metric">
                <small>整体评分</small>
                <output data-tech-system-score=${String(result.overallScore)}
                  >${result.overallScore}</output
                >
              </div>
            </div>
          </section>
        </div>

        <div class="status" data-tech-system-summary aria-live="polite">
          <span class="tag">${result.statusTag}</span>
          <span>${result.summary}</span>
        </div>
      </div>
    `;
  }
}

export function registerTechSystem() {
  registerTechElement("edu-tech-system", TechSystemPanel);
}
