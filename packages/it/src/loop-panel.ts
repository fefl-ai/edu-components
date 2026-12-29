import { html } from "lit";
import { Panel, register } from "./base";
import { loop, whileLoop, type LoopFrame, type Cell } from "./kernels";
import { renderLegend } from "./tokens";

const symbols: Record<Cell, string> = {
  pending: "·",
  printed: "✓",
  break: "停",
  continue: "跳",
  blocked: "—",
};
const titles: Record<Cell, string> = {
  pending: "未到达",
  printed: "已输出",
  break: "退出内层",
  continue: "跳过本次",
  blocked: "未执行",
};
export class Loops extends Panel {
  title = "循环调试器";
  fields: Panel["fields"] = [
    ["rows", "外层次数", 1, 6, 1, 3],
    ["cols", "内层次数", 1, 6, 1, 4],
    ["stop", "触发值 j", 0, 6, 1, 2],
    ["skip", "跳过", 0, 1, 1, 0],
    ["kind", "循环类型", 0, 1, 1, 0],
    ["limit", "终止阈值", 0, 20, 1, 5],
    ["increment", "步长", 0, 5, 1, 1],
    ["budget", "迭代上限", 1, 20, 1, 8],
  ];
  get parameterFields() {
    return this.data.kind ? this.fields.slice(5) : this.fields.slice(0, 3);
  }
  private key = "";
  private frames: LoopFrame[] = [];
  trace() {
    const { kind, rows, cols, stop, skip, limit, increment, budget } =
      this.data;
    const key = [kind, rows, cols, stop, skip, limit, increment, budget].join(
      "/",
    );
    if (key !== this.key) {
      this.frames = kind
        ? whileLoop(limit, increment, budget)
        : loop(rows, cols, stop, skip);
      this.key = key;
    }
    return this.frames;
  }
  get count() {
    return this.trace().length;
  }
  code() {
    const { kind, limit, increment, rows, cols, stop, skip } = this.data;
    return kind
      ? [
          "i = 0",
          `while i < ${limit}:`,
          "    print(i)",
          `    i += ${increment}`,
        ]
      : [
          `for i in range(${rows}):`,
          `    for j in range(${cols}):`,
          `        if j == ${stop}:`,
          "            " + (skip ? "continue" : "break"),
          "        print(i, j)",
        ];
  }
  private choose(n: number) {
    this.apply("parameter", {
      frame: 0,
      mode: this.mode,
      params: { ...this.data, kind: Number(n === 2), skip: Number(n === 1) },
    });
  }
  private matrix(f: LoopFrame) {
    const { kind, cols } = this.data;
    const width = kind ? Math.min(5, f.cells.length) : cols;
    return html`<div style="overflow:auto;padding:4px">
        <div
          style="display:grid;grid-template-columns:repeat(${width},minmax(48px,1fr));gap:5px"
        >
          ${f.cells.map((state, k) => {
            const coord = kind
              ? `第 ${k + 1} 轮`
              : `i=${Math.floor(k / cols)}, j=${k % cols}`;
            const target = this.frames.findIndex(
              (step) => step.cell === k && step.cells[k] !== "pending",
            );
            const active = k === f.cell;
            const label = coord + " · " + titles[state];
            return html`<button
              title=${label}
              aria-label=${label}
              aria-current=${active ? "step" : "false"}
              ?disabled=${target < 0}
              style="padding:0;box-shadow:${active ? "0 0 0 2px var(--ink)" : "none"};background:${state === "printed" ? "var(--ink)" : state === "break" || state === "continue" ? "var(--_edu-compare)" : "transparent"};color:${state === "printed" ? "var(--_edu-on-accent)" : state === "break" || state === "continue" ? "var(--_edu-on-accent)" : "inherit"}"
              @click=${() => {
                this.pause();
                this.seek(target);
              }}
            >
              ${kind ? k + 1 + " " : ""}${symbols[state]}
            </button>`;
          })}
        </div>
      </div>
      <small
        >${kind ? "数字为迭代轮次" : "行 i、列 j 从 0 开始"} 　✓ 已输出　·
        未到达</small
      >
      ${kind ? "" : html`<small>停 退出内层 · 跳 跳过本次 · — 未执行</small>`}`;
  }
  view() {
    const { kind, skip } = this.data;
    const f = this.trace()[this.frame];
    return html`<div class="row" style="margin:14px 0">
        ${["for · break", "for · continue", "while"].map((name, i) => html`<button ?disabled=${this.mode !== "interactive"} aria-pressed=${(kind ? 2 : skip) === i} @click=${() => this.choose(i)}>${name}</button>`)}
      </div>
      ${renderLegend([
        { label: "已输出 ✓", color: "var(--_edu-accent)" },
        { label: "跳过 / 终止", color: "var(--_edu-compare)" },
        { label: "未到达 ·", color: "var(--_edu-muted)" },
      ])}
      <article style="margin-top:10px">
        <div style="min-width:0">
          <pre>
${this.code().map((line, i) => html`<div class=${i === f.line ? "active" : ""}>${[i === f.line ? "▶ " : "  ", i + 1, "  ", line]}</div>`)}</pre>
          <div style="margin-top:16px">${this.matrix(f)}</div>
        </div>
        <aside>
          <small
            >步骤 ${this.frame + 1} · 代码第 ${f.line + 1} 行 ·
            ${f.status === "done" ? "正常结束" : f.status === "limited" ? "保护停止" : "执行中"}</small
          >
          <strong role="status">${f.label}</strong>
          <div class="row">
            ${(kind ? ["i"] : ["i", "j"]).map((name) => html`<div class="metric"><small>变量 ${name}</small><output>${f.values[name] ?? "未赋值"}</output></div>`)}
          </div>
          <small>标准输出 · ${f.out.length} 行</small>
          <output
            aria-label="标准输出"
            style="white-space:pre-wrap;line-height:24px;max-height:192px;overflow:auto"
            >${f.out.join("\n") || "—"}</output
          >
        </aside>
      </article>`;
  }
  protected updated() {
    const out = this.renderRoot.querySelector("output[aria-label]");
    if (out) out.scrollTop = out.scrollHeight;
  }
}

export function registerLoop() {
  register("edu-loop", Loops);
}
