import { LitElement, css, html, nothing, svg } from "lit";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { PlaybackController } from "@cleverfengliang/core/playback";
import { techTokensStyles, registerTechElement } from "./tokens.ts";
import { validateTechInput, type TechComponentInput } from "./contracts.ts";
import {
  GEAR_ADDENDUM,
  GEAR_ANGLE_MAX,
  GEAR_ANGLE_MIN,
  GEAR_DEFAULT,
  GEAR_DEDENDUM,
  GEAR_DEMO_MAX,
  GEAR_RPM_MAX,
  GEAR_RPM_MIN,
  GEAR_STEPS,
  GEAR_TEETH_MAX,
  GEAR_TEETH_MIN,
  evaluateGears,
  type GearDirection,
  type GearParams,
  type GearPose,
  type GearResult,
  type GearRole,
} from "./gears.ts";
import type { Gears3DStage } from "./gears-3d.ts";

const PHASE_PRESETS = [0, 90, 180, 270] as const;
const DEMO_TITLES = [
  "两轮外啮合 · 0°",
  "两轮外啮合 · 90°",
  "接入惰轮 · 0°",
  "增大从动轮 · 0°",
  "等齿传动 · 0°",
] as const;
const DEMO_NOTES = [
  "24 齿主动轮驱动 32 齿从动轮，输入 60 r/min，输出 45 r/min，方向相反。",
  "主动轮转过 90°，从动轮按 24/32 的转速比转过 67.5°；改变角度后轮齿仍落在对方齿槽中。",
  "16 齿惰轮反向转过 90 r/min，把转向再反一次；总传动比仍为 4/3。",
  "从动轮由 32 齿增至 48 齿，传动比由 4/3 提高到 2，输出降为 30 r/min。",
  "主动轮与从动轮同为 36 齿，传动比为 1；惰轮仍以 120 r/min 反向转动。",
] as const;
const LABELS: Record<GearRole, string> = {
  driver: "主动轮",
  idler: "惰轮",
  driven: "从动轮",
};
const SHORT_LABELS: Record<GearRole, string> = {
  driver: "主",
  idler: "惰",
  driven: "从",
};

export type TechGearsInput = TechComponentInput<"edu-tech-gears">;
type GearState = NonNullable<TechGearsInput["state"]>;
const original: GearState = {
  mode: "interactive",
  frame: 0,
  params: { ...GEAR_DEFAULT },
};

const TAU = Math.PI * 2;

function themeFromHost(el: HTMLElement): "dark" | "light" | "projector" {
  const theme = el.getAttribute("theme");
  return theme === "light" || theme === "projector" ? theme : "dark";
}

function directionName(rpm: number) {
  if (Math.abs(rpm) < 1e-9) return "静止";
  return rpm > 0 ? "逆时针" : "顺时针";
}

function directionWord(direction: GearDirection) {
  return direction === "same" ? "同向" : "反向";
}

function absRpm(rpm: number) {
  return Math.abs(rpm).toFixed(1);
}

function roleClass(role: GearRole) {
  return `role-${role}`;
}

function gearOutlinePath(pose: GearPose, module: number, cx: number, cy: number, scale: number) {
  const points: string[] = [];
  const pitch = TAU / pose.teeth;
  const rootHalf = pitch * 0.3;
  const tipHalf = pitch * 0.15;
  const rotation = (pose.angleDeg * Math.PI) / 180;
  const outer = pose.radius + module * GEAR_ADDENDUM;
  const root = Math.max(0.01, pose.radius - module * GEAR_DEDENDUM);
  const addPoint = (angle: number, radius: number) => {
    const x = cx + Math.cos(angle + rotation) * radius * scale;
    const y = cy - Math.sin(angle + rotation) * radius * scale;
    points.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
  };
  for (let index = 0; index < pose.teeth; index++) {
    const angle = index * pitch;
    addPoint(angle - rootHalf, root);
    addPoint(angle - tipHalf, outer);
    addPoint(angle + tipHalf, outer);
    addPoint(angle + rootHalf, root);
    addPoint(angle + pitch * 0.42, root);
    addPoint(angle + pitch * 0.5, root);
    addPoint(angle + pitch * 0.58, root);
  }
  return `M${points.join(" L")} Z`;
}

function arrowPoints(cx: number, cy: number, radius: number, direction: number) {
  const points: string[] = [];
  const start = -Math.PI * 0.82;
  const span = Math.PI * 1.15 * direction;
  for (let index = 0; index <= 14; index++) {
    const angle = start + (span * index) / 14;
    points.push(
      `${(cx + Math.cos(angle) * radius).toFixed(2)} ${(cy - Math.sin(angle) * radius).toFixed(2)}`,
    );
  }
  return points.join(" ");
}

function arrowHead(pose: GearPose, cx: number, cy: number, radius: number) {
  const direction = pose.rpm < 0 ? -1 : 1;
  const end = -Math.PI * 0.82 + Math.PI * 1.15 * direction;
  const tipAngle = end + direction * 0.17;
  const wing = Math.max(5, radius * 0.3);
  const tip = [
    cx + Math.cos(tipAngle) * radius,
    cy - Math.sin(tipAngle) * radius,
  ];
  const inner = [
    cx + Math.cos(end) * (radius - wing),
    cy - Math.sin(end) * (radius - wing),
  ];
  const outer = [
    cx + Math.cos(end) * (radius + wing),
    cy - Math.sin(end) * (radius + wing),
  ];
  return `${tip[0].toFixed(2)},${tip[1].toFixed(2)} ${inner[0].toFixed(2)},${inner[1].toFixed(2)} ${outer[0].toFixed(2)},${outer[1].toFixed(2)}`;
}

export class TechGearsPanel extends withErrorCard(LitElement) {
  static styles = [
    techTokensStyles,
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
      .model {
        display: grid;
        grid-template-columns: minmax(0, 2.15fr) minmax(285px, 1fr);
      }
      .viewport {
        position: relative;
        min-width: 0;
        height: clamp(350px, 34cqw, 500px);
        background: var(--_edu-stage);
        overflow: hidden;
      }
      .stage-host {
        position: absolute;
        inset: 0;
        background: var(--_edu-stage);
      }
      .diagram {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 8px;
        background: var(--_edu-stage);
      }
      .diagram svg {
        width: 100%;
        height: 100%;
      }
      .gear-path {
        fill: currentColor;
        fill-opacity: 0.17;
        stroke: currentColor;
        stroke-width: 2.2;
        stroke-linejoin: round;
      }
      .role-driver {
        color: var(--_edu-compare);
      }
      .role-idler {
        color: var(--_edu-accent-bright);
      }
      .role-driven {
        color: var(--_edu-range);
      }
      .gear-bore {
        fill: var(--_edu-stage);
        stroke: var(--_edu-muted);
        stroke-width: 1.5;
      }
      .axis-line {
        stroke: var(--_edu-muted);
        stroke-width: 1;
        stroke-dasharray: 5 5;
        opacity: 0.32;
      }
      .gear-arrow {
        fill: none;
        stroke: currentColor;
        stroke-width: 2.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .gear-arrow-head {
        fill: currentColor;
      }
      .gear-caption {
        fill: currentColor;
        font: 700 13px var(--_edu-font);
        text-anchor: middle;
      }
      aside {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
        padding: 16px 19px;
        border-left: 1px solid var(--_edu-border);
      }
      .eyebrow {
        color: var(--_edu-accent-text);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      h3 {
        margin: 2px 0 4px;
        font: 700 22px / 1.3 "Songti SC", serif;
        letter-spacing: 0.06em;
      }
      .lesson p {
        margin: 0;
        color: var(--_edu-muted);
        font-size: 13px;
        line-height: 1.55;
      }
      .ratio-box {
        display: grid;
        gap: 5px;
        padding: 10px 11px;
        border: 1px solid var(--_edu-border);
        border-radius: 10px;
        background: var(--_edu-control-bg);
      }
      .ratio-box > div {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 10px;
      }
      .ratio-box span {
        color: var(--_edu-muted);
        font-size: 11.5px;
        white-space: nowrap;
      }
      .ratio-box strong {
        font: 700 15px var(--_edu-mono);
        color: var(--_edu-text);
        white-space: nowrap;
      }
      .ratio-box .ratio-speed {
        padding-top: 5px;
        border-top: 1px solid var(--_edu-border);
      }
      .ratio-box b {
        color: var(--_edu-accent-text);
        font: 700 14px var(--_edu-mono);
      }
      .speed-grid {
        display: grid;
        gap: 6px;
      }
      .speed-card {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 9px;
        border-left: 3px solid currentColor;
        border-radius: 6px;
        background: var(--_edu-control-bg);
      }
      .speed-card span {
        color: var(--_edu-muted);
        font-size: 12px;
      }
      .speed-card b {
        color: currentColor;
        font: 700 13px var(--_edu-mono);
        white-space: nowrap;
      }
      .direction {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: auto;
        padding-top: 8px;
        border-top: 1px solid var(--_edu-border);
        color: var(--_edu-muted);
        font-size: 12px;
      }
      .direction strong {
        color: var(--_edu-text);
      }
      .direction span {
        margin-left: auto;
      }
      .controls {
        display: grid;
        grid-template-columns: minmax(250px, 0.82fr) minmax(420px, 1.45fr);
        gap: 4%;
        padding: 13px 19px 15px;
        border-top: 1px solid var(--_edu-border);
        background: var(--_edu-surface-alt);
      }
      .control-title {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        font-weight: 600;
      }
      .control-title output {
        color: var(--_edu-accent-text);
        font: 700 14px var(--_edu-mono);
      }
      input[type="range"] {
        width: 100%;
        min-width: 0;
        accent-color: var(--_edu-accent-bright);
      }
      .phase-presets {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-top: 4px;
      }
      .phase-presets button {
        min-height: 29px;
        padding: 2px 9px;
        font-size: 12px;
      }
      .phase-hint {
        margin: 5px 0 0;
        color: var(--_edu-muted);
        font-size: 11.5px;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 18px;
      }
      .field {
        display: grid;
        gap: 1px;
        min-width: 0;
      }
      .field-label {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        color: var(--_edu-muted);
        font-size: 12px;
      }
      .field-label output {
        color: var(--_edu-text);
        font: 700 12.5px var(--_edu-mono);
      }
      .field.is-disabled {
        opacity: 0.45;
      }
      .toggle {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        grid-column: span 2;
        width: fit-content;
        min-height: 32px;
        cursor: pointer;
        font-weight: 600;
      }
      .toggle input {
        position: absolute;
        width: 1px;
        height: 1px;
        opacity: 0;
      }
      .toggle-track {
        position: relative;
        width: 36px;
        height: 20px;
        border-radius: 999px;
        background: var(--_edu-control-bg);
        border: 1px solid var(--_edu-border);
        transition: background-color 160ms ease;
      }
      .toggle-track:after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: var(--_edu-muted);
        transition: transform 160ms ease, background-color 160ms ease;
      }
      .toggle input:checked + .toggle-track {
        background: var(--_edu-accent-soft);
        border-color: var(--_edu-accent-bright);
      }
      .toggle input:checked + .toggle-track:after {
        transform: translateX(16px);
        background: var(--_edu-accent-bright);
      }
      .toggle input:focus-visible + .toggle-track {
        outline: 3px solid var(--_edu-focus);
        outline-offset: 2px;
      }
      .toggle input:disabled + .toggle-track {
        opacity: 0.45;
      }
      .note {
        margin: 9px 0 0;
        color: var(--_edu-muted);
        font-size: 13px;
        line-height: 1.55;
      }
      :host([data-classroom]) .viewport {
        height: clamp(230px, 39vh, 340px);
      }
      :host([data-classroom]) .bar,
      :host([data-classroom]) .note {
        display: none;
      }
      :host([data-classroom]) .stage-host .e3d-labels {
        display: none;
      }
      :host([data-classroom]) aside {
        padding: 10px 13px;
        gap: 6px;
      }
      :host([data-classroom]) h3 {
        font-size: 18px;
      }
      :host([data-classroom]) .lesson p,
      :host([data-classroom]) .speed-card span {
        font-size: 11px;
      }
      :host([data-classroom]) .controls {
        padding: 8px 13px 10px;
      }
      :host([data-classroom]) .stage-host .e3d-labels {
        display: none;
      }
      @container (max-width: 1120px) {
        .stage-host .e3d-labels { display: none }
      }
      @container (max-width: 360px) {
        .stage-host .e3d-btn { padding-inline: 5px }
        .stage-host .e3d-tl { left: 5px }
        .stage-host .e3d-tr { right: 5px }
      }
      @container (max-width: 800px) {
        .model,
        .controls {
          grid-template-columns: 1fr;
          gap: 0;
        }
        .viewport {
          height: 335px;
        }
        aside {
          border-left: 0;
          border-top: 1px solid var(--_edu-border);
        }
        .direction {
          margin-top: 0;
        }
        .controls {
          gap: 12px;
        }
        .fields {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @container (max-width: 480px) {
        aside {
          padding: 12px 14px;
        }
        .fields {
          grid-template-columns: 1fr;
        }
        .toggle {
          grid-column: auto;
        }
        .controls {
          padding: 11px 14px 13px;
        }
        .viewport {
          height: 310px;
        }
      }
    `,
  ];

  private state = structuredClone(original);
  private source?: TechGearsInput;
  private baseline?: GearState;
  private seq = 0;
  private pending?: number;
  private stage?: Gears3DStage;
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
    return this.state.mode;
  }

  get frame() {
    return this.state.frame;
  }

  get params(): GearParams {
    return { ...this.state.params };
  }

  get playing() {
    return this.player.playing || this.pending !== undefined;
  }

  snapshot(): GearState {
    return structuredClone(this.state);
  }

  private notify(kind: string, action: string, payload: unknown) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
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

  set input(input: TechGearsInput) {
    const issue = validateTechInput(input, this.localName);
    if (issue) {
      this.pause();
      this.notify("error", "validate", issue);
      return;
    }
    const mode = input.config.mode ?? "interactive";
    const nextState =
      input.state ??
      ({
        mode,
        frame: 0,
        params:
          mode === "interactive"
            ? { ...input.data }
            : { ...GEAR_STEPS[0] },
      } as GearState);
    const resume =
      !!input.state &&
      this.pending === nextState.frame &&
      nextState.mode === "demo" &&
      this.source?.id === input.id;
    this.pause();
    this.source = structuredClone(input);
    this.state = structuredClone(nextState);
    this.baseline ??= this.snapshot();
    if (resume && this.frame < GEAR_DEMO_MAX) this.player.play();
    this.requestUpdate();
  }

  private commit(action: string, nextState: GearState) {
    try {
      evaluateGears(nextState.params);
    } catch (error) {
      this.notify("error", "range", {
        code: "RANGE",
        path: "state.params",
        message: (error as Error).message,
      });
      return;
    }
    if (this.source?.state) {
      this.notify("intent", action, structuredClone(nextState));
      return;
    }
    this.state = structuredClone(nextState);
    this.requestUpdate();
    this.notify("change", action, this.snapshot());
  }

  private edit<K extends keyof GearParams>(field: K, value: GearParams[K]) {
    this.pause();
    this.commit(field, {
      mode: "interactive",
      frame: 0,
      params: { ...this.params, [field]: value },
    });
  }

  private selectAngle(value: number) {
    this.edit("driverAngleDeg", Math.max(0, Math.min(360, value)));
  }

  setMode(mode: GearState["mode"]) {
    if (mode === this.mode || !["interactive", "demo"].includes(mode)) return;
    this.pause();
    this.commit("mode", {
      mode,
      frame: 0,
      params: mode === "demo" ? { ...GEAR_STEPS[0] } : this.params,
    });
  }

  private goDemo(frame: number) {
    this.commit("seek", {
      mode: "demo",
      frame,
      params: { ...GEAR_STEPS[frame] },
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    this.goDemo(Math.max(0, Math.min(GEAR_DEMO_MAX, Math.round(frame))));
  }

  private advance(): boolean {
    if (this.mode !== "demo" || this.frame >= GEAR_DEMO_MAX) return false;
    if (this.source?.state) {
      this.player.pause();
      this.pending = this.frame + 1;
      this.goDemo(this.pending);
      return this.player.playing;
    }
    this.goDemo(this.frame + 1);
    return this.frame < GEAR_DEMO_MAX;
  }

  play() {
    if (this.playing || !this.isConnected) return;
    if (this.frame === GEAR_DEMO_MAX || this.mode !== "demo") {
      if (this.source?.state) {
        this.pending = 0;
        this.requestUpdate();
        this.goDemo(0);
        return;
      }
      this.goDemo(0);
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
    this.commit("reset", this.baseline ?? original);
  }

  restore(state: GearState) {
    const error = validateTechInput(
      {
        version: 1,
        id: "restore",
        kind: this.localName,
        config: {},
        data: original.params,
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
            message: "无法解析齿轮传动输入",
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
      this.closeStage();
      return;
    }
    if (this.stage) {
      this.stage.setData(evaluateGears(this.params));
      return;
    }
    if (!this.loading) void this.loadStage(++this.revision);
  }

  private async loadStage(token: number) {
    this.loading = true;
    try {
      const { Gears3DStage } = await import("./gears-3d.ts");
      if (token !== this.revision) return;
      const host = this.renderRoot.querySelector<HTMLElement>("[data-edu-3d]");
      if (!host) return;
      this.stage = new Gears3DStage(host, themeFromHost(this), () => {
        this.diagram = true;
        this.requestUpdate();
      });
      this.stage.setData(evaluateGears(this.params));
    } catch {
      if (token !== this.revision) return;
      this.diagram = true;
      this.unavailable = true;
    }
    if (token !== this.revision) return;
    this.loading = false;
    this.requestUpdate();
    this.notify("ready", "mount", { view: this.diagram ? "2d" : "3d" });
  }

  private slider(
    label: string,
    symbol: string,
    field: "driverTeeth" | "idlerTeeth" | "drivenTeeth" | "inputRpm",
    min: number,
    max: number,
    unit: string,
    disabled: boolean,
  ) {
    const value = this.params[field];
    return html`<label class="field ${disabled ? "is-disabled" : ""}">
      <span class="field-label">
        <span>${label}${symbol ? ` ${symbol}` : ""}</span>
        <output>${value} ${unit}</output>
      </span>
      <input
        aria-label=${label}
        type="range"
        min=${min}
        max=${max}
        step="1"
        .value=${String(value)}
        ?disabled=${disabled}
        @input=${(event: Event) =>
          this.edit(
            field,
            Number((event.currentTarget as HTMLInputElement).value),
          )}
      />
    </label>`;
  }

  private diagramView(result: GearResult) {
    const poses = [
      result.gears.driver,
      result.gears.idler,
      result.gears.driven,
    ].filter((pose): pose is GearPose => !!pose);
    const maxOuter = Math.max(...poses.map((pose) => pose.outerRadius));
    const scale = Math.min(566 / result.totalWidth, 216 / (2 * maxOuter));
    const cx = 320;
    const cy = 146;
    const left = cx + result.gears.driver.x * scale;
    const right = cx + result.gears.driven.x * scale;
    const railLeft = cx - (result.totalWidth * scale) / 2 - 30;
    const railWidth = result.totalWidth * scale + 60;
    return svg`<svg viewBox="0 0 640 320" role="img" aria-label="齿轮传动二维示意图，显示齿数、方向与啮合相位">
      <line class="axis-line" x1=${left} y1=${cy} x2=${right} y2=${cy} />
      <rect x=${railLeft} y="266" width=${railWidth} height="9" rx="4" fill="var(--_edu-border)" opacity=".66" />
      ${poses.map((pose) => {
        const x = cx + pose.x * scale;
        const outer = pose.radius + result.module * GEAR_ADDENDUM;
        const root = Math.max(0.01, pose.radius - result.module * GEAR_DEDENDUM);
        const arrowRadius = Math.max(15, Math.min(root, pose.radius * 0.5) * scale * 0.52);
        const clampedRadius = Math.min(arrowRadius, outer * scale * 0.54);
        const moving = Math.abs(pose.rpm) > 1e-9;
        return svg`<g class=${roleClass(pose.role)}>
          <title>${LABELS[pose.role]} ${pose.teeth} 齿，${directionName(pose.rpm)} ${absRpm(pose.rpm)} r/min</title>
          <path class="gear-path" d=${gearOutlinePath(pose, result.module, x, cy, scale)} />
          <circle class="gear-bore" cx=${x} cy=${cy} r=${Math.max(4, pose.rootRadius * scale * 0.12)} />
          ${moving
            ? svg`<polyline class="gear-arrow" points=${arrowPoints(x, cy, clampedRadius, pose.rpm > 0 ? 1 : -1)} />
              <polygon class="gear-arrow-head" points=${arrowHead(pose, x, cy, clampedRadius)} />`
            : nothing}
          <text class="gear-caption" x=${x} y="304">${SHORT_LABELS[pose.role]}${pose.teeth}齿</text>
        </g>`;
      })}
    </svg>`;
  }

  render() {
    const result = evaluateGears(this.params);
    const driverAngle = this.params.driverAngleDeg;
    const demo = this.mode === "demo";
    const inputLocked = demo;
    const show2d = this.diagram || !this.stage;
    const title = demo
      ? DEMO_TITLES[Math.min(this.frame, DEMO_TITLES.length - 1)]
      : result.idlerEnabled
        ? result.driverTeeth === result.drivenTeeth
          ? "等齿惰轮传动"
          : "三轮惰轮传动"
        : "两轮外啮合";
    const note = demo
      ? DEMO_NOTES[Math.min(this.frame, DEMO_NOTES.length - 1)]
      : "同模数节圆相切：拖动主动轮相位角，观察轮齿与对方齿槽保持互补；改变齿数会同时改变轮径和转速。";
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
            <button
              aria-pressed=${demo}
              @click=${() => this.setMode("demo")}
            >
              演示
            </button>
          </div>
          ${demo
            ? html`<button
                  ?disabled=${this.frame === 0}
                  @click=${() => this.seek(this.frame - 1)}
                >
                  上一步
                </button>
                <button @click=${() => (this.playing ? this.pause() : this.play())}>
                  ${this.playing ? "暂停" : "播放"}
                </button>
                <button
                  ?disabled=${this.frame === GEAR_DEMO_MAX}
                  @click=${() => this.seek(this.frame + 1)}
                >
                  下一步
                </button>`
            : nothing}
        </div>
        <div class="group">
          ${demo
            ? html`<span class="step-counter"
                >第 ${this.frame + 1} / ${GEAR_DEMO_MAX + 1} 步</span
              >`
            : nothing}
          ${this.diagram && !this.unavailable
            ? html`<button
                @click=${() => {
                  this.diagram = false;
                  this.requestUpdate();
                }}
              >
                3D 视图
              </button>`
            : nothing}
          <button @click=${this.reset}>重置</button>
        </div>
      </div>
      <div class="instrument">
        <div class="model">
          <div class="viewport" part="stage">
            <div class="stage-host" data-edu-3d></div>
            ${show2d
              ? html`<div class="diagram" data-gears-diagram>
                  ${this.diagramView(result)}
                </div>`
              : nothing}
          </div>
          <aside
            data-gears-summary
            data-gear-direction=${result.direction}
            data-gear-output-rpm=${result.outputRpm.toFixed(4)}
            data-gear-ratio=${result.toothRatio.toFixed(6)}
          >
            <div class="lesson">
              <div class="eyebrow">
                ${demo ? `演示 ${this.frame + 1} / ${GEAR_DEMO_MAX + 1}` : "齿轮传动台"}
              </div>
              <h3>${title}</h3>
              <p>${note}</p>
            </div>
            <div class="ratio-box">
              <div>
                <span>传动比 i = z从/z主</span>
                <strong
                  >${result.drivenTeeth}/${result.driverTeeth} =
                  ${result.toothRatio.toFixed(3)}</strong
                >
              </div>
              <div class="ratio-speed">
                <span>转速比 n从/n主 = 1/i</span>
                <b>${result.speedRatio.toFixed(3)}</b>
              </div>
            </div>
            <div class="speed-grid">
              <div class="speed-card role-driver">
                <span>主动轮 · ${result.driverTeeth} 齿</span>
                <b>${directionName(result.gears.driver.rpm)} ${absRpm(result.gears.driver.rpm)} r/min</b>
              </div>
              ${result.gears.idler
                ? html`<div class="speed-card role-idler">
                    <span>惰轮 · ${result.gears.idler.teeth} 齿</span>
                    <b
                      >${directionName(result.gears.idler.rpm)}
                      ${absRpm(result.gears.idler.rpm)} r/min</b
                    >
                  </div>`
                : nothing}
              <div class="speed-card role-driven">
                <span>从动轮 · ${result.drivenTeeth} 齿</span>
                <b
                  >${directionName(result.outputRpm)}
                  ${absRpm(result.outputRpm)} r/min</b
                >
              </div>
            </div>
            <div class="direction">
              <span>方向关系</span>
              <strong>从动轮与主动轮${directionWord(result.direction)}</strong>
              <span>${result.idlerEnabled ? "惰轮只换向" : "两轮外啮合反向"}</span>
            </div>
          </aside>
        </div>
        <div class="controls">
          <section class="phase-control">
            <div class="control-title">
              <span>主动轮相位角</span>
              <output>${driverAngle.toFixed(0)}°</output>
            </div>
            <input
              aria-label="主动轮相位角"
              type="range"
              min=${GEAR_ANGLE_MIN}
              max=${GEAR_ANGLE_MAX}
              step="1"
              .value=${String(driverAngle)}
              ?disabled=${inputLocked}
              @input=${(event: Event) =>
                this.selectAngle(
                  Number((event.currentTarget as HTMLInputElement).value),
                )}
            />
            <div class="phase-presets">
              ${PHASE_PRESETS.map(
                (angle) => html`<button
                  aria-pressed=${Math.abs(
                    driverAngle - angle,
                  ) < 0.5}
                  ?disabled=${inputLocked}
                  @click=${() => this.selectAngle(angle)}
                >
                  ${angle}°
                </button>`,
              )}
            </div>
            <p class="phase-hint">
              ${driverAngle.toFixed(0)}° ≈
              ${(driverAngle / 360).toFixed(2)} 圈 · 从正面观察
            </p>
          </section>
          <section class="fields">
            <label class="toggle">
              <input
                type="checkbox"
                .checked=${result.idlerEnabled}
                ?disabled=${inputLocked}
                @change=${(event: Event) =>
                  this.edit(
                    "idlerEnabled",
                    (event.currentTarget as HTMLInputElement).checked,
                  )}
              />
              <span class="toggle-track"></span>
              <span>加入惰轮</span>
            </label>
            ${this.slider(
              "主动轮齿数",
              "z主",
              "driverTeeth",
              GEAR_TEETH_MIN,
              GEAR_TEETH_MAX,
              "齿",
              inputLocked,
            )}
            ${this.slider(
              "惰轮齿数",
              "z惰",
              "idlerTeeth",
              GEAR_TEETH_MIN,
              GEAR_TEETH_MAX,
              "齿",
              inputLocked || !result.idlerEnabled,
            )}
            ${this.slider(
              "从动轮齿数",
              "z从",
              "drivenTeeth",
              GEAR_TEETH_MIN,
              GEAR_TEETH_MAX,
              "齿",
              inputLocked,
            )}
            ${this.slider(
              "输入转速",
              "n主",
              "inputRpm",
              GEAR_RPM_MIN,
              GEAR_RPM_MAX,
              "r/min",
              inputLocked,
            )}
          </section>
        </div>
      </div>
      <p class="note" aria-live="polite">
        ${this.unavailable
          ? "当前显示二维传动图；交互参数、相位与计算读数保持有效。"
          : ""}
        外啮合齿轮的节圆相切，齿数比等于分度圆直径比。模型用简化梯形齿展示传动关系，忽略侧隙、摩擦、弹性变形和功率损失。
      </p>
    `;
  }
}

export function registerTechGears() {
  registerTechElement("edu-tech-gears", TechGearsPanel);
}
