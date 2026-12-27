import { LitElement, css, html, svg, type TemplateResult } from "lit";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { mathTokensStyles, registerMathElement } from "./tokens.ts";
import { validateMathInput, type MathComponentInput } from "./contracts.ts";
import {
  projectSectionPoint,
  SECTION_CUBE_CORNERS,
  SECTION_CUBE_EDGES,
  SECTION_DEFAULT,
  SECTION_DEMO_FRAME_MAX,
  SECTION_PRESETS,
  sectionCube,
  type SectionModel,
  type SectionParams,
} from "./section.ts";

export type MathSectionInput = MathComponentInput<"edu-math-section">;
type Theme = "dark" | "light" | "projector";
type SectionMode = "interactive" | "demo";
type SectionState = {
  mode: SectionMode;
  frame: number;
  params: SectionParams;
};

interface SectionStage {
  setData(model: SectionModel): void;
  setTheme(theme: Theme): void;
  dispose(): void;
}

function themeFromHost(el: HTMLElement): Theme {
  const theme = el.getAttribute("theme");
  return theme === "light" || theme === "projector" ? theme : "dark";
}

function paramsClose(first: SectionParams, second: SectionParams) {
  return (Object.keys(first) as (keyof SectionParams)[]).every(
    (key) => Math.abs(first[key] - second[key]) < 1e-4,
  );
}

function polygonPath(points: readonly [number, number][]) {
  return (
    points
      .map(
        ([x, y], index) =>
          `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`,
      )
      .join(" ") + " Z"
  );
}

function sectionDiagram(model: SectionModel): TemplateResult {
  const xs = model.polygon.map((point) => point[0]);
  const ys = model.polygon.map((point) => point[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const scale = Math.min(
    250 / Math.max(maxX - minX, 0.01),
    122 / Math.max(maxY - minY, 0.01),
  );
  const points = model.polygon.map(
    ([x, y]) =>
      [155 + (x - midX) * scale, 90 - (y - midY) * scale] as [number, number],
  );
  const roomy = Math.min((maxX - minX) * scale, (maxY - minY) * scale) >= 36;
  const path = polygonPath(points);
  const labels = points.map(([x, y], index) => {
    const dx = x - 155;
    const dy = y - 90;
    const length = Math.hypot(dx, dy) || 1;
    return {
      x: x + (dx / length) * 13,
      y: y + (dy / length) * 13,
      letter: String.fromCharCode(65 + index),
    };
  });
  const sideLabels = points.map(([x, y], index) => {
    const next = points[(index + 1) % points.length];
    const mx = (x + next[0]) / 2;
    const my = (y + next[1]) / 2;
    const dx = mx - 155;
    const dy = my - 90;
    const length = Math.hypot(dx, dy) || 1;
    return {
      x: mx + (dx / length) * 10,
      y: my + (dy / length) * 10,
      value: model.sides[index].toFixed(1),
    };
  });
  return svg`<svg
    data-section-diagram
    viewBox="0 0 310 180"
    role="img"
    aria-label="${model.shapeName}，${model.sideCount} 条边，周长 ${model.perimeter.toFixed(2)} 厘米，面积 ${model.area.toFixed(2)} 平方厘米"
  >
    <rect x="4" y="4" width="302" height="172" rx="8"
      fill="var(--_edu-stage)" stroke="var(--_edu-border)" stroke-width="1"/>
    ${[48, 100, 155, 210, 262].map(
      (x) =>
        svg`<path d="M${x} 12V168" stroke="var(--_edu-stage-grid)" stroke-width="1"/>`,
    )}
    ${[38, 90, 142].map(
      (y) =>
        svg`<path d="M12 ${y}H298" stroke="var(--_edu-stage-grid)" stroke-width="1"/>`,
    )}
    <path d=${path} fill="var(--_edu-compare-soft)"
      stroke="var(--_edu-compare)" stroke-width="2.5" stroke-linejoin="round"/>
    ${points.map(
      ([x, y], index) => svg`<g>
        <circle cx=${x} cy=${y} r="3.4" fill="var(--_edu-compare)"/>
        ${
          roomy
            ? svg`<text x=${labels[index].x} y=${labels[index].y}
              text-anchor="middle" dominant-baseline="middle"
              font-size="11" font-weight="700" fill="currentColor">${labels[index].letter}</text>`
            : ""
        }
      </g>`,
    )}
    ${
      roomy
        ? sideLabels.map(
            (label) =>
              svg`<text x=${label.x} y=${label.y}
              text-anchor="middle" dominant-baseline="middle"
              font-size="10.5" fill="var(--_edu-muted)">${label.value}</text>`,
          )
        : ""
    }
    <text x="13" y="18" font-size="10" fill="var(--_edu-muted)">边长 / cm</text>
  </svg>`;
}

function sectionProjection(model: SectionModel): TemplateResult {
  const cube = SECTION_CUBE_CORNERS.map((corner) =>
    projectSectionPoint(model, corner),
  );
  const xs = cube.map((point) => point[0]);
  const ys = cube.map((point) => point[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const scale = Math.min(
    270 / Math.max(maxX - minX, 0.01),
    140 / Math.max(maxY - minY, 0.01),
  );
  const map = ([x, y]: [number, number]) =>
    [155 + (x - midX) * scale, 90 - (y - midY) * scale] as [number, number];
  const cubePoints = cube.map(map);
  const cubePath = SECTION_CUBE_EDGES.map(([start, end]) => {
    const a = cubePoints[start];
    const b = cubePoints[end];
    return `M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }).join(" ");
  const sectionPath = polygonPath(model.polygon.map(map));
  return svg`<svg
    data-section-projection
    viewBox="0 0 310 180"
    role="img"
    aria-label="沿截平面法向的投影，正方体投影中高亮${model.shapeName}"
  >
    <rect x="4" y="4" width="302" height="172" rx="8"
      fill="var(--_edu-stage)" stroke="var(--_edu-border)" stroke-width="1"/>
    <path d=${cubePath} fill="none" stroke="var(--_edu-accent-bright)"
      stroke-width="1.5" opacity=".34" stroke-linecap="round"/>
    <path d=${sectionPath} fill="var(--_edu-compare-soft)"
      stroke="var(--_edu-compare)" stroke-width="2.6" stroke-linejoin="round"/>
    <text x="13" y="18" font-size="10.5" fill="var(--_edu-muted)">沿法向正投影</text>
  </svg>`;
}

export class MathSectionPanel extends withErrorCard(LitElement) {
  static styles = [
    mathTokensStyles,
    css`
      :host {
        color: var(--_edu-text);
        font: var(--_edu-fs) / 1.45 var(--_edu-font);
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
        gap: 8px;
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
        margin: 0;
        font:
          700 23px/1.3 "Songti SC",
          serif;
        letter-spacing: 0;
      }
      .kicker {
        margin: 0;
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0;
      }
      .stats {
        border-top: 1px solid var(--_edu-border);
        padding-top: 6px;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
      }
      .stats span {
        color: var(--_edu-muted);
        font-size: 14px;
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
        grid-template-columns: 1.08fr 1fr;
        gap: 4%;
        padding: 14px 20px;
        border-top: 1px solid var(--_edu-border);
      }
      .control-title {
        display: block;
        color: var(--_edu-muted);
        font-size: 13px;
        margin-bottom: 6px;
      }
      .positions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .positions button {
        min-height: 38px;
        font-size: 14px;
        padding: 4px 8px;
      }
      .sliders {
        display: grid;
        gap: 2px;
      }
      label {
        display: grid;
        grid-template-columns: 58px minmax(0, 1fr) 64px;
        align-items: center;
        gap: 9px;
        min-height: 34px;
        white-space: nowrap;
        font-size: 14px;
      }
      input {
        min-width: 0;
        width: 100%;
        accent-color: var(--_edu-accent-bright);
      }
      output {
        min-width: 0;
        text-align: right;
        font-variant-numeric: tabular-nums;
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
      @container (max-width: 340px) {
        .stage-host .e3d-btn {
          padding-inline: 6px;
        }
      }
      @container (max-width: 760px) {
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
          border-top: 1px solid var(--_edu-border);
        }
        aside svg {
          flex: none;
          height: 155px;
        }
        .positions button {
          min-height: 44px;
        }
        .controls,
        aside {
          padding: 12px;
        }
        label {
          min-height: 44px;
        }
      }
    `,
  ];

  private initial: SectionState = {
    mode: "interactive",
    frame: 0,
    params: { ...SECTION_DEFAULT },
  };
  private model: SectionState = {
    mode: "interactive",
    frame: 0,
    params: { ...SECTION_DEFAULT },
  };
  private source?: MathSectionInput;
  private baseline?: SectionState;
  private seq = 0;
  private pending?: number;
  private stage?: SectionStage;
  private loading = false;
  private revision = 0;
  private diagram = false;
  private unavailable = false;
  private themeObserver = new MutationObserver(() =>
    this.stage?.setTheme(themeFromHost(this)),
  );
  private player = new PlaybackController(this, {
    tick: () => this.advance(),
  });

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

  set input(input: MathSectionInput) {
    const issue = validateMathInput(input, this.localName);
    if (issue) {
      this.pause();
      this.notify("error", "validate", issue);
      return;
    }
    const mode = input.config.mode ?? "interactive";
    const state: SectionState = input.state ?? {
      mode,
      frame: 0,
      params:
        mode === "interactive"
          ? { ...input.data }
          : { ...SECTION_PRESETS[0].params },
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
    if (resume && this.frame < SECTION_DEMO_FRAME_MAX) this.player.play();
    this.requestUpdate();
  }

  private commit(action: string, state: SectionState) {
    if (this.source?.state) {
      this.notify("intent", action, structuredClone(state));
      return;
    }
    this.model = structuredClone(state);
    this.requestUpdate();
    this.notify("change", action, this.snapshot());
  }

  private edit(field: keyof SectionParams, value: number) {
    this.pause();
    this.commit(field, {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [field]: value },
    });
  }

  private applyPreset(frame: number) {
    const target = Math.max(
      0,
      Math.min(SECTION_DEMO_FRAME_MAX, Math.round(frame)),
    );
    if (this.mode === "demo") {
      this.seek(target);
      return;
    }
    this.pause();
    this.commit("preset", {
      mode: "interactive",
      frame: 0,
      params: { ...SECTION_PRESETS[target].params },
    });
  }

  setMode(mode: SectionMode) {
    if (mode === this.mode || !["interactive", "demo"].includes(mode)) return;
    this.pause();
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo" ? { ...SECTION_PRESETS[0].params } : { ...this.params },
    });
  }

  private go(frame: number) {
    this.commit("seek", {
      mode: "demo",
      frame,
      params: { ...SECTION_PRESETS[frame].params },
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    this.go(Math.max(0, Math.min(SECTION_DEMO_FRAME_MAX, Math.round(frame))));
  }

  private advance(): boolean {
    if (this.mode !== "demo" || this.frame >= SECTION_DEMO_FRAME_MAX)
      return false;
    if (this.source?.state) {
      this.player.pause();
      this.pending = this.frame + 1;
      this.go(this.pending);
      return this.player.playing;
    }
    this.go(this.frame + 1);
    return this.frame < SECTION_DEMO_FRAME_MAX;
  }

  play() {
    if (this.playing || !this.isConnected) return;
    if (this.frame === SECTION_DEMO_FRAME_MAX || this.mode !== "demo") {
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

  restore(state: SectionState) {
    const error = validateMathInput(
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
    if (error) {
      this.notify("error", "restore", error);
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
      if (raw) {
        try {
          this.input = JSON.parse(raw);
        } catch {
          this.notify("error", "parse", {
            code: "JSON",
            path: "input",
            message: "无法解析正方体截面输入",
          });
        }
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
      this.stage.setData(sectionCube(this.params));
      return;
    }
    if (!this.loading) void this.loadStage(++this.revision);
  }

  private async loadStage(token: number) {
    this.loading = true;
    try {
      const Stage = (await import("./section-3d.ts")).SectionStage;
      if (token !== this.revision) return;
      const host = this.renderRoot.querySelector<HTMLElement>(".stage-host")!;
      this.stage = new Stage(host, themeFromHost(this), () => {
        this.diagram = true;
        this.requestUpdate();
      });
      this.stage.setData(sectionCube(this.params));
    } catch {
      if (token !== this.revision) return;
      this.closeStage();
      this.diagram = this.unavailable = true;
      this.requestUpdate();
    }
    this.loading = false;
    this.notify("ready", "mount", {
      view: this.diagram ? "2d" : "3d",
    });
  }

  private field(
    key: keyof SectionParams,
    label: string,
    min: number,
    max: number,
    step: number,
  ) {
    const value = this.params[key];
    const display =
      key === "yaw"
        ? `${Math.round(value)}°`
        : key === "pitch"
          ? `${value.toFixed(1)}°`
          : `${value.toFixed(2)} cm`;
    return html`<label>
      ${label}<input
        aria-label=${label}
        type="range"
        min=${min}
        max=${max}
        step=${step}
        ?disabled=${this.mode === "demo"}
        .value=${String(value)}
        @input=${(event: Event) =>
          this.edit(key, Number((event.target as HTMLInputElement).value))}
      />
      <output>${display}</output>
    </label>`;
  }

  render() {
    const model = sectionCube(this.params);
    const demo = this.mode === "demo";
    const note =
      this.mode === "demo"
        ? SECTION_PRESETS[this.frame].detail
        : model.regular
          ? `${model.shapeName}的 ${model.sideCount} 条边等长、各内角相等。改变平面方位或平移，观察边数何时变化。`
          : `平面与 ${model.sideCount} 条棱相交，得到${model.shapeName}。橙色轮廓与右侧正投影来自同一组交点。`;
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
                    ?disabled=${this.frame === SECTION_DEMO_FRAME_MAX}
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
          ${
            this.diagram
              ? html`<div class="stage-host" part="stage" data-section-fallback>
                  ${sectionProjection(model)}
                </div>`
              : html`<div class="stage-host" part="stage" data-edu-3d></div>`
          }
          <aside>
            <div>
              <p class="kicker">截面正投影</p>
              <h3 data-section-shape>${model.shapeName}</h3>
            </div>
            ${sectionDiagram(model)}
            <div
              class="stats"
              data-section-count=${model.sideCount}
              data-section-regular=${model.regular ? "true" : "false"}
            >
              <span>${model.regular ? "正多边形" : "边数"}</span>
              <strong>${model.sideCount} 条边</strong>
            </div>
            <div class="stats">
              <span>周长</span>
              <strong data-section-perimeter
                >${model.perimeter.toFixed(2)} <small>cm</small></strong
              >
            </div>
            <div class="stats">
              <span>面积</span>
              <strong data-section-area
                >${model.area.toFixed(2)} <small>cm²</small></strong
              >
            </div>
          </aside>
        </div>
        <div class="controls">
          <div>
            <span class="control-title">典型截面</span>
            <div class="positions">
              ${SECTION_PRESETS.map(
                (preset, index) =>
                  html`<button
                    aria-pressed=${
                      demo
                        ? this.frame === index
                        : paramsClose(this.params, preset.params)
                    }
                    @click=${() => this.applyPreset(index)}
                  >
                    ${preset.label}
                  </button>`,
              )}
            </div>
          </div>
          <div class="sliders">
            ${this.field("yaw", "方位角", 0, 360, 1)}
            ${this.field("pitch", "倾角", 0, 90, 0.1)}
            ${this.field("offset", "平移", -2, 2, 0.05)}
          </div>
        </div>
      </div>
      <p class="note" aria-live="polite">
        ${this.unavailable ? "当前以二维投影显示。" : ""}${note}
      </p>
    `;
  }
}

export function registerMathSection() {
  registerMathElement("edu-math-section", MathSectionPanel);
}
