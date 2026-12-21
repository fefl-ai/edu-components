import { withErrorCard } from "./core-error-card.ts";
import { interactionStyles } from "./tokens";
import { LitElement, css, html, svg } from "lit";
import { createAxisScale } from "./analysis";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";
import {
  DEFAULT_KNN_QUERY,
  DEFAULT_KNN_SAMPLES,
  classifyKnn,
  knnDecisionGrid,
  type KnnSample,
} from "./knn";

export interface KnnState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    k: number;
    query: { x: number; y: number };
    samples: KnnSample[];
    activeId: string | null;
  };
}

export interface KnnInput {
  version: 1;
  id: string;
  kind: "edu-knn";
  config: {
    mode?: "interactive" | "demo";
  };
  data: {
    samples: KnnSample[];
    query: { x: number; y: number };
    k?: number;
  };
  state?: KnnState;
}

const W = 560;
const H = 300;
const PAD_L = 48;
const PAD_R = 20;
const PAD_T = 18;
const PAD_B = 36;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

const DEMO_STEPS = (baseSamples: KnnSample[], baseQuery: { x: number; y: number }) => [
  {
    label: "k=3：两甲一乙，判定为「甲」",
    k: 3,
    query: { ...baseQuery },
    samples: baseSamples.map((s) => ({ ...s })),
  },
  {
    label: "k=2：一甲一乙平票，按最近邻判定",
    k: 2,
    query: { x: 47, y: 49 },
    samples: baseSamples.map((s) => ({ ...s })),
  },
  {
    label: "制造样本偏见（减少甲样本）：同一点翻转为「乙」",
    k: 3,
    query: { ...baseQuery },
    samples: baseSamples.filter((s, i) => s.label !== "甲" || i === 0).map((s) => ({ ...s })),
  },
  {
    label: "恢复均衡样本并移动待测点至乙区",
    k: 3,
    query: { x: 68, y: 66 },
    samples: baseSamples.map((s) => ({ ...s })),
  },
];

export class KnnPanel extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    samples: { state: true },
    query: { state: true },
    k: { state: true },
    activeId: { state: true },
    draftDrag: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare samples: KnnSample[];
  declare query: { x: number; y: number };
  declare k: number;
  declare activeId: string | null;
  declare draftDrag: { targetId: string; x: number; y: number } | null;

  interval = 1000;
  private timer?: number;
  private seq = 0;
  private epoch = 0;
  private source?: KnnInput;
  private drag?: {
    pointerId: number;
    targetId: string;
    origX: number;
    origY: number;
    target: SVGSVGElement;
  };

  static styles = css`
    :host {
      display: block;
      color: var(--edu-text, #191e36);
      font-family: var(--edu-font, system-ui, sans-serif);
    }
    .panel {
      background: var(--edu-surface, #ffffff);
      border: 1px solid #d7dceb;
      border-radius: var(--edu-radius, 14px);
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
    button {
      font: inherit;
      font-size: 13px;
      min-height: 36px;
      padding: 4px 11px;
      border-radius: 9px;
      border: 1px solid #cfd6e6;
      background: var(--edu-surface-alt, #f6f8fc);
      color: inherit;
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--edu-accent, #5846d9);
      color: var(--edu-on-accent, #ffffff);
      border-color: var(--edu-accent, #5846d9);
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .stage {
      background: var(--edu-stage, #101935);
      border-radius: 12px;
      padding: 10px;
    }
    svg {
      display: block;
      width: 100%;
      aspect-ratio: 560 / 300;
      height: auto;
      touch-action: none;
      user-select: none;
    }
    .status {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 13px;
      background: var(--edu-surface-alt, #f5f7fc);
      border-radius: 10px;
      padding: 10px 12px;
    }
    .pt {
      cursor: grab;
    }
    :host([data-classroom]) svg { max-height: 58vh; }
    :host([mode="demo"]) [data-neighbor-line] {
      animation: neighbor-link 450ms ease-out;
    }
    @keyframes neighbor-link {
      from { stroke-dashoffset: 35; stroke-opacity: 0; }
      to { stroke-dashoffset: 0; stroke-opacity: 0.7; }
    }
    ${interactionStyles}
  `;

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.samples = DEFAULT_KNN_SAMPLES.map((s) => ({ ...s }));
    this.query = { ...DEFAULT_KNN_QUERY };
    this.k = 3;
    this.activeId = null;
    this.draftDrag = null;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as KnnInput;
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

  snapshot(): KnnState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        k: this.k,
        query: { ...this.query },
        samples: this.samples.map((s) => ({ ...s })),
        activeId: this.activeId,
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

  set input(v: KnnInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextSamples = v.state?.params.samples ?? v.data.samples;
    const nextQuery = v.state?.params.query ?? v.data.query;
    const nextK = v.state?.params.k ?? v.data.k ?? 3;
    try {
      classifyKnn(nextSamples, nextQuery, nextK);
    } catch (e) {
      this.emit("error", "validate", {
        code: "KNN",
        path: "input",
        message: e instanceof Error ? e.message : "近邻参数非法",
      });
      return;
    }
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const steps = DEMO_STEPS(v.data.samples, v.data.query);
    const nextFrame = v.state?.frame ?? 0;
    if (nextMode === "demo" && nextFrame >= steps.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "演示帧超出范围",
      });
      return;
    }

    this.epoch++;
    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.samples = nextSamples.map((s) => ({ ...s }));
    this.query = { ...nextQuery };
    this.k = nextK;
    this.activeId = v.state?.params.activeId ?? null;
    this.draftDrag = null;
    if (this.playing) this.schedule(steps.length);
  }

  private commit(action: string, next: KnnState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.k = next.params.k;
    this.query = { ...next.params.query };
    this.samples = next.params.samples.map((s) => ({ ...s }));
    this.activeId = next.params.activeId;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    if (mode === "demo") {
      const baseSamples = this.source?.data.samples ?? DEFAULT_KNN_SAMPLES;
      const baseQuery = this.source?.data.query ?? DEFAULT_KNN_QUERY;
      const first = DEMO_STEPS(baseSamples, baseQuery)[0];
      this.commit("mode", {
        mode,
        frame: 0,
        params: {
          k: first.k,
          query: first.query,
          samples: first.samples,
          activeId: null,
        },
      });
      return;
    }
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const baseSamples = this.source?.data.samples ?? DEFAULT_KNN_SAMPLES;
    const baseQuery = this.source?.data.query ?? DEFAULT_KNN_QUERY;
    const steps = DEMO_STEPS(baseSamples, baseQuery);
    const frame = clamp(Math.round(n), 0, steps.length - 1);
    const st = steps[frame];
    this.commit("seek", {
      mode: this.mode,
      frame,
      params: {
        k: st.k,
        query: st.query,
        samples: st.samples,
        activeId: this.activeId,
      },
    });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const baseSamples = this.source?.data.samples ?? DEFAULT_KNN_SAMPLES;
    const baseQuery = this.source?.data.query ?? DEFAULT_KNN_QUERY;
    const total = DEMO_STEPS(baseSamples, baseQuery).length;
    this.playing = true;
    if (this.frame >= total - 1) this.advance(0, this.epoch);
    else this.schedule(total);
  }

  pause() {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    this.playing = false;
  }

  private schedule(total: number) {
    window.clearTimeout(this.timer);
    if (this.frame >= total - 1) {
      this.pause();
      return;
    }
    const token = this.epoch;
    this.timer = window.setTimeout(
      () => this.advance(this.frame + 1, token),
      this.interval,
    );
  }

  private advance(frame: number, token: number) {
    if (token !== this.epoch || !this.isConnected || !this.playing) return;
    this.seek(frame);
    const baseSamples = this.source?.data.samples ?? DEFAULT_KNN_SAMPLES;
    const baseQuery = this.source?.data.query ?? DEFAULT_KNN_QUERY;
    const total = DEMO_STEPS(baseSamples, baseQuery).length;
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule(total);
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    const baseSamples = this.source?.data.samples ?? DEFAULT_KNN_SAMPLES;
    const baseQuery = this.source?.data.query ?? DEFAULT_KNN_QUERY;
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        k: this.source?.data.k ?? 3,
        query: { ...baseQuery },
        samples: baseSamples.map((s) => ({ ...s })),
        activeId: null,
      },
    });
  }

  dispose() {
    this.finishDrag(true);
    this.epoch++;
    this.pause();
  }

  private scales() {
    return {
      xScale: createAxisScale([0, 100], "linear"),
      yScale: createAxisScale([0, 100], "linear"),
    };
  }

  private svgToData(svgEl: SVGSVGElement, e: PointerEvent) {
    const ctm = svgEl.getScreenCTM();
    let sx = PAD_L,
      sy = PAD_T;
    if (ctm) {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      sx = clamp(p.x, PAD_L, PAD_L + PLOT_W);
      sy = clamp(p.y, PAD_T, PAD_T + PLOT_H);
    }
    const { xScale, yScale } = this.scales();
    return {
      x: Number(xScale.fromUnit((sx - PAD_L) / PLOT_W).toFixed(1)),
      y: Number(yScale.fromUnit(1 - (sy - PAD_T) / PLOT_H).toFixed(1)),
    };
  }

  private startDrag(e: PointerEvent, targetId: string, origX: number, origY: number) {
    if (this.mode !== "interactive" || this.drag || e.button !== 0) return;
    e.stopPropagation();
    const svgEl = (e.currentTarget as SVGElement).ownerSVGElement;
    if (!svgEl) return;
    svgEl.focus({ preventScroll: true });
    if (svgEl.setPointerCapture) svgEl.setPointerCapture(e.pointerId);
    this.drag = { pointerId: e.pointerId, targetId, origX, origY, target: svgEl };
    this.draftDrag = { targetId, x: origX, y: origY };
  }

  private onPointerMove(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const pt = this.svgToData(d.target, e);
    this.draftDrag = { targetId: d.targetId, x: pt.x, y: pt.y };
  }

  private finishDrag(cancel: boolean, e?: PointerEvent) {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.pointerId)) return;
    const draft = this.draftDrag;
    this.drag = undefined;
    this.draftDrag = null;
    if (d.target.hasPointerCapture?.(d.pointerId)) {
      d.target.releasePointerCapture(d.pointerId);
    }
    if (cancel || !draft) return;
    if (draft.x === d.origX && draft.y === d.origY) {
      if (d.targetId !== "__query__") {
        this.commit("select", {
          mode: this.mode,
          frame: this.frame,
          params: {
            k: this.k,
            query: this.query,
            samples: this.samples,
            activeId: this.activeId === d.targetId ? null : d.targetId,
          },
        });
      }
      return;
    }
    if (d.targetId === "__query__") {
      this.commit("move-query", {
        mode: this.mode,
        frame: this.frame,
        params: {
          k: this.k,
          query: { x: draft.x, y: draft.y },
          samples: this.samples,
          activeId: this.activeId,
        },
      });
      return;
    }
    const nextSamples = this.samples.map((s) =>
      s.id === d.targetId ? { ...s, x: draft.x, y: draft.y } : s,
    );
    this.commit("move-sample", {
      mode: this.mode,
      frame: this.frame,
      params: {
        k: this.k,
        query: this.query,
        samples: nextSamples,
        activeId: d.targetId,
      },
    });
  }

  private toggleSampleLabel(label: string) {
    if (this.mode !== "interactive" || !this.activeId) return;
    const nextSamples = this.samples.map((s) =>
      s.id === this.activeId ? { ...s, label } : s,
    );
    this.commit("label", {
      mode: this.mode,
      frame: this.frame,
      params: {
        k: this.k,
        query: this.query,
        samples: nextSamples,
        activeId: this.activeId,
      },
    });
  }

  private toggleBias() {
    if (this.mode !== "interactive") return;
    const base = this.source?.data.samples ?? DEFAULT_KNN_SAMPLES;
    const isBiased = this.samples.length < base.length;
    const nextSamples = isBiased
      ? base.map((s) => ({ ...s }))
      : base.filter((s, idx) => s.label !== "甲" || idx === 0).map((s) => ({ ...s }));
    const nextK = Math.min(this.k, nextSamples.length);
    this.commit("bias", {
      mode: this.mode,
      frame: this.frame,
      params: {
        k: nextK,
        query: this.query,
        samples: nextSamples,
        activeId: null,
      },
    });
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && this.drag) {
      e.preventDefault();
      this.finishDrag(true);
    }
  }

  render() {
    const shownSamples = this.samples.map((s) =>
      this.draftDrag && this.draftDrag.targetId === s.id
        ? { ...s, x: this.draftDrag.x, y: this.draftDrag.y }
        : s,
    );
    const shownQuery =
      this.draftDrag && this.draftDrag.targetId === "__query__"
        ? { x: this.draftDrag.x, y: this.draftDrag.y }
        : this.query;
    const pred = classifyKnn(shownSamples, shownQuery, Math.min(this.k, shownSamples.length));
    const grid = knnDecisionGrid(shownSamples, Math.min(this.k, shownSamples.length), 0, 100, 0, 100, 16, 10);
    const { xScale, yScale } = this.scales();
    const baseSamples = this.source?.data.samples ?? DEFAULT_KNN_SAMPLES;
    const baseQuery = this.source?.data.query ?? DEFAULT_KNN_QUERY;
    const steps = DEMO_STEPS(baseSamples, baseQuery);
    const activeSample = shownSamples.find((s) => s.id === this.activeId);
    const isBiased = shownSamples.length < baseSamples.length;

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
          <span>近邻数 k：</span>
          ${[1, 2, 3, 4, 5]
            .filter((n) => n <= shownSamples.length)
            .map(
              (n) => html`<button
                data-k=${n}
                aria-pressed=${this.k === n ? "true" : "false"}
                ?disabled=${this.mode !== "interactive"}
                @click=${() =>
                  this.commit("k", {
                    mode: this.mode,
                    frame: this.frame,
                    params: {
                      k: n,
                      query: this.query,
                      samples: this.samples,
                      activeId: this.activeId,
                    },
                  })}
              >
                k=${n}
              </button>`,
            )}
        </div>
        <div class="group">
          <button
            data-bias-btn
            aria-pressed=${isBiased ? "true" : "false"}
            ?disabled=${this.mode !== "interactive"}
            @click=${this.toggleBias}
          >
            ${isBiased ? "恢复均衡样本" : "制造样本偏见"}
          </button>
          <button @click=${this.reset}>重置</button>
        </div>
      </div>

      ${this.mode === "interactive"
        ? html`<div class="group" aria-label="样本标签切换">
            <span style="font-size:13px;color:#4a556d">
              ${activeSample
                ? `已选 ${activeSample.id}（当前「${activeSample.label}」）：`
                : "点击或拖动训练样本/待测星标："}
            </span>
            <button
              ?disabled=${!activeSample}
              aria-pressed=${activeSample?.label === "甲" ? "true" : "false"}
              @click=${() => this.toggleSampleLabel("甲")}
            >
              设为甲
            </button>
            <button
              ?disabled=${!activeSample}
              aria-pressed=${activeSample?.label === "乙" ? "true" : "false"}
              @click=${() => this.toggleSampleLabel("乙")}
            >
              设为乙
            </button>
          </div>`
        : ""}

      <div class="stage">
        <svg
          viewBox="0 0 ${W} ${H}"
          tabindex="0"
          role="application"
          aria-label="近邻分类边界画布"
          @pointermove=${this.onPointerMove}
          @pointerup=${(e: PointerEvent) => this.finishDrag(false, e)}
          @pointercancel=${(e: PointerEvent) => this.finishDrag(true, e)}
          @lostpointercapture=${(e: PointerEvent) => this.finishDrag(true, e)}
          @blur=${() => this.finishDrag(true)}
          @keydown=${this.onKeyDown}
        >
          ${grid.map((cell) => {
            const x = PAD_L + xScale.toUnit(cell.x0) * PLOT_W;
            const y = PAD_T + (1 - yScale.toUnit(cell.y1)) * PLOT_H;
            const cw = ((cell.x1 - cell.x0) / 100) * PLOT_W;
            const ch = ((cell.y1 - cell.y0) / 100) * PLOT_H;
            const fill = cell.predicted === "甲" ? "#2dd4bf" : "#f59e0b";
            return svg`<rect
              x=${x}
              y=${y}
              width=${cw + 0.5}
              height=${ch + 0.5}
              fill=${fill}
              fill-opacity=${cell.tied ? 0.08 : 0.16}
            />`;
          })}
          <rect
            x=${PAD_L}
            y=${PAD_T}
            width=${PLOT_W}
            height=${PLOT_H}
            fill="none"
            stroke="#ffffff45"
          />
          ${pred.neighbors.map((n) => {
            const qx = PAD_L + xScale.toUnit(shownQuery.x) * PLOT_W;
            const qy = PAD_T + (1 - yScale.toUnit(shownQuery.y)) * PLOT_H;
            const sx = PAD_L + xScale.toUnit(n.sample.x) * PLOT_W;
            const sy = PAD_T + (1 - yScale.toUnit(n.sample.y)) * PLOT_H;
            return svg`<line
              data-neighbor-line
              x1=${qx}
              y1=${qy}
              x2=${sx}
              y2=${sy}
              stroke="#ffffff"
              stroke-opacity="0.7"
              stroke-dasharray="4 3"
              stroke-width="1.5"
            />`;
          })}
          ${shownSamples.map((s) => {
            const sx = PAD_L + xScale.toUnit(s.x) * PLOT_W;
            const sy = PAD_T + (1 - yScale.toUnit(s.y)) * PLOT_H;
            const color = s.label === "甲" ? "#2dd4bf" : "#f59e0b";
            const rank = pred.neighbors.findIndex(n => n.sample.id === s.id);
            const isActive = s.id === this.activeId;
            return svg`${rank >= 0 ? svg`<circle data-neighbor-rank=${rank+1} cx=${sx} cy=${sy} r=${rank===0?12:10}
              fill="none" stroke=${color} stroke-width=${rank===0?3:1.5} pointer-events="none">
              <title>第 ${rank+1} 近 · 距离 ${pred.neighbors[rank].distance.toFixed(2)}</title></circle>` : ""}
              <circle
              class="pt"
              data-sample-id=${s.id}
              cx=${sx}
              cy=${sy}
              r=${isActive ? 7.5 : 5.5}
              fill=${color}
              stroke=${isActive ? "#ffffff" : "#0f172a"}
              stroke-width=${isActive ? 2.5 : 1.2}
              @pointerdown=${(e: PointerEvent) => this.startDrag(e, s.id, s.x, s.y)}
            />`;
          })}
          ${(() => {
            const qx = PAD_L + xScale.toUnit(shownQuery.x) * PLOT_W;
            const qy = PAD_T + (1 - yScale.toUnit(shownQuery.y)) * PLOT_H;
            const qColor = pred.predicted === "甲" ? "#2dd4bf" : "#f59e0b";
            return svg`<g
              class="pt"
              data-query-point
              @pointerdown=${(e: PointerEvent) =>
                this.startDrag(e, "__query__", shownQuery.x, shownQuery.y)}
            >
              <circle cx=${qx} cy=${qy} r="10" fill=${qColor} stroke="#ffffff" stroke-width="2.5" />
              <text x=${qx} y=${qy + 4} fill="#0f172a" font-size="11" font-weight="700" text-anchor="middle">?</text>
            </g>`;
          })()}
        </svg>
      </div>

      <div class="status">
        <strong data-knn-prediction>预测结果：${pred.predicted}</strong>
        <span data-knn-tie-rule>${pred.tieRule}</span>
        <span>近邻（由近到远）：${pred.neighbors.map((n) => `${n.sample.id}(${n.sample.label})`).join("、")}</span>
      </div>

      ${this.mode === "demo"
        ? html`<div class="bar">
            <div class="group">
              <button @click=${() => (this.playing ? this.pause() : this.play())}>
                ${this.playing ? "暂停" : "播放"}
              </button>
              <button ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>
                上一步
              </button>
              <button
                ?disabled=${this.frame >= steps.length - 1}
                @click=${() => this.seek(this.frame + 1)}
              >
                下一步
              </button>
            </div>
            <span>第 ${this.frame + 1} / ${steps.length} 步 · ${steps[this.frame]?.label ?? ""}</span>
          </div>`
        : ""}
    </div>`;
  }
}

export function registerKnn() {
  register("edu-knn", KnnPanel);
}
