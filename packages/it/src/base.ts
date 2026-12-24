import { eduThemeVars } from "@cleverfengliang/core/theme";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { validateInput, type BeltMaterial } from "./contracts";
import { parameters, playback } from "./control-views";
import { LitElement, css, html } from "lit";
export type Mode = "interactive" | "demo" | "roam";
type State = { frame: number; params: Record<string, number>; mode: Mode };
export type Input<D = Record<string, number>> = {
  version: 1;
  id: string;
  kind: string;
  config: { mode?: Mode };
  data: D;
  materials?: { belt?: BeltMaterial };
  state?: State;
};
function numericInput(input: Input<unknown>): input is Input {
  const data = input?.data;
  return (
    !!data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    Object.values(data).every(Number.isFinite)
  );
}
export abstract class Panel<D = Record<string, number>> extends withErrorCard(LitElement) {
  static properties = {
    mode: { reflect: true },
    frame: { state: true },
    playing: { state: true },
    params: { state: true },
  };
  declare mode: Mode;
  declare frame: number;
  declare playing: boolean;
  declare params: Record<string, number>;
  abstract title: string;
  abstract fields: [string, string, number, number, number, number][];
  get parameterFields() {
    return this.fields;
  }
  abstract get count(): number;
  abstract view(): unknown;
  roam = false;
  interval = 750;
  private playback?: PlaybackController;
  private seq = 0;
  private source?: Input;
  protected get controlled() {
    return !!this.source?.state;
  }
  constructor() {
    super();
    this.mode = "interactive";
    this.frame = 0;
    this.playing = false;
    this.params = {};
  }
  get modes(): Mode[] {
    return this.roam
      ? ["interactive", "demo", "roam"]
      : ["interactive", "demo"];
  }
  get data() {
    return Object.fromEntries(
      this.fields.map(([key, , , , , d]) => [key, this.params[key] ?? d]),
    ) as Record<string, number>;
  }
  snapshot(): State {
    return { frame: this.frame, params: this.data, mode: this.mode };
  }
  protected emit(name: string, action: string, payload: unknown) {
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
  protected get materials() {
    return this.source?.materials;
  }
  protected valid(v: unknown) {
    const error = validateInput(v, this.localName);
    if (error) this.emit("error", "validate", error);
    return !error;
  }
  set input(v: Input<D>) {
    if (!this.valid(v)) return;
    if (!numericInput(v)) {
      this.emit(
        "error",
        "validate",
        rangeError(
          "data",
          "参数必须是有限数值",
          { expected: { type: "number" }, received: v?.data },
          "INPUT",
        ),
      );
      return;
    }
    this.acceptInput(v);
  }
  protected acceptInput(v: Input, count?: number) {
    const p = v?.state?.params ?? v?.data;
    const mode = v?.state?.mode ?? v?.config?.mode ?? "interactive";
    const frame = v?.state?.frame ?? 0;
    const problem = this.inputProblem(v, p, mode, frame);
    if (problem) {
      this.emit("error", "validate", problem);
      return false;
    }
    const old = this.params;
    this.params = { ...p };
    const total = count ?? this.count;
    if (frame >= total) {
      this.params = old;
      this.emit(
        "error",
        "validate",
        rangeError("state.frame", `超出范围，应在 0–${total - 1}`, {
          expected: { min: 0, max: total - 1 },
          received: frame,
        }),
      );
      return false;
    }
    if (mode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = mode;
    this.frame = frame;
    if (this.playing) this.schedule(count ?? this.count);
    return true;
  }
  /** 定位第一个具体问题，返回结构化错误；用于让调用方据此自行修正。 */
  private inputProblem(v: Input, p: unknown, mode: unknown, frame: unknown) {
    if (!v || v.version !== 1)
      return rangeError("version", "必须为 1", { expected: 1, received: v?.version }, "INPUT");
    if (!v.id) return rangeError("id", "不能为空", { received: v.id, hint: "提供非空 id" }, "INPUT");
    if (v.kind !== this.localName)
      return rangeError("kind", `应为 ${this.localName}`, { expected: this.localName, received: v.kind }, "KIND");
    if (!this.modes.includes(mode as Mode))
      return rangeError("config.mode", `只能取 ${this.modes.join(" / ")}`, { expected: { oneOf: this.modes }, received: mode }, "INPUT");
    if (!Number.isInteger(frame) || (frame as number) < 0)
      return rangeError("state.frame", "必须是非负整数", { expected: { min: 0, type: "int" }, received: frame }, "INPUT");
    if (!p || typeof p !== "object")
      return rangeError("data", "必须是对象", { expected: { type: "object" }, received: p }, "INPUT");
    const base = v.state ? "state.params" : "data";
    for (const [k, x] of Object.entries(p)) {
      const f = this.fields.find(([key]) => key === k);
      if (!f)
        return rangeError(`${base}.${k}`, "是未声明字段", {
          expected: { oneOf: this.fields.map(([key]) => key) },
          received: x,
          hint: `删除 ${base}.${k}；可用字段：${this.fields.map(([key]) => key).join(", ")}`,
        }, "INPUT");
      const [, , min, max, step] = f;
      const onStep = Math.abs((Number(x) - min) / step - Math.round((Number(x) - min) / step)) < 1e-6;
      if (!Number.isFinite(x) || (x as number) < min || (x as number) > max || !onStep)
        return rangeError(`${base}.${k}`, `应在 ${min}–${max} 且步长为 ${step}`, {
          expected: { min, max, step },
          received: x,
          hint: `把 ${base}.${k} 设为 ${min}–${max} 之间、步长 ${step} 的数值`,
        }, "INPUT");
    }
    return null;
  }
  protected changeParameter(key: string, value: number) {
    this.apply("parameter", {
      mode: this.mode,
      frame: 0,
      params: { ...this.data, [key]: value },
    });
  }
  protected apply(action: string, next: State) {
    if (this.source?.state) {
      this.emit("intent", action, next);
      return;
    }
    this.params = next.params;
    this.frame = next.frame;
    this.mode = next.mode;
    this.emit("change", action, next);
  }
  setMode(mode: Mode) {
    if (this.modes.includes(mode)) {
      this.pause();
      this.apply("mode", { ...this.snapshot(), mode });
    }
  }
  seek(n: number) {
    if (Number.isFinite(n))
      this.apply("seek", {
        ...this.snapshot(),
        frame: Math.max(0, Math.min(Math.round(n), this.count - 1)),
      });
  }
  private getPlayback() {
    return (this.playback ??= new PlaybackController(this, {
      tick: () => this.tickDemo(),
      interval: this.interval,
    }));
  }
  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame === this.count - 1) {
      this.seek(0);
      if (this.source?.state) return;
    }
    this.schedule(this.count);
  }
  private schedule(count: number) {
    this.getPlayback().pause();
    if (this.frame >= count - 1) {
      this.pause();
      return;
    }
    this.getPlayback().play();
  }
  private tickDemo(): boolean {
    if (!this.playing || !this.isConnected) return false;
    const next = this.frame + 1;
    if (next >= this.count) {
      this.playing = false;
      return false;
    }
    this.seek(next);
    if (!this.playing || this.source?.state) return false;
    if (this.frame >= this.count - 1) {
      this.playing = false;
      return false;
    }
    return true;
  }
  pause() {
    this.playback?.pause();
    this.playing = false;
  }
  reset() {
    this.pause();
    const defaults = Object.fromEntries(
      this.fields.map(([k, , , , , v]) => [k, this.source?.data[k] ?? v]),
    );
    this.apply(
      "reset",
      this.source?.state ?? {
        params: defaults,
        frame: 0,
        mode: this.source?.config.mode ?? this.mode,
      },
    );
  }
  dispose() {
    this.pause();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.dispose();
  }
  protected firstUpdated() {
    this.emit("ready", "init", this.snapshot());
  }
  static styles = css`
    ${eduThemeVars}
    :host {
      line-height: 1.5;
      --ink: var(--_edu-accent-bright);
      --line: var(--_edu-border);
      background: linear-gradient(180deg, var(--_edu-surface) 0%, var(--_edu-surface-alt) 100%);
      border: 1px solid var(--_edu-border);
      border-radius: var(--_edu-radius);
      box-shadow: var(--_edu-shadow);
      padding: clamp(14px, 3vw, 32px);
    }
    header,
    footer,
    .row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    header {
      justify-content: space-between;
      margin-bottom: 20px;
    }
    strong {
      font-size: 22px;
    }
    button {
      background: var(--_edu-control-bg);
      color: inherit;
      border: 1px solid var(--line);
      border-radius: 10px;
      min-height: 48px;
      min-width: 48px;
      padding: 0 14px;
      font: inherit;
      cursor: pointer;
    }
    button[aria-pressed="true"],
    .primary {
      background: var(--ink);
      color: var(--_edu-on-accent);
      border-color: var(--ink);
      font-weight: 700;
    }
    button:disabled {
      opacity: 0.48;
      cursor: default;
    }
    section {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr));
      gap: 24px;
      margin: 18px 0;
    }
    label {
      display: block;
    }
    b {
      color: var(--ink);
      float: right;
    }
    input {
      width: 100%;
      margin: 0;
      height: 48px;
      accent-color: var(--ink);
      cursor: pointer;
    }
    footer input {
      flex: 1;
      min-width: 90px;
    }
    .stage,
    pre {
      background: var(--_edu-stage);
      color: var(--edu-trace, var(--_edu-accent-text));
      border: 1px solid var(--_edu-border);
      border-radius: 14px;
      margin: 0;
      overflow: hidden;
    }
    .stage {
      position: relative;
    }
    canvas,
    svg {
      display: block;
      width: 100%;
    }
    canvas {
      height: 340px;
      touch-action: none;
    }
    pre {
      padding: 16px 0;
      font: clamp(14px, 2vw, 19px) / 1.85 var(--_edu-mono);
      overflow: auto;
    }
    pre div {
      padding: 0 16px;
      border-left: 4px solid transparent;
    }
    .active {
      background: var(--_edu-accent-soft);
      border-color: currentColor;
    }
    article {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
      gap: 16px;
    }
    aside {
      padding: 16px;
      background: color-mix(in srgb, var(--ink) 7%, transparent);
      border-radius: 14px;
      overflow-wrap: anywhere;
    }
    .metric {
      flex: 1;
      min-width: 110px;
      padding: 10px 0;
    }
    small {
      display: block;
      opacity: 0.8;
    }
    output {
      display: block;
      font: bold 19px / 1.7 var(--_edu-mono);
      color: var(--ink);
    }
    @media (max-width: 620px) {
      article {
        grid-template-columns: 100%;
      }
      button {
        padding: 0 9px;
      }
    }
    header .row {
      gap: 2px;
      padding: 4px;
      border-radius: 14px;
      background: var(--_edu-control-bg);
      border: 1px solid var(--_edu-border);
    }
    header .row button { min-height: 40px; border-color: transparent; }
    .sample-current {
      transform-box: fill-box;
      transform-origin: center;
      animation: sample-land 200ms var(--_edu-ease);
    }
    @keyframes sample-land {
      from { transform: translateY(-10px) scale(0.6); }
      to { transform: none; }
    }
    @media (min-width: 1040px) {
      :host([data-classroom]) { padding: 12px; }
      :host([data-classroom]) header { margin-bottom: 6px; }
      :host([data-classroom]) section { margin: 6px 0; gap: 10px; }
      :host([data-classroom]) section input { height: 34px; }
      :host([data-classroom]) pre { line-height: 1.5; }
      :host([data-classroom]) aside { padding: 10px; }
      :host([data-classroom]) aside p { margin: 4px 0; }
      :host([data-classroom]) .stage svg { max-height: 38vh; }
      :host([data-classroom]) .stage canvas { max-height: 30vh; }
      :host([data-classroom]) .stage + .row { margin: 6px 0; }
      :host([data-classroom]) .decision { margin: 4px 0; padding: 6px 10px; font-size: 12px; }
    }
  `;
  render() {
    return html`<header>
        <strong>${this.title}</strong>
        <div class="row">
          ${this.modes.map((m, i) => html`<button aria-pressed=${this.mode === m} @click=${() => this.setMode(m)}>${["交互", "演示", "漫游"][i]}</button>`)}
        </div>
      </header>
      ${this.view()}
      ${parameters(this, (key, value) => this.changeParameter(key, value))}
      ${playback(this)}`;
  }
}
export function register(name: string, ctor: CustomElementConstructor) {
  if (!customElements.get(name)) customElements.define(name, ctor);
}
