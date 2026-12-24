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
  PLATE_BOUNDARIES,
  PLATE_DEFAULT_PARAMS,
  evaluatePlate,
  type PlateBoundaryType,
  type PlateParams,
} from "./plate.ts";

export interface GeographyPlateState {
  mode: "interactive" | "demo";
  frame: number;
  params: PlateParams;
}

export type GeographyPlateInput = GeographyComponentInput<"edu-geo-plate">;

const DEMO_FRAMES: {
  id: string;
  label: string;
  question: string;
  params: PlateParams;
}[] = [
  {
    id: "convergent",
    label: "挤压碰撞造山",
    question: "两大板块相向挤压碰撞，为什么会隆起高大山脉并伴随强震？",
    params: { boundaryType: "convergent", rateCmPerYear: 5, millionYears: 20 },
  },
  {
    id: "divergent",
    label: "张裂拉伸成海",
    question: "板块向两侧张裂会形成山脉还是裂谷与新海洋？",
    params: { boundaryType: "divergent", rateCmPerYear: 4, millionYears: 20 },
  },
  {
    id: "interior",
    label: "板块内部稳定",
    question: "为什么板块内部腹地的火山地震远少于交界带？",
    params: { boundaryType: "interior", rateCmPerYear: 5, millionYears: 20 },
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

export class PlatePanel extends withErrorCard(LitElement) {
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
      .plate-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 620 / 250;
        max-height: 260px;
      }
      .plate-slab {
        fill: var(--_edu-surface-alt);
        stroke: var(--_edu-border);
        stroke-width: 2;
      }
      .ridge {
        fill: var(--_edu-range-soft);
        stroke: var(--_edu-range);
        stroke-width: 2;
      }
      .magma {
        fill: var(--_edu-swap-soft);
        stroke: var(--_edu-swap);
        stroke-width: 2;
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
  declare params: PlateParams;

  private source: GeographyPlateInput | null = null;
  private baseline: GeographyPlateState = {
    mode: "interactive",
    frame: 0,
    params: { ...PLATE_DEFAULT_PARAMS },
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
    this.params = { ...PLATE_DEFAULT_PARAMS };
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
          id: this.source?.id ?? this.id ?? "edu-geo-plate",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): GeographyPlateState {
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

  private applyState(next: GeographyPlateState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  set input(value: GeographyPlateInput) {
    const err = validateGeographyInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const params = { ...((value.state?.params ?? value.data) as PlateParams) };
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
      evaluatePlate(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "板块参数无效", {
          received: params,
          hint: "检查边界类型、运动速率与时间跨度",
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

  private commit(action: string, next: GeographyPlateState) {
    try {
      evaluatePlate(next.params);
    } catch (error) {
      this.emit(
        "error",
        "range",
        rangeError("data", error instanceof Error ? error.message : "参数越界", {
          received: next.params,
          hint: "修正板块参数",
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

  restore(state: GeographyPlateState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: { ...state, params: { ...state.params } },
      }) as GeographyPlateInput;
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

  private updateParam<K extends keyof PlateParams>(key: K, value: PlateParams[K]) {
    if (this.mode !== "interactive") return;
    this.commit(String(key), {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [key]: value },
    });
  }

  render() {
    const result = evaluatePlate(this.params);
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    return html`
      <div class="panel" data-geo-plate-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">板块运动与地震火山带</h2>
            <div class="scene-note">
              对照板块挤压、张裂与板块内部地壳稳定性，推算地质时间内的累计位移。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-geo-plate-mode="interactive"
                aria-pressed=${String(interactive)}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-geo-plate-mode="demo"
                aria-pressed=${String(!interactive)}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-geo-plate-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${!interactive
          ? html`
              <div class="demo-strip" data-geo-plate-demo>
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
          <section class="card" aria-label="板块运动参数">
            <span class="field-label">边界类型</span>
            <div class="seg" role="group" aria-label="边界类型">
              ${PLATE_BOUNDARIES.map(
                (b) => html`
                  <button
                    data-geo-plate-boundary=${b}
                    aria-pressed=${String(this.params.boundaryType === b)}
                    ?disabled=${!interactive}
                    @click=${() =>
                      this.updateParam("boundaryType", b as PlateBoundaryType)}
                  >
                    ${b === "convergent"
                      ? "挤压碰撞"
                      : b === "divergent"
                        ? "张裂拉伸"
                        : "板块内部"}
                  </button>
                `,
              )}
            </div>

            <label class="slider">
              <span>年运动速率</span>
              <input
                class="edu-range"
                type="range"
                min="1"
                max="12"
                step="1"
                .value=${String(this.params.rateCmPerYear)}
                ?disabled=${!interactive || this.params.boundaryType === "interior"}
                @input=${(e: Event) =>
                  this.updateParam(
                    "rateCmPerYear",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.rateCmPerYear} cm/年</output>
            </label>

            <label class="slider">
              <span>演化时间</span>
              <input
                class="edu-range"
                type="range"
                min="1"
                max="50"
                step="1"
                .value=${String(this.params.millionYears)}
                ?disabled=${!interactive || this.params.boundaryType === "interior"}
                @input=${(e: Event) =>
                  this.updateParam(
                    "millionYears",
                    Number((e.target as HTMLInputElement).value),
                  )}
              />
              <output>${this.params.millionYears} 百万年</output>
            </label>
          </section>

          <section class="stage-shell" aria-label="板块剖面示意">
            <svg class="plate-svg" viewBox="0 0 620 250" role="img">
              ${this.params.boundaryType === "convergent"
                ? svg`
                    <rect class="plate-slab" x="50" y="135" width="250" height="58" rx="8"></rect>
                    <rect class="plate-slab" x="315" y="135" width="255" height="58" rx="8"></rect>
                    <polygon class="ridge" points="255,135 310,64 365,135"></polygon>
                    <text class="svg-text" x="175" y="170">板块 A →</text>
                    <text class="svg-text" x="445" y="170">← 板块 B</text>
                  `
                : this.params.boundaryType === "divergent"
                  ? svg`
                      <rect class="plate-slab" x="35" y="135" width="225" height="58" rx="8"></rect>
                      <rect class="plate-slab" x="360" y="135" width="225" height="58" rx="8"></rect>
                      <polygon class="magma" points="260,193 310,120 360,193"></polygon>
                      <text class="svg-text" x="148" y="170">← 板块 A</text>
                      <text class="svg-text" x="472" y="170">板块 B →</text>
                    `
                  : svg`
                      <rect class="plate-slab" x="55" y="135" width="510" height="58" rx="8"></rect>
                      <text class="svg-text" x="310" y="170">连续稳定陆块内部</text>
                    `}
            </svg>

            <div class="metrics">
              <div class="metric">
                <small>累计位移</small>
                <output data-geo-plate-displacement=${String(result.displacementKm)}
                  >${result.displacementKm} km</output
                >
              </div>
              <div class="metric">
                <small>典型地貌</small>
                <output>${result.exampleName}</output>
              </div>
              <div class="metric">
                <small>地震火山风险</small>
                <output data-geo-plate-risk=${this.params.boundaryType}
                  >${result.seismicRiskLabel}</output
                >
              </div>
            </div>
          </section>
        </div>

        <div class="status" data-geo-plate-summary aria-live="polite">
          ${result.summary}
        </div>
      </div>
    `;
  }
}

export function registerGeographyPlate() {
  registerGeographyElement("edu-geo-plate", PlatePanel);
}
