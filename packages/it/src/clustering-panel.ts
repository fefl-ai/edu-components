import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html, svg } from "lit";
import { createAxisScale } from "./analysis";
import { register, type Mode } from "./base";
import {
  DEFAULT_CLUSTER_CENTERS,
  DEFAULT_CLUSTER_POINTS,
  assignClusters,
  clusterStep,
  clusterTrace,
  recomputeCenters,
  type ClusterCenter,
  type ClusterPoint,
} from "./clustering";
import { validateInput } from "./contracts";

export interface ClusteringState {
  mode: "interactive" | "demo";
  frame: number;
  params: {
    points: ClusterPoint[];
    centers: ClusterCenter[];
    activeId: string | null;
  };
}

export interface ClusteringInput {
  version: 1;
  id: string;
  kind: "edu-clustering";
  config: {
    mode?: "interactive" | "demo";
  };
  data: {
    points: ClusterPoint[];
    centers: ClusterCenter[];
  };
  state?: ClusteringState;
}

const W = 560;
const H = 300;
const PAD_L = 48;
const PAD_R = 20;
const PAD_T = 18;
const PAD_B = 36;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;
const COLORS = [
  "var(--_edu-accent-bright)",
  "var(--_edu-compare)",
  "var(--_edu-range)",
  "var(--_edu-swap)",
  "var(--_edu-done)",
];

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export class Clustering extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    points: { state: true },
    centers: { state: true },
    activeId: { state: true },
    emptyCenters: { state: true },
    undoCount: { state: true },
    draftCenter: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare points: (ClusterPoint & { cluster: number })[];
  declare centers: ClusterCenter[];
  declare activeId: string | null;
  declare emptyCenters: string[];
  declare undoCount: number;
  declare draftCenter: { idx: number; x: number; y: number } | null;

  interval = 850;
  private playback?: PlaybackController;
  private seq = 0;
  private epoch = 0;
  private source?: ClusteringInput;
  private undoStack: ClusteringState[] = [];
  private drag?: {
    pointerId: number;
    idx: number;
    origX: number;
    origY: number;
    target: SVGSVGElement;
  };

  static styles = [eduThemeVars, css`
    :host {
      display: block;
      color: var(--_edu-text);
      font-family: var(--_edu-font);
    }
    .panel {
      background: var(--_edu-surface);
      border: 1px solid var(--_edu-border);
      border-radius: var(--_edu-radius);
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
      border: 1px solid var(--_edu-border);
      background: var(--_edu-surface-alt);
      color: inherit;
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--_edu-accent);
      color: var(--_edu-on-accent);
      border-color: var(--_edu-accent);
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .stage {
      background: var(--_edu-stage);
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
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 13px;
      color: var(--_edu-muted);
    }
    .center-dot {
      cursor: grab;
    }
    .pt {
      cursor: pointer;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.centers = DEFAULT_CLUSTER_CENTERS.map((c) => ({ ...c }));
    this.points = assignClusters(DEFAULT_CLUSTER_POINTS, this.centers);
    this.activeId = null;
    this.emptyCenters = [];
    this.undoCount = 0;
    this.draftCenter = null;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as ClusteringInput;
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

  snapshot(): ClusteringState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        points: this.points.map((p) => ({ ...p })),
        centers: this.centers.map((c) => ({ ...c })),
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

  set input(v: ClusteringInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const rawPoints = v.state?.params.points ?? v.data.points;
    const rawCenters = v.state?.params.centers ?? v.data.centers;
    const assigned = assignClusters(rawPoints, rawCenters).map((p, i) => ({
      ...p,
      cluster:
        rawPoints[i].cluster !== undefined &&
        rawPoints[i].cluster! >= 0 &&
        rawPoints[i].cluster! < rawCenters.length
          ? rawPoints[i].cluster!
          : p.cluster,
    }));
    const trace = clusterTrace(v.data.points, v.data.centers);
    const nextFrame = v.state?.frame ?? 0;
    if (nextMode === "demo" && nextFrame >= trace.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "演示帧超出范围",
      });
      return;
    }
    this.epoch++;
    if (nextMode !== this.mode || !v.state) {
      this.pause();
      if (!v.state) this.undoStack = [];
    }
    this.source = structuredClone(v);
    this.mode = nextMode;
    this.frame = nextFrame;
    this.centers = rawCenters.map((c) => ({ ...c }));
    this.points = assigned;
    this.activeId = v.state?.params.activeId ?? null;
    this.emptyCenters = this.centers
      .filter((_, idx) => !this.points.some((p) => p.cluster === idx))
      .map((c) => c.id);
    this.undoCount = this.undoStack.length;
    this.draftCenter = null;
    if (this.playing) this.schedule(trace.length);
  }

  private commit(action: string, next: ClusteringState, pushUndo = false) {
    if (pushUndo) {
      this.undoStack.push(this.snapshot());
      this.undoCount = this.undoStack.length;
    }
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.centers = next.params.centers.map((c) => ({ ...c }));
    this.points = next.params.points.map((p) => ({
      ...p,
      cluster: p.cluster ?? 0,
    }));
    this.activeId = next.params.activeId;
    this.emptyCenters = this.centers
      .filter((_, idx) => !this.points.some((p) => p.cluster === idx))
      .map((c) => c.id);
    this.emit("change", action, this.snapshot());
  }

  undo() {
    if (this.mode !== "interactive" || !this.undoStack.length) return;
    const prev = this.undoStack.pop()!;
    this.undoCount = this.undoStack.length;
    this.commit("undo", prev, false);
  }

  stepOnce() {
    if (this.mode !== "interactive") return;
    const next = clusterStep(this.points, this.centers, this.frame);
    this.commit(
      "step",
      {
        mode: this.mode,
        frame: next.step,
        params: {
          points: next.points,
          centers: next.centers,
          activeId: this.activeId,
        },
      },
      true,
    );
  }

  recomputeFromLabels() {
    if (this.mode !== "interactive") return;
    const { centers } = recomputeCenters(this.points, this.centers);
    this.commit(
      "recompute",
      {
        mode: this.mode,
        frame: this.frame + 1,
        params: {
          points: this.points,
          centers,
          activeId: this.activeId,
        },
      },
      true,
    );
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    if (mode === "demo") {
      const basePts = this.source?.data.points ?? DEFAULT_CLUSTER_POINTS;
      const baseCtrs = this.source?.data.centers ?? DEFAULT_CLUSTER_CENTERS;
      const first = clusterTrace(basePts, baseCtrs)[0];
      this.commit("mode", {
        mode,
        frame: 0,
        params: {
          points: first.points,
          centers: first.centers,
          activeId: null,
        },
      });
      return;
    }
    this.commit("mode", { ...this.snapshot(), mode, frame: 0 });
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const basePts = this.source?.data.points ?? DEFAULT_CLUSTER_POINTS;
    const baseCtrs = this.source?.data.centers ?? DEFAULT_CLUSTER_CENTERS;
    const trace = clusterTrace(basePts, baseCtrs);
    const frame = clamp(Math.round(n), 0, trace.length - 1);
    const f = trace[frame];
    this.commit("seek", {
      mode: this.mode,
      frame,
      params: {
        points: f.points,
        centers: f.centers,
        activeId: this.activeId,
      },
    });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const basePts = this.source?.data.points ?? DEFAULT_CLUSTER_POINTS;
    const baseCtrs = this.source?.data.centers ?? DEFAULT_CLUSTER_CENTERS;
    const total = clusterTrace(basePts, baseCtrs).length;
    this.playing = true;
    if (this.frame >= total - 1) this.advance(0, this.epoch);
    else this.schedule(total);
  }

  pause() {
    this.playback?.pause();
    this.playing = false;
  }

  private schedule(total: number) {
    this.playback?.pause();
    if (this.frame >= total - 1) {
      this.pause();
      return;
    }
    this.playback ??= new PlaybackController(this, {
      tick: () => {
        const t = this.epoch;
        this.advance(this.frame + 1, t);
        return this.playing && !this.controlled && t === this.epoch;
      },
      interval: this.interval,
    });
    this.playback.play();
  }

  private advance(frame: number, token: number) {
    if (token !== this.epoch || !this.isConnected || !this.playing) return;
    this.seek(frame);
    const basePts = this.source?.data.points ?? DEFAULT_CLUSTER_POINTS;
    const baseCtrs = this.source?.data.centers ?? DEFAULT_CLUSTER_CENTERS;
    const total = clusterTrace(basePts, baseCtrs).length;
    if (this.playing && !this.controlled && token === this.epoch) {
      this.schedule(total);
    }
  }

  reset() {
    this.epoch++;
    this.pause();
    this.undoStack = [];
    this.undoCount = 0;
    const basePts = this.source?.data.points ?? DEFAULT_CLUSTER_POINTS;
    const baseCtrs = this.source?.data.centers ?? DEFAULT_CLUSTER_CENTERS;
    this.commit("reset", {
      mode: this.source?.config.mode ?? "interactive",
      frame: 0,
      params: {
        points: assignClusters(basePts, baseCtrs),
        centers: baseCtrs.map((c) => ({ ...c })),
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
    const xs = [...this.points.map((p) => p.x), ...this.centers.map((c) => c.x), 0, 100];
    const ys = [...this.points.map((p) => p.y), ...this.centers.map((c) => c.y), 0, 100];
    return {
      xScale: createAxisScale(xs, "linear"),
      yScale: createAxisScale(ys, "linear"),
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
      x: Number(xScale.fromUnit((sx - PAD_L) / PLOT_W).toFixed(2)),
      y: Number(yScale.fromUnit(1 - (sy - PAD_T) / PLOT_H).toFixed(2)),
    };
  }

  private startCenterDrag(e: PointerEvent, idx: number) {
    if (this.mode !== "interactive" || this.drag || e.button !== 0) return;
    e.stopPropagation();
    const svgEl = (e.currentTarget as SVGElement).ownerSVGElement;
    if (!svgEl) return;
    svgEl.focus({ preventScroll: true });
    if (svgEl.setPointerCapture) svgEl.setPointerCapture(e.pointerId);
    const c = this.centers[idx];
    this.drag = {
      pointerId: e.pointerId,
      idx,
      origX: c.x,
      origY: c.y,
      target: svgEl,
    };
    this.draftCenter = { idx, x: c.x, y: c.y };
  }

  private onPointerMove(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const pt = this.svgToData(d.target, e);
    this.draftCenter = { idx: d.idx, x: pt.x, y: pt.y };
  }

  private finishDrag(cancel: boolean, e?: PointerEvent) {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.pointerId)) return;
    const draft = this.draftCenter;
    this.drag = undefined;
    this.draftCenter = null;
    if (d.target.hasPointerCapture?.(d.pointerId)) {
      d.target.releasePointerCapture(d.pointerId);
    }
    if (cancel || !draft) return;
    if (draft.x === d.origX && draft.y === d.origY) return;
    const nextCenters = this.centers.map((c, i) =>
      i === d.idx ? { ...c, x: draft.x, y: draft.y } : { ...c },
    );
    const nextPoints = assignClusters(this.points, nextCenters);
    this.commit(
      "drag-center",
      {
        mode: this.mode,
        frame: this.frame,
        params: {
          points: nextPoints,
          centers: nextCenters,
          activeId: this.activeId,
        },
      },
      true,
    );
  }

  private selectPoint(id: string) {
    if (this.mode !== "interactive") return;
    this.commit("select", {
      mode: this.mode,
      frame: this.frame,
      params: {
        points: this.points,
        centers: this.centers,
        activeId: this.activeId === id ? null : id,
      },
    });
  }

  private setPointLabel(clusterIdx: number) {
    if (this.mode !== "interactive" || !this.activeId) return;
    const nextPoints = this.points.map((p) =>
      p.id === this.activeId ? { ...p, cluster: clusterIdx } : p,
    );
    this.commit(
      "label",
      {
        mode: this.mode,
        frame: this.frame,
        params: {
          points: nextPoints,
          centers: this.centers,
          activeId: this.activeId,
        },
      },
      true,
    );
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && this.drag) {
      e.preventDefault();
      this.finishDrag(true);
    }
  }

  render() {
    const { xScale, yScale } = this.scales();
    const basePts = this.source?.data.points ?? DEFAULT_CLUSTER_POINTS;
    const baseCtrs = this.source?.data.centers ?? DEFAULT_CLUSTER_CENTERS;
    const trace = clusterTrace(basePts, baseCtrs);
    const shownCenters = this.centers.map((c, idx) =>
      this.draftCenter && this.draftCenter.idx === idx
        ? { ...c, x: this.draftCenter.x, y: this.draftCenter.y }
        : c,
    );
    const activePt = this.points.find((p) => p.id === this.activeId);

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
          <button ?disabled=${this.mode !== "interactive"} @click=${this.stepOnce}>
            执行一步
          </button>
          <button ?disabled=${this.mode !== "interactive"} @click=${this.recomputeFromLabels}>
            按标签重算中心
          </button>
          <button
            ?disabled=${this.mode !== "interactive" || !this.undoCount}
            @click=${this.undo}
          >
            回退 (${this.undoCount})
          </button>
        </div>
        <button @click=${this.reset}>重置</button>
      </div>

      ${this.mode === "interactive"
        ? html`<div class="group" aria-label="样本标签编辑">
            <span style="font-size:13px;color:var(--_edu-muted)">
              ${activePt ? `已选 ${activePt.id}（当前簇 ${activePt.cluster + 1}）：` : "点击散点可改所属簇："}
            </span>
            ${this.centers.map(
              (c, idx) => html`<button
                ?disabled=${!activePt}
                aria-pressed=${activePt?.cluster === idx ? "true" : "false"}
                @click=${() => this.setPointLabel(idx)}
              >
                设为 ${c.id}
              </button>`,
            )}
          </div>`
        : ""}

      <div class="stage">
        <svg
          viewBox="0 0 ${W} ${H}"
          tabindex="0"
          role="application"
          aria-label="确定性聚类画布"
          @pointermove=${this.onPointerMove}
          @pointerup=${(e: PointerEvent) => this.finishDrag(false, e)}
          @pointercancel=${(e: PointerEvent) => this.finishDrag(true, e)}
          @lostpointercapture=${(e: PointerEvent) => this.finishDrag(true, e)}
          @blur=${() => this.finishDrag(true)}
          @keydown=${this.onKeyDown}
        >
          <rect
            x=${PAD_L}
            y=${PAD_T}
            width=${PLOT_W}
            height=${PLOT_H}
            fill="none"
            stroke="var(--_edu-border)"
          />
          ${this.points.map((p) => {
            const px = PAD_L + xScale.toUnit(p.x) * PLOT_W;
            const py = PAD_T + (1 - yScale.toUnit(p.y)) * PLOT_H;
            const c = shownCenters[p.cluster];
            const cx = PAD_L + xScale.toUnit(c.x) * PLOT_W;
            const cy = PAD_T + (1 - yScale.toUnit(c.y)) * PLOT_H;
            const color = COLORS[p.cluster % COLORS.length];
            const isActive = p.id === this.activeId;
            return svg`
              <line
                x1=${px}
                y1=${py}
                x2=${cx}
                y2=${cy}
                stroke=${color}
                stroke-opacity="0.35"
                stroke-dasharray="3 3"
              />
              <circle
                class="pt"
                data-point-id=${p.id}
                cx=${px}
                cy=${py}
                r=${isActive ? 7 : 5}
                fill=${color}
                stroke=${isActive ? "var(--_edu-stage-fg)" : "var(--_edu-stage)"}
                stroke-width=${isActive ? 2.5 : 1}
                @click=${() => this.selectPoint(p.id)}
              />
            `;
          })}
          ${shownCenters.map((c, idx) => {
            const cx = PAD_L + xScale.toUnit(c.x) * PLOT_W;
            const cy = PAD_T + (1 - yScale.toUnit(c.y)) * PLOT_H;
            const color = COLORS[idx % COLORS.length];
            return svg`<g
              class="center-dot"
              data-center-id=${c.id}
              @pointerdown=${(e: PointerEvent) => this.startCenterDrag(e, idx)}
            >
              <circle cx=${cx} cy=${cy} r="9" fill=${color} stroke="var(--_edu-stage-fg)" stroke-width="2.5" />
              <text
                x=${cx}
                y=${cy - 13}
                fill="var(--_edu-stage-fg)"
                font-size="11"
                text-anchor="middle"
              >
                ${c.id} (${c.x.toFixed(1)}, ${c.y.toFixed(1)})
              </text>
            </g>`;
          })}
        </svg>
      </div>

      <div class="meta">
        ${shownCenters.map(
          (c, idx) =>
            html`<span>${c.id}: (${c.x.toFixed(2)}, ${c.y.toFixed(2)}) · ${this.points.filter((p) => p.cluster === idx).length} 点</span>`,
        )}
        ${this.emptyCenters.length
          ? html`<span data-empty-centers>空簇保留原位：${this.emptyCenters.join(", ")}</span>`
          : ""}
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
                ?disabled=${this.frame >= trace.length - 1}
                @click=${() => this.seek(this.frame + 1)}
              >
                下一步
              </button>
            </div>
            <span>第 ${this.frame + 1} / ${trace.length} 步</span>
          </div>`
        : ""}
    </div>`;
  }
}

export function registerClustering() {
  register("edu-clustering", Clustering);
}
