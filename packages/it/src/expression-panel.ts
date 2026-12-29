function formatValue(v: unknown) {
  return typeof v === "boolean" ? (v ? "True" : "False") : JSON.stringify(v);
}
import { html, svg } from "lit";

import { Panel, register, type Input } from "./base";
import { evaluateExpression, type ExprNode } from "./expression";
import { renderLegend } from "./tokens";
const defaults = ["a + b * 4", "(a + b) * 4"];
type Snapshot = ReturnType<Panel["snapshot"]> & { formula?: string };
type FormulaInput = Input & { config: { formula?: string }; state?: Snapshot };

function layout(root: ExprNode) {
  type Point = { node: ExprNode; x: number; y: number };
  const points: Point[] = [],
    edges: { from: Point; to: Point }[] = [];
  let leaves = 0;
  function place(node: ExprNode, depth: number): Point {
    const children = node.children.map((child) => place(child, depth + 1));
    const x = children.length
      ? (children[0].x + children.at(-1)!.x) / 2
      : 64 + leaves++ * 122;
    const p = { node, x, y: 40 + depth * 90 };
    points.push(p);
    for (const child of children) edges.push({ from: p, to: child });
    return p;
  }
  place(root, 0);
  return {
    points,
    edges,
    width: leaves * 122 + 6,
    height: Math.max(...points.map((p) => p.y)) + 46,
  };
}

export class Expression extends Panel {
  title = "表达式求值";
  fields: Panel["fields"] = [
    ["a", "变量 a", -10, 10, 1, 2],
    ["b", "变量 b", -10, 10, 1, 3],
    ["c", "变量 c", -10, 10, 1, 6],
  ];
  private formula = defaults[0];
  private initial = defaults[0];
  private issue = "";
  private get result() {
    return evaluateExpression(this.formula, this.data);
  }
  get count() {
    const r = this.result;
    return r.steps.length + Number(!!r.error);
  }
  snapshot() {
    return { ...super.snapshot(), formula: this.formula };
  }
  set input(v: FormulaInput) {
    if (!this.valid(v)) return;
    const { group, ...data } = v?.data ?? {};
    const state = v?.state;
    const initial = v?.config?.formula ?? defaults[group ?? 0];
    const text = state?.formula ?? initial;
    if (
      typeof initial !== "string" ||
      typeof text !== "string" ||
      !evaluateExpression(initial).root ||
      !evaluateExpression(text).root
    ) {
      this.emit("error", "validate", {
        code: "SYNTAX",
        path: "config.formula",
        message: "表达式格式或长度不合法",
      });
      return;
    }
    const old = this.formula;
    this.formula = text;
    if (!this.acceptInput({ ...v, data })) {
      this.formula = old;
      return;
    }
    this.initial = initial;
    this.issue = "";
    this.requestUpdate();
  }
  protected apply(action: string, next: Snapshot) {
    const formula =
      action === "reset" ? this.initial : (next.formula ?? this.formula);
    if (!this.controlled) {
      this.formula = formula;
      if (action === "reset" || action === "formula") {
        this.issue = "";
        const editor =
          this.renderRoot?.querySelector<HTMLInputElement>("input[type=text]");
        if (editor) editor.value = formula;
      }
    }
    const state = { ...next, formula };
    super.apply(action, state);
  }
  private submit(text: string) {
    const result = evaluateExpression(text, this.data);
    if (!result.root) {
      this.issue = `第 ${result.error!.at + 1} 列 · ${result.error!.message}`;
      this.requestUpdate();
      return;
    }
    this.issue = "";
    this.pause();
    this.apply("formula", { ...this.snapshot(), frame: 0, formula: text });
    this.requestUpdate();
  }
  protected updated() {
    const box = this.renderRoot.querySelector(".stage");
    const node = box?.querySelector('[aria-current="step"]');
    if (!box || !node) return;
    const area = box.getBoundingClientRect(),
      rect = node.getBoundingClientRect();
    if (rect.left < area.left || rect.right > area.right)
      box.scrollLeft += rect.left - area.left + (rect.width - area.width) / 2;
    if (rect.top < area.top || rect.bottom > area.bottom)
      box.scrollTop += rect.top - area.top + (rect.height - area.height) / 2;
  }
  private tree() {
    const r = this.result;
    const { points, edges, width, height } = layout(r.root!);
    const current = r.steps[this.frame]?.node.at ?? r.error?.at;
    const values =
      r.steps[Math.min(this.frame, r.steps.length - 1)]?.values ?? {};
    return html`<div
      class="stage"
      style="overflow:auto;max-height:390px;padding:10px"
    >
      <svg
        style="min-width:${width}px;max-width:${Math.max(360, width)}px;margin:auto"
        viewBox="0 0 ${width} ${height}"
        aria-label="表达式树"
      >
        ${edges.map(({ from, to }) => svg`<path d="M${from.x} ${from.y} L${to.x} ${to.y}" stroke="var(--_edu-muted)" stroke-opacity="0.45" stroke-width="2"/>`)}
        ${points.map(({ node, x, y }) => {
          const active = current === node.at;
          const index = r.steps.findIndex((s) => s.node.at === node.at);
          const target =
            index >= 0 ? index : node.at === r.error?.at ? r.steps.length : -1;
          const label = r.steps[this.frame]?.skipped.includes(node.at)
            ? "已跳过"
            : Object.hasOwn(values, node.at)
              ? formatValue(values[node.at])
              : "待求值";
          const short = (s: string) =>
            s.length > 10 ? s.slice(0, 9) + "…" : s;
          const go = () => {
            if (target >= 0) {
              this.pause();
              this.seek(target);
            }
          };
          return svg`<g transform="translate(${x},${y})" role="button" aria-current=${active ? "step" : "false"} tabindex=${target < 0 ? -1 : 0} aria-disabled=${target < 0} aria-label=${`第 ${node.at + 1} 列 ${node.token}，${label}`} style="cursor:${target < 0 ? "default" : "pointer"}" @click=${go} @keydown=${(
            e: KeyboardEvent,
          ) => {
            if (["Enter", " "].includes(e.key)) {
              e.preventDefault();
              go();
            }
          }}>
 <title>${node.token} · ${label}</title>
 <rect x="-53" y="-29" width="106" height="58" rx="12" fill=${active ? "var(--_edu-compare)" : "var(--_edu-surface-alt)"} stroke=${active ? "var(--_edu-stage-fg)" : label === "待求值" ? "var(--_edu-border)" : "currentColor"} stroke-width="2"/>
 <g text-anchor="middle" font-family="Consolas,monospace" fill=${active ? "var(--_edu-on-accent)" : "var(--_edu-text)"}>
 <text y="-5" font-size="15" font-weight="bold">${active ? "▸ " : ""}${short(node.token)}</text>
 <text y="16" font-size="13">${active && index < 0 ? "错误" : short(label)}</text>
 </g></g>`;
        })}
      </svg>
    </div>`;
  }
  view() {
    const r = this.result;
    const step = r.steps[this.frame];
    const at = step?.node.at ?? r.error!.at;
    const token =
      step?.node.token ??
      this.formula.slice(at).match(/^\w+/)?.[0] ??
      this.formula[at];
    const locked = this.mode !== "interactive";
    const before = this.formula.slice(0, at);
    const after = this.formula.slice(at + token.length);
    const highlighted = html`${before}<mark
        style="background:var(--_edu-compare);color:var(--_edu-on-accent)"
        >${token}</mark
      >${after}`;
    return html`<form
        class="row"
        style="margin-bottom:12px"
        @submit=${(e: Event) => {
          e.preventDefault();
          this.submit(
            (
              this.renderRoot.querySelector(
                "input[type=text]",
              ) as HTMLInputElement
            ).value,
          );
        }}
      >
        <input
          aria-label="输入表达式"
          type="text"
          maxlength="120"
          style="flex:1;min-width:155px;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;padding:0 12px;cursor:text;font:17px Consolas,monospace"
          .value=${this.formula}
          ?disabled=${locked}
        />
        <button class="primary" ?disabled=${locked}>解析</button>
        <button
          type="button"
          ?disabled=${locked}
          @click=${() => this.submit(this.formula === defaults[1] ? defaults[0] : defaults[1])}
        >
          ${this.formula === defaults[1] ? "去掉括号" : "括号示例"}
        </button>
      </form>
      <small
        >支持 a、b、c、数字、引号字符串、括号与 + − × ÷（输入 + - *
        /），以及比较、and、or、not。</small
      >
      ${this.issue ? html`<p role="alert">${this.issue}，保留上一次有效算式。</p>` : ""}
      ${renderLegend([
        { label: "当前求值节点", color: "var(--_edu-compare)" },
        { label: "已求值子式", color: "var(--_edu-accent)" },
        { label: "待求值节点", color: "var(--_edu-border)" },
      ])}
      <article style="margin-top:14px">
        ${this.tree()}
        <aside>
          <small>第 ${this.frame + 1} 步 · 第 ${at + 1} 列</small>
          <p style="font:20px/1.6 Consolas,monospace">${highlighted}</p>
          <strong aria-live="polite">${step?.label ?? r.error!.message}</strong>
          <p>
            ${!step ? "求值已停止" : this.frame === this.count - 1 ? "最终结果" : "当前节点的值"}
          </p>
          <output
            >${step ? formatValue(step.values[at]) : r.error!.code}</output
          >
        </aside>
      </article>`;
  }
}

export function registerExpression() {
  register("edu-expression", Expression);
}
