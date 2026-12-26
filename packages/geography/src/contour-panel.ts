import { LitElement, html } from "lit";
import { themeFromHost } from "@cleverfengliang/core/3d";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import { PlaybackController } from "@cleverfengliang/core/playback";
import {
  validateGeographyInput,
  type GeographyComponentInput,
} from "./contracts.ts";
import {
  CONTOUR_DEFAULT_PARAMS,
  CONTOUR_GRID_SIZE,
  CONTOUR_INTERVALS_M,
  ContourInputError,
  cloneContourParams,
  evaluateContour,
  type ContourHill,
  type ContourIntervalM,
  type ContourParams,
  type ContourResult,
} from "./contour.ts";
import {
  Contour3DStage,
  type ContourEndpoint,
} from "./contour-3d.ts";
import { geographyTokensStyles, registerGeographyElement } from "./tokens.ts";
import { contourStyles } from "./contour-styles.ts";
import {
  MAP_PAD,
  MAP_PLOT,
  MAP_SIZE,
  renderContourDemoStrip,
  renderContourMap,
  renderContourProfile,
} from "./contour-render.ts";

export interface GeographyContourState {
  mode: "interactive" | "demo";
  frame: number;
  params: ContourParams;
}

export type GeographyContourInput = GeographyComponentInput<"edu-geo-contour">;

interface ContourDemoFrame {
  id: string;
  label: string;
  question: string;
  params: ContourParams;
}

type ContourPresetName = "twin" | "single" | "three";

const LAST_DEMO_FRAME = 3;
const GRID_MAX = CONTOUR_GRID_SIZE - 1;

const PRESETS: Record<ContourPresetName, ContourHill[]> = {
  twin: structuredClone(CONTOUR_DEFAULT_PARAMS.hills),
  single: [
    { centerX: 11.5, centerY: 11.5, peakHeightM: 930, width: 4.8 },
  ],
  three: [
    { centerX: 5, centerY: 6, peakHeightM: 720, width: 3.2 },
    { centerX: 12.5, centerY: 13, peakHeightM: 880, width: 4 },
    { centerX: 18, centerY: 7, peakHeightM: 620, width: 3.1 },
  ],
};

const DEMO_FRAMES: ContourDemoFrame[] = [
  {
    id: "same-terrain",
    label: "先认读同一地形",
    question: "等高距 100 m。先看 A、B 两端高程和真实坡度，记住这两个量。",
    params: cloneContourParams(CONTOUR_DEFAULT_PARAMS),
  },
  {
    id: "fifty-metres",
    label: "等高距加密到 50 m",
    question: "同一地形、同一剖面：等高线变多了，A/B 高程和坡度变了吗？",
    params: {
      ...cloneContourParams(CONTOUR_DEFAULT_PARAMS),
      contourIntervalM: 50,
    },
  },
  {
    id: "two-hundred-metres",
    label: "等高距改为 200 m",
    question: "等高线变稀了，但真实坡度仍由高差 ÷ 水平距离决定。",
    params: {
      ...cloneContourParams(CONTOUR_DEFAULT_PARAMS),
      contourIntervalM: 200,
    },
  },
  {
    id: "new-profile",
    label: "更换剖面线",
    question: "只有改变地形或剖面位置，坡度才会变化。对照前后两条剖面。",
    params: {
      ...cloneContourParams(CONTOUR_DEFAULT_PARAMS),
      contourIntervalM: 50,
      profileStart: [4, 16],
      profileEnd: [17, 6],
    },
  },
];

const DEFAULT_STATE: GeographyContourState = {
  mode: "interactive",
  frame: 0,
  params: cloneContourParams(CONTOUR_DEFAULT_PARAMS),
};

function cloneState(state: GeographyContourState): GeographyContourState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneContourParams(state.params),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function errorFromKernel(error: unknown): EduError {
  if (error instanceof ContourInputError) return error.eduError;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "等高线参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 manifest.json 中 edu-geo-contour 的参数范围修正输入",
    },
  );
}

export class ContourPanel extends withErrorCard(LitElement) {
  static styles = [geographyTokensStyles, contourStyles];

  static properties = {
    mode: { type: String, reflect: true },
    frame: { state: true },
    params: { state: true },
    previewParams: { state: true },
    view3d: { state: true },
    webglFailed: { state: true },
  };

  declare mode: "interactive" | "demo";
  declare frame: number;
  declare params: ContourParams;
  declare previewParams: ContourParams | null;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: GeographyContourInput | null = null;
  private baseline: GeographyContourState = cloneState(DEFAULT_STATE);
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private showCut = true;
  private stage3d?: Contour3DStage;
  private themeObs?: MutationObserver;
  private lastResult?: ContourResult;
  private mapDrag:
    | {
        pointerId: number;
        target: SVGSVGElement;
        endpoint: ContourEndpoint;
        initial: [number, number];
        last: [number, number];
      }
    | undefined;
  private cancelOnWindowBlur = () => {
    this.finishMapDrag(true);
    this.stage3d?.cancelInteraction();
    if (this.previewParams) {
      this.previewParams = null;
      this.requestUpdate();
    }
  };
  private playback = new PlaybackController(this, {
    tick: () => this.advanceDemo(),
  });

  constructor() {
    super();
    this.mode = DEFAULT_STATE.mode;
    this.frame = DEFAULT_STATE.frame;
    this.params = cloneContourParams(DEFAULT_STATE.params);
    this.previewParams = null;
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
          id: this.source?.id ?? this.id ?? "edu-geo-contour",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): GeographyContourState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: cloneContourParams(this.params),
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

  private applyState(next: GeographyContourState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = cloneContourParams(next.params);
    this.previewParams = null;
  }

  set input(value: GeographyContourInput) {
    const err = validateGeographyInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const params = (value.state?.params ?? value.data) as ContourParams;
    try {
      evaluateContour(params);
    } catch (error) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "range", errorFromKernel(error));
      return;
    }
    const nextMode = value.state?.mode ?? value.config.mode ?? "interactive";
    const nextFrame = value.state?.frame ?? 0;
    if (
      !Number.isInteger(nextFrame) ||
      nextFrame < 0 ||
      nextFrame > LAST_DEMO_FRAME
    ) {
      if (this.waitingForHost) this.pause();
      this.emit(
        "error",
        "validate",
        rangeError("state.frame", `须为 0–${LAST_DEMO_FRAME} 的整数`, {
          expected: { type: "integer", min: 0, max: LAST_DEMO_FRAME },
          received: nextFrame,
          hint: `把 state.frame 设为 0–${LAST_DEMO_FRAME} 的演示步骤序号`,
        }),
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
      this.finishMapDrag(true);
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }
    if (firstSource) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: cloneContourParams(params),
      };
    }
    this.source = structuredClone(value);
    this.applyState({ mode: nextMode, frame: nextFrame, params });
    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: GeographyContourState) {
    try {
      evaluateContour(next.params);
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
    const params = cloneContourParams(DEMO_FRAMES[frame].params);
    if (this.controlled) {
      // Let a synchronous host restart playback after it writes the next frame.
      this.playback.pause();
      this.setWaitingForHost(frame);
      this.emit("intent", "seek", { mode: "demo", frame, params });
      return this.playback.playing;
    }
    this.commit("seek", { mode: "demo", frame, params });
    return frame < LAST_DEMO_FRAME;
  }

  setMode(mode: "interactive" | "demo") {
    if ((mode !== "interactive" && mode !== "demo") || mode === this.mode) {
      return;
    }
    this.pause();
    this.finishMapDrag(true);
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo"
          ? cloneContourParams(DEMO_FRAMES[0].params)
          : cloneContourParams(this.params),
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_DEMO_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: cloneContourParams(DEMO_FRAMES[nextFrame].params),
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
          params: cloneContourParams(DEMO_FRAMES[0].params),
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
    this.finishMapDrag(true);
    if (this.controlled) {
      this.emit("intent", "reset", cloneState(this.baseline));
      return;
    }
    this.commit("reset", cloneState(this.baseline));
  }

  restore(state: GeographyContourState) {
    this.pause();
    this.finishMapDrag(true);
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: cloneState(state),
      }) as GeographyContourInput;
      return;
    }
    this.commit("restore", cloneState(state));
  }

  private chooseInterval(interval: ContourIntervalM) {
    if (this.mode !== "interactive" || this.params.contourIntervalM === interval) {
      return;
    }
    this.pause();
    this.finishMapDrag(true);
    const next = cloneContourParams(this.params);
    next.contourIntervalM = interval;
    this.commit("contour-interval", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private applyPreset(name: ContourPresetName) {
    if (this.mode !== "interactive") return;
    this.pause();
    this.finishMapDrag(true);
    const next = cloneContourParams(this.params);
    next.hills = structuredClone(PRESETS[name]);
    this.commit("terrain-preset", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private updateEndpoint(
    endpoint: ContourEndpoint,
    axis: 0 | 1,
    rawValue: number,
  ) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const value = clamp(Math.round(rawValue), 0, GRID_MAX);
    const next = cloneContourParams(this.params);
    const key = endpoint === "start" ? "profileStart" : "profileEnd";
    const otherKey = endpoint === "start" ? "profileEnd" : "profileStart";
    next[key][axis] = value;
    if (
      next[key][0] === next[otherKey][0] &&
      next[key][1] === next[otherKey][1]
    ) {
      return;
    }
    if (next[key][0] === this.params[key][0] && next[key][1] === this.params[key][1]) {
      return;
    }
    this.pause();
    this.finishMapDrag(true);
    this.commit("profile-endpoint", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private previewEndpoint(endpoint: ContourEndpoint, point: [number, number]) {
    if (this.mode !== "interactive") return;
    const next = cloneContourParams(this.params);
    const key = endpoint === "start" ? "profileStart" : "profileEnd";
    const otherKey = endpoint === "start" ? "profileEnd" : "profileStart";
    next[key] = [point[0], point[1]];
    if (
      next[key][0] === next[otherKey][0] &&
      next[key][1] === next[otherKey][1]
    ) {
      return;
    }
    this.previewParams = next;
    this.requestUpdate();
  }

  private endEndpoint(endpoint: ContourEndpoint, point: [number, number]) {
    if (this.mode !== "interactive") return;
    const next = cloneContourParams(this.params);
    const key = endpoint === "start" ? "profileStart" : "profileEnd";
    const otherKey = endpoint === "start" ? "profileEnd" : "profileStart";
    next[key] = [point[0], point[1]];
    this.previewParams = null;
    if (
      next[key][0] === next[otherKey][0] &&
      next[key][1] === next[otherKey][1]
    ) {
      this.requestUpdate();
      return;
    }
    this.pause();
    this.commit("profile-endpoint", {
      mode: "interactive",
      frame: 0,
      params: next,
    });
  }

  private cancelEndpointPreview() {
    if (!this.previewParams) return;
    this.previewParams = null;
    this.requestUpdate();
  }

  private eventToGrid(target: SVGSVGElement, event: PointerEvent): [number, number] {
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return this.params.profileStart;
    const viewX = ((event.clientX - rect.left) / rect.width) * MAP_SIZE;
    const viewY = ((event.clientY - rect.top) / rect.height) * MAP_SIZE;
    return [
      clamp(Math.round(((viewX - MAP_PAD) / MAP_PLOT) * GRID_MAX), 0, GRID_MAX),
      clamp(Math.round(((viewY - MAP_PAD) / MAP_PLOT) * GRID_MAX), 0, GRID_MAX),
    ];
  }

  private onMapPointerDown(event: PointerEvent) {
    if (this.mode !== "interactive" || event.button !== 0 || this.mapDrag) {
      return;
    }
    const target = event.currentTarget as SVGSVGElement;
    const point = this.eventToGrid(target, event);
    const start = this.params.profileStart;
    const end = this.params.profileEnd;
    const startDistance = Math.hypot(point[0] - start[0], point[1] - start[1]);
    const endDistance = Math.hypot(point[0] - end[0], point[1] - end[1]);
    if (Math.min(startDistance, endDistance) > 2.5) return;
    const endpoint: ContourEndpoint =
      startDistance <= endDistance ? "start" : "end";
    const initial = endpoint === "start" ? start : end;
    target.focus({ preventScroll: true });
    target.setPointerCapture?.(event.pointerId);
    this.mapDrag = {
      pointerId: event.pointerId,
      target,
      endpoint,
      initial: [initial[0], initial[1]],
      last: [initial[0], initial[1]],
    };
    event.preventDefault();
  }

  private onMapPointerMove(event: PointerEvent) {
    if (!this.mapDrag || event.pointerId !== this.mapDrag.pointerId) return;
    const point = this.eventToGrid(this.mapDrag.target, event);
    const other =
      this.mapDrag.endpoint === "start"
        ? this.params.profileEnd
        : this.params.profileStart;
    if (point[0] === other[0] && point[1] === other[1]) return;
    if (
      point[0] === this.mapDrag.last[0] &&
      point[1] === this.mapDrag.last[1]
    ) {
      return;
    }
    this.mapDrag.last = point;
    this.previewEndpoint(this.mapDrag.endpoint, point);
    event.preventDefault();
  }

  private onMapPointerUp(event: PointerEvent) {
    if (!this.mapDrag || event.pointerId !== this.mapDrag.pointerId) return;
    const point = this.eventToGrid(this.mapDrag.target, event);
    const other =
      this.mapDrag.endpoint === "start"
        ? this.params.profileEnd
        : this.params.profileStart;
    if (point[0] !== other[0] || point[1] !== other[1]) {
      this.mapDrag.last = point;
    }
    this.finishMapDrag(false);
    event.preventDefault();
  }

  private finishMapDrag(cancel: boolean) {
    const drag = this.mapDrag;
    if (!drag) {
      if (this.previewParams) {
        this.previewParams = null;
        this.requestUpdate();
      }
      return;
    }
    const preview = this.previewParams;
    this.mapDrag = undefined;
    this.previewParams = null;
    if (drag.target.hasPointerCapture?.(drag.pointerId)) {
      drag.target.releasePointerCapture(drag.pointerId);
    }
    if (
      cancel ||
      !preview ||
      (drag.last[0] === drag.initial[0] && drag.last[1] === drag.initial[1])
    ) {
      this.requestUpdate();
      return;
    }
    this.commit("profile-endpoint", {
      mode: "interactive",
      frame: 0,
      params: preview,
    });
  }

  private onMapFocusOut(event: FocusEvent) {
    if (!this.mapDrag) return;
    const target = event.currentTarget as SVGSVGElement;
    const next = event.relatedTarget as Node | null;
    if (!next || !target.contains(next)) this.finishMapDrag(true);
  }

  private onMapKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && this.mapDrag) {
      event.preventDefault();
      this.finishMapDrag(true);
    }
  }

  private sync3D() {
    if (!this.view3d || this.webglFailed) {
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
        this.stage3d = new Contour3DStage(host, themeFromHost(this), {
          on2D: () => {
            this.view3d = false;
          },
          onEndpointPreview: (endpoint, point) =>
            this.previewEndpoint(endpoint, point),
          onEndpointEnd: (endpoint, point) =>
            this.endEndpoint(endpoint, point),
          onEndpointCancel: () => this.cancelEndpointPreview(),
        });
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastResult) this.stage3d.setData(this.lastResult);
    this.stage3d.showSection(this.showCut);
  }

  protected firstUpdated() {
    this.themeObs = new MutationObserver(() =>
      this.stage3d?.setTheme(themeFromHost(this)),
    );
    this.themeObs.observe(this, { attributes: true, attributeFilter: ["theme"] });
    this.sync3D();
  }

  protected updated() {
    this.sync3D();
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("blur", this.cancelOnWindowBlur);
  }

  disconnectedCallback() {
    window.removeEventListener("blur", this.cancelOnWindowBlur);
    this.pause();
    this.finishMapDrag(true);
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
    super.disconnectedCallback();
  }

  private renderEditor(params: ContourParams) {
    const presetName: ContourPresetName | null =
      params.hills.length === 1
        ? "single"
        : params.hills.length === 3
          ? "three"
          : "twin";
    return html`
      <section class="editor" data-contour-controls aria-label="等高线参数">
        <div class="editor-row">
          <span class="editor-label">地形</span>
          <div class="group" role="group" aria-label="地形预设">
            ${(
              [
                ["twin", "双峰"],
                ["single", "单峰"],
                ["three", "三峰"],
              ] as const
            ).map(
              ([name, label]) => html`
                <button
                  data-contour-preset=${name}
                  aria-pressed=${String(presetName === name)}
                  @click=${() => this.applyPreset(name)}
                >
                  ${label}
                </button>
              `,
            )}
          </div>
          <span class="editor-label">等高距</span>
          <div class="seg" role="group" aria-label="等高距">
            ${CONTOUR_INTERVALS_M.map(
              (interval) => html`
                <button
                  data-contour-interval=${interval}
                  aria-pressed=${String(params.contourIntervalM === interval)}
                  @click=${() => this.chooseInterval(interval)}
                >
                  ${interval} m
                </button>
              `,
            )}
          </div>
        </div>
        <div class="editor-row">
          <span class="editor-label">剖面 A</span>
          <div class="coord-group">
            <label class="coord-field">
              x
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="start-x"
                .value=${String(params.profileStart[0])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "start",
                    0,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
            <label class="coord-field">
              y
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="start-y"
                .value=${String(params.profileStart[1])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "start",
                    1,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
          </div>
          <span class="editor-label">剖面 B</span>
          <div class="coord-group">
            <label class="coord-field">
              x
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="end-x"
                .value=${String(params.profileEnd[0])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "end",
                    0,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
            <label class="coord-field">
              y
              <input
                type="number"
                min="0"
                max=${GRID_MAX}
                step="1"
                data-contour-endpoint="end-y"
                .value=${String(params.profileEnd[1])}
                @input=${(event: Event) =>
                  this.updateEndpoint(
                    "end",
                    1,
                    Number((event.target as HTMLInputElement).value),
                  )}
              />
            </label>
          </div>
        </div>
      </section>
    `;
  }

  render() {
    const viewParams = this.previewParams ?? this.params;
    const result = evaluateContour(viewParams);
    this.lastResult = result;
    const profile = result.profile;
    const interactive = this.mode === "interactive";
    const currentDemo = DEMO_FRAMES[this.frame] ?? DEMO_FRAMES[0];
    return html`
      <div class="panel" data-contour-panel>
        <div class="panel-head">
          <div class="title-group">
            <h2 class="scene-title">等高线与地形剖面</h2>
            <div class="scene-note">
              拖动 A、B 端点比较剖面；改变等高距观察线密度是否影响真实坡度。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-contour-mode="interactive"
                aria-pressed=${String(this.mode === "interactive")}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-contour-mode="demo"
                aria-pressed=${String(this.mode === "demo")}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-contour-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${interactive
          ? this.renderEditor(viewParams)
          : renderContourDemoStrip(
              currentDemo,
              this.frame,
              DEMO_FRAMES.length,
              this.playing,
              {
                onSeek: (frame) => {
                  this.pause();
                  this.seek(frame);
                },
                onTogglePlay: () =>
                  this.playing ? this.pause() : this.play(),
              },
            )}

        <div class="workspace">
          <div class="left-stack">
            <section class="stage-card">
              <div class="stage-head">
                <span class="stage-title">地形与贴地等高线</span>
                ${this.view3d && !this.webglFailed ? html`<button data-show-cut aria-pressed=${this.showCut}
                  @click=${()=>{this.showCut=!this.showCut;this.requestUpdate();}}>剖面透视</button>` : ""}
                <div class="seg" role="group" aria-label="视图切换">
                  <button
                    data-contour-view="3d"
                    aria-pressed=${String(this.view3d && !this.webglFailed)}
                    @click=${() => {
                      this.view3d = true;
                    }}
                  >
                    3D 地形
                  </button>
                  <button
                    data-contour-view="2d"
                    aria-pressed=${String(!this.view3d || this.webglFailed)}
                    @click=${() => {
                      this.view3d = false;
                    }}
                  >
                    2D 地图
                  </button>
                </div>
              </div>
              ${this.view3d && !this.webglFailed
                ? html`<div class="stage-3d">
                    <div data-edu-3d></div>
                  </div>`
                : renderContourMap(result, this.mode, {
                    onPointerDown: (e) => this.onMapPointerDown(e),
                    onPointerMove: (e) => this.onMapPointerMove(e),
                    onPointerUp: (e) => this.onMapPointerUp(e),
                    onPointerCancel: () => this.finishMapDrag(true),
                    onFocusOut: (e) => this.onMapFocusOut(e),
                    onKeyDown: (e) => this.onMapKeyDown(e),
                  })}
            </section>
          </div>

          <div class="right-stack">
            ${renderContourProfile(result)}
            <div class="metrics" aria-label="剖面与等高线读数">
              <div class="metric">
                <small>A 点高程</small>
                <output data-contour-start>
                  ${profile.startElevationM.toFixed(0)} m
                </output>
              </div>
              <div class="metric">
                <small>B 点高程</small>
                <output data-contour-end>
                  ${profile.endElevationM.toFixed(0)} m
                </output>
              </div>
              <div class="metric">
                <small>真实坡度</small>
                <output data-contour-slope>
                  ${profile.slopePercent.toFixed(1)}% · ${profile.angleDeg.toFixed(1)}°
                </output>
              </div>
              <div class="metric">
                <small>等高线段</small>
                <output data-contour-contour-count>
                  ${result.contourSegmentCount} 段
                </output>
              </div>
            </div>
            <div class="insight-strip" data-contour-interval-note>
              <strong>等高距 ${viewParams.contourIntervalM} m</strong>
              · 高差 ${profile.riseM.toFixed(0)} m ÷ 水平距离
              ${profile.horizontalDistanceM.toFixed(0)} m =
              ${profile.slopePercent.toFixed(1)}%。同一地形改变等高距会改变线密度，坡度不变。
            </div>
          </div>
        </div>

        <div class="summary-strip" data-contour-summary aria-live="polite">
          <strong>${result.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerGeographyContour() {
  registerGeographyElement("edu-geo-contour", ContourPanel);
}
