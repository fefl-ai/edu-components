import { lessons } from "./lessons.ts";
import { keyed } from "lit/directives/keyed.js";
import { LitElement, html, css } from "lit";
import type { Build, Experiment, Params, Control } from "./types.ts";
import type { Gesture, mount } from "./stage.ts";
type Mode = "interactive" | "demo";
type State = { mode: Mode; frame: number; params: Params; progress?: number };
type Input = {
  version: 1;
  id: string;
  kind: string;
  config?: { mode?: Mode };
  data?: Params;
  state?: State;
};
export class ChemPanel extends LitElement {
  static styles = css`
    :host {
      display: block;
      --_edu-focus: var(--edu-focus, rgb(13, 148, 136));
      color: var(--edu-text, rgb(25, 55, 69));
      font: 15px/1.55 system-ui;
      container-type: inline-size;
    }
    * {
      box-sizing: border-box;
    }
    section {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(268px, 31%);
      border-radius: var(--edu-radius, 14px);
      overflow: hidden;
      background: var(--edu-surface, rgb(243, 248, 248));
      color: var(--edu-text, rgb(24, 55, 67));
      border: 1px solid var(--edu-line, rgba(173, 196, 203, 0.33));
      align-items: stretch;
    }
    article {
      min-width: 0;
      background: var(--edu-stage, radial-gradient(ellipse at 50% 65%, rgb(67, 71, 76), rgb(23, 28, 35)));
      color: white;
      display: flex;
      flex-direction: column;
    }
    canvas {
      display: block;
      width: 100%;
      height: clamp(310px, 44cqw, 540px);
      touch-action: none;
      flex: auto;
      min-height: 0;
    }
    nav,
    header {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 12px;
      flex-wrap: wrap;
    }
    header {
      justify-content: space-between;
      font-size: 13px;
      color: var(--edu-muted, rgb(195, 211, 223));
    }
    [data-guide][data-target] {
      color: var(--edu-compare, rgb(255, 211, 138));
    }
    [data-guide] {
      flex: 1;
      min-width: 0;
    }
    button,
    select {
      font: inherit;
      padding: 6px 10px;
      border: 1px solid var(--edu-line, rgba(130, 155, 169, 0.4));
      background: var(--edu-surface-alt, rgb(255, 255, 255));
      color: var(--edu-text, rgb(23, 58, 71));
      border-radius: 8px;
      cursor: pointer;
      max-width: 100%;
    }
    button {
      background: var(--edu-control-bg, rgba(255, 255, 255, 0.04));
      color: white;
      font-size: 14px;
    }
    nav button:first-child {
      background: var(--edu-compare, rgb(255, 211, 138));
      color: var(--edu-on-accent, rgb(53, 32, 6));
    }
    button:hover {
      border-color: var(--edu-compare, rgb(255, 203, 124));
    }
    :focus-visible {
      outline: 3px solid var(--_edu-focus);
    }
    input {
      accent-color: var(--edu-accent, rgb(9, 135, 125));
      min-width: 0;
      margin: 4px 0;
      cursor: pointer;
    }
    nav input {
      flex: 1;
      width: 70px;
      accent-color: var(--edu-compare, rgb(255, 205, 131));
    }
    aside {
      padding: 16px 18px;
      overflow-y: auto;
      scrollbar-gutter: stable;
      border-left: 1px solid var(--edu-line, rgba(200, 217, 218, 0.4));
    }
    strong {
      display: block;
      font-size: 15.5px;
      line-height: 1.45;
      margin-bottom: 8px;
      color: var(--edu-text, rgb(24, 55, 67));
    }
    label {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      padding: 9px 0;
      border-top: 1px solid var(--edu-line, rgb(200, 217, 218));
      font-size: 14px;
    }
    label input {
      width: 100%;
    }
    b {
      color: var(--edu-accent-bright, var(--edu-accent, rgb(0, 120, 112)));
    }
    footer {
      padding: 14px 18px;
      background: var(--edu-surface-alt, rgb(226, 243, 239));
      color: var(--edu-text, rgb(38, 73, 77));
      border: 1px solid var(--edu-line, transparent);
      border-radius: var(--edu-radius, 12px);
      margin-top: 10px;
    }
    output {
      display: block;
      font-size: 16px;
      font-weight: 700;
      color: var(--edu-accent-bright, var(--edu-accent, rgb(7, 92, 84)));
    }

    .trials {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 10px 0 14px;
    }
    .trials button {
      color: var(--edu-text, rgb(18, 86, 78));
      background: var(--edu-surface-alt, rgb(255, 255, 255));
      border: 1px solid var(--edu-line, rgb(170, 205, 198));
      padding: 5px 10px;
      font-size: 13px;
    }
    .trials [aria-pressed="true"] {
      color: var(--edu-accent-ink, rgb(255, 255, 255));
      background: var(--edu-accent, rgb(9, 105, 94));
      border-color: var(--edu-accent, rgb(9, 105, 94));
    }
    .trials [data-restore] {
      border: 0;
      background: none;
      text-decoration: underline;
    }
    .readings {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1px;
      border-block: 1px solid var(--edu-border, rgba(255, 255, 255, 0.125));
      background: var(--edu-surface-alt, rgba(24, 34, 45, 0.6));
    }
    .readings div {
      padding: 7px 12px;
      font-size: 12px;
      color: var(--edu-muted, rgb(191, 207, 217));
      font-variant-numeric: tabular-nums;
    }
    .readings div + div {
      border-left: 1px solid var(--edu-border, rgba(255, 255, 255, 0.125));
    }
    .readings b {
      display: block;
      color: var(--edu-accent-text, rgb(162, 240, 217));
      font-size: 17px;
    }
    .readings small {
      display: block;
      color: var(--edu-compare, rgb(255, 211, 138));
      font-size: 12px;
    }
    .trials + small {
      display: block;
      margin-bottom: 10px;
      color: var(--edu-muted, rgb(67, 105, 101));
    }
    label[data-active] {
      box-shadow: inset 3px 0 var(--edu-accent, rgb(13, 148, 136));
      padding-left: 8px;
      background: var(--edu-surface-alt, rgb(222, 243, 235));
    }
    :host([data-classroom]) .readings div {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-wrap: wrap;
      padding: 3px 6px;
    }
    :host([data-classroom]) .readings b {
      font-size: 13px;
    }
    @container (max-width:500px) {
      .readings div {
        padding: 6px;
      }
      .readings b {
        font-size: 14px;
      }
    }
    :host([data-classroom]) canvas {
      height: 226px;
    }
    :host([data-classroom]) aside {
      max-height: 370px;
    }
    :host([data-classroom]) footer {
      font-size: 13px;
      padding: 6px 12px;
    }
    @container (max-width:720px) {
      section {
        grid-template-columns: 1fr;
      }
      aside {
        max-height: none;
      }
      canvas {
        height: 60cqw;
      }
      header {
        font-size: 12px;
      }
      nav {
        gap: 5px;
      }
      button {
        padding: 5px 8px;
      }
    }
  `;
  private stage?: ReturnType<typeof mount>;
  private seq = 0;
  private generation = 0;
  private animation = 0;
  private source?: Input;
  private problem = "";
  private fallback = "";
  private params: Params = {};
  private t = 0.65;
  mode: Mode = "interactive";
  playing = false;
  get frame() {
    return this.t >= 1 ? 2 : this.t >= 0.5 ? 1 : 0;
  }
  constructor(
    private experiment: Experiment,
    private load: () => Promise<{ build: Build }>,
  ) {
    super();
    this.params = this.defaults();
  }
  private defaults() {
    return Object.fromEntries(
      this.experiment.controls.map((c) => [c.key, c.value]),
    );
  }
  snapshot(): State {
    return {
      mode: this.mode,
      frame: this.frame,
      progress: this.t,
      params: { ...this.params },
    };
  }
  private emit(kind: string, action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent("edu:" + kind, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          kind: this.localName,
          id: this.source?.id ?? this.id,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }
  set input(v: Input) {
    this.pause();
    const params = { ...this.defaults(), ...v?.data, ...v?.state?.params };
    const mode = v?.state?.mode ?? v?.config?.mode ?? "interactive";
    const t =
      v?.state?.progress ??
      (v?.state ? v.state.frame / 2 : mode === "demo" ? 0 : 0.65);
    const invalid = Object.entries(params).find(([key, n]) => {
      const c = this.experiment.controls.find((c) => c.key === key);
      return (
        !c ||
        !Number.isFinite(n) ||
        n < c.min ||
        n > c.max ||
        Math.abs((n - c.min) / c.step - Math.round((n - c.min) / c.step)) > 1e-6
      );
    });
    if (
      v?.version !== 1 ||
      v.kind !== this.localName ||
      typeof v.id !== "string" ||
      !v.id.trim() ||
      [v.data, v.config, v.state, v.state?.params].some(
        (o) =>
          o !== undefined && (!o || typeof o !== "object" || Array.isArray(o)),
      ) ||
      (v.state !== undefined &&
        (![0, 1, 2].includes(v.state.frame) ||
          !v.state.params ||
          v.state.frame !== (t >= 1 ? 2 : t >= 0.5 ? 1 : 0))) ||
      !["demo", "interactive"].includes(mode) ||
      invalid ||
      !Number.isFinite(t) ||
      t < 0 ||
      t > 1
    ) {
      this.problem =
        "实验输入无效，请检查 " + (invalid?.[0] ?? "组件标识、模式或进度");
      this.emit("error", "validate", { hint: this.problem });
      this.requestUpdate();
      return;
    }
    this.problem = "";
    if (!v.state || v.id !== this.source?.id) this.clearComparison();
    this.source = { ...v, data: { ...v.data } };
    this.params = params;
    this.t = t;
    this.mode = mode;
    this.requestUpdate();
  }
  private commit(action: string, next: State) {
    if (this.source?.state) {
      this.emit("intent", action, next);
      return;
    }
    this.t = next.progress ?? next.frame / 2;
    this.mode = next.mode;
    this.params = next.params;
    this.requestUpdate();
    this.emit("change", action, this.snapshot());
  }
  private at(t: number) {
    this.commit("seek", {
      ...this.snapshot(),
      progress: t,
      frame: t === 1 ? 2 : t >= 0.5 ? 1 : 0,
    });
  }
  seek(frame: number) {
    if (Number.isFinite(frame))
      this.at(Math.max(0, Math.min(2, Math.round(frame))) / 2);
  }
  setMode(mode: Mode) {
    this.pause();
    this.commit("mode", {
      ...this.snapshot(),
      mode,
      ...(mode === "demo" ? { frame: 0, progress: 0 } : {}),
    });
  }
  pause() {
    cancelAnimationFrame(this.animation);
    this.playing = false;
    this.requestUpdate();
  }
  play() {
    if (this.playing) return;
    if (this.source?.state) {
      this.emit("intent", "play", this.snapshot());
      return;
    }
    if (this.t === 1) this.seek(0);
    this.playing = true;
    let last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, this.t + Math.min(100, now - last) / 9000);
      last = now;
      this.at(next);
      if (next === 1) this.pause();
      if (this.playing) this.animation = requestAnimationFrame(tick);
    };
    this.animation = requestAnimationFrame(tick);
  }
  private change(c: Control, n: number) {
    this.pause();
    const value = Math.min(
      c.max,
      Math.max(
        c.min,
        Number((c.min + Math.round((n - c.min) / c.step) * c.step).toFixed(6)),
      ),
    );
    this.activeTrial = "";
    this.commit(c.key, {
      ...this.snapshot(),
      mode: "interactive",
      params: { ...this.params, [c.key]: value },
    });
  }

  private reference?: Params;
  private activeTrial = "";
  private compare(label: string, changes: Params) {
    this.pause();
    this.reference ??= { ...this.params };
    this.activeTrial = label;
    this.commit("compare", {
      ...this.snapshot(),
      mode: "interactive",
      params: { ...this.reference, ...changes },
    });
  }
  private clearComparison() {
    this.activeTrial = "";
    this.reference = undefined;
  }
  private restore() {
    if (!this.reference) return;
    this.pause();
    const params = this.reference;
    this.clearComparison();
    this.commit("restore", { ...this.snapshot(), params });
  }
  private baseline?: State;
  // Only the mesh travels continuously. The balance accepts two stable placements.
  private carry?: number;
  private guide(key: string) {
    const hints: Record<string, string> = {
      onPan: "↓ 移离托盘 · ↑ 放回托盘",
      tube:
        this.params.orientation === 0
          ? "↑ 伸入瓶口 · ↓ 退出瓶口"
          : "↓ 深入瓶底 · ↑ 提起导管",
      rodPaperGap: "↑ 抬起玻璃棒 · ↓ 靠上滤纸",
      spoutRodGap: "↑ 移开杯口 · ↓ 靠上玻璃棒",
      liquidLevel: "↑ 升高液面 · ↓ 降低液面",
      paperOffset: "↑ 提起滤纸 · ↓ 放低滤纸",
    };
    return hints[key];
  }
  private get instruction() {
    return (
      this.fallback ||
      (
        {
          "edu-chem-mass-conservation":
            "上下拖动烧瓶移出或放回托盘 · 点按瓶塞切换密封",
          "edu-chem-gas-preparation": "上下拖动导管调节深度 · 点按瓶塞检查漏气",
          "edu-chem-filtration": "上下拖动玻璃棒靠合滤纸 · 拖动杯口调整引流",
        } as Record<string, string>
      )[this.localName] ||
      "点按或横拖器材 · 拖动背景旋转 · 滚轮缩放"
    );
  }
  private adjust = (target: string, delta: number, phase: Gesture) => {
    const click = phase === "tap";
    const [key, slot] = target.split(":");
    if (slot !== undefined && key === "metal" && click) {
      const metal = this.experiment.controls.find((c) => c.key === key)!;
      const selected = this.params.metal;
      this.change(
        metal,
        [selected === 1 ? 1 : 0, 2, 3, selected === 5 ? 5 : 4][Number(slot)],
      );
      return;
    }
    const c = this.experiment.controls.find((c) => c.key === key);
    if (!c) return;
    if (phase === "start") {
      this.pause();
      this.baseline = this.snapshot();
      return;
    }
    if (!this.baseline) return;
    if (phase === "release" || phase === "cancel") {
      this.carry = undefined;
      this.requestUpdate();
      if (phase === "release") return;
    }
    if (phase === "cancel") {
      if (this.params[key] !== this.baseline.params[key])
        this.commit("cancel", this.baseline);
      return;
    }
    const n = this.params[key];
    const direction =
      key === "onPan" || (key === "tube" && this.params.orientation === 1)
        ? 1
        : this.guide(key)
          ? -1
          : 1;
    let value = click
      ? n >= c.max
        ? c.min
        : n + c.step
      : this.baseline.params[key] + direction * delta * (c.max - c.min);
    if (
      !click &&
      Math.abs(delta) > 0.04 &&
      (key === "rodPaperGap" || key === "spoutRodGap") &&
      value <= 3
    )
      value = 0;
    if (!click && key === "tube" && direction * delta > 0 && value >= 0.85)
      value = 0.9;
    if (!click && key === "onPan") {
      if (!this.source?.state) {
        this.carry = Math.max(0, Math.min(1, value));
        this.requestUpdate();
      }
      value = value >= 0.5 ? 1 : 0;
    }
    if (n !== value) this.change(c, value);
  };
  connectedCallback() {
    super.connectedCallback();
    const id = ++this.generation;
    this.fallback = "";
    this.requestUpdate();
    void Promise.all([this.updateComplete, import("./stage.ts"), this.load()])
      .then(([, stage, scene]) => {
        if (id !== this.generation) return;
        this.stage = stage.mount(
          this.renderRoot.querySelector("canvas")!,
          scene.build,
          this.adjust,
          (key) => {
            const control = this.experiment.controls.find(
              (c) => c.key === key.split(":")[0],
            );
            for (const item of this.renderRoot.querySelectorAll<HTMLElement>(
              "label[data-key]",
            ))
              item.toggleAttribute(
                "data-active",
                item.dataset.key === control?.key,
              );
            const hint =
              this.renderRoot.querySelector<HTMLElement>("[data-guide]")!;
            const n = control && this.params[control.key];
            const text =
              control && n !== undefined
                ? control.label +
                  " · " +
                  (control.options?.[n] ?? n + (control.unit ?? ""))
                : "";
            const guide = control && this.guide(control.key);
            const message = text
              ? text + "　" + (guide || "点按切换 · 水平拖动")
              : this.instruction;
            if (hint.textContent !== message) hint.textContent = message;
            hint.toggleAttribute("data-target", !!text);
            return text;
          },
        );
        this.requestUpdate();
      })
      .catch((e) => {
        if (id === this.generation) {
          this.fallback = "三维场景加载失败，可继续调参观察下方数据。";
          this.emit("error", "render", String(e));
          this.requestUpdate();
        }
      });
  }
  disconnectedCallback() {
    ++this.generation;
    this.pause();
    this.stage?.dispose();
    if (this.stage)
      this.renderRoot.querySelector("canvas")?.removeAttribute("data-ready");
    this.stage = undefined;
    this.carry = undefined;
    super.disconnectedCallback();
  }
  protected updated() {
    this.stage?.paint(
      this.carry === undefined
        ? this.params
        : { ...this.params, onPan: this.carry },
      this.t,
      this.experiment.evaluate(this.params, this.t).values,
    );
  }
  render() {
    const result = this.experiment.evaluate(this.params, this.t);
    const lesson = lessons[this.localName];
    const before = this.reference
      ? lesson.readings(this.experiment.evaluate(this.reference, this.t).values)
      : undefined;
    return html` ${this.problem ? html`<div role="alert" data-edu-error>${this.problem}</div>` : null}
      <section>
        <article>
          <header>
            <span data-guide .textContent=${this.instruction}></span
            ><button @click=${() => this.stage?.home()}>复位视角</button>
          </header>
          ${keyed(this.generation, html`<canvas aria-label=${this.experiment.title}></canvas>`)}
          <div class="readings" data-readings>
            ${Object.entries(lesson.readings(result.values)).map(([name, value]) => html`<div>${name}<b>${value}</b>${before ? html`<small>原设置 ${before[name]}</small>` : null}</div>`)}
          </div>
          <nav>
            <button @click=${() => (this.playing ? this.pause() : this.play())}>
              ${this.playing ? "暂停" : this.t === 1 ? "重播" : "播放"}
            </button>
            <span>${Math.round(this.t * 100)}%</span
            ><input
              aria-label="实验进度"
              type="range"
              min="0"
              max="1000"
              .value=${String(Math.round(this.t * 1000))}
              @input=${(e: Event) => {
                this.pause();
                this.at(Number((e.target as HTMLInputElement).value) / 1000);
              }}
            />
            <button
              @click=${() => this.setMode(this.mode === "demo" ? "interactive" : "demo")}
            >
              ${this.mode === "demo" ? "返回交互" : "演示模式"}
            </button>
            <button
              @click=${() => {
                this.pause();
                this.clearComparison();
                this.commit("reset", {
                  params: { ...this.defaults(), ...this.source?.data },
                  mode: "interactive",
                  frame: 0,
                  progress: 0,
                });
                this.stage?.home();
              }}
            >
              重置
            </button>
          </nav>
        </article>
        <aside>
          <strong>${this.experiment.question}</strong>
          <div class="trials" role="group" aria-label="对照实验">
            ${lesson.trials.map(([label, changes]) => html`<button data-trial aria-pressed=${this.activeTrial === label} @click=${() => this.compare(label, changes)}>${label}</button>`)}
            ${this.reference ? html`<button data-restore @click=${this.restore}>恢复原设置</button>` : null}
          </div>
          <small
            >${this.reference ? "原设置与当前条件按同一进度计算。" : "选择上方条件，比较同一进度的实验结果。"}</small
          >
          ${this.params.metal !== undefined ? html`<p>从左到右为${this.params.metal === 1 ? "铝" : "镁"}、锌、铁、${this.params.metal === 5 ? "银" : "铜"}，点选金属条查看读数。</p>` : null}
          ${this.experiment.controls.map(
            (c) =>
              html`<label data-key=${c.key}
                >${c.label}
                ${
                  c.options
                    ? html`<select
                        .value=${String(this.params[c.key])}
                        @change=${(e: Event) => this.change(c, Number((e.target as HTMLSelectElement).value))}
                      >
                        ${c.options.map((s, i) => html`<option value=${i} .selected=${i === this.params[c.key]}>${s}</option>`)}
                      </select>`
                    : html`<b>${this.params[c.key]} ${c.unit}</b
                        ><input
                          type="range"
                          min=${c.min}
                          max=${c.max}
                          step=${c.step}
                          .value=${String(this.params[c.key])}
                          @input=${(e: Event) => this.change(c, Number((e.target as HTMLInputElement).value))}
                        />`
                }
              </label>`,
          )}
        </aside>
      </section>
      <footer>
        <output>${result.observation}</output>${result.explanation}
      </footer>`;
  }
}
