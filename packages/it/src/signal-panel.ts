import { html } from "lit";
import { Panel, register } from "./base";
import { WavePanel } from "./waveform";
import { waveform, periodic, folded, sample } from "./signal-kernel";
import { renderLegend } from "./tokens";

type Fields = Panel["fields"];

function metric(k: string, v: string | number) {
  return html`<div class="metric">
    <small>${k}</small><output>${v}</output>
  </div>`;
}

export class Signal extends WavePanel {
  title = "信号数字化";
  interval = 220;
  fields: Fields = [
    ["hz", "信号频率 · Hz", 1, 12, 1, 3],
    ["rate", "采样率 · Hz", 4, 64, 1, 24],
    ["shape", "波形 · 0 正弦 / 1 三角 / 2 方波", 0, 2, 1, 0],
    ["bits", "量化位数 · bit", 1, 8, 1, 3],
  ];
  get parameterFields() {
    return this.fields.filter(([k]) => k !== "shape");
  }
  get count() {
    return this.data.rate;
  }
  private chooseShape(shape: number) {
    if (this.mode !== "interactive") return;
    this.apply("parameter", {
      params: { ...this.data, shape },
      frame: 0,
      mode: this.mode,
    });
  }
  private buildPlot({ rate, bits, hz, shape }: Record<string, number>) {
    const pts = sample(rate, bits, hz, shape);
    const fit = periodic(pts.map((d) => d.quantized));
    const xs = Array.from({ length: 1201 }, (_, i) => i / 1200);
    const reconstructed = xs.map(fit);
    const limit = Math.max(1.2, ...reconstructed.map(Math.abs));
    const y = (v: number) => 142 - (124 * v) / limit;
    const wave = xs
      .map((t, i) => 30 + 720 * t + "," + y(waveform((hz * i) / 1200, shape)))
      .join(" ");
    const curve = reconstructed
      .map((v, i) => 30 + 0.6 * i + "," + y(v))
      .join(" ");
    const steps = pts
      .map((d) => "H" + (30 + 720 * d.t) + "V" + y(d.quantized))
      .join("");
    const rms = Math.sqrt(
      pts.reduce((sum, p) => sum + (p.value - p.quantized) ** 2, 0) / rate,
    );
    return {
      wave,
      steps: "M30 " + y(pts[0].quantized) + steps + "H750",
      curve,
      pts,
      y,
      rms,
      duration: 1,
    };
  }
  private plot?: ReturnType<Signal["buildPlot"]>;
  private key = "";
  view() {
    const { rate, bits, hz, shape } = this.data;
    const key = [rate, bits, hz, shape].join("/");
    if (!this.plot || key !== this.key) {
      this.plot = this.buildPlot(this.data);
      this.key = key;
    }
    const { pts, rms } = this.plot;
    const p = pts[this.frame];
    return html`<div class="stage">
        <div style="padding:12px 20px 0">
          ${renderLegend([
            { label: `${["正弦波", "三角波", "方波"][shape]}与采样点`, color: "var(--_edu-accent)" },
            { label: "量化保持", color: "var(--_edu-compare)" },
            { label: "量化样点周期重建", color: "var(--_edu-range)" },
          ])}
        </div>
        ${this.chart(this.plot)}
      </div>
      <small>点击或拖动测量 · 方向键逐点移动 · Esc 取消拖动</small>
      <div class="row">
        ${metric("采样时刻 · s", p.t.toFixed(3))}${metric("原始值", p.value.toFixed(3))}${metric("量化值", p.quantized.toFixed(3))}${metric("码字 · " + 2 ** bits + " 级", p.binary)}${metric("绝对误差", Math.abs(p.value - p.quantized).toFixed(3))}
      </div>
      <div class="row">
        <small
          >基频折叠 ${folded(hz, rate)} Hz　·　量化均方根误差
          ${rms.toFixed(4)}</small
        >
      </div>
      <div class="row" role="group" aria-label="波形类型">
        ${["正弦波", "三角波", "方波"].map(
          (name, i) =>
            html`<button
              aria-pressed=${shape === i}
              ?disabled=${this.mode !== "interactive"}
              @click=${() => this.chooseShape(i)}
            >
              ${name}
            </button>`,
        )}
      </div>
      <small
        >${rate === hz * 2 ? "临界采样，正弦零相位样点可能全为零。" : rate < hz * 2 ? "欠采样，基频出现混叠。" : "基频低于采样率的一半。"}${shape ? "非正弦波的高次谐波仍可能混叠。" : ""}重建按
        1 秒周期插值，原信号不唯一。</small
      >`;
  }
}

export function registerSignal() {
  register("edu-signal", Signal);
}
