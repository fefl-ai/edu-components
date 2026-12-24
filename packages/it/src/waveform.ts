import { html, svg } from "lit";
import { Panel, register, type Input } from "./base";

export type Series = {
  pts: { t: number; value: number }[];
  duration: number;
  wave: string;
  y: (value: number) => number;
  steps?: string;
  curve?: string;
};
export abstract class WavePanel<D = Record<string, number>> extends Panel<D> {
  private drag?: {
    id: number;
    start: number;
    last: number;
    target: SVGSVGElement;
  };
  private pick(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    const matrix = d.target.getScreenCTM();
    if (!matrix) return;
    const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    ).x;
    const i = Math.max(
      0,
      Math.min(this.count - 1, Math.round(((x - 30) * this.count) / 720)),
    );
    if (i !== d.last) {
      d.last = i;
      this.seek(i);
    }
  }
  private begin(e: PointerEvent) {
    if (this.drag || e.button !== 0) return;
    const target = e.currentTarget as SVGSVGElement;
    target.focus({ preventScroll: true });
    target.setPointerCapture(e.pointerId);
    this.pause();
    this.drag = {
      id: e.pointerId,
      start: this.frame,
      last: this.frame,
      target,
    };
    this.pick(e);
  }
  private finish(cancel: boolean, e?: PointerEvent) {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.id)) return;
    this.drag = undefined;
    if (d.target.hasPointerCapture(d.id)) d.target.releasePointerCapture(d.id);
    if (cancel && d.last !== d.start) this.seek(d.start);
  }
  private keydown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      this.finish(true);
      return;
    }
    if (this.drag || e.ctrlKey || e.metaKey || e.altKey) return;
    const keys: Record<string, number> = {
      ArrowLeft: this.frame - 1,
      ArrowDown: this.frame - 1,
      ArrowRight: this.frame + 1,
      ArrowUp: this.frame + 1,
      Home: 0,
      End: this.count - 1,
    };
    if (!Object.hasOwn(keys, e.key)) return;
    e.preventDefault();
    this.pause();
    const n = keys[e.key];
    if (n !== this.frame && n >= 0 && n < this.count) this.seek(n);
  }
  dispose() {
    this.finish(false);
    super.dispose();
  }
  protected chart(series: Series) {
    const { pts, duration, wave, steps, curve, y } = series;
    const p = pts[this.frame];
    const x = 30 + (720 * this.frame) / pts.length;
    return html` <svg
      viewBox="0 0 780 300"
      tabindex="0"
      role="slider"
      aria-label="波形测量游标"
      aria-valuemin="1"
      aria-valuemax=${pts.length}
      aria-valuenow=${this.frame + 1}
      aria-valuetext=${`样点 ${this.frame + 1}，${p.t.toPrecision(5)} 秒，值 ${p.value.toPrecision(5)}`}
      style="touch-action:none;user-select:none;cursor:crosshair;outline-offset:-3px"
      @pointerdown=${this.begin}
      @pointermove=${this.pick}
      @pointerup=${(e: PointerEvent) => {
        this.pick(e);
        this.finish(false, e);
      }}
      @pointercancel=${(e: PointerEvent) => this.finish(true, e)}
      @lostpointercapture=${(e: PointerEvent) => this.finish(true, e)}
      @blur=${() => this.finish(true)}
      @keydown=${this.keydown}
    >
      <defs>
        <pattern
          id="grid"
          width="30"
          height="26"
          patternUnits="userSpaceOnUse"
          y="12"
        >
          <path d="M30 0H0V26" fill="none" stroke="var(--_edu-stage-grid)" />
        </pattern>
      </defs>
      <rect x="30" y="12" width="720" height="260" fill="url(#grid)" />
      ${this.frame > 0 ? svg`<rect data-sample-window x=${x-720/pts.length} y="12" width=${720/pts.length} height="260" fill="var(--_edu-range)" fill-opacity="0.18" stroke="var(--_edu-range)" stroke-opacity="0.5" />` : ""}
      <path d="M30 142H750" stroke="var(--_edu-muted)" stroke-opacity="0.4" />
      <polyline
        points=${wave}
        fill="none"
        stroke="currentColor"
        stroke-width="2.6"
      />
      ${steps ? svg`<path d=${steps} stroke="var(--_edu-compare)" stroke-width="2" fill="none"/>` : ""}
      ${curve ? svg`<polyline points=${curve} fill="none" stroke="var(--_edu-range)" stroke-width="2.4" stroke-dasharray="6 4"/>` : ""}
      ${pts.map((d, i) => svg`<circle class=${i === this.frame ? "sample-current" : ""} cx=${30 + (720 * i) / pts.length} cy=${y(d.value)} r=${i === this.frame ? 7 : 3} fill="currentColor"/>`)}
      <path d=${"M" + x + " 12V272"} stroke="white" stroke-dasharray="5 4" />
      <circle
        cx=${x}
        cy=${y(p.value)}
        r="10"
        fill="none"
        stroke="white"
        stroke-width="2"
      />
      <g fill="white" font-size="15">
        <text x="30" y="291">0 s</text>
        <text x="750" y="291" text-anchor="end">
          ${Number(duration.toPrecision(5))} s
        </text>
      </g>
    </svg>`;
  }
}
type WaveData = { samples: number[]; rate: number };
function makeSeries(samples: number[], rate: number): Series {
  const peak = Math.max(1e-12, ...samples.map(Math.abs));
  const y = (v: number) => 142 - 120 * (v / peak);
  const pts = samples.map((value, i) => ({ value, t: i / rate }));
  const wave = pts
    .map((p, i) => 30 + (720 * i) / pts.length + "," + y(p.value))
    .join(" ");
  return { pts, wave, y, duration: pts.length / rate };
}
export class Waveform extends WavePanel<WaveData> {
  title = "波形观察器";
  interval = 220;
  fields: Panel["fields"] = [];
  private waveSamples = Array.from({ length: 32 }, (_, i) =>
    Math.sin((i * Math.PI) / 8),
  );
  private waveRate = 32;
  private series = makeSeries(this.waveSamples, this.waveRate);
  get count() {
    return this.series.pts.length;
  }
  snapshot() {
    // 基类受控回写对 params 做数值校验，波形数组走 viewSnapshot 供 3D 消费。
    return super.snapshot();
  }
  viewSnapshot() {
    return Object.assign(super.snapshot(), {
      params: { samples: this.waveSamples.slice(), rate: this.waveRate },
    });
  }
  set input(v: Input<WaveData>) {
    if (!this.valid(v)) return;
    const { samples, rate } = v?.data ?? {};
    if (
      !Array.isArray(samples) ||
      samples.length < 2 ||
      samples.length > 1024 ||
      !Array.from(samples).every(Number.isFinite) ||
      !Number.isFinite(rate) ||
      rate <= 0 ||
      !Number.isFinite(samples.length / rate)
    ) {
      this.emit("error", "validate", {
        code: "SERIES",
        path: "data",
        message: "需要 2–1024 个有限数值和有效正采样率",
      });
      return;
    }
    if (this.acceptInput({ ...v, data: {} }, samples.length)) {
      this.waveSamples = samples.slice();
      this.waveRate = rate;
      this.series = makeSeries(this.waveSamples, this.waveRate);
      this.requestUpdate();
    }
  }
  view() {
    const p = this.series.pts[this.frame];
    return html`<div class="stage">${this.chart(this.series)}</div>
      <div class="row">
        <output>样点 ${this.frame + 1}</output>时间
        ${Number(p.t.toPrecision(6))} s　幅值 ${Number(p.value.toPrecision(6))}
      </div>
      <small>按时间就近选点 · 拖动或方向键测量 · Esc 取消拖动</small>`;
  }
}
export function registerWaveform() {
  register("edu-waveform", Waveform);
}
