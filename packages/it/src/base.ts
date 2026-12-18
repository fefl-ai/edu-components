import { interactionStyles } from "./tokens";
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
export abstract class Panel<D = Record<string, number>> extends LitElement {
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
  private timer?: number;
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
      this.emit("error", "validate", {
        code: "INPUT",
        path: "data",
        message: "参数必须是有限数值",
      });
      return;
    }
    this.acceptInput(v);
  }
  protected acceptInput(v: Input, count?: number) {
    const p = v?.state?.params ?? v?.data;
    const mode = v?.state?.mode ?? v?.config?.mode ?? "interactive";
    const frame = v?.state?.frame ?? 0;
    if (
      !v ||
      v.version !== 1 ||
      !v.id ||
      v.kind !== this.localName ||
      !p ||
      typeof p !== "object" ||
      !this.modes.includes(mode) ||
      !Number.isInteger(frame) ||
      frame < 0 ||
      Object.entries(p).some(
        ([k, x]) =>
          !this.fields.some(
            ([key, , min, max, step]) =>
              key === k &&
              Number.isFinite(x) &&
              x >= min &&
              x <= max &&
              Math.abs((x - min) / step - Math.round((x - min) / step)) < 1e-6,
          ),
      )
    ) {
      this.emit("error", "validate", {
        code: "INPUT",
        path: "input",
        message: "请检查标识、模式与参数范围",
      });
      return false;
    }
    const old = this.params;
    this.params = { ...p };
    if (frame >= (count ?? this.count)) {
      this.params = old;
      this.emit("error", "validate", {
        code: "RANGE",
        path: "state.frame",
        message: "帧超出范围",
      });
      return false;
    }
    if (mode !== this.mode || !v.state) this.pause();
    this.source = structuredClone(v);
    this.mode = mode;
    this.frame = frame;
    if (this.playing) this.schedule(count ?? this.count);
    return true;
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
  play() {
    if (this.mode !== "demo" || this.playing || !this.isConnected) return;
    this.playing = true;
    if (this.frame === this.count - 1) this.advance(0);
    else this.schedule(this.count);
  }
  private schedule(count: number) {
    window.clearTimeout(this.timer);
    if (this.frame >= count - 1) {
      this.pause();
      return;
    }
    this.timer = window.setTimeout(
      () => this.advance(this.frame + 1),
      this.interval,
    );
  }
  private advance(frame: number) {
    this.seek(frame);
    // Controlled playback resumes only when acceptInput commits the next frame.
    if (this.playing && !this.source?.state) this.schedule(this.count);
  }
  pause() {
    window.clearTimeout(this.timer);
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
    :host {
      display: block;
      font: 15px/1.5 var(--edu-font, system-ui);
      color: var(--edu-text, #172e39);
      --ink: var(--edu-accent, #006b60);
      --line: color-mix(in srgb, currentColor 16%, transparent);
      background: var(--edu-surface, #fff);
      border-radius: var(--edu-radius, 20px);
      box-shadow: 0 10px 30px #1232;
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
      background: transparent;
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
      color: var(--edu-on-accent, white);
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
      background: var(--edu-stage, #102736);
      color: var(--edu-trace, #6be3c7);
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
      font:
        clamp(14px, 2vw, 19px)/1.85 Consolas,
        monospace;
      overflow: auto;
    }
    pre div {
      padding: 0 16px;
      border-left: 4px solid transparent;
    }
    .active {
      background: #ffffff20;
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
      font:
        bold 19px/1.7 Consolas,
        monospace;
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
      background: var(--edu-surface-alt, color-mix(in srgb, var(--ink) 9%, transparent));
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
    }
    ${interactionStyles}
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
