import { LitElement, css, html, svg } from "lit";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import { validateInput, type ComponentInput } from "./contracts.ts";
import { designTokensStyles } from "./tokens.ts";
import {
  RECURSION_DEFAULT_PARAMS,
  RecursionInputError,
  buildRecursionTrace,
  type RecursionModel,
  type RecursionParams,
} from "./recursion.ts";

export interface RecursionState {
  mode: "interactive" | "demo";
  frame: number;
  params: RecursionParams;
}
export type RecursionInput = ComponentInput<"edu-recursion">;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export class RecursionPanel extends withErrorCard(LitElement) {
  static styles = [designTokensStyles, css`
    * { box-sizing: border-box; }
    .panel { display: grid; gap: 10px; padding: 12px; }
    .panel-head, .bar, .stack-head, .event-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
    h2, h3, p { margin: 0; }
    h2 { font-size: 20px; letter-spacing: 0; }
    h3 { font-size: 14px; }
    .note, .muted { color: var(--_edu-muted); font-size: var(--_edu-fs-sm); }
    .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
    .controls .slider { min-width: 210px; flex: 1 1 240px; }
    .workspace { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(260px, .65fr); gap: 10px; align-items: start; }
    .stage, .side-section, .event-strip { border: 1px solid var(--_edu-border); border-radius: 10px; background: var(--_edu-stage); }
    .stage { min-width: 0; overflow: hidden; }
    .stage-head { display: flex; justify-content: space-between; gap: 8px; padding: 9px 12px; color: var(--_edu-stage-fg); font-size: 13px; }
    .tree { display: block; width: 100%; height: auto; min-height: 330px; }
    .tree-edge { stroke: var(--_edu-border); stroke-width: 2; }
    .tree-edge.active { stroke: var(--_edu-accent-bright); stroke-width: 3; }
    .node-box { fill: var(--_edu-control-bg); stroke: var(--_edu-border); stroke-width: 2; }
    .node-label { fill: var(--_edu-stage-fg); font: 700 12px var(--_edu-mono); text-anchor: middle; }
    .node-result { fill: var(--_edu-muted); font: 11px var(--_edu-mono); text-anchor: middle; }
    .node.active .node-box { fill: var(--_edu-accent-soft); stroke: var(--_edu-accent-bright); stroke-width: 3; }
    .node.waiting .node-box { stroke: var(--_edu-compare); }
    .node.done .node-box { fill: var(--_edu-done-soft); stroke: var(--_edu-done); }
    .node.pending { opacity: .32; }
    .side { display: grid; gap: 10px; }
    .side-section { padding: 10px 12px; background: var(--_edu-control-bg); }
    .code { display: grid; gap: 4px; margin-top: 8px; font: 12.5px/1.55 var(--_edu-mono); }
    .code-line { padding: 3px 7px; border-left: 3px solid transparent; color: var(--_edu-muted); white-space: pre-wrap; }
    .code-line.active { border-left-color: var(--_edu-accent-bright); background: var(--_edu-accent-soft); color: var(--_edu-accent-text); }
    .stack { display: grid; gap: 5px; margin-top: 8px; min-height: 118px; align-content: start; }
    .stack-item { display: flex; justify-content: space-between; gap: 8px; padding: 5px 8px; border: 1px solid var(--_edu-border); border-left: 3px solid var(--_edu-compare); border-radius: 6px; background: var(--_edu-surface); font: 12px var(--_edu-mono); }
    .stack-item.current { border-left-color: var(--_edu-accent-bright); background: var(--_edu-accent-soft); }
    .stack-empty { color: var(--_edu-muted); font-size: 12px; padding: 12px 0; }
    .event-strip { display: grid; gap: 5px; padding: 10px 12px; border-left: 4px solid var(--_edu-accent-bright); background: var(--_edu-accent-soft); }
    .event-head strong { font-size: 15px; }
    .event-detail { color: var(--_edu-muted); font-size: 13px; }
    .metrics { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .timeline { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; }
    .timeline input { width: 100%; }
    :host([data-classroom]) .panel { padding: 8px 12px; gap: 7px; }
    :host([data-classroom]) h2 { font-size: 23px; }
    :host([data-classroom]) .note, :host([data-classroom]) .event-detail, :host([data-classroom]) .muted { font-size: 16px; }
    :host([data-classroom]) .tree { height: 250px; min-height: 0; max-height: 250px; }
    :host([data-classroom]) .stage-head { padding: 5px 9px; }
    :host([data-classroom]) .side { gap: 6px; }
    :host([data-classroom]) .side-section { padding: 6px 9px; }
    :host([data-classroom]) .code { gap: 1px; margin-top: 4px; font-size: 11px; line-height: 1.35; }
    :host([data-classroom]) .code-line { padding: 2px 6px; }
    :host([data-classroom]) .stack { min-height: 0; max-height: 126px; margin-top: 4px; overflow: auto; }
    :host([data-classroom]) .stack-item { padding: 3px 6px; }
    :host([data-classroom]) .event-strip { padding: 6px 9px; gap: 3px; }
    :host([data-classroom]) .metric { padding: 5px 8px; }
    @container (max-width: 880px) { .workspace { grid-template-columns: 1fr; } }
    @container (max-width: 560px) { .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    algorithm: { state: true },
    n: { state: true },
  };
  declare mode: "interactive" | "demo";
  declare frame: number;
  declare algorithm: RecursionParams["algorithm"];
  declare n: number;

  private source: RecursionInput | null = null;
  private baseline: RecursionState = { mode: "interactive", frame: 0, params: { ...RECURSION_DEFAULT_PARAMS } };
  private model: RecursionModel = buildRecursionTrace(RECURSION_DEFAULT_PARAMS);
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private restartAfterHost = false;
  private playback = new PlaybackController(this, { tick: () => this.advance() });

  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.algorithm = RECURSION_DEFAULT_PARAMS.algorithm;
    this.n = RECURSION_DEFAULT_PARAMS.n;
  }

  private get controlled() { return !!this.source?.state; }
  get playing() { return this.playback.playing || this.waitingForHost || this.restartAfterHost; }
  private get lastFrame() { return this.model.frames.length - 1; }
  private get params(): RecursionParams { return { algorithm: this.algorithm, n: this.n }; }

  private emit(kind: "intent" | "change" | "error", action: string, payload: unknown) {
    this.dispatchEvent(new CustomEvent(`edu:${kind}`, {
      bubbles: true,
      composed: true,
      detail: { version: 1, id: this.source?.id ?? this.id ?? "edu-recursion", kind: this.localName, seq: ++this.seq, action, payload },
    }));
  }

  snapshot(): RecursionState { return { mode: this.mode, frame: this.frame, params: this.params }; }

  private applyState(next: RecursionState) {
    this.model = buildRecursionTrace(next.params);
    this.mode = next.mode;
    this.frame = clamp(next.frame, 0, this.model.frames.length - 1);
    this.algorithm = next.params.algorithm;
    this.n = next.params.n;
  }

  private setWaiting(frame: number | null) {
    this.pendingFrame = frame;
    this.waitingForHost = frame !== null;
    this.requestUpdate();
  }

  set input(value: RecursionInput) {
    const err = validateInput(value, this.localName);
    if (err) { this.pause(); this.emit("error", "validate", err); return; }
    const params = (value.state?.params ?? value.data) as RecursionParams;
    let model: RecursionModel;
    try { model = buildRecursionTrace(params); }
    catch (error) {
      this.pause();
      const eduError: EduError = error instanceof RecursionInputError ? error.eduError : rangeError("data", "递归参数无法计算", { received: params, hint: "按 manifest 修正 algorithm 与 n" });
      this.emit("error", "range", eduError);
      return;
    }
    const mode = value.state?.mode ?? value.config.mode ?? "interactive";
    const frame = value.state?.frame ?? 0;
    if (!Number.isInteger(frame) || frame < 0 || frame >= model.frames.length) {
      this.pause();
      this.emit("error", "validate", rangeError("state.frame", `须为 0–${model.frames.length - 1} 的整数`, { received: frame, hint: "修正演示步骤序号" }));
      return;
    }
    const continuing = this.waitingForHost && !!value.state && this.pendingFrame === frame;
    const restarting = this.restartAfterHost && !!value.state && frame === 0;
    if (!continuing && !restarting) this.pause();
    this.waitingForHost = false;
    this.pendingFrame = null;
    this.restartAfterHost = false;
    if (!this.source) this.baseline = { mode, frame, params: { ...params } };
    this.source = structuredClone(value);
    this.applyState({ mode, frame, params });
    if ((continuing || restarting) && frame < this.lastFrame) this.playback.play();
  }

  private commit(action: string, next: RecursionState) {
    try { buildRecursionTrace(next.params); }
    catch (error) {
      this.emit("error", "range", error instanceof RecursionInputError ? error.eduError : rangeError("data", "递归参数越界", { received: next.params }));
      return;
    }
    if (this.controlled) { this.emit("intent", action, next); return; }
    this.applyState(next);
    this.emit("change", action, this.snapshot());
  }

  private advance(): boolean {
    if (this.frame >= this.lastFrame) return false;
    const frame = this.frame + 1;
    if (this.controlled) {
      this.setWaiting(frame);
      this.emit("intent", "seek", { ...this.snapshot(), frame });
      return false;
    }
    this.commit("seek", { ...this.snapshot(), frame });
    return frame < this.lastFrame;
  }

  seek(frame: number) {
    if (!Number.isFinite(frame)) return;
    this.pause();
    this.commit("seek", { ...this.snapshot(), frame: clamp(Math.round(frame), 0, this.lastFrame) });
  }
  play() {
    if (!this.isConnected || this.playing) return;
    if (this.frame >= this.lastFrame) {
      if (this.controlled) {
        this.restartAfterHost = true;
        this.emit("intent", "seek", { ...this.snapshot(), frame: 0 });
        return;
      }
      this.seek(0);
    }
    this.playback.play();
  }
  pause() {
    this.playback.pause();
    this.restartAfterHost = false;
    if (this.waitingForHost) this.setWaiting(null);
  }
  reset() {
    this.pause();
    if (this.controlled) { this.emit("intent", "reset", this.baseline); return; }
    this.commit("reset", this.baseline);
  }
  restore(state: RecursionState) {
    this.pause();
    if (this.source) { this.input = { ...this.source, state } as RecursionInput; return; }
    this.commit("restore", state);
  }
  setMode(mode: "interactive" | "demo") {
    if (mode === this.mode) return;
    this.pause();
    this.commit("mode", { ...this.snapshot(), mode });
  }
  private updateAlgorithm(algorithm: RecursionParams["algorithm"]) {
    if (this.mode !== "interactive") return;
    this.pause();
    this.commit("algorithm", { mode: this.mode, frame: 0, params: { algorithm, n: this.n } });
  }
  private updateN(n: number) {
    if (this.mode !== "interactive") return;
    this.pause();
    this.commit("n", { mode: this.mode, frame: 0, params: { algorithm: this.algorithm, n } });
  }

  disconnectedCallback() {
    this.pause();
    super.disconnectedCallback();
  }
  dispose() { this.pause(); }

  private treeLayout(model: RecursionModel) {
    if (model.params.algorithm === "factorial") {
      const width = Math.max(620, 180 + (model.maxDepth - 1) * 96);
      const x = new Map(model.nodes.map((node) => [node.id, 90 + (node.depth / Math.max(1, model.maxDepth - 1)) * (width - 180)]));
      return { byId: new Map(model.nodes.map((node) => [node.id, node])), children: new Map<string, string[]>(), x, width };
    }
    const children = new Map<string, string[]>();
    const byId = new Map(model.nodes.map((node) => [node.id, node]));
    for (const node of model.nodes) {
      if (!node.parentId) continue;
      const list = children.get(node.parentId) ?? [];
      list.push(node.id);
      children.set(node.parentId, list);
    }
    let leaf = 0;
    const leafCount = model.nodes.filter((node) => !model.nodes.some((candidate) => candidate.parentId === node.id)).length;
    const width = Math.max(620, 116 + leafCount * 84);
    const offset = Math.max(58, (width - (116 + leafCount * 84)) / 2 + 58);
    const x = new Map<string, number>();
    const place = (id: string): number => {
      const descendants = children.get(id) ?? [];
      const value = descendants.length
        ? descendants.map(place).reduce((a, b) => a + b, 0) / descendants.length
        : offset + leaf++ * 84;
      x.set(id, value);
      return value;
    };
    place(model.nodes[0].id);
    return { byId, children, x, width };
  }

  private renderTree(model: RecursionModel) {
    const layout = this.treeLayout(model);
    const height = Math.max(360, 90 + model.maxDepth * 68);
    const current = model.frames[this.frame];
    const returned = new Set(model.frames.slice(0, this.frame + 1).filter((item) => item.phase === "return").map((item) => item.activeId));
    const activeStack = new Set(current.stackIds);
    const nodeState = (id: string) => id === current.activeId ? "active" : returned.has(id) ? "done" : activeStack.has(id) ? "waiting" : "pending";
    return html`<svg class="tree" data-recursion-tree viewBox="0 0 ${layout.width} ${height}" role="img" aria-label="递归调用树">
      ${model.nodes.filter((node) => node.parentId).map((node) => {
        const parent = layout.byId.get(node.parentId!)!;
        const x1 = layout.x.get(parent.id)!;
        const x2 = layout.x.get(node.id)!;
        const y1 = model.params.algorithm === "factorial" ? 160 : 45 + parent.depth * 68;
        const y2 = model.params.algorithm === "factorial" ? 160 : 45 + node.depth * 68;
        const active = activeStack.has(parent.id) && activeStack.has(node.id);
        const horizontal = model.params.algorithm === "factorial";
        return svg`<line class="tree-edge ${active ? "active" : ""}" x1=${horizontal ? x1 + 34 : x1} y1=${horizontal ? y1 : y1 + 18} x2=${horizontal ? x2 - 34 : x2} y2=${horizontal ? y2 : y2 - 18}/>`;
      })}
      ${model.nodes.map((node) => {
        const state = nodeState(node.id);
        const x = layout.x.get(node.id)!;
        const y = model.params.algorithm === "factorial" ? 160 : 45 + node.depth * 68;
        const name = model.params.algorithm === "factorial" ? "fact" : "fib";
        return svg`<g class="node ${state}" data-recursion-node=${node.id} data-state=${state} transform="translate(${x},${y})">
          <rect class="node-box" x="-34" y="-18" width="68" height="36" rx="8"/>
          <text class="node-label" y="4">${name}(${node.argument})</text>
          ${returned.has(node.id) ? svg`<text class="node-result" y="31">= ${node.result}</text>` : ""}
        </g>`;
      })}
    </svg>`;
  }

  render() {
    const model = this.model;
    const current = model.frames[this.frame];
    const name = model.params.algorithm === "factorial" ? "fact" : "fib";
    const code = model.params.algorithm === "factorial"
      ? ["fact(n):", "  if n == 0: return 1", "  # 子调用返回后继续", "  return n * fact(n - 1)"]
      : ["fib(n):", "  if n <= 1: return n", "  # 分别等待两个子调用", "  return fib(n-1) + fib(n-2)"];
    const callCount = model.frames.slice(0, this.frame + 1).filter((item) => item.phase === "call").length;
    return html`<div class="panel" data-recursion-panel>
      <div class="panel-head">
        <div><h2>递归调用追踪</h2><div class="note">先看压栈，再看基例如何逐层返回值。</div></div>
        <div class="group"><div class="seg" role="group" aria-label="运行模式">
          <button data-recursion-mode="interactive" aria-pressed=${this.mode === "interactive"} @click=${() => this.setMode("interactive")}>交互</button>
          <button data-recursion-mode="demo" aria-pressed=${this.mode === "demo"} @click=${() => this.setMode("demo")}>演示</button>
        </div><button data-recursion-reset @click=${this.reset}>重置</button></div>
      </div>
      <div class="bar">
        <div class="controls">
          <div class="seg" role="group" aria-label="递归算法">
            <button data-recursion-algorithm="factorial" aria-pressed=${this.algorithm === "factorial"} ?disabled=${this.mode !== "interactive"} @click=${() => this.updateAlgorithm("factorial")}>阶乘</button>
            <button data-recursion-algorithm="fibonacci" aria-pressed=${this.algorithm === "fibonacci"} ?disabled=${this.mode !== "interactive"} @click=${() => this.updateAlgorithm("fibonacci")}>斐波那契</button>
          </div>
          <label class="slider"><span>n = ${this.n}</span><input class="edu-range" data-recursion-n type="range" min="0" max="7" step="1" .value=${String(this.n)} ?disabled=${this.mode !== "interactive"} @input=${(event: Event) => this.updateN(Number((event.target as HTMLInputElement).value))}/></label>
        </div>
        <div class="group">
          <button data-recursion-step="prev" ?disabled=${this.frame <= 0} @click=${() => this.seek(this.frame - 1)}>上一步</button>
          <button class="primary" data-recursion-play @click=${() => this.playing ? this.pause() : this.play()}>${this.playing ? "暂停" : "播放"}</button>
          <button data-recursion-step="next" ?disabled=${this.frame >= this.lastFrame} @click=${() => this.seek(this.frame + 1)}>下一步</button>
          <span class="step-counter">${this.frame + 1} / ${model.frames.length}</span>
        </div>
      </div>
      <div class="workspace">
        <section class="stage"><div class="stage-head"><strong>递归树</strong><span>亮色：当前 · 绿框：已返回 · 灰框：等待</span></div>${this.renderTree(model)}</section>
        <div class="side">
          <section class="side-section"><h3>受限伪代码</h3><div class="code">${code.map((line, index) => html`<div class="code-line ${index + 1 === current.codeLine ? "active" : ""}" data-code-line=${index + 1}>${line}</div>`)}</div></section>
          <section class="side-section"><div class="stack-head"><h3>调用栈</h3><span class="muted">栈顶在上方</span></div><div class="stack" data-recursion-stack>
            ${current.stackIds.length ? [...current.stackIds].reverse().map((id, index) => {
              const node = model.nodes.find((item) => item.id === id)!;
              return html`<div class="stack-item ${index === 0 ? "current" : ""}"><span>${name}(${node.argument})</span><small>深度 ${node.depth}</small></div>`;
            }) : html`<div class="stack-empty">调用栈已清空，计算完成。</div>`}
          </div></section>
        </div>
      </div>
      <div class="timeline"><span>调用 / 返回</span><input class="edu-range" data-recursion-timeline type="range" min="0" max=${this.lastFrame} .value=${String(this.frame)} aria-label="递归步骤" @input=${(event: Event) => this.seek(Number((event.target as HTMLInputElement).value))}/><output>${current.phase === "call" ? "调用" : "返回"}</output></div>
      <section class="event-strip" data-recursion-event><div class="event-head"><strong>${current.title}</strong><span class="muted">${this.mode === "demo" ? "演示：预测下一步栈和返回值" : current.phase === "call" ? "压栈" : "出栈"}</span></div><div class="event-detail">${current.detail}</div></section>
      <div class="metrics"><div class="metric"><small>已发起调用</small><output>${callCount}</output></div><div class="metric"><small>总调用数</small><output>${model.callCount}</output></div><div class="metric"><small>最大栈深</small><output data-recursion-max-depth>${model.maxDepth}</output></div><div class="metric"><small>最终结果</small><output data-recursion-result>${this.frame === this.lastFrame ? model.result : "待返回"}</output></div></div>
    </div>`;
  }
}

export function registerRecursion() {
  const tag = "edu-recursion";
  if (!customElements.get(tag)) customElements.define(tag, RecursionPanel);
}
