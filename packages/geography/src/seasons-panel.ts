import { LitElement, css, html, svg } from "lit";
import { themeFromHost } from "./core-3d.ts";
import { withErrorCard } from "./core-error-card.ts";
import { rangeError, type EduError } from "./core-errors.ts";
import { PlaybackController } from "./core-playback.ts";
import {
  validateGeographyInput,
  type GeographyComponentInput,
} from "./contracts.ts";
import {
  SEASONS_DEFAULT_PARAMS,
  SeasonsInputError,
  evaluateSeasons,
  type SeasonsParams,
  type SeasonsResult,
} from "./seasons.ts";
import { Seasons3DStage } from "./seasons-3d.ts";
import {
  geographyTokensStyles,
  registerGeographyElement,
} from "./tokens.ts";

export interface GeographySeasonsState {
  mode: "interactive" | "demo";
  frame: number;
  params: SeasonsParams;
}

export type GeographySeasonsInput =
  GeographyComponentInput<"edu-geo-seasons">;

interface SeasonsDemoFrame {
  id: string;
  label: string;
  question: string;
  params: SeasonsParams;
}

const LAST_DEMO_FRAME = 3;
const SOLSTICE_DAY = 80 + 365 / 4;
const MAP_WIDTH = 760;
const MAP_HEIGHT = 344;
const ORBIT_SUN_X = 225;
const ORBIT_SUN_Y = 172;
const ORBIT_RADIUS_X = 158;
const ORBIT_RADIUS_Y = 62;
const ORBIT_EARTH_RADIUS = 26;
const SKY_CENTER_X = 592;
const SKY_HORIZON_Y = 146;
const SKY_RADIUS = 66;
const DAYBAR_X = 468;
const DAYBAR_Y = 266;
const DAYBAR_WIDTH = 256;
const DAYBAR_HEIGHT = 14;

const DAY_PRESETS: { label: string; dayOfYear: number }[] = [
  { label: "春分", dayOfYear: 80 },
  { label: "夏至", dayOfYear: 172 },
  { label: "秋分", dayOfYear: 266 },
  { label: "冬至", dayOfYear: 355 },
];

const DEMO_FRAMES: SeasonsDemoFrame[] = [
  {
    id: "summer-north",
    label: "夏至 · 北半球",
    question: "北纬 40° 正午太阳高度高、昼长超过 12 小时；此时南半球昼长怎样？",
    params: {
      dayOfYear: 172,
      latitudeDeg: 40,
      hour: 12,
      tiltMode: "earth",
    },
  },
  {
    id: "summer-south",
    label: "同日 · 南半球",
    question: "同一天改到南纬 40°，昼长缩短到不足 12 小时，说明季节并非全球同步。",
    params: {
      dayOfYear: 172,
      latitudeDeg: -40,
      hour: 12,
      tiltMode: "earth",
    },
  },
  {
    id: "upright",
    label: "直立地轴对照",
    question: "把地轴改为直立后，太阳终年直射赤道，各纬度的昼长都回到 12 小时。",
    params: {
      dayOfYear: 172,
      latitudeDeg: 40,
      hour: 12,
      tiltMode: "upright",
    },
  },
  {
    id: "winter-north",
    label: "冬至 · 北半球",
    question: "冬至时太阳直射南半球，北纬 40° 昼短夜长；南北半球的昼长关系随之反转。",
    params: {
      dayOfYear: 355,
      latitudeDeg: 40,
      hour: 12,
      tiltMode: "earth",
    },
  },
];

const DEFAULT_STATE: GeographySeasonsState = {
  mode: "interactive",
  frame: 0,
  params: cloneSeasonsParams(SEASONS_DEFAULT_PARAMS),
};

function cloneSeasonsParams(params: SeasonsParams): SeasonsParams {
  return {
    dayOfYear: params.dayOfYear,
    latitudeDeg: params.latitudeDeg,
    hour: params.hour,
    tiltMode: params.tiltMode,
  };
}

function cloneState(state: GeographySeasonsState): GeographySeasonsState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneSeasonsParams(state.params),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function radians(degreesValue: number) {
  return (degreesValue * Math.PI) / 180;
}

function errorFromKernel(error: unknown): EduError {
  if (error instanceof SeasonsInputError) return error.eduError;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "昼夜季节参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 manifest.json 中 edu-geo-seasons 的参数范围修正输入",
    },
  );
}

function formatLatitude(latitudeDeg: number) {
  const magnitude = Math.abs(latitudeDeg);
  if (magnitude < 0.01) return "赤道";
  const value = Number.isInteger(magnitude)
    ? magnitude.toFixed(0)
    : magnitude.toFixed(1);
  return `${latitudeDeg > 0 ? "北纬" : "南纬"} ${value}°`;
}

function formatDeclination(value: number) {
  const sign = value > 0.004 ? "+" : "";
  return `${sign}${value.toFixed(1)}°`;
}

function formatHour(hour: number) {
  const totalMinutes = Math.round(clamp(hour, 0, 24) * 60);
  if (totalMinutes >= 1440) return "24:00";
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function dayLabel(dayOfYear: number) {
  const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let remaining = dayOfYear;
  let month = 0;
  while (remaining >= monthDays[month] && month < monthDays.length - 1) {
    remaining -= monthDays[month];
    month += 1;
  }
  return `${month + 1}月${remaining + 1}日`;
}

function daylightHoursLabel(result: SeasonsResult) {
  return `${result.daylightHours.toFixed(2)} h`;
}

function sunriseLabel(result: SeasonsResult) {
  if (result.polarDay) return "极昼";
  if (result.polarNight) return "极夜";
  return result.sunriseHour === null ? "—" : formatHour(result.sunriseHour);
}

function sunsetLabel(result: SeasonsResult) {
  if (result.polarDay) return "极昼";
  if (result.polarNight) return "极夜";
  return result.sunsetHour === null ? "—" : formatHour(result.sunsetHour);
}

export class SeasonsPanel extends withErrorCard(LitElement) {
  static styles = [
    geographyTokensStyles,
    css`
      * {
        box-sizing: border-box;
      }
      .panel {
        padding: 12px;
        gap: 10px;
      }
      .panel-head,
      .stage-head,
      .metric-head,
      .editor-row,
      .summary-strip,
      .demo-strip {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 12px;
      }
      .title-group {
        display: grid;
        gap: 2px;
        min-width: 0;
      }
      .scene-title {
        margin: 0;
        font-size: 19px;
        line-height: 1.3;
        letter-spacing: 0;
      }
      .scene-note {
        color: var(--_edu-muted);
        font-size: 13px;
        line-height: 1.42;
      }
      .editor {
        display: grid;
        gap: 8px;
        padding: 9px 10px;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .editor-row {
        justify-content: flex-start;
      }
      .editor-label {
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
        white-space: nowrap;
      }
      .slider-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 7px;
        width: 100%;
      }
      .slider-grid .slider {
        display: grid;
        grid-template-columns: minmax(86px, auto) minmax(76px, 1fr) 72px;
        gap: 7px;
        min-width: 0;
        min-height: 34px;
        padding: 3px 8px;
      }
      .slider-grid .slider input {
        width: 100%;
        min-width: 0;
        margin: 0;
      }
      .slider-grid output {
        text-align: right;
        white-space: nowrap;
      }
      .workspace {
        display: grid;
        grid-template-columns: minmax(0, 1.2fr) minmax(350px, 0.8fr);
        gap: 10px;
        align-items: start;
        min-width: 0;
      }
      .stage-card {
        display: grid;
        gap: 7px;
        min-width: 0;
        padding: 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 14px;
        background:
          radial-gradient(
            circle at 20% 16%,
            var(--_edu-stage-glow),
            transparent 52%
          ),
          var(--_edu-stage);
        color: var(--_edu-stage-fg);
        overflow: hidden;
      }
      .stage-title {
        color: var(--_edu-stage-fg);
        font-size: 14px;
        font-weight: 700;
      }
      .stage-3d {
        position: relative;
        height: clamp(282px, 29vw, 352px);
        overflow: hidden;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-stage);
      }
      .stage-3d > div {
        width: 100%;
        height: 100%;
      }
      .season-svg {
        display: block;
        width: 100%;
        height: clamp(282px, 29vw, 352px);
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .diagram-card {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .diagram-caption {
        fill: var(--_edu-stage-fg);
        font-family: var(--_edu-font);
        font-size: 13px;
        font-weight: 700;
      }
      .diagram-label {
        fill: var(--_edu-muted);
        font-family: var(--_edu-font);
        font-size: 11.5px;
      }
      .diagram-mono {
        fill: var(--_edu-muted);
        font-family: var(--_edu-mono);
        font-size: 11px;
        font-variant-numeric: tabular-nums;
      }
      .diagram-mono.strong {
        fill: var(--_edu-accent-text);
        font-size: 13px;
        font-weight: 700;
      }
      .orbit-track {
        fill: none;
        stroke: var(--_edu-border);
        stroke-width: 1.5;
        stroke-dasharray: 4 5;
      }
      .orbit-month {
        fill: var(--_edu-muted);
        opacity: 0.62;
      }
      .diagram-sun-halo {
        fill: var(--_edu-compare-soft);
      }
      .diagram-sun-core {
        fill: var(--_edu-compare);
        stroke: var(--_edu-stage);
        stroke-width: 1.5;
      }
      .diagram-sun-ray {
        stroke: var(--_edu-compare);
        stroke-width: 1.2;
        opacity: 0.32;
        stroke-dasharray: 4 4;
      }
      .diagram-earth-night {
        fill: var(--_edu-surface-alt);
        stroke: var(--_edu-border);
        stroke-width: 1.2;
      }
      .diagram-earth-day {
        fill: var(--_edu-range);
        opacity: 0.7;
      }
      .diagram-earth-outline {
        fill: none;
        stroke: var(--_edu-border);
        stroke-width: 1.2;
      }
      .diagram-terminator {
        stroke: var(--_edu-stage-fg);
        stroke-width: 1.4;
        opacity: 0.62;
      }
      .diagram-axis-reference {
        stroke: var(--_edu-muted);
        stroke-width: 1;
        stroke-dasharray: 4 5;
        opacity: 0.55;
      }
      .diagram-axis {
        stroke: var(--_edu-compare);
        stroke-width: 2.5;
        stroke-linecap: round;
      }
      .diagram-axis-cap {
        fill: var(--_edu-compare);
      }
      .diagram-latitude-band {
        stroke: var(--_edu-accent-bright);
        stroke-width: 2.6;
        stroke-linecap: round;
      }
      .diagram-observer {
        fill: var(--_edu-stage-fg);
      }
      .sky-dome {
        fill: var(--_edu-surface-alt);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .sky-ground {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .sky-horizon {
        stroke: var(--_edu-accent-text);
        stroke-width: 1.5;
        opacity: 0.76;
      }
      .sky-ray {
        stroke: var(--_edu-compare);
        stroke-width: 1.7;
        opacity: 0.85;
      }
      .sky-ray.night {
        stroke: var(--_edu-muted);
        opacity: 0.6;
        stroke-dasharray: 4 4;
      }
      .sky-arc {
        fill: none;
        stroke: var(--_edu-compare);
        stroke-width: 1.6;
        opacity: 0.8;
      }
      .sky-sun {
        fill: var(--_edu-compare);
        stroke: var(--_edu-stage);
        stroke-width: 2;
      }
      .sky-observer {
        fill: var(--_edu-accent-bright);
        stroke: var(--_edu-stage);
        stroke-width: 2;
      }
      .daylight-track {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .daylight-range {
        fill: var(--_edu-accent-bright);
        opacity: 0.76;
      }
      .daylight-range.polar-day {
        fill: var(--_edu-done);
        opacity: 0.86;
      }
      .daylight-marker {
        stroke: var(--_edu-compare);
        stroke-width: 2.4;
        stroke-linecap: round;
      }
      .daylight-tick {
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .right-stack {
        display: grid;
        gap: 8px;
        min-width: 0;
      }
      .metrics-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px;
      }
      .metric-card,
      .hemisphere-card {
        display: grid;
        gap: 5px;
        min-width: 0;
        padding: 8px 9px;
        border: 1px solid var(--_edu-border);
        border-radius: 11px;
        background: var(--_edu-control-bg);
      }
      .metric-card.declination {
        border-left: 4px solid var(--_edu-compare);
      }
      .metric-card.altitude {
        border-left: 4px solid var(--_edu-range);
      }
      .metric-card.daylight {
        border-left: 4px solid var(--_edu-accent-bright);
      }
      .metric-card.sun-times {
        border-left: 4px solid var(--_edu-done);
      }
      .metric-title {
        color: var(--_edu-muted);
        font-size: 11.5px;
        font-weight: 700;
      }
      .metric-chip {
        color: var(--_edu-accent-text);
        font-size: 11px;
        font-weight: 700;
        text-align: right;
      }
      .metric-value {
        color: var(--_edu-text);
        font-family: var(--_edu-mono);
        font-size: 24px;
        font-weight: 800;
        line-height: 1;
        font-variant-numeric: tabular-nums;
      }
      .metric-note {
        color: var(--_edu-muted);
        font-size: 11.5px;
        line-height: 1.35;
      }
      .sun-time-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .sun-time {
        display: grid;
        gap: 1px;
      }
      .sun-time small {
        color: var(--_edu-muted);
        font-size: 10.5px;
      }
      .sun-time output {
        font-size: 16px;
        line-height: 1.2;
      }
      .hemisphere-card {
        gap: 7px;
      }
      .hemisphere-title {
        font-size: 13px;
        font-weight: 700;
      }
      .hemisphere-rows {
        display: grid;
        gap: 6px;
      }
      .compare-row {
        display: grid;
        grid-template-columns: 68px minmax(0, 1fr) 54px;
        gap: 7px;
        align-items: center;
        font-size: 11.5px;
        color: var(--_edu-muted);
      }
      .compare-row output {
        text-align: right;
        font-size: 12px;
        color: var(--_edu-text);
      }
      .compare-track {
        height: 8px;
        border-radius: 999px;
        border: 1px solid var(--_edu-border);
        background: var(--_edu-surface);
        overflow: hidden;
      }
      .compare-fill {
        display: block;
        height: 100%;
        border-radius: inherit;
      }
      .compare-fill.north {
        background: var(--_edu-range);
      }
      .compare-fill.south {
        background: var(--_edu-compare);
      }
      .hemisphere-difference {
        color: var(--_edu-accent-text);
        font-size: 12px;
        font-weight: 700;
      }
      .summary-strip {
        align-items: flex-start;
        padding: 9px 12px;
        border: 1px solid var(--_edu-border);
        border-left: 4px solid var(--_edu-done);
        border-radius: 10px;
        background: var(--_edu-control-bg);
        font-size: 13px;
        line-height: 1.48;
      }
      .model-note {
        color: var(--_edu-muted);
        font-size: 11.5px;
        line-height: 1.4;
      }
      .demo-strip {
        padding: 9px 11px;
        border: 1px solid var(--_edu-border);
        border-radius: 11px;
        background: var(--_edu-accent-soft);
      }
      .demo-copy {
        display: grid;
        gap: 2px;
        flex: 1 1 430px;
        min-width: 0;
      }
      .demo-copy strong {
        font-size: 14px;
      }
      .demo-question {
        color: var(--_edu-muted);
        font-size: 12.5px;
        line-height: 1.44;
      }
      .demo-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      :host([data-classroom]) .panel {
        padding: 8px 12px;
        gap: 6px;
      }
      :host([data-classroom]) .scene-title {
        font-size: 21px;
      }
      :host([data-classroom]) .scene-note,
      :host([data-classroom]) .demo-question,
      :host([data-classroom]) .summary-strip,
      :host([data-classroom]) .model-note {
        font-size: 16px;
      }
      :host([data-classroom]) .editor {
        gap: 5px;
        padding: 6px 8px;
      }
      :host([data-classroom]) .slider-grid .slider {
        min-height: 40px;
        font-size: 15px;
      }
      :host([data-classroom]) .stage-3d,
      :host([data-classroom]) .season-svg {
        height: clamp(238px, 23vw, 286px);
      }
      :host([data-classroom]) .stage-title,
      :host([data-classroom]) .metric-title,
      :host([data-classroom]) .hemisphere-title {
        font-size: 16px;
      }
      :host([data-classroom]) .metric-value {
        font-size: 27px;
      }
      :host([data-classroom]) .metric-note,
      :host([data-classroom]) .metric-chip,
      :host([data-classroom]) .hemisphere-difference,
      :host([data-classroom]) .compare-row {
        font-size: 15px;
      }
      :host([data-classroom]) .sun-time output {
        font-size: 20px;
      }
      :host([data-classroom]) .metric-card,
      :host([data-classroom]) .hemisphere-card {
        padding: 6px 8px;
        gap: 4px;
      }
      :host([data-classroom]) .metrics-grid {
        gap: 6px;
      }
      :host([data-classroom]) .right-stack {
        gap: 6px;
      }
      :host([data-classroom]) .workspace {
        grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
      }
      :host([data-classroom]) .diagram-caption {
        font-size: 17px;
      }
      :host([data-classroom]) .diagram-label,
      :host([data-classroom]) .diagram-mono {
        font-size: 16px;
      }
      :host([data-classroom]) .diagram-mono.strong {
        font-size: 18px;
      }
      @container (max-width: 980px) {
        .workspace {
          grid-template-columns: 1fr;
        }
      }
      @container (max-width: 700px) {
        .slider-grid {
          grid-template-columns: 1fr;
        }
        :host([data-classroom]) .workspace {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    view3d: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: SeasonsParams;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: GeographySeasonsInput | null = null;
  private baseline: GeographySeasonsState = cloneState(DEFAULT_STATE);
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage3d?: Seasons3DStage;
  private themeObs?: MutationObserver;
  private lastResult?: SeasonsResult;
  private disposed = false;
  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = DEFAULT_STATE.mode;
    this.frame = DEFAULT_STATE.frame;
    this.params = cloneSeasonsParams(DEFAULT_STATE.params);
    this.view3d = true;
    this.webglFailed = false;
  }

  private get controlled() {
    return !!this.source?.state;
  }

  get playing() {
    return this.playback.playing || this.waitingForHost;
  }

  private emit(
    kind: "intent" | "change" | "error",
    action: string,
    payload: unknown,
  ) {
    this.dispatchEvent(
      new CustomEvent(`edu:${kind}`, {
        bubbles: true,
        composed: true,
        detail: {
          version: 1,
          id: this.source?.id ?? this.id ?? "edu-geo-seasons",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): GeographySeasonsState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: cloneSeasonsParams(this.params),
    };
  }

  private setWaitingForHost(frame: number | null) {
    if (
      this.pendingFrame === frame &&
      this.waitingForHost === (frame !== null)
    ) {
      return;
    }
    this.pendingFrame = frame;
    this.waitingForHost = frame !== null;
    this.requestUpdate();
  }

  private applyState(next: GeographySeasonsState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = cloneSeasonsParams(next.params);
  }

  private stateError(state: GeographySeasonsState): EduError | null {
    if (state.mode !== "interactive" && state.mode !== "demo") {
      return rangeError("state.mode", "只能是 interactive 或 demo", {
        received: state.mode,
        hint: "把 state.mode 设为 interactive 或 demo",
      });
    }
    if (
      !Number.isInteger(state.frame) ||
      state.frame < 0 ||
      state.frame > LAST_DEMO_FRAME
    ) {
      return rangeError(
        "state.frame",
        `须为 0–${LAST_DEMO_FRAME} 的整数`,
        {
          expected: { type: "integer", min: 0, max: LAST_DEMO_FRAME },
          received: state.frame,
          hint: `把 state.frame 设为 0–${LAST_DEMO_FRAME} 的演示步骤序号`,
        },
      );
    }
    try {
      evaluateSeasons(state.params);
      return null;
    } catch (error) {
      return errorFromKernel(error);
    }
  }

  set input(value: GeographySeasonsInput) {
    const err = validateGeographyInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const params = (value.state?.params ?? value.data) as SeasonsParams;
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    const stateErr = this.stateError({
      mode: nextMode,
      frame: nextFrame,
      params,
    });
    if (stateErr) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        stateErr.path === "state.frame" ? "validate" : "range",
        stateErr,
      );
      return;
    }

    const firstSource = !this.source;
    const continuingControlledPlay =
      this.waitingForHost &&
      !!value.state &&
      this.pendingFrame === nextFrame &&
      nextMode === "demo";
    if (!continuingControlledPlay) {
      this.pause();
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }
    if (firstSource) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: cloneSeasonsParams(params),
      };
    }
    this.source = structuredClone(value);
    this.applyState({
      mode: nextMode,
      frame: nextFrame,
      params,
    });
    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: GeographySeasonsState) {
    try {
      evaluateSeasons(next.params);
    } catch (error) {
      this.emit("error", "range", errorFromKernel(error));
      return;
    }
    if (this.controlled) {
      this.emit("intent", action, cloneState(next));
      return;
    }
    this.applyState(next);
    this.emit("change", action, this.snapshot());
  }

  private advanceDemo(): boolean {
    if (this.mode !== "demo" || this.frame >= LAST_DEMO_FRAME) return false;
    const frame = this.frame + 1;
    const params = cloneSeasonsParams(DEMO_FRAMES[frame].params);
    if (this.controlled) {
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", { mode: "demo", frame, params });
      return false;
    }
    this.commit("seek", { mode: "demo", frame, params });
    return frame < LAST_DEMO_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode) {
      return;
    }
    this.pause();
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo"
          ? cloneSeasonsParams(DEMO_FRAMES[0].params)
          : cloneSeasonsParams(this.params),
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_DEMO_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: cloneSeasonsParams(DEMO_FRAMES[nextFrame].params),
    });
  }

  play() {
    if (this.mode !== "demo" || !this.isConnected || this.playing) return;
    if (this.controlled) {
      if (this.frame >= LAST_DEMO_FRAME) {
        this.setWaitingForHost(0);
        this.emit("intent", "seek", {
          mode: "demo",
          frame: 0,
          params: cloneSeasonsParams(DEMO_FRAMES[0].params),
        });
        return;
      }
      this.playback.play();
      return;
    }
    if (this.frame >= LAST_DEMO_FRAME) this.seek(0);
    this.playback.play();
  }

  pause() {
    this.playback.pause();
    if (this.waitingForHost || this.pendingFrame !== null) {
      this.waitingForHost = false;
      this.pendingFrame = null;
      this.requestUpdate();
    }
  }

  reset() {
    this.pause();
    if (this.controlled) {
      this.emit("intent", "reset", cloneState(this.baseline));
      return;
    }
    this.commit("reset", cloneState(this.baseline));
  }

  restore(state: GeographySeasonsState) {
    this.pause();
    const cloned = cloneState(state);
    const err = this.stateError(cloned);
    if (err) {
      this.emit("error", "restore", err);
      return;
    }
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: cloned,
      }) as GeographySeasonsInput;
      return;
    }
    this.commit("restore", cloned);
  }

  private chooseDay(dayOfYear: number) {
    if (this.mode !== "interactive") return;
    const nextDay = clamp(Math.round(dayOfYear), 0, 364);
    if (nextDay === this.params.dayOfYear) return;
    this.pause();
    this.commit("day", {
      mode: "interactive",
      frame: 0,
      params: { ...cloneSeasonsParams(this.params), dayOfYear: nextDay },
    });
  }

  private chooseLatitude(rawValue: number) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const latitudeDeg = clamp(Math.round(rawValue), -90, 90);
    if (latitudeDeg === this.params.latitudeDeg) return;
    this.pause();
    this.commit("latitude", {
      mode: "interactive",
      frame: 0,
      params: { ...cloneSeasonsParams(this.params), latitudeDeg },
    });
  }

  private chooseHour(rawValue: number) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const hour = clamp(Math.round(rawValue * 4) / 4, 0, 24);
    if (hour === this.params.hour) return;
    this.pause();
    this.commit("hour", {
      mode: "interactive",
      frame: 0,
      params: { ...cloneSeasonsParams(this.params), hour },
    });
  }

  private chooseTiltMode(tiltMode: SeasonsParams["tiltMode"]) {
    if (
      this.mode !== "interactive" ||
      tiltMode === this.params.tiltMode
    ) {
      return;
    }
    this.pause();
    this.commit("tilt", {
      mode: "interactive",
      frame: 0,
      params: { ...cloneSeasonsParams(this.params), tiltMode },
    });
  }

  private sync3D() {
    if (!this.view3d || this.webglFailed || this.disposed) {
      this.stage3d?.dispose();
      this.stage3d = undefined;
      return;
    }
    const host = this.renderRoot.querySelector(
      "[data-edu-3d]",
    ) as HTMLElement | null;
    if (!host) return;
    if (!this.stage3d) {
      try {
        this.stage3d = new Seasons3DStage(host, themeFromHost(this), {
          on2D: () => {
            this.view3d = false;
          },
        });
      } catch {
        host.replaceChildren();
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastResult) this.stage3d.setData(this.lastResult);
  }

  private observeTheme() {
    if (this.themeObs) return;
    this.themeObs = new MutationObserver(() =>
      this.stage3d?.setTheme(themeFromHost(this)),
    );
    this.themeObs.observe(this, {
      attributes: true,
      attributeFilter: ["theme"],
    });
  }

  private cleanupRuntime() {
    this.pause();
    this.stage3d?.dispose();
    this.stage3d = undefined;
    this.themeObs?.disconnect();
    this.themeObs = undefined;
  }

  protected firstUpdated() {
    this.observeTheme();
    this.sync3D();
  }

  protected updated() {
    if (!this.disposed) this.sync3D();
  }

  connectedCallback() {
    super.connectedCallback();
    this.disposed = false;
    this.observeTheme();
    this.sync3D();
  }

  disconnectedCallback() {
    this.cleanupRuntime();
    super.disconnectedCallback();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.cleanupRuntime();
  }

  private renderEditor(params: SeasonsParams) {
    return html`
      <section class="editor" data-seasons-controls aria-label="昼夜季节参数">
        <div class="editor-row">
          <span class="editor-label">日期快捷</span>
          <div class="group" role="group" aria-label="日期快捷预设">
            ${DAY_PRESETS.map(
              (preset) => html`
                <button
                  data-seasons-preset=${preset.dayOfYear}
                  aria-pressed=${String(
                    params.dayOfYear === preset.dayOfYear,
                  )}
                  @click=${() => this.chooseDay(preset.dayOfYear)}
                >
                  ${preset.label}
                </button>
              `,
            )}
          </div>
          <span class="editor-label">地轴对照</span>
          <div class="seg" role="group" aria-label="地轴模式">
            <button
              data-seasons-tilt="earth"
              aria-pressed=${String(params.tiltMode === "earth")}
              @click=${() => this.chooseTiltMode("earth")}
            >
              真实地轴
            </button>
            <button
              data-seasons-tilt="upright"
              aria-pressed=${String(params.tiltMode === "upright")}
              @click=${() => this.chooseTiltMode("upright")}
            >
              直立对照
            </button>
          </div>
        </div>
        <div class="slider-grid">
          <label class="slider">
            <span>年内日期</span>
            <input
              class="edu-range"
              type="range"
              min="0"
              max="364"
              step="1"
              aria-label="年内日期"
              data-seasons-input="day"
              .value=${String(params.dayOfYear)}
              @input=${(event: Event) =>
                this.chooseDay(
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output data-seasons-day-output>
              ${dayLabel(params.dayOfYear)}
            </output>
          </label>
          <label class="slider">
            <span>观察纬度</span>
            <input
              class="edu-range"
              type="range"
              min="-90"
              max="90"
              step="1"
              aria-label="观察纬度"
              data-seasons-input="latitude"
              .value=${String(params.latitudeDeg)}
              @input=${(event: Event) =>
                this.chooseLatitude(
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output data-seasons-latitude-output>
              ${formatLatitude(params.latitudeDeg)}
            </output>
          </label>
          <label class="slider">
            <span>地方太阳时</span>
            <input
              class="edu-range"
              type="range"
              min="0"
              max="24"
              step="0.25"
              aria-label="地方太阳时"
              data-seasons-input="hour"
              .value=${String(params.hour)}
              @input=${(event: Event) =>
                this.chooseHour(
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output data-seasons-hour-output>
              ${formatHour(params.hour)}
            </output>
          </label>
        </div>
      </section>
    `;
  }

  private renderDemoStrip(frame: number) {
    const current = DEMO_FRAMES[frame] ?? DEMO_FRAMES[0];
    return html`
      <div
        class="demo-strip"
        data-seasons-demo
        data-seasons-frame=${frame}
        data-seasons-frame-id=${current.id}
      >
        <div class="demo-copy">
          <div class="group">
            <span class="step-counter">
              步骤 ${frame + 1} / ${DEMO_FRAMES.length}
            </span>
            <strong>${current.label}</strong>
          </div>
          <span class="demo-question">${current.question}</span>
        </div>
        <div class="demo-controls" role="group" aria-label="演示播放控制">
          <button
            data-seasons-step="prev"
            ?disabled=${frame <= 0}
            @click=${() => {
              this.pause();
              this.seek(frame - 1);
            }}
          >
            上一步
          </button>
          <button
            class="primary"
            data-seasons-step="play"
            @click=${() => (this.playing ? this.pause() : this.play())}
          >
            ${this.playing ? "暂停" : "播放"}
          </button>
          <button
            data-seasons-step="next"
            ?disabled=${frame >= LAST_DEMO_FRAME}
            @click=${() => {
              this.pause();
              this.seek(frame + 1);
            }}
          >
            下一步
          </button>
        </div>
      </div>
    `;
  }

  private render2D(result: SeasonsResult) {
    const { dayOfYear, latitudeDeg, hour, tiltMode } = result.params;
    const phase =
      (Math.PI * 2 * (dayOfYear - SOLSTICE_DAY)) / 365;
    const earthX = ORBIT_SUN_X - Math.cos(phase) * ORBIT_RADIUS_X;
    const earthY = ORBIT_SUN_Y + Math.sin(phase) * ORBIT_RADIUS_Y;

    const sunDx = ORBIT_SUN_X - earthX;
    const sunDy = ORBIT_SUN_Y - earthY;
    const normalAngle = Math.atan2(sunDy, sunDx);
    const dayArcPoints: string[] = [];
    for (let index = 0; index <= 24; index++) {
      const angle = normalAngle - Math.PI / 2 + (index / 24) * Math.PI;
      dayArcPoints.push(
        `${(earthX + Math.cos(angle) * ORBIT_EARTH_RADIUS).toFixed(2)} ${(
          earthY +
          Math.sin(angle) * ORBIT_EARTH_RADIUS
        ).toFixed(2)}`,
      );
    }
    const dayPath = `M ${earthX.toFixed(2)} ${earthY.toFixed(2)} L ${dayArcPoints.join(" L ")} Z`;
    const terminatorX1 =
      earthX + Math.cos(normalAngle + Math.PI / 2) * ORBIT_EARTH_RADIUS;
    const terminatorY1 =
      earthY + Math.sin(normalAngle + Math.PI / 2) * ORBIT_EARTH_RADIUS;
    const terminatorX2 =
      earthX + Math.cos(normalAngle - Math.PI / 2) * ORBIT_EARTH_RADIUS;
    const terminatorY2 =
      earthY + Math.sin(normalAngle - Math.PI / 2) * ORBIT_EARTH_RADIUS;

    const tiltDeg = tiltMode === "earth" ? 23.44 : 0;
    const tiltRad = radians(tiltDeg);
    const axisUnitX = Math.sin(tiltRad);
    const axisUnitY = -Math.cos(tiltRad);
    const axisPerpX = Math.cos(tiltRad);
    const axisPerpY = Math.sin(tiltRad);
    const axisLength = 49;
    const northX = earthX + axisUnitX * axisLength;
    const northY = earthY + axisUnitY * axisLength;
    const southX = earthX - axisUnitX * axisLength;
    const southY = earthY - axisUnitY * axisLength;
    const latitudeRad = radians(latitudeDeg);
    const bandOffset =
      Math.sin(latitudeRad) * ORBIT_EARTH_RADIUS;
    const bandHalf =
      Math.cos(latitudeRad) * ORBIT_EARTH_RADIUS;
    const bandCenterX = earthX + axisUnitX * bandOffset;
    const bandCenterY = earthY + axisUnitY * bandOffset;
    const bandX1 = bandCenterX - axisPerpX * bandHalf;
    const bandY1 = bandCenterY - axisPerpY * bandHalf;
    const bandX2 = bandCenterX + axisPerpX * bandHalf;
    const bandY2 = bandCenterY + axisPerpY * bandHalf;

    const altitudeRad = radians(clamp(result.solarAltitudeDeg, -90, 90));
    const skySunX = SKY_CENTER_X + Math.cos(altitudeRad) * SKY_RADIUS;
    const skySunY = SKY_HORIZON_Y - Math.sin(altitudeRad) * SKY_RADIUS;
    const arcRadius = 24;
    const arcStartX = SKY_CENTER_X + arcRadius;
    const arcEndX = SKY_CENTER_X + Math.cos(altitudeRad) * arcRadius;
    const arcEndY = SKY_HORIZON_Y - Math.sin(altitudeRad) * arcRadius;
    const arcSweep = result.solarAltitudeDeg >= 0 ? 0 : 1;
    const showArc = Math.abs(result.solarAltitudeDeg) > 3;

    const daylightStart = result.polarDay
      ? 0
      : result.polarNight
        ? hour
        : result.sunriseHour ?? 0;
    const daylightEnd = result.polarDay
      ? 24
      : result.polarNight
        ? hour
        : result.sunsetHour ?? 0;
    const rangeX = DAYBAR_X + (daylightStart / 24) * DAYBAR_WIDTH;
    const rangeWidth =
      ((daylightEnd - daylightStart) / 24) * DAYBAR_WIDTH;
    const markerX = DAYBAR_X + (hour / 24) * DAYBAR_WIDTH;
    return html`
      <svg
        class="season-svg"
        data-seasons-2d
        viewBox=${`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        role="img"
        aria-label="昼夜与季节二维图解"
      >
        <rect
          class="diagram-card"
          x="12"
          y="12"
          width="414"
          height="320"
          rx="10"
        ></rect>
        <text class="diagram-caption" x="26" y="31">
          公转轨道与固定地轴
        </text>
        <ellipse
          class="orbit-track"
          cx=${ORBIT_SUN_X}
          cy=${ORBIT_SUN_Y}
          rx=${ORBIT_RADIUS_X}
          ry=${ORBIT_RADIUS_Y}
        ></ellipse>
        ${Array.from({ length: 12 }, (_, month) => {
          const angle = (month / 12) * Math.PI * 2;
          return svg`<circle
            class="orbit-month"
            cx=${ORBIT_SUN_X - Math.cos(angle) * ORBIT_RADIUS_X}
            cy=${ORBIT_SUN_Y + Math.sin(angle) * ORBIT_RADIUS_Y}
            r="2.2"
          ></circle>`;
        })}
        <line
          class="diagram-sun-ray"
          x1=${ORBIT_SUN_X}
          y1=${ORBIT_SUN_Y}
          x2=${earthX}
          y2=${earthY}
        ></line>
        <circle
          class="diagram-sun-halo"
          cx=${ORBIT_SUN_X}
          cy=${ORBIT_SUN_Y}
          r="42"
        ></circle>
        <circle
          class="diagram-sun-core"
          cx=${ORBIT_SUN_X}
          cy=${ORBIT_SUN_Y}
          r="27"
        ></circle>
        <text
          class="diagram-label"
          x=${ORBIT_SUN_X}
          y=${ORBIT_SUN_Y + 4}
          text-anchor="middle"
        >
          太阳
        </text>

        <line
          class="diagram-axis-reference"
          x1=${earthX}
          y1=${earthY - 58}
          x2=${earthX}
          y2=${earthY + 44}
        ></line>
        <line
          class="diagram-axis"
          x1=${southX}
          y1=${southY}
          x2=${northX}
          y2=${northY}
        ></line>
        <circle
          class="diagram-axis-cap"
          cx=${northX}
          cy=${northY}
          r="4.2"
        ></circle>
        <circle
          class="diagram-earth-night"
          cx=${earthX}
          cy=${earthY}
          r=${ORBIT_EARTH_RADIUS}
        ></circle>
        <path class="diagram-earth-day" d=${dayPath}></path>
        <line
          class="diagram-terminator"
          x1=${terminatorX1}
          y1=${terminatorY1}
          x2=${terminatorX2}
          y2=${terminatorY2}
        ></line>
        <circle
          class="diagram-earth-outline"
          cx=${earthX}
          cy=${earthY}
          r=${ORBIT_EARTH_RADIUS}
        ></circle>
        ${bandHalf > 0.5
          ? svg`<line
              class="diagram-latitude-band"
              x1=${bandX1}
              y1=${bandY1}
              x2=${bandX2}
              y2=${bandY2}
            ></line>`
          : ""}
        <text
          class="diagram-label"
          x=${clamp(northX + 12, 34, 385)}
          y=${clamp(northY - 2, 54, 300)}
        >
          地轴 ${tiltDeg === 0 ? "0°" : "23.4°"}
        </text>
        <text
          class="diagram-mono"
          x=${clamp(earthX - 40, 24, 342)}
          y=${clamp(earthY + 48, 250, 310)}
        >
          ${dayLabel(dayOfYear)} · 直射${result.directLatitudeLabel}
        </text>
        <text class="diagram-label" x="28" y="320">
          地轴方向保持不变，地球沿轨道公转
        </text>

        <rect
          class="diagram-card"
          x="438"
          y="12"
          width="310"
          height="208"
          rx="10"
        ></rect>
        <text class="diagram-caption" x="454" y="31">
          当地太阳高度角
        </text>
        <rect
          class="sky-ground"
          x=${SKY_CENTER_X - SKY_RADIUS - 8}
          y=${SKY_HORIZON_Y}
          width=${(SKY_RADIUS + 8) * 2}
          height="58"
          rx="7"
        ></rect>
        <path
          class="sky-dome"
          d=${`M ${SKY_CENTER_X - SKY_RADIUS} ${SKY_HORIZON_Y} A ${SKY_RADIUS} ${SKY_RADIUS} 0 0 1 ${SKY_CENTER_X + SKY_RADIUS} ${SKY_HORIZON_Y} Z`}
        ></path>
        <line
          class="sky-horizon"
          x1=${SKY_CENTER_X - SKY_RADIUS - 8}
          y1=${SKY_HORIZON_Y}
          x2=${SKY_CENTER_X + SKY_RADIUS + 8}
          y2=${SKY_HORIZON_Y}
        ></line>
        <line
          class="sky-ray ${result.solarAltitudeDeg < 0 ? "night" : ""}"
          x1=${SKY_CENTER_X}
          y1=${SKY_HORIZON_Y}
          x2=${skySunX}
          y2=${skySunY}
        ></line>
        ${showArc
          ? svg`<path
              class="sky-arc"
              d=${`M ${arcStartX} ${SKY_HORIZON_Y} A ${arcRadius} ${arcRadius} 0 0 ${arcSweep} ${arcEndX} ${arcEndY}`}
            ></path>`
          : ""}
        <circle
          class="sky-observer"
          cx=${SKY_CENTER_X}
          cy=${SKY_HORIZON_Y}
          r="4"
        ></circle>
        <circle
          class="sky-sun"
          cx=${skySunX}
          cy=${skySunY}
          r="8"
        ></circle>
        <text
          class="diagram-mono strong"
          x="454"
          y="205"
        >
          ${result.solarAltitudeDeg.toFixed(1)}°
        </text>
        <text class="diagram-label" x="520" y="205">
          ${result.solarAltitudeDeg >= 0 ? "地平线上" : "地平线下"} ·
          ${formatLatitude(latitudeDeg)}
        </text>

        <rect
          class="diagram-card"
          x="438"
          y="232"
          width="310"
          height="100"
          rx="10"
        ></rect>
        <text class="diagram-caption" x="454" y="252">
          昼长与地方太阳时
        </text>
        <rect
          class="daylight-track"
          x=${DAYBAR_X}
          y=${DAYBAR_Y}
          width=${DAYBAR_WIDTH}
          height=${DAYBAR_HEIGHT}
          rx="7"
        ></rect>
        ${rangeWidth > 0.2
          ? svg`<rect
              class="daylight-range ${result.polarDay ? "polar-day" : ""}"
              x=${rangeX}
              y=${DAYBAR_Y}
              width=${rangeWidth}
              height=${DAYBAR_HEIGHT}
              rx="7"
            ></rect>`
          : ""}
        ${[0, 6, 12, 18, 24].map((tick) => {
          const tickX = DAYBAR_X + (tick / 24) * DAYBAR_WIDTH;
          return svg`
            <line
              class="daylight-tick"
              x1=${tickX}
              y1=${DAYBAR_Y + DAYBAR_HEIGHT}
              x2=${tickX}
              y2=${DAYBAR_Y + DAYBAR_HEIGHT + 5}
            ></line>
            <text
              class="diagram-mono"
              x=${tickX}
              y=${DAYBAR_Y + 29}
              text-anchor="middle"
            >
              ${tick}
            </text>
          `;
        })}
        <line
          class="daylight-marker"
          x1=${markerX}
          y1=${DAYBAR_Y - 6}
          x2=${markerX}
          y2=${DAYBAR_Y + DAYBAR_HEIGHT + 8}
        ></line>
        <text
          class="diagram-mono strong"
          x=${DAYBAR_X}
          y=${DAYBAR_Y + 52}
        >
          昼长 ${result.daylightHours.toFixed(1)} h
        </text>
        <text
          class="diagram-label"
          x=${DAYBAR_X + DAYBAR_WIDTH}
          y=${DAYBAR_Y + 52}
          text-anchor="end"
        >
          当前 ${formatHour(hour)}
        </text>
      </svg>
    `;
  }

  render() {
    const result = evaluateSeasons(this.params);
    this.lastResult = result;
    const absLatitude = Math.abs(result.params.latitudeDeg);
    const north = evaluateSeasons({
      ...cloneSeasonsParams(result.params),
      latitudeDeg: absLatitude,
    });
    const south = evaluateSeasons({
      ...cloneSeasonsParams(result.params),
      latitudeDeg: -absLatitude,
    });
    const interactive = this.mode === "interactive";
    const daylightDifference =
      north.daylightHours - south.daylightHours;
    const northWidth = clamp(north.daylightHours / 24, 0, 1) * 100;
    const southWidth = clamp(south.daylightHours / 24, 0, 1) * 100;
    const differenceText =
      Math.abs(daylightDifference) < 0.05
        ? "两半球昼长相等"
        : daylightDifference > 0
          ? `北半球多 ${daylightDifference.toFixed(1)} h`
          : `南半球多 ${(-daylightDifference).toFixed(1)} h`;

    return html`
      <div class="panel" data-geo-seasons-panel>
        <div class="panel-head">
          <div class="title-group">
            <h2 class="scene-title">昼夜长短与季节变化</h2>
            <div class="scene-note">
              调节日期、观察纬度与地方太阳时，对照真实地轴和直立地轴下的受光、昼长与太阳高度。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-seasons-mode="interactive"
                aria-pressed=${String(this.mode === "interactive")}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-seasons-mode="demo"
                aria-pressed=${String(this.mode === "demo")}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-seasons-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${interactive
          ? this.renderEditor(this.params)
          : this.renderDemoStrip(this.frame)}

        <div class="workspace">
          <section class="stage-card">
            <div class="stage-head">
              <span class="stage-title">
                ${dayLabel(result.params.dayOfYear)} · ${formatLatitude(
                  result.params.latitudeDeg,
                )}
                · ${formatHour(result.params.hour)}
              </span>
              <div class="seg" role="group" aria-label="视图切换">
                <button
                  data-seasons-view="3d"
                  aria-pressed=${String(
                    this.view3d && !this.webglFailed,
                  )}
                  @click=${() => {
                    this.view3d = true;
                  }}
                >
                  3D 公转
                </button>
                <button
                  data-seasons-view="2d"
                  aria-pressed=${String(
                    !this.view3d || this.webglFailed,
                  )}
                  @click=${() => {
                    this.view3d = false;
                  }}
                >
                  2D 图解
                </button>
              </div>
            </div>
            ${this.view3d && !this.webglFailed
              ? html`<div class="stage-3d">
                  <div data-edu-3d></div>
                </div>`
              : this.render2D(result)}
          </section>

          <div class="right-stack">
            <div class="metrics-grid">
              <section
                class="metric-card declination"
                data-seasons-declination=${result.declinationDeg.toFixed(2)}
              >
                <div class="metric-head">
                  <span class="metric-title">太阳赤纬</span>
                  <span class="metric-chip">
                    ${result.directLatitudeLabel}
                  </span>
                </div>
                <output class="metric-value">
                  ${formatDeclination(result.declinationDeg)}
                </output>
                <span class="metric-note">
                  ${result.params.tiltMode === "upright"
                    ? "直立地轴：赤纬恒为 0°"
                    : "地轴倾斜决定直射点"}
                </span>
              </section>

              <section
                class="metric-card altitude"
                data-seasons-altitude=${result.solarAltitudeDeg.toFixed(2)}
              >
                <div class="metric-head">
                  <span class="metric-title">太阳高度</span>
                  <span class="metric-chip">
                    ${result.solarAltitudeDeg >= 0 ? "地平线上" : "地平线下"}
                  </span>
                </div>
                <output class="metric-value" data-seasons-altitude-output>
                  ${result.solarAltitudeDeg.toFixed(1)}°
                </output>
                <span class="metric-note">
                  时角 ${result.hourAngleDeg.toFixed(0)}°
                </span>
              </section>

              <section
                class="metric-card daylight"
                data-seasons-daylight=${result.daylightHours.toFixed(3)}
              >
                <div class="metric-head">
                  <span class="metric-title">昼长</span>
                  <span class="metric-chip">
                    ${((result.daylightHours / 24) * 100).toFixed(0)}% 全天
                  </span>
                </div>
                <output class="metric-value" data-seasons-daylight-output>
                  ${daylightHoursLabel(result)}
                </output>
                <span class="metric-note">
                  ${result.polarDay
                    ? "极昼：太阳整日不落"
                    : result.polarNight
                      ? "极夜：太阳整日不升"
                      : "由日出、日落时角计算"}
                </span>
              </section>

              <section class="metric-card sun-times">
                <div class="metric-head">
                  <span class="metric-title">日出 / 日落</span>
                  <span class="metric-chip">地方太阳时</span>
                </div>
                <div class="sun-time-grid">
                  <div class="sun-time">
                    <small>日出</small>
                    <output data-seasons-sunrise>
                      ${sunriseLabel(result)}
                    </output>
                  </div>
                  <div class="sun-time">
                    <small>日落</small>
                    <output data-seasons-sunset>
                      ${sunsetLabel(result)}
                    </output>
                  </div>
                </div>
                <span class="metric-note">
                  正午地方太阳时 12:00
                </span>
              </section>
            </div>

            <section
              class="hemisphere-card"
              data-seasons-hemisphere-diff=${daylightDifference.toFixed(3)}
            >
              <div class="metric-head">
                <span class="hemisphere-title">南北半球昼长对照</span>
                <span class="metric-chip">
                  纬度 ±${absLatitude.toFixed(0)}°
                </span>
              </div>
              <div class="hemisphere-rows">
                <div class="compare-row">
                  <span>北纬 ${absLatitude.toFixed(0)}°</span>
                  <span class="compare-track">
                    <span
                      class="compare-fill north"
                      style=${`width:${northWidth.toFixed(1)}%`}
                    ></span>
                  </span>
                  <output>${north.daylightHours.toFixed(1)} h</output>
                </div>
                <div class="compare-row">
                  <span>南纬 ${absLatitude.toFixed(0)}°</span>
                  <span class="compare-track">
                    <span
                      class="compare-fill south"
                      style=${`width:${southWidth.toFixed(1)}%`}
                    ></span>
                  </span>
                  <output>${south.daylightHours.toFixed(1)} h</output>
                </div>
              </div>
              <div class="hemisphere-difference">
                ${differenceText} · ${result.seasonLabel}
              </div>
            </section>
          </div>
        </div>

        <div
          class="summary-strip"
          data-seasons-summary
          aria-live="polite"
        >
          <strong>${result.summary}</strong>
        </div>
        <div class="model-note">
          均匀公转教学近似 · 季节由地轴倾斜与公转产生，不由日地距离驱动；太阳与地球比例经过示意化。
        </div>
      </div>
    `;
  }
}

export function registerGeographySeasons() {
  registerGeographyElement("edu-geo-seasons", SeasonsPanel);
}
