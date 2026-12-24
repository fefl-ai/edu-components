import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { LitElement, css, html } from "lit";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import {
  evaluateFraction,
  FRACTION_DENOMINATOR_MAX,
  FRACTION_DENOMINATOR_MIN,
  type FractionBarResult,
  type FractionCompareInput,
  type FractionSide,
  type FractionValueInput,
} from "./fraction.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";

export interface MathFractionState {
  mode: "interactive" | "demo";
  frame: number;
  params: FractionCompareInput;
}

export type MathFractionInput = MathComponentInput<"edu-math-fraction">;

const EQUIVALENT_PRESET: FractionCompareInput = {
  left: { numerator: 1, denominator: 2 },
  right: { numerator: 2, denominator: 4 },
};

const DENOMINATOR_TRAP_PRESET: FractionCompareInput = {
  left: { numerator: 1, denominator: 3 },
  right: { numerator: 1, denominator: 4 },
};

const DEMO_FRAMES: Array<{
  label: string;
  params: FractionCompareInput;
}> = [
  {
    label: "比较 2/3 与 1/2",
    params: {
      left: { numerator: 2, denominator: 3 },
      right: { numerator: 1, denominator: 2 },
    },
  },
  {
    label: "等值对齐 1/2 与 2/4",
    params: EQUIVALENT_PRESET,
  },
  {
    label: "分母大反而小 1/3 与 1/4",
    params: DENOMINATOR_TRAP_PRESET,
  },
];

const LAST_DEMO_FRAME = DEMO_FRAMES.length - 1;

function cloneParams(params: FractionCompareInput): FractionCompareInput {
  return {
    left: { ...params.left },
    right: { ...params.right },
  };
}

function samePart(a: FractionValueInput, b: FractionValueInput): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

function sameParams(a: FractionCompareInput, b: FractionCompareInput): boolean {
  return samePart(a.left, b.left) && samePart(a.right, b.right);
}

export class MathFractionPanel extends withErrorCard(LitElement) {
  static styles = [
    mathTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel-head,
      .toolbar,
      .alignment-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
      }
      .scene-title {
        font-size: clamp(15px, 1.25vw, 19px);
        line-height: 1.25;
      }
      .fraction-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
      }
      .fraction-card {
        min-width: 0;
        display: grid;
        gap: 12px;
        padding: 14px;
        border-radius: 14px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-control-bg);
      }
      .fraction-card.left {
        border-top: 4px solid var(--_edu-accent-bright);
      }
      .fraction-card.right {
        border-top: 4px solid var(--_edu-compare);
      }
      .card-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .side-label {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: var(--_edu-muted);
        font-weight: 700;
      }
      .side-mark {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--_edu-accent-bright);
        flex-shrink: 0;
      }
      .right .side-mark {
        background: var(--_edu-compare);
      }
      .fraction-badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .fraction-badge > output {
        min-width: 58px;
        text-align: right;
        font-size: clamp(22px, 2vw, 31px);
        font-weight: 800;
        line-height: 1;
        color: var(--_edu-text);
      }
      .stepper {
        display: inline-flex;
        gap: 4px;
      }
      .icon-btn {
        min-width: 36px;
        min-height: 36px;
        padding: 0;
        line-height: 1;
        font-size: 19px;
      }
      .bar-meta,
      .unit-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 4px 10px;
        color: var(--_edu-muted);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .fraction-bar {
        display: grid;
        grid-template-columns: repeat(var(--_edu-fraction-den), minmax(0, 1fr));
        width: 100%;
        height: 96px;
        border-radius: 12px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-stage);
      }
      .fraction-cell {
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        padding: 0;
        border: 0;
        border-right: 1px solid var(--_edu-border);
        border-radius: 0;
        background: var(--_edu-stage);
        color: var(--_edu-text);
        box-shadow: none;
        transform: none;
      }
      .fraction-cell:first-child {
        border-radius: 10px 0 0 10px;
      }
      .fraction-cell:last-child {
        border-right: 0;
        border-radius: 0 10px 10px 0;
      }
      .fraction-cell:hover:not([aria-pressed="true"]) {
        background: var(--_edu-control-hover);
        transform: none;
      }
      .fraction-cell:active {
        transform: none;
      }
      .fraction-cell[aria-pressed="true"] {
        background: var(--_edu-accent-bright);
        border-color: var(--_edu-accent-bright);
        color: var(--_edu-on-accent);
      }
      .right .fraction-cell[aria-pressed="true"] {
        background-color: var(--_edu-compare);
        background-image: repeating-linear-gradient(
          135deg,
          transparent 0 7px,
          var(--_edu-on-accent) 7px 8px
        );
        border-color: var(--_edu-compare);
        color: var(--_edu-on-accent);
      }
      .den-control {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 40px;
        padding: 5px 10px;
        border-radius: 10px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-surface);
        color: var(--_edu-muted);
        font-size: 13px;
        font-weight: 600;
      }
      .den-control > span {
        white-space: nowrap;
      }
      .den-control input[type="range"] {
        flex: 1;
        min-width: 40px;
        margin: 0;
        accent-color: var(--_edu-accent-bright);
      }
      .right .den-control input[type="range"] {
        accent-color: var(--_edu-compare);
      }
      .den-control output {
        min-width: 28px;
        text-align: center;
        color: var(--_edu-text);
        font-weight: 800;
      }
      .alignment {
        display: grid;
        gap: 8px;
        padding: 12px 14px;
        border-radius: 12px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-stage);
      }
      .alignment-title {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        padding: 3px 9px;
        border-radius: 999px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-accent-soft);
        color: var(--_edu-accent-text);
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
      }
      .badge.warn {
        border-color: var(--_edu-warn);
        background: var(--_edu-warn-soft);
        color: var(--_edu-text);
      }
      .relation-badge {
        font-family: var(--_edu-mono);
        font-size: clamp(15px, 1.4vw, 20px);
        font-weight: 800;
        color: var(--_edu-stage-fg);
        font-variant-numeric: tabular-nums;
      }
      .alignment-row {
        display: grid;
        grid-template-columns: 28px minmax(0, 1fr) 64px;
        gap: 10px;
        align-items: center;
      }
      .alignment-row > span,
      .alignment-row > output {
        font-size: 13px;
        text-align: center;
      }
      .alignment-track {
        position: relative;
        height: 12px;
        border-radius: 999px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-control-bg);
        overflow: hidden;
      }
      .alignment-fill {
        height: 100%;
        border-radius: 999px;
        background: var(--_edu-accent-bright);
      }
      .alignment-fill.right {
        background-color: var(--_edu-compare);
        background-image: repeating-linear-gradient(
          135deg,
          transparent 0 5px,
          var(--_edu-on-accent) 5px 6px
        );
      }
      .alignment-pin {
        position: absolute;
        top: -3px;
        width: 2px;
        height: 18px;
        background: var(--_edu-stage-fg);
        transform: translateX(-50%);
      }
      .alignment-axis {
        display: flex;
        justify-content: space-between;
        margin-left: 38px;
        margin-right: 64px;
        color: var(--_edu-muted);
        font-size: 11px;
      }
      .common-note {
        color: var(--_edu-muted);
        font-size: 12px;
        line-height: 1.45;
        font-variant-numeric: tabular-nums;
      }
      .demo-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-accent-soft);
      }
      .demo-copy {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .demo-copy strong {
        color: var(--_edu-text);
      }
      .status-copy {
        min-width: 0;
        line-height: 1.5;
      }
      :host([data-classroom]) .panel {
        padding: 9px 12px;
        gap: 6px;
      }
      :host([data-classroom]) .fraction-card {
        padding: 10px;
        gap: 8px;
      }
      :host([data-classroom]) .fraction-bar {
        height: clamp(74px, 13vh, 116px);
      }
      :host([data-classroom]) .common-note {
        display: none;
      }
      @container (max-width: 680px) {
        .fraction-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String },
    frame: { state: true },
    left: { state: true },
    right: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare left: FractionValueInput;
  declare right: FractionValueInput;

  private source: MathFractionInput | null = null;
  private seq = 0;
  private playback = new PlaybackController(this, {
    tick: () => {
      if (this.frame >= LAST_DEMO_FRAME) return false;
      this.seek(this.frame + 1);
      return true;
    },
  });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.left = { ...EQUIVALENT_PRESET.left };
    this.right = { ...EQUIVALENT_PRESET.right };
  }

  private get controlled() {
    return !!this.source?.state;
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
          id: this.source?.id ?? this.id ?? "edu-math-fraction",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): MathFractionState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        left: { ...this.left },
        right: { ...this.right },
      },
    };
  }

  set input(value: MathFractionInput) {
    const err = validateMathInput(value, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const params = value.state?.params ?? value.data;
    try {
      evaluateFraction(params);
    } catch (error) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "data",
        message: (error as Error).message,
        hint: "分母须为 1–12 的整数，分子须为 0 到分母之间的整数",
      });
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    if (
      !Number.isInteger(nextFrame) ||
      nextFrame < 0 ||
      nextFrame > LAST_DEMO_FRAME
    ) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "state.frame",
        message: `state.frame 须为 0–${LAST_DEMO_FRAME} 的整数`,
        expected: { min: 0, max: LAST_DEMO_FRAME },
        received: nextFrame,
        hint: `把 state.frame 调整为 0–${LAST_DEMO_FRAME} 的整数`,
      });
      return;
    }
    this.pause();
    this.source = structuredClone(value);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.left = { ...params.left };
    this.right = { ...params.right };
  }

  private commit(action: string, next: MathFractionState) {
    try {
      evaluateFraction(next.params);
    } catch (error) {
      this.emit("error", "range", {
        code: "RANGE",
        path: "params",
        message: (error as Error).message,
        hint: "检查两侧分子、分母是否为 1–12 内的整数，且分子不大于分母",
      });
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.left = { ...next.params.left };
    this.right = { ...next.params.right };
    this.emit("change", action, this.snapshot());
  }

  private commitEdit(action: string, params: FractionCompareInput) {
    this.pause();
    this.commit(action, {
      mode: "interactive",
      frame: 0,
      params: cloneParams(params),
    });
  }

  setMode(mode: "interactive" | "demo") {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    if (mode === "demo") {
      this.commit("mode", {
        mode,
        frame: 0,
        params: cloneParams(DEMO_FRAMES[0].params),
      });
      return;
    }
    this.commit("mode", {
      ...this.snapshot(),
      mode,
      frame: 0,
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame)) return;
    const nextFrame = Math.max(
      0,
      Math.min(Math.round(frame), LAST_DEMO_FRAME),
    );
    this.commit("seek", {
      ...this.snapshot(),
      frame: nextFrame,
      params: cloneParams(DEMO_FRAMES[nextFrame].params),
    });
  }

  get playing() {
    return this.playback.playing;
  }

  play() {
    if (this.playback.playing || !this.isConnected) return;
    if (this.frame >= LAST_DEMO_FRAME) this.seek(0);
    this.playback.play();
  }

  pause() {
    this.playback.pause();
  }

  reset() {
    this.pause();
    if (this.source) {
      this.input = structuredClone(this.source);
      return;
    }
    this.commit("reset", {
      mode: "interactive",
      frame: 0,
      params: cloneParams(EQUIVALENT_PRESET),
    });
  }

  dispose() {
    this.pause();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
  }

  private setNumerator(side: FractionSide, numerator: number) {
    const current = this[side];
    const nextNumerator = Math.max(
      0,
      Math.min(Math.round(numerator), current.denominator),
    );
    if (this.mode === "interactive" && nextNumerator === current.numerator) {
      return;
    }
    const params = {
      left: { ...this.left },
      right: { ...this.right },
    };
    params[side] = {
      numerator: nextNumerator,
      denominator: current.denominator,
    };
    this.commitEdit("numerator", params);
  }

  private clickSegment(side: FractionSide, index: number) {
    const current = this[side].numerator;
    const clicked = index + 1;
    this.setNumerator(side, clicked === current ? clicked - 1 : clicked);
  }

  private setDenominator(side: FractionSide, denominator: number) {
    if (!Number.isFinite(denominator)) return;
    const nextDenominator = Math.max(
      FRACTION_DENOMINATOR_MIN,
      Math.min(Math.round(denominator), FRACTION_DENOMINATOR_MAX),
    );
    const current = this[side];
    const nextNumerator = Math.min(current.numerator, nextDenominator);
    if (
      this.mode === "interactive" &&
      nextDenominator === current.denominator &&
      nextNumerator === current.numerator
    ) {
      return;
    }
    const params = {
      left: { ...this.left },
      right: { ...this.right },
    };
    params[side] = {
      numerator: nextNumerator,
      denominator: nextDenominator,
    };
    this.commitEdit("denominator", params);
  }

  private applyPreset(preset: FractionCompareInput) {
    if (this.mode === "interactive" && sameParams(this.snapshot().params, preset)) {
      return;
    }
    this.pause();
    this.commit("preset", {
      mode: "interactive",
      frame: 0,
      params: cloneParams(preset),
    });
  }

  private renderCard(side: FractionSide, bar: FractionBarResult) {
    const isLeft = side === "left";
    const label = isLeft ? "左侧" : "右侧";
    return html`
      <section
        class="fraction-card ${side}"
        data-fraction-card=${side}
        aria-label=${`${label}分数条`}
      >
        <div class="card-head">
          <div class="side-label">
            <span class="side-mark" aria-hidden="true"></span>
            <span>${label}</span>
          </div>
          <div class="fraction-badge">
            <output data-fraction-value=${side}
              >${bar.numerator}/${bar.denominator}</output
            >
            <div class="stepper" role="group" aria-label=${`${label}分子调整`}>
              <button
                class="icon-btn"
                data-fraction-num="${side}:dec"
                aria-label=${`${label}分子减一`}
                title="分子减一"
                ?disabled=${bar.numerator <= 0}
                @click=${() => this.setNumerator(side, bar.numerator - 1)}
              >
                −
              </button>
              <button
                class="icon-btn"
                data-fraction-num="${side}:inc"
                aria-label=${`${label}分子加一`}
                title="分子加一"
                ?disabled=${bar.numerator >= bar.denominator}
                @click=${() => this.setNumerator(side, bar.numerator + 1)}
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div class="bar-meta">
          <span>每份 ${bar.unitLabel}</span>
          <span data-fraction-count=${side}
            >涂色 ${bar.shadedCount} / ${bar.denominator} 份</span
          >
        </div>

        <div
          class="fraction-bar"
          data-fraction-bar=${side}
          role="group"
          aria-label=${`${label}分数条，${bar.numerator}/${bar.denominator}，共 ${bar.denominator} 份，涂色 ${bar.numerator} 份`}
          style=${`--_edu-fraction-den:${bar.denominator}`}
        >
          ${bar.segments.map(
            (segment) => html`
              <button
                class="fraction-cell"
                data-fraction-cell="${side}:${segment.index}"
                aria-label=${`${label}第 ${segment.index + 1} 份，${segment.shaded ? "已涂色" : "未涂色"}`}
                aria-pressed=${String(segment.shaded)}
                title=${`${label}第 ${segment.index + 1} 份`}
                @click=${() => this.clickSegment(side, segment.index)}
              ></button>
            `,
          )}
        </div>

        <label class="den-control">
          <span>分母</span>
          <input
            type="range"
            data-fraction-den=${side}
            min=${String(FRACTION_DENOMINATOR_MIN)}
            max=${String(FRACTION_DENOMINATOR_MAX)}
            step="1"
            .value=${String(bar.denominator)}
            aria-label=${`${label}分母`}
            @input=${(event: Event) =>
              this.setDenominator(
                side,
                Number((event.target as HTMLInputElement).value),
              )}
          />
          <output data-fraction-den-value=${side}>${bar.denominator}</output>
        </label>
      </section>
    `;
  }

  render() {
    const res = evaluateFraction({ left: this.left, right: this.right });
    const operator =
      res.relation === "left-greater"
        ? ">"
        : res.relation === "left-less"
          ? "<"
          : "=";
    const leftLabel = `${res.left.numerator}/${res.left.denominator}`;
    const rightLabel = `${res.right.numerator}/${res.right.denominator}`;
    const alignmentLabel = res.equivalentFractions
      ? "等值对齐"
      : res.equal
        ? "长度相等"
        : "长度不等";
    const demo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];

    return html`
      <div class="panel">
        <div class="panel-head">
          <strong class="scene-title">相同整体上的分数条比较</strong>
          <div class="seg" role="group" aria-label="显示模式">
            <button
              data-fraction-mode="interactive"
              aria-pressed=${String(this.mode === "interactive")}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button
              data-fraction-mode="demo"
              aria-pressed=${String(this.mode === "demo")}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
        </div>

        <div class="toolbar">
          <div class="group" role="group" aria-label="对照场景">
            <button
              data-fraction-preset="equivalent"
              aria-pressed=${String(
                this.mode === "interactive" &&
                  sameParams(this.snapshot().params, EQUIVALENT_PRESET),
              )}
              @click=${() => this.applyPreset(EQUIVALENT_PRESET)}
            >
              ${"等值对齐 1/2 = 2/4"}
            </button>
            <button
              data-fraction-preset="denominator-trap"
              aria-pressed=${String(
                this.mode === "interactive" &&
                  sameParams(this.snapshot().params, DENOMINATOR_TRAP_PRESET),
              )}
              @click=${() => this.applyPreset(DENOMINATOR_TRAP_PRESET)}
            >
              ${"分母大反而小 1/3 > 1/4"}
            </button>
          </div>
          <button data-fraction-reset @click=${() => this.reset()}>重置</button>
        </div>

        ${this.mode === "demo"
          ? html`
              <div class="demo-strip" data-fraction-demo>
                <div class="demo-copy">
                  <span class="step-counter" data-fraction-step-counter>
                    步骤 ${this.frame + 1} / ${DEMO_FRAMES.length}
                  </span>
                  <strong>${demo.label}</strong>
                </div>
                <div class="group">
                  <button
                    data-fraction-step="prev"
                    ?disabled=${this.frame <= 0}
                    @click=${() => {
                      this.pause();
                      this.seek(this.frame - 1);
                    }}
                  >
                    上一步
                  </button>
                  <button
                    class="primary"
                    data-fraction-step="play"
                    @click=${() => (this.playing ? this.pause() : this.play())}
                  >
                    ${this.playing ? "暂停" : "播放"}
                  </button>
                  <button
                    data-fraction-step="next"
                    ?disabled=${this.frame >= LAST_DEMO_FRAME}
                    @click=${() => {
                      this.pause();
                      this.seek(this.frame + 1);
                    }}
                  >
                    下一步
                  </button>
                </div>
              </div>
            `
          : null}

        <div class="fraction-grid">
          ${this.renderCard("left", res.left)}
          ${this.renderCard("right", res.right)}
        </div>

        <div
          class="alignment"
          data-fraction-alignment
          data-relation=${res.relation}
        >
          <div class="alignment-head">
            <div class="alignment-title">
              <strong>同一整体长度对齐</strong>
              <span
                class=${res.equal ? "badge" : "badge warn"}
                data-fraction-alignment-badge
                >${alignmentLabel}</span
              >
            </div>
            <output
              class="relation-badge"
              data-fraction-operator
              aria-label=${`${leftLabel} ${operator} ${rightLabel}`}
              >${leftLabel} ${operator} ${rightLabel}</output
            >
          </div>

          <div class="alignment-row">
            <span>左</span>
            <div class="alignment-track">
              <div
                class="alignment-fill"
                style=${`width:${(res.left.value * 100).toFixed(2)}%`}
              ></div>
              <span
                class="alignment-pin"
                style=${`left:${(res.left.value * 100).toFixed(2)}%`}
              ></span>
            </div>
            <output>${leftLabel}</output>
          </div>
          <div class="alignment-row">
            <span>右</span>
            <div class="alignment-track">
              <div
                class="alignment-fill right"
                style=${`width:${(res.right.value * 100).toFixed(2)}%`}
              ></div>
              <span
                class="alignment-pin"
                style=${`left:${(res.right.value * 100).toFixed(2)}%`}
              ></span>
            </div>
            <output>${rightLabel}</output>
          </div>
          <div class="alignment-axis" aria-hidden="true">
            <span>0</span>
            <span>1 个整体</span>
          </div>
          <div class="common-note" data-fraction-common>
            通分到 ${res.commonDenominator} 份，左侧占 ${res.alignedUnits.left}
            份，右侧占 ${res.alignedUnits.right} 份，相差
            ${res.alignedUnits.difference} 份。
          </div>
        </div>

        <div
          class=${res.denominatorCounterexample ? "warn" : "status"}
          data-fraction-status
          data-relation=${res.relation}
          data-fraction-counterexample=${String(res.denominatorCounterexample)}
          aria-live="polite"
        >
          <span class="status-copy"><strong>${res.summary}</strong></span>
        </div>
      </div>
    `;
  }
}

export function registerMathFraction() {
  registerMathElement("edu-math-fraction", MathFractionPanel);
}
