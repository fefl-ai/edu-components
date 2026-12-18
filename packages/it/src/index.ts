import { registerParameter, registerPlayback } from "./controls";
export * from "./controls";
import { WavePanel, registerWaveform } from "./waveform";
export { Waveform, registerWaveform } from "./waveform";
import { Expression } from "./expression-panel";
export { Expression } from "./expression-panel";
import { html } from "lit";
import { Panel, register } from "./base";
import {
  waveform,
  periodic,
  folded,
  sample,
  branch,
  scenarios,
  loop,
  type Frame,
} from "./kernels";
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
  get count() {
    return this.data.rate;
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
        <div class="row" style="padding:12px 20px 0;font-size:14px">
          <span>● ${["正弦波", "三角波", "方波"][shape]}与采样点</span
          ><span style="color:var(--edu-mark,#ffb85e)">▰ 量化保持</span
          ><span style="color:var(--edu-fit,#d3afff)">┄ 量化样点周期重建</span>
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
      <small
        >${rate === hz * 2 ? "临界采样，正弦零相位样点可能全为零。" : rate < hz * 2 ? "欠采样，基频出现混叠。" : "基频低于采样率的一半。"}${shape ? "非正弦波的高次谐波仍可能混叠。" : ""}重建按
        1 秒周期插值，原信号不唯一。</small
      >`;
  }
}
abstract class Trace extends Panel {
  abstract trace(): Frame[];
  abstract code(): string[];
  get count() {
    return this.trace().length;
  }
  view() {
    const f = this.trace()[this.frame];
    return html`<article>
      <pre>
${this.code().map((line, i) => html`<div class=${i === f.line ? "active" : ""}>${i === f.line ? "▶" : " "} ${i + 1} ${line}</div>`)}</pre>
      <aside>
        <small>第 ${f.line + 1} 行</small><strong>${f.label}</strong>
        <div class="row">
          ${Object.entries(f.values).map(([k, v]) => metric(k, v))}
        </div>
        <small>标准输出</small
        ><output style="white-space:pre-wrap;max-height:145px;overflow:auto"
          >${f.out.join("\n") || "—"}</output
        >
        ${
          this instanceof Loops
            ? html`<div
                  style="display:grid;grid-template-columns:repeat(${this.data.cols},1fr);gap:3px"
                >
                  ${Array.from(
                    { length: this.data.rows * this.data.cols },
                    (_, k) => {
                      const i = Math.floor(k / this.data.cols),
                        j = k % this.data.cols;
                      return html`<span
                        style="text-align:center;border:1px solid var(--line);outline:${i === f.values.i && j === f.values.j ? "2px solid var(--ink)" : "none"}"
                        >${f.out.includes(i + " " + j) ? "✓" : "·"}</span
                      >`;
                    },
                  )}
                </div>
                <small>行 i · 列 j · ✓ 已输出</small>`
            : ""
        }
      </aside>
    </article>`;
  }
}
export class Branch extends Panel {
  title = "条件分支";
  fields: Fields = [
    ["x", "输入 x", 0, 100, 1, 60],
    ["threshold", "阈值", 0, 100, 1, 60],
    ["scenario", "案例", 0, 2, 1, 0],
  ];
  get parameterFields() {
    return this.fields.slice(0, this.data.scenario ? 1 : 2);
  }
  trace() {
    const { x, threshold, scenario } = this.data;
    return branch(x, threshold, scenario);
  }
  get count() {
    return this.trace().length;
  }
  private choose(scenario: number) {
    if (this.mode !== "interactive") return;
    const params = this.data;
    if (!params.scenario && scenario) params.x = 0;
    if (params.scenario && !scenario) params.x = params.threshold;
    this.apply("parameter", {
      params: { ...params, scenario },
      frame: 0,
      mode: this.mode,
    });
  }
  view() {
    const { x, threshold, scenario } = this.data;
    const { conditions, outputs } = scenarios[scenario];
    const f = this.trace()[this.frame];
    const row = (line: number, content: unknown) =>
      html`<div class=${f.line===line?"active":""} style="white-space:pre-wrap;overflow-wrap:anywhere">${[f.line===line?"▶":" "," ",line+1,"  ",content]}</div>`;
    const condition = (text: string, line: number) => {
      if(f.skipped.length&&line===1){
        const start=Math.min(...f.skipped)
        return html`${text.slice(0,start)}<s style="color:var(--edu-mark,#ffbe71)">${text.slice(start)}</s>`
      }
      if (f.at === undefined || line !== f.line) return text;
      const at = f.at;
      const token = text.slice(at).match(/^[a-z0-9]+|^[!<>=]=|^./i)?.[0] ?? "";
      return html`${text.slice(0, at)}<mark
          style="background:var(--edu-mark,#ffbe71)"
          >${token}</mark
        >${text.slice(at + token.length)}`;
    };
    return html`<div class="row" style="margin:16px 0">
        ${scenarios.map((item, i) => html`<button ?disabled=${this.mode !== "interactive"} aria-pressed=${i === scenario} @click=${() => this.choose(i)}>${item.name}</button>`)}
      </div>
      <article>
        <pre>
${row(0, scenario ? "x = " + x : "x, threshold = " + x + ", " + threshold)}${outputs.map((out, i) => html`${row(1 + 2 * i, conditions[i] ? html`${i ? "elif" : "if"} ${condition(conditions[i], 1 + 2 * i)}:` : "else:")}${row(2 + 2 * i, '    print("' + out + '")')}`)}</pre>
        <aside>
          <small>第 ${this.frame + 1} 步 · 代码第 ${f.line + 1} 行</small>
          <strong aria-live="polite">${f.label}</strong>
          ${outputs.map((out, i) => html`<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line);justify-content:space-between"><span>${i === conditions.length ? "else" : i ? "elif" : "if"} · ${out}</span><span style="color:var(--ink);font-weight:600">${f.paths[i]}</span></div>`)}
          ${f.skipped.length ? html`<p role="status">左侧为 ${scenario === 1 ? "False，and 结果已为假" : "True，or 结果已为真"}。跳过 10 / x &gt; 2，未执行除法。</p>` : ""}
          <small style="margin-top:12px">标准输出</small
          ><output>${f.out[0] ?? "—"}</output>
        </aside>
      </article>
      <p>
        ${scenario ? "将 x 设为 0、4、5，比较右侧是否执行，以及最终进入哪条分支。" : "将 x 调到阈值两侧，再试试恰好相等时的路径。"}
      </p>`;
  }
}
export class Loops extends Trace {
  title = "嵌套循环";
  fields: Fields = [
    ["rows", "外层次数", 1, 6, 1, 3],
    ["cols", "内层次数", 1, 6, 1, 4],
    ["stop", "触发值 j", 0, 6, 1, 2],
    ["skip", "0 退出 / 1 跳过", 0, 1, 1, 0],
  ];
  trace() {
    const { rows, cols, stop, skip } = this.data;
    return loop(rows, cols, stop, skip);
  }
  code() {
    const { rows, cols, stop, skip } = this.data;
    return [
      "for i in range(" + rows + "):",
      "    for j in range(" + cols + "):",
      "        if j == " + stop + ":",
      "            " + (skip ? "continue" : "break"),
      "        print(i, j)",
    ];
  }
}
export function register2D() {
  registerWaveform();
  registerParameter();
  registerPlayback();
  register("edu-signal", Signal);
  register("edu-expression", Expression);
  register("edu-branch", Branch);
  register("edu-loop", Loops);
}
