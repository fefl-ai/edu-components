import { LitElement, css, html, type TemplateResult } from "lit";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { mathTokensStyles } from "./tokens.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";
import { CYLINDER_STEPS, type CylinderParams } from "./cylinder.ts";

type Theme = "dark" | "light" | "projector";
type NetTag = "edu-math-cylinder" | "edu-math-cone";
type State = NonNullable<MathComponentInput<NetTag>["state"]>;
interface NetStage<M> {
  setData(model: M): void;
  setTheme(theme: Theme): void;
  dispose(): void;
}
interface NetSpec<M> {
  solid: string;
  titles: string[];
  notes: string[];
  initial: CylinderParams;
  compute: (params: CylinderParams) => M;
  load: () => Promise<
    new (host: HTMLElement, theme: Theme, on2D: () => void) => NetStage<M>
  >;
  flatPattern: (m: M) => TemplateResult;
  metrics: (m: M) => TemplateResult;
  explanation: (m: M) => TemplateResult;
}
function themeFromHost(el: HTMLElement): "dark" | "light" | "projector" {
  const theme = el.getAttribute("theme");
  return theme === "light" || theme === "projector" ? theme : "dark";
}

/** Shared controls, state and async stage ownership for developable surfaces. */
export abstract class NetPanel<
  K extends NetTag,
  M extends CylinderParams,
> extends withErrorCard(LitElement) {
  private initial: State;
  private model: State;
  constructor(private spec: NetSpec<M>) {
    super();
    this.initial = { mode: "interactive", params: spec.initial, frame: 0 };
    this.model = structuredClone(this.initial);
  }
  static styles = [
    mathTokensStyles,
    css`
      :host {
        color: var(--_edu-text);
        font: var(--_edu-fs)/1.45 var(--_edu-font);
      }
      * {
        box-sizing: border-box;
      }
      .instrument {
        background: var(--_edu-surface);
        border: 1px solid var(--_edu-border);
        border-radius: var(--_edu-radius);
        overflow: hidden;
      }
      .bar {
        margin-bottom: 9px;
      }
      .model {
        display: grid;
        grid-template-columns: minmax(0, 2.15fr) minmax(280px, 1fr);
      }
      .stage-host {
        position: relative;
        min-width: 0;
        height: clamp(360px, 35cqw, 510px);
        background: var(--_edu-stage);
        overflow: hidden;
      }
      .stage-host > svg {
        width: 100%;
        height: 100%;
      }
      aside {
        display: flex;
        flex-direction: column;
        gap: 9px;
        padding: 16px 20px;
        border-left: 1px solid var(--_edu-border);
        min-width: 0;
      }
      aside svg {
        width: 100%;
        flex: 1;
        min-height: 0;
        height: 0;
      }
      h3 {
        font:
          700 23px/1.3 "Songti SC",
          serif;
        letter-spacing: 0.07em;
        margin: 0;
      }
      .stats {
        border-top: 1px solid var(--_edu-border);
        padding-top: 7px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .stats span {
        color: var(--_edu-muted);
        font-size: 14px;
      }
      .stats b {
        font-size: 18px;
        color: var(--_edu-text);
        font-weight: 600;
        display: block;
      }
      .stats strong {
        color: var(--_edu-text);
        font-variant-numeric: tabular-nums;
      }
      .stats small {
        color: var(--_edu-muted);
        font-size: 13px;
      }
      .controls {
        background: var(--_edu-surface-alt);
        display: grid;
        grid-template-columns: 1.15fr 1fr;
        gap: 4%;
        padding: 14px 20px;
        border-top: 1px solid var(--_edu-border);
      }
      .positions {
        display: flex;
        gap: 4px;
        justify-content: space-between;
      }
      .positions button {
        font-size: 13px;
        padding: 3px 9px;
        min-height: 30px;
      }
      label {
        display: flex;
        align-items: center;
        gap: 12px;
        white-space: nowrap;
        min-height: 38px;
      }
      output {
        min-width: 6ch;
        font-variant-numeric: tabular-nums;
      }
      input {
        min-width: 0;
        width: 100%;
        accent-color: var(--_edu-accent-bright);
      }
      .note {
        color: var(--_edu-muted);
        margin: 10px 0 0;
        line-height: 1.6;
      }
      :host([data-classroom]) .stage-host {
        height: clamp(270px, 47vh, 460px);
      }
      :host([data-classroom]) .bar,
      :host([data-classroom]) .note {
        display: none;
      }
      @container (max-width:340px) {
        .stage-host .e3d-btn { padding-inline: 6px }
      }
      @container (max-width:760px) {
        .model,
        .controls {
          grid-template-columns: 1fr;
          gap: 10px;
        }
        .stage-host {
          height: 330px;
        }
        aside {
          border-left: none;
        }
        aside svg {
          flex: none;
          height: 155px;
        }
        .positions {
          display: grid;
          grid-template-columns: 1fr 1fr;
        }
        .positions button {
          min-height: 44px;
        }
        .controls > div {
          min-width: 0;
        }
        .controls,
        aside {
          padding: 12px;
        }
        label {
          gap: 6px;
          min-height: 44px;
          font-size: 14px;
        }
        .stats b {
          font-size: 16px;
        }
      }
    `,
  ];
  private source?: MathComponentInput<K>;
  private baseline?: State;
  private seq = 0;
  private pending?: number;
  private stage?: NetStage<M>;
  private loading = false;
  private revision = 0;
  private diagram = false;
  private unavailable = false;
  private themeObserver = new MutationObserver(() =>
    this.stage?.setTheme(themeFromHost(this)),
  );
  private player = new PlaybackController(this, { tick: () => this.advance() });
  get mode() {
    return this.model.mode;
  }
  get frame() {
    return this.model.frame;
  }
  get params() {
    return { ...this.model.params };
  }
  get playing() {
    return this.player.playing || this.pending !== undefined;
  }
  snapshot() {
    return structuredClone(this.model);
  }
  private notify(kind: string, action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent("edu:" + kind, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? (this.id || this.localName),
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }
  set input(input: MathComponentInput<K>) {
    const issue = validateMathInput(input, this.localName);
    if (issue) {
      this.pause();
      this.notify("error", "validate", issue);
      return;
    }
    const mode = input.config.mode ?? "interactive";
    const state = input.state ?? {
      mode,
      frame: 0,
      params:
        mode === "interactive" ? input.data : { ...input.data, progress: 0 },
    };
    const resume =
      !!input.state &&
      this.pending === state.frame &&
      state.mode === "demo" &&
      this.source?.id === input.id;
    this.pause();
    this.source = structuredClone(input);
    this.model = structuredClone(state);
    this.baseline ??= this.snapshot();
    if (resume && this.frame < 3) this.player.play();
    this.requestUpdate();
  }
  private commit(action: string, state: State) {
    if (this.source?.state) {
      this.notify("intent", action, structuredClone(state));
      return;
    }
    this.model = structuredClone(state);
    this.requestUpdate();
    this.notify("change", action, this.snapshot());
  }
  private edit(field: keyof CylinderParams, value: number) {
    this.pause();
    this.commit(field, {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [field]: value },
    });
  }
  setMode(mode: State["mode"]) {
    if (mode === this.mode || !["interactive", "demo"].includes(mode)) return;
    this.pause();
    this.commit("mode", {
      mode,
      frame: 0,
      params: {
        ...this.params,
        progress: mode === "demo" ? 0 : this.params.progress,
      },
    });
  }
  private go(frame: number) {
    this.commit("seek", {
      mode: "demo",
      frame,
      params: { ...this.params, progress: CYLINDER_STEPS[frame] },
    });
  }
  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    this.go(Math.max(0, Math.min(3, Math.round(frame))));
  }
  private advance(): boolean {
    if (this.mode !== "demo" || this.frame >= 3) return false;
    if (this.source?.state) {
      this.player.pause();
      this.pending = this.frame + 1;
      this.go(this.pending);
      return this.player.playing;
    }
    this.go(this.frame + 1);
    return this.frame < 3;
  }
  play() {
    if (this.playing || !this.isConnected) return;
    if (this.frame === 3 || this.mode !== "demo") {
      if (this.source?.state) {
        this.pending = 0;
        this.requestUpdate();
        this.go(0);
        return;
      }
      this.go(0);
    }
    this.player.play();
  }
  pause() {
    this.player.pause();
    if (this.pending !== undefined) {
      this.pending = undefined;
      this.requestUpdate();
    }
  }
  reset() {
    this.pause();
    this.commit("reset", this.baseline ?? this.initial);
  }
  restore(state: State) {
    const err = validateMathInput(
      {
        version: 1,
        id: "restore",
        kind: this.localName,
        config: {},
        data: this.initial.params,
        state,
      },
      this.localName,
    );
    if (err) {
      this.notify("error", "restore", err);
      return;
    }
    this.pause();
    this.commit("restore", state);
  }
  connectedCallback() {
    super.connectedCallback();
    if (!this.source) {
      const raw = this.querySelector(
        ':scope > script[type="application/json"]',
      )?.textContent;
      if (raw)
        try {
          this.input = JSON.parse(raw);
        } catch {
          this.notify("error", "parse", {
            code: "JSON",
            path: "input",
            message: "无法解析展开图输入",
          });
        }
    }
    this.themeObserver.observe(this, {
      attributes: true,
      attributeFilter: ["theme"],
    });
    this.requestUpdate();
  }
  private closeStage() {
    this.revision++;
    this.loading = false;
    this.stage?.dispose();
    this.stage = undefined;
  }
  dispose() {
    this.pause();
    this.themeObserver.disconnect();
    this.closeStage();
  }
  disconnectedCallback() {
    this.dispose();
    super.disconnectedCallback();
  }
  protected updated() {
    if (!this.isConnected) return;
    if (this.diagram) {
      if (this.stage || this.loading) this.closeStage();
      return;
    }
    if (this.stage) {
      this.stage.setData(this.spec.compute(this.params));
      return;
    }
    if (!this.loading) void this.loadStage(++this.revision);
  }
  private async loadStage(token: number) {
    this.loading = true;
    try {
      const Stage = await this.spec.load();
      if (token !== this.revision) return;
      const host = this.renderRoot.querySelector<HTMLElement>(".stage-host")!;
      this.stage = new Stage(host, themeFromHost(this), () => {
        this.diagram = true;
        this.requestUpdate();
      });
      this.stage.setData(this.spec.compute(this.params));
    } catch {
      if (token !== this.revision) return;
      this.closeStage();
      this.diagram = this.unavailable = true;
      this.requestUpdate();
    }
    this.loading = false;
    this.notify("ready", "mount", { view: this.diagram ? "2d" : "3d" });
  }
  private field(
    key: keyof CylinderParams,
    label: string,
    min: number,
    max: number,
  ) {
    const v = this.params[key];
    return html`<label
      >${label}<input
        aria-label=${label}
        type="range"
        min=${min}
        max=${max}
        step=${key === "progress" ? 1 : 0.5}
        .value=${String(v)}
        @input=${(e: Event) => this.edit(key, Number((e.target as HTMLInputElement).value))}
      />
      <output>${v}${key === "progress" ? "%" : " cm"}</output></label
    >`;
  }
  render() {
    const { titles, notes, flatPattern, metrics, solid } = this.spec;
    const m = this.spec.compute(this.params);
    const demo = this.mode === "demo";
    const phase =
      m.progress === 0 ? 0 : m.progress <= 30 ? 1 : m.progress < 100 ? 2 : 3;
    return html`
      <div class="bar">
        <div class="group">
          <div class="seg">
            <button
              aria-pressed=${!demo}
              @click=${() => this.setMode("interactive")}
            >
              交互
            </button>
            <button aria-pressed=${demo} @click=${() => this.setMode("demo")}>
              演示
            </button>
          </div>
          ${
            demo
              ? html`<button
                    ?disabled=${this.frame === 0}
                    @click=${() => this.seek(this.frame - 1)}
                  >
                    上一步
                  </button>
                  <button
                    @click=${() => (this.playing ? this.pause() : this.play())}
                  >
                    ${this.playing ? "暂停" : "播放"}
                  </button>
                  <button
                    ?disabled=${this.frame === 3}
                    @click=${() => this.seek(this.frame + 1)}
                  >
                    下一步
                  </button>`
              : ""
          }
        </div>
        <div class="group">
          ${
            this.diagram && !this.unavailable
              ? html`<button
                  @click=${() => {
                    this.diagram = false;
                    this.requestUpdate();
                  }}
                >
                  3D 视图
                </button>`
              : ""
          }
          <button @click=${this.reset}>重置</button>
        </div>
      </div>
      <div class="instrument">
        <div class="model">
          ${this.diagram ? html`<div class="stage-host" part="stage">${flatPattern(m)}</div>` : html`<div class="stage-host" part="stage" data-edu-3d></div>`}
          <aside>
            <h3>${this.diagram ? solid + "展开图" : titles[phase]}</h3>
            ${!this.diagram ? flatPattern(m) : this.spec.explanation(m)}
            ${metrics(m)}
          </aside>
        </div>
        <div class="controls">
          <div>
            ${this.field("progress", "展开程度", 0, 100)}
            <div class="positions">
              ${CYLINDER_STEPS.map(
                (value, i) =>
                  html`<button
                    aria-pressed=${value === m.progress}
                    @click=${() => (demo ? this.seek(i) : this.edit("progress", value))}
                  >
                    ${titles[i]}
                  </button>`,
              )}
            </div>
          </div>
          <div>
            ${this.field("radius", "底面半径 r", 1, 4)}${this.field("height", solid + "高 h", 2, 8)}
          </div>
        </div>
      </div>
      <p class="note" aria-live="polite">
        ${this.unavailable ? "当前显示二维展开图。" : ""}${notes[phase]}
      </p>
    `;
  }
}
