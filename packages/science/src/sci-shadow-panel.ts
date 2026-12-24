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
  SCI_SHADOW_AZIMUTHS,
  SCI_SHADOW_DEFAULT_PARAMS,
  SCI_SHADOW_LIMITS,
  SciShadowInputError,
  evaluateSciShadow,
  type SciShadowAzimuth,
  type SciShadowParams,
} from "./sci-shadow.ts";

export interface ScienceShadowState {
  mode: "interactive" | "demo";
  frame: number;
  params: SciShadowParams;
}

export type ScienceShadowInput = ScienceComponentInput<"edu-sci-shadow">;

const DEMO_FRAMES: {
  id: string;
  label: string;
  question: string;
  params: SciShadowParams;
}[] = [
  {
    id: "morning",
    label: "上午低角度",
    question: "上午太阳从东侧低角度照射，影子朝哪边？长还是短？",
    params: { sunAltitudeDeg: 25, sunAzimuth: "east", objectHeightCm: 40 },
  },
  {
    id: "noon",
    label: "正午高角度",
    question: "正午太阳高度角升至 80° 时，影长比上午大幅缩短还是变长？",
    params: { sunAltitudeDeg: 80, sunAzimuth: "south", objectHeightCm: 40 },
  },
  {
    id: "evening",
    label: "傍晚西侧照射",
    question: "傍晚太阳转到西侧，影子方向随之转到哪个方位？",
    params: { sunAltitudeDeg: 20, sunAzimuth: "west", objectHeightCm: 40 },
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

function errorFromKernel(error: unknown): EduError {
  if (error instanceof SciShadowInputError) return error.eduError;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "影长参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 edu-sci-shadow schema 修正输入",
    },
  );
}

export class ScienceShadowPanel extends withErrorCard(LitElement) {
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
        grid-template-columns: minmax(280px, 0.76fr) minmax(380px, 1.24fr);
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
      .shadow-svg {
        width: 100%;
        height: auto;
        aspect-ratio: 620 / 300;
        max-height: 320px;
      }
      .ground {
        stroke: var(--_edu-border);
        stroke-width: 2;
      }
      .ray {
        stroke: var(--_edu-compare);
        stroke-width: 2;
        stroke-dasharray: 6 4;
      }
      .pole {
        stroke: var(--_edu-accent-bright);
        stroke-width: 8;
        stroke-linecap: round;
      }
      .shadow-bar {
        stroke: var(--_edu-range);
        stroke-width: 8;
        stroke-linecap: round;
      }
      .sun-circle {
        fill: var(--_edu-compare);
      }
      .svg-text {
        fill: var(--_edu-stage-fg);
        font-family: var(--_edu-font);
        font-size: 12px;
        font-weight: 700;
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
      :host([data-classroom]) .scene-title {
        font-size: 21px;
      }
      :host([data-classroom]) .scene-note,
      :host([data-classroom]) .status {
        font-size: 16px;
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
  declare params: SciShadowParams;

  private source: ScienceShadowInput | null = null;
  private baseline: ScienceShadowState = {
    mode: "interactive",
    frame: 0,
    params: { ...SCI_SHADOW_DEFAULT_PARAMS },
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
    this.params = { ...SCI_SHADOW_DEFAULT_PARAMS };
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
          id: this.source?.id ?? this.id ?? "edu-sci-shadow",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): ScienceShadowState {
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

  private applyState(next: ScienceShadowState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = { ...next.params };
  }

  set input(value: ScienceShadowInput) {
    const err = validateScienceInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const params = { ...((value.state?.params ?? value.data) as SciShadowParams) };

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
      evaluateSciShadow(params);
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

  private commit(action: string, next: ScienceShadowState) {
    try {
      evaluateSciShadow(next.params);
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

  restore(state: ScienceShadowState) {
    this.pause();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: { ...state, params: { ...state.params } },
      }) as ScienceShadowInput;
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

  private setAzimuth(sunAzimuth: SciShadowAzimuth) {
    if (this.mode !== "interactive" || this.params.sunAzimuth === sunAzimuth) {
      return;
    }
    this.commit("azimuth", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, sunAzimuth },
    });
  }

  private updateAltitude(sunAltitudeDeg: number) {
    if (this.mode !== "interactive" || !Number.isFinite(sunAltitudeDeg)) return;
    this.commit("altitude", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, sunAltitudeDeg },
    });
  }

  private updateHeight(objectHeightCm: number) {
    if (this.mode !== "interactive" || !Number.isFinite(objectHeightCm)) return;
    this.commit("height", {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, objectHeightCm },
    });
  }

  render() {
    const result = evaluateSciShadow(this.params);
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    const poleX = 310;
    const groundY = 250;
    const poleH = (this.params.objectHeightCm / 100) * 110;
    const shadowPx = Math.min(240, (result.shadowLengthCm / 100) * 110);
    const dirSign = this.params.sunAzimuth === "west" ? 1 : -1;
    const shadowEndX = poleX + dirSign * shadowPx;
    const rad = (this.params.sunAltitudeDeg * Math.PI) / 180;
    const sunDist = 175;
    const sunX = poleX - dirSign * Math.cos(rad) * sunDist;
    const sunY = groundY - Math.sin(rad) * sunDist;

    return html`
      <div class="panel" data-sci-shadow-panel>
        <div class="panel-head">
          <div>
            <h2 class="scene-title">太阳高度与影长变化</h2>
            <div class="scene-note">
              改变光源高度角、方位与物体高度，观察影长和影向的几何规律。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-sci-shadow-mode="interactive"
                aria-pressed=${String(interactive)}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-sci-shadow-mode="demo"
                aria-pressed=${String(!interactive)}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-sci-shadow-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${!interactive
          ? html`
              <div class="demo-strip" data-sci-shadow-demo>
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
          <section class="card" aria-label="影长控制">
            <span class="field-label">太阳方位</span>
            <div class="seg" role="group" aria-label="太阳方位">
              ${SCI_SHADOW_AZIMUTHS.map(
                (a) => html`
                  <button
                    data-sci-shadow-azimuth=${a}
                    aria-pressed=${String(this.params.sunAzimuth === a)}
                    ?disabled=${!interactive}
                    @click=${() => this.setAzimuth(a)}
                  >
                    ${a === "east" ? "东（上午）" : a === "south" ? "南（正午）" : "西（下午）"}
                  </button>
                `,
              )}
            </div>

            <label class="slider">
              <span>高度角</span>
              <input
                class="edu-range"
                type="range"
                min=${SCI_SHADOW_LIMITS.sunAltitudeDeg.min}
                max=${SCI_SHADOW_LIMITS.sunAltitudeDeg.max}
                step="1"
                data-sci-shadow-altitude
                .value=${String(this.params.sunAltitudeDeg)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateAltitude(Number((e.target as HTMLInputElement).value))}
              />
              <output>${this.params.sunAltitudeDeg}°</output>
            </label>

            <label class="slider">
              <span>物体高度</span>
              <input
                class="edu-range"
                type="range"
                min=${SCI_SHADOW_LIMITS.objectHeightCm.min}
                max=${SCI_SHADOW_LIMITS.objectHeightCm.max}
                step="5"
                data-sci-shadow-height
                .value=${String(this.params.objectHeightCm)}
                ?disabled=${!interactive}
                @input=${(e: Event) =>
                  this.updateHeight(Number((e.target as HTMLInputElement).value))}
              />
              <output>${this.params.objectHeightCm} cm</output>
            </label>
          </section>

          <section class="stage-shell" aria-label="光影投影图">
            <svg class="shadow-svg" viewBox="0 0 620 300" role="img">
              <line class="ground" x1="40" y1=${groundY} x2="580" y2=${groundY}></line>
              <line
                class="ray"
                x1=${sunX}
                y1=${sunY}
                x2=${shadowEndX}
                y2=${groundY}
              ></line>
              <circle class="sun-circle" cx=${sunX} cy=${sunY} r="16"></circle>
              <line
                class="pole"
                x1=${poleX}
                y1=${groundY}
                x2=${poleX}
                y2=${groundY - poleH}
              ></line>
              <line
                class="shadow-bar"
                x1=${poleX}
                y1=${groundY}
                x2=${shadowEndX}
                y2=${groundY}
              ></line>
              <text class="svg-text" x=${poleX} y=${groundY + 24} text-anchor="middle">
                标杆 (${this.params.objectHeightCm} cm)
              </text>
              <text class="svg-text" x=${sunX} y=${sunY - 22} text-anchor="middle">
                ${this.params.sunAltitudeDeg}°
              </text>
            </svg>

            <div class="metrics">
              <div class="metric">
                <small>当前影长</small>
                <output data-sci-shadow-length=${String(result.shadowLengthCm)}
                  >${result.shadowLengthCm} cm</output
                >
              </div>
              <div class="metric">
                <small>影子朝向</small>
                <output data-sci-shadow-dir=${result.shadowDirection}
                  >${result.shadowDirectionLabel}</output
                >
              </div>
              <div class="metric">
                <small>正午 80° 对照</small>
                <output>${result.noonShadowLengthCm} cm</output>
              </div>
            </div>
          </section>
        </div>

        <div class="status" data-sci-shadow-summary aria-live="polite">
          ${result.summary}
        </div>
      </div>
    `;
  }
}

export function registerScienceShadow() {
  registerScienceElement("edu-sci-shadow", ScienceShadowPanel);
}
