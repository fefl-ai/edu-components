import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { eduThemeVars } from "./tokens";
import { LitElement, css, html, svg } from "lit";
import {
  DEFAULT_LINKED_RECORDS,
  createAxisScale,
  inBrush,
  normalizeBrush,
  type BrushBox,
  type LinkedRecord,
  type ScaleMode,
} from "./analysis";
import { register, type Mode } from "./base";
import { validateInput } from "./contracts";

export interface ScatterParams {
  scale: ScaleMode;
  brush: BrushBox | null;
  activeId: string | null;
}

export interface ScatterState {
  mode: "interactive" | "demo";
  frame: number;
  params: ScatterParams;
}

export interface ScatterInput {
  version: 1;
  id: string;
  kind: "edu-scatter";
  config: {
    mode?: "interactive" | "demo";
    xLabel?: string;
    yLabel?: string;
  };
  data: {
    records: LinkedRecord[];
  };
  state?: ScatterState;
}

const W = 560;
const H = 300;
const PAD_L = 54;
const PAD_R = 20;
const PAD_T = 18;
const PAD_B = 40;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

const demoFrames = (records: LinkedRecord[]): ScatterParams[] => {
  const first = records[0]?.id ?? null;
  const mid = records[Math.floor(records.length / 2)]?.id ?? first;
  const xs = records.map((r) => r.x);
  const ys = records.map((r) => r.y);
  const xMin = Math.min(...xs),
    xMax = Math.max(...xs);
  const yMin = Math.min(...ys),
    yMax = Math.max(...ys);
  const box: BrushBox = {
    x0: xMin + (xMax - xMin) * 0.05,
    y0: yMin + (yMax - yMin) * 0.15,
    x1: xMin + (xMax - xMin) * 0.45,
    y1: yMin + (yMax - yMin) * 0.85,
  };
  return [
    { scale: "linear", brush: null, activeId: null },
    { scale: "linear", brush: box, activeId: first },
    { scale: "log", brush: box, activeId: mid },
    { scale: "log", brush: null, activeId: null },
  ];
};

export class Scatter extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    records: { state: true },
    scale: { state: true },
    brush: { state: true },
    activeId: { state: true },
    xLabel: { state: true },
    yLabel: { state: true },
    draftRect: { state: true },
    highlightedIds: { attribute: false },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare playing: boolean;
  declare records: LinkedRecord[];
  declare scale: ScaleMode;
  declare brush: BrushBox | null;
  declare activeId: string | null;
  declare xLabel: string;
  declare yLabel: string;
  declare draftRect: { x0: number; y0: number; x1: number; y1: number } | null;
  declare highlightedIds: Set<string> | null;

  interval = 800;
  private playback?: PlaybackController;
  private seq = 0;
  private source?: ScatterInput;
  private drag?: {
    id: number;
    sx: number;
    sy: number;
    cx: number;
    cy: number;
    target: SVGSVGElement;
  };

  static styles = [eduThemeVars, css`
    :host {
      display: block;
      color: var(--_edu-text);
      font-family: var(--_edu-font);
    }
    .box {
      background: var(--_edu-stage);
      border-radius: var(--_edu-radius);
      padding: 10px;
      border: 1px solid var(--_edu-border);
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      touch-action: none;
      user-select: none;
      cursor: crosshair;
      outline-offset: 2px;
    }
    svg:focus-visible {
      outline: 2px solid var(--_edu-focus);
      border-radius: 8px;
    }
    .axis-label {
      fill: var(--_edu-stage-fg);
      font-size: 11px;
    }
    .tick {
      fill: var(--_edu-muted);
      font-size: 10px;
      font-family: ui-monospace, Consolas, monospace;
    }
    .pt {
      cursor: pointer;
      transition: r 120ms ease;
    }
  `];

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.records = DEFAULT_LINKED_RECORDS.slice();
    this.scale = "linear";
    this.brush = null;
    this.activeId = null;
    this.xLabel = "x";
    this.yLabel = "y";
    this.draftRect = null;
    this.highlightedIds = null;
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const script = this.querySelector(':scope > script[type="application/json"]');
      if (script?.textContent) {
        try {
          this.input = JSON.parse(script.textContent) as ScatterInput;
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

  snapshot(): ScatterState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: {
        scale: this.scale,
        brush: this.brush ? { ...this.brush } : null,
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

  set input(v: ScatterInput) {
    const err = validateInput(v, this.localName);
    if (err) {
      this.emit("error", "validate", err);
      return;
    }
    const ids = new Set<string>();
    for (const r of v.data.records) {
      if (!r.id.trim() || ids.has(r.id)) {
        this.emit("error", "validate", {
          code: "DUPLICATE_ID",
          path: "data.records",
          message: `记录 ID 无效或重复: ${r.id}`,
        });
        return;
      }
      ids.add(r.id);
    }
    const nextScale = v.state?.params.scale ?? "linear";
    try {
      createAxisScale(
        v.data.records.map((r) => r.x),
        nextScale,
      );
      createAxisScale(
        v.data.records.map((r) => r.y),
        nextScale,
      );
    } catch (e) {
      this.emit("error", "validate", {
        code: "SCALE",
        path: "state.params.scale",
        message: e instanceof Error ? e.message : "坐标尺度非法",
      });
      return;
    }

    const nextMode = v.state?.mode ?? v.config.mode ?? "interactive";
    const frames = demoFrames(v.data.records);
    const nextFrame = v.state?.frame ?? 0;
    if (nextMode === "demo" && nextFrame >= frames.length) {
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "演示帧超出范围",
      });
      return;
    }

    if (nextMode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.records = v.data.records.slice();
    this.xLabel = v.config.xLabel ?? "x";
    this.yLabel = v.config.yLabel ?? "y";
    this.mode = nextMode;
    this.frame = nextFrame;
    this.scale = nextScale;
    this.brush = v.state?.params.brush
      ? normalizeBrush(v.state.params.brush)
      : null;
    this.activeId =
      v.state?.params.activeId && ids.has(v.state.params.activeId)
        ? v.state.params.activeId
        : null;
    this.draftRect = null;
    if (this.playing) this.schedule(frames.length);
  }

  private commit(action: string, next: ScatterState) {
    if (this.controlled) {
      this.emit("intent", action, next);
      return;
    }
    this.mode = next.mode;
    this.frame = next.frame;
    this.scale = next.params.scale;
    this.brush = next.params.brush ? normalizeBrush(next.params.brush) : null;
    this.activeId = next.params.activeId;
    this.emit("change", action, this.snapshot());
  }

  setMode(mode: Mode) {
    if (mode !== "interactive" && mode !== "demo") return;
    this.pause();
    const next = this.snapshot();
    next.mode = mode;
    if (mode === "demo") {
      const f = demoFrames(this.records)[0];
      next.frame = 0;
      next.params = { ...f };
    }
    this.commit("mode", next);
  }

  seek(n: number) {
    if (!Number.isFinite(n)) return;
    const frames = demoFrames(this.records);
    const frame = clamp(Math.round(n), 0, frames.length - 1);
    const params =
      this.mode === "demo" ? { ...frames[frame] } : this.snapshot().params;
    this.commit("seek", { mode: this.mode, frame, params });
  }

  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    const total = demoFrames(this.records).length;
    this.playing = true;
    if (this.frame >= total - 1) this.advance(0);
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
        this.advance(this.frame + 1);
        return this.playing && !this.controlled;
      },
      interval: this.interval,
    });
    this.playback.play();
  }

  private advance(frame: number) {
    this.seek(frame);
    const total = demoFrames(this.records).length;
    if (this.playing && !this.controlled) this.schedule(total);
  }

  reset() {
    this.pause();
    const baseMode = this.source?.config.mode ?? "interactive";
    this.commit("reset", {
      mode: baseMode,
      frame: 0,
      params: { scale: "linear", brush: null, activeId: null },
    });
  }

  dispose() {
    this.finishDrag(true);
    this.pause();
  }

  private svgPoint(svgEl: SVGSVGElement, e: PointerEvent) {
    const ctm = svgEl.getScreenCTM();
    if (!ctm) {
      const rect = svgEl.getBoundingClientRect();
      const x = rect.width ? ((e.clientX - rect.left) / rect.width) * W : PAD_L;
      const y = rect.height ? ((e.clientY - rect.top) / rect.height) * H : PAD_T;
      return {
        x: clamp(x, PAD_L, PAD_L + PLOT_W),
        y: clamp(y, PAD_T, PAD_T + PLOT_H),
      };
    }
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return {
      x: clamp(p.x, PAD_L, PAD_L + PLOT_W),
      y: clamp(p.y, PAD_T, PAD_T + PLOT_H),
    };
  }

  private onPointerDown(e: PointerEvent) {
    if (this.mode !== "interactive" || this.drag || e.button !== 0) return;
    const svgEl = e.currentTarget as SVGSVGElement;
    svgEl.focus({ preventScroll: true });
    if (svgEl.setPointerCapture) svgEl.setPointerCapture(e.pointerId);
    const pt = this.svgPoint(svgEl, e);
    this.drag = {
      id: e.pointerId,
      sx: pt.x,
      sy: pt.y,
      cx: pt.x,
      cy: pt.y,
      target: svgEl,
    };
    this.draftRect = { x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y };
  }

  private onPointerMove(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const pt = this.svgPoint(d.target, e);
    d.cx = pt.x;
    d.cy = pt.y;
    this.draftRect = { x0: d.sx, y0: d.sy, x1: pt.x, y1: pt.y };
  }

  private finishDrag(cancel: boolean, e?: PointerEvent) {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.id)) return;
    if (e && !cancel) {
      const pt = this.svgPoint(d.target, e);
      d.cx = pt.x;
      d.cy = pt.y;
    }
    this.drag = undefined;
    this.draftRect = null;
    if (d.target.hasPointerCapture?.(d.id)) {
      d.target.releasePointerCapture(d.id);
    }
    if (cancel) return;

    const dx = Math.abs(d.cx - d.sx);
    const dy = Math.abs(d.cy - d.sy);
    if (dx <= 4 && dy <= 4) {
      const hit = this.hitTest(d.cx, d.cy);
      if (hit) {
        this.commit("select", {
          mode: this.mode,
          frame: this.frame,
          params: {
            scale: this.scale,
            brush: this.brush,
            activeId: this.activeId === hit.id ? null : hit.id,
          },
        });
      } else if (this.brush) {
        this.commit("brush", {
          mode: this.mode,
          frame: this.frame,
          params: {
            scale: this.scale,
            brush: null,
            activeId: this.activeId,
          },
        });
      }
      return;
    }

    const { xScale, yScale } = this.scales();
    const ux0 = (Math.min(d.sx, d.cx) - PAD_L) / PLOT_W;
    const ux1 = (Math.max(d.sx, d.cx) - PAD_L) / PLOT_W;
    const uy0 = 1 - (Math.max(d.sy, d.cy) - PAD_T) / PLOT_H;
    const uy1 = 1 - (Math.min(d.sy, d.cy) - PAD_T) / PLOT_H;
    const box = normalizeBrush({
      x0: xScale.fromUnit(ux0),
      x1: xScale.fromUnit(ux1),
      y0: yScale.fromUnit(uy0),
      y1: yScale.fromUnit(uy1),
    });
    const keepActive =
      this.activeId &&
      this.records.some((r) => r.id === this.activeId && inBrush(r, box))
        ? this.activeId
        : null;
    this.commit("brush", {
      mode: this.mode,
      frame: this.frame,
      params: { scale: this.scale, brush: box, activeId: keepActive },
    });
  }

  private scales() {
    return {
      xScale: createAxisScale(
        this.records.map((r) => r.x),
        this.scale,
      ),
      yScale: createAxisScale(
        this.records.map((r) => r.y),
        this.scale,
      ),
    };
  }

  private hitTest(sx: number, sy: number): LinkedRecord | null {
    const { xScale, yScale } = this.scales();
    let best: LinkedRecord | null = null;
    let bestDist = 144; // 12 px radius squared
    for (const r of this.records) {
      const px = PAD_L + xScale.toUnit(r.x) * PLOT_W;
      const py = PAD_T + (1 - yScale.toUnit(r.y)) * PLOT_H;
      const dist = (px - sx) ** 2 + (py - sy) ** 2;
      if (dist <= bestDist) {
        bestDist = dist;
        best = r;
      }
    }
    return best;
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      if (this.drag) {
        e.preventDefault();
        this.finishDrag(true);
        return;
      }
      if (this.mode === "interactive" && this.brush) {
        e.preventDefault();
        this.commit("brush", {
          mode: this.mode,
          frame: this.frame,
          params: { scale: this.scale, brush: null, activeId: this.activeId },
        });
      }
      return;
    }
    if (
      this.mode !== "interactive" ||
      this.drag ||
      !this.records.length ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;

    const idx = this.activeId
      ? this.records.findIndex((r) => r.id === this.activeId)
      : -1;
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = idx < 0 ? 0 : Math.min(this.records.length - 1, idx + 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = idx < 0 ? this.records.length - 1 : Math.max(0, idx - 1);
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = this.records.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const target = this.records[nextIdx];
    if (target && target.id !== this.activeId) {
      this.commit("select", {
        mode: this.mode,
        frame: this.frame,
        params: {
          scale: this.scale,
          brush: this.brush,
          activeId: target.id,
        },
      });
    }
  }

  render() {
    const { xScale, yScale } = this.scales();
    const activeRect = this.draftRect
      ? {
          x: Math.min(this.draftRect.x0, this.draftRect.x1),
          y: Math.min(this.draftRect.y0, this.draftRect.y1),
          w: Math.abs(this.draftRect.x1 - this.draftRect.x0),
          h: Math.abs(this.draftRect.y1 - this.draftRect.y0),
        }
      : this.brush
        ? (() => {
            const x0 = PAD_L + xScale.toUnit(this.brush.x0) * PLOT_W;
            const x1 = PAD_L + xScale.toUnit(this.brush.x1) * PLOT_W;
            const y0 = PAD_T + (1 - yScale.toUnit(this.brush.y1)) * PLOT_H;
            const y1 = PAD_T + (1 - yScale.toUnit(this.brush.y0)) * PLOT_H;
            return {
              x: clamp(Math.min(x0, x1), PAD_L, PAD_L + PLOT_W),
              y: clamp(Math.min(y0, y1), PAD_T, PAD_T + PLOT_H),
              w: Math.abs(x1 - x0),
              h: Math.abs(y1 - y0),
            };
          })()
        : null;

    const gridSteps = [0, 0.25, 0.5, 0.75, 1];
    const fmt = (n: number) =>
      Math.abs(n) >= 100 || Number.isInteger(n) ? `${Math.round(n)}` : n.toFixed(1);

    return html`<div class="box" part="stage">
      <svg
        viewBox="0 0 ${W} ${H}"
        tabindex="0"
        role="application"
        aria-label="可刷选散点图"
        @pointerdown=${this.onPointerDown}
        @pointermove=${this.onPointerMove}
        @pointerup=${(e: PointerEvent) => this.finishDrag(false, e)}
        @pointercancel=${(e: PointerEvent) => this.finishDrag(true, e)}
        @lostpointercapture=${(e: PointerEvent) => this.finishDrag(true, e)}
        @blur=${() => this.finishDrag(true)}
        @keydown=${this.onKeyDown}
      >
        ${gridSteps.map((u) => {
          const gx = PAD_L + u * PLOT_W;
          const gy = PAD_T + (1 - u) * PLOT_H;
          return svg`
            <line x1=${gx} y1=${PAD_T} x2=${gx} y2=${PAD_T + PLOT_H} stroke="var(--_edu-stage-grid)" />
            <line x1=${PAD_L} y1=${gy} x2=${PAD_L + PLOT_W} y2=${gy} stroke="var(--_edu-stage-grid)" />
            <text class="tick" x=${gx} y=${PAD_T + PLOT_H + 14} text-anchor="middle">
              ${fmt(xScale.fromUnit(u))}
            </text>
            <text class="tick" x=${PAD_L - 6} y=${gy + 3} text-anchor="end">
              ${fmt(yScale.fromUnit(u))}
            </text>
          `;
        })}
        <rect
          x=${PAD_L}
          y=${PAD_T}
          width=${PLOT_W}
          height=${PLOT_H}
          fill="none"
          stroke="var(--_edu-border)"
        />
        <text class="axis-label" x=${PAD_L + PLOT_W / 2} y=${H - 6} text-anchor="middle">
          ${this.xLabel}（${this.scale === "log" ? "对数" : "线性"}）
        </text>
        <text
          class="axis-label"
          x="14"
          y=${PAD_T + PLOT_H / 2}
          text-anchor="middle"
          transform="rotate(-90 14 ${PAD_T + PLOT_H / 2})"
        >
          ${this.yLabel}
        </text>
        ${activeRect
          ? svg`<rect
              data-brush-rect
              x=${activeRect.x}
              y=${activeRect.y}
              width=${activeRect.w}
              height=${activeRect.h}
              fill="var(--_edu-done-soft)"
              stroke="var(--_edu-done)"
              stroke-width="1.5"
              stroke-dasharray=${this.draftRect ? "4 3" : "none"}
            />`
          : ""}
        ${this.records.map((r) => {
          const cx = PAD_L + xScale.toUnit(r.x) * PLOT_W;
          const cy = PAD_T + (1 - yScale.toUnit(r.y)) * PLOT_H;
          const isActive = r.id === this.activeId;
          const inSet =
            (!this.highlightedIds || this.highlightedIds.has(r.id)) &&
            (!this.brush || inBrush(r, this.brush));
          return svg`<circle
            class="pt"
            data-record-id=${r.id}
            cx=${cx}
            cy=${cy}
            r=${isActive ? 7 : inSet ? 4.8 : 3.5}
            fill=${isActive ? "var(--_edu-compare)" : inSet ? "var(--_edu-accent-bright)" : "var(--_edu-muted)"}
            fill-opacity=${inSet || isActive ? 0.95 : 0.35}
            stroke=${isActive ? "var(--_edu-stage-fg)" : "var(--_edu-stage)"}
            stroke-width=${isActive ? 2 : 1}
          />`;
        })}
      </svg>
    </div>`;
  }
}

export function registerScatter() {
  register("edu-scatter", Scatter);
}
