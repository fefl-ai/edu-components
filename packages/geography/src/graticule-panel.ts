import { LitElement, html, svg } from "lit";
import { themeFromHost } from "@cleverfengliang/core/3d";
import { withErrorCard } from "@cleverfengliang/core/error-card";
import { rangeError } from "@cleverfengliang/core/errors";
import { PlaybackController } from "@cleverfengliang/core/playback";
import {
  validateGeographyInput,
  type GeographyComponentInput,
} from "./contracts.ts";
import {
  GRATICULE_DEFAULT_PARAMS,
  GRATICULE_GRID_STEPS,
  cloneGraticuleParams,
  evaluateGraticule,
  type GeoPoint,
  type GraticuleGridStep,
  type GraticuleParams,
  type GraticuleResult,
} from "./graticule.ts";
import {
  Graticule3DStage,
  type GraticuleMarker,
} from "./graticule-3d.ts";
import { geographyTokensStyles, registerGeographyElement } from "./tokens.ts";
import { clamp, cloneState, degreeTicks, errorFromKernel, graticulePanelStyles, mapX, mapY } from "./graticule-styles.ts";

export interface GeographyGraticuleState {
  mode: "interactive" | "demo";
  frame: number;
  params: GraticuleParams;
}

export type GeographyGraticuleInput =
  GeographyComponentInput<"edu-geo-graticule">;

interface GraticuleDemoFrame {
  id: string;
  label: string;
  question: string;
  params: GraticuleParams;
}

type GraticulePresetName = "antimeridian" | "same" | "west" | "east";

const LAST_DEMO_FRAME = 3;
const MAP_WIDTH = 520;
const MAP_HEIGHT = 260;
const MAP_LEFT = 16;
const MAP_TOP = 16;
const MAP_PLOT_WIDTH = MAP_WIDTH - MAP_LEFT * 2;
const MAP_PLOT_HEIGHT = MAP_HEIGHT - MAP_TOP * 2;

const PRESETS: Record<GraticulePresetName, GraticuleParams> = {
  antimeridian: {
    marker: { latitude: 20, longitude: 179 },
    reference: { latitude: 20, longitude: -179 },
    gridStepDeg: 15,
  },
  same: {
    marker: { latitude: 30, longitude: 120 },
    reference: { latitude: 35, longitude: 130 },
    gridStepDeg: 30,
  },
  west: {
    marker: { latitude: -33, longitude: -70 },
    reference: { latitude: -22, longitude: -43 },
    gridStepDeg: 30,
  },
  east: {
    marker: { latitude: 39, longitude: 116 },
    reference: { latitude: 31, longitude: 121 },
    gridStepDeg: 15,
  },
};

const DEMO_FRAMES: GraticuleDemoFrame[] = [
  {
    id: "read-coordinates",
    label: "先认读经纬度",
    question: "看标记点：北纬、南纬与东经、西经分别怎样写？",
    params: cloneGraticuleParams(GRATICULE_DEFAULT_PARAMS),
  },
  {
    id: "antimeridian",
    label: "跨日界线只差 2°",
    question: "179°E 与 179°W 的经度绝对差是 358°，为什么要用 360° − 358°？",
    params: cloneGraticuleParams(PRESETS.antimeridian),
  },
  {
    id: "same-hemisphere",
    label: "同半球对照",
    question: "30°N/120°E 与 35°N/130°E 都在北半球、东半球，经度差 10°。",
    params: cloneGraticuleParams(PRESETS.same),
  },
  {
    id: "west-hemisphere",
    label: "换到西半球",
    question: "南纬、西经各怎样读？两点是否仍在同一半球？",
    params: cloneGraticuleParams(PRESETS.west),
  },
];

const DEFAULT_STATE: GeographyGraticuleState = {
  mode: "interactive",
  frame: 0,
  params: cloneGraticuleParams(GRATICULE_DEFAULT_PARAMS),
};

export class GraticulePanel extends withErrorCard(LitElement) {
  static styles = [
    geographyTokensStyles,
    graticulePanelStyles,
  ];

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
  declare params: GraticuleParams;
  declare previewParams: GraticuleParams | null;
  declare view3d: boolean;
  declare webglFailed: boolean;

  private source: GeographyGraticuleInput | null = null;
  private baseline: GeographyGraticuleState = cloneState(DEFAULT_STATE);
  private seq = 0;
  private waitingForHost = false;
  private pendingFrame: number | null = null;
  private stage3d?: Graticule3DStage;
  private themeObs?: MutationObserver;
  private lastResult?: GraticuleResult;
  private cancelOnWindowBlur = () => {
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
    this.params = cloneGraticuleParams(DEFAULT_STATE.params);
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
          id: this.source?.id ?? this.id ?? "edu-geo-graticule",
          kind: this.localName,
          seq: ++this.seq,
          action,
          payload,
        },
      }),
    );
  }

  snapshot(): GeographyGraticuleState {
    return {
      mode: this.mode,
      frame: this.frame,
      params: cloneGraticuleParams(this.params),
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

  private applyState(next: GeographyGraticuleState) {
    this.mode = next.mode;
    this.frame = next.frame;
    this.params = cloneGraticuleParams(next.params);
    this.previewParams = null;
  }

  set input(value: GeographyGraticuleInput) {
    const err = validateGeographyInput(value, this.localName);
    if (err) {
      if (this.waitingForHost) this.pause();
      this.emit("error", "validate", err);
      return;
    }
    const params = (value.state?.params ?? value.data) as GraticuleParams;
    try {
      evaluateGraticule(params);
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
      this.stage3d?.cancelInteraction();
      this.previewParams = null;
    } else {
      this.waitingForHost = false;
      this.pendingFrame = null;
    }
    if (firstSource) {
      this.baseline = {
        mode: nextMode,
        frame: nextFrame,
        params: cloneGraticuleParams(params),
      };
    }
    this.source = structuredClone(value);
    this.applyState({ mode: nextMode, frame: nextFrame, params });
    if (continuingControlledPlay) {
      if (nextFrame < LAST_DEMO_FRAME) this.playback.play();
      else this.requestUpdate();
    }
  }

  private commit(action: string, next: GeographyGraticuleState) {
    try {
      evaluateGraticule(next.params);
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
    const params = cloneGraticuleParams(DEMO_FRAMES[frame].params);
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
    this.stage3d?.cancelInteraction();
    this.commit("mode", {
      mode,
      frame: 0,
      params:
        mode === "demo"
          ? cloneGraticuleParams(DEMO_FRAMES[0].params)
          : cloneGraticuleParams(this.params),
    });
  }

  seek(frame: number) {
    if (!Number.isFinite(frame) || this.mode !== "demo") return;
    this.pause();
    const nextFrame = clamp(Math.round(frame), 0, LAST_DEMO_FRAME);
    this.commit("seek", {
      mode: "demo",
      frame: nextFrame,
      params: cloneGraticuleParams(DEMO_FRAMES[nextFrame].params),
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
          params: cloneGraticuleParams(DEMO_FRAMES[0].params),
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
    this.stage3d?.cancelInteraction();
    if (this.controlled) {
      this.emit("intent", "reset", cloneState(this.baseline));
      return;
    }
    this.commit("reset", cloneState(this.baseline));
  }

  restore(state: GeographyGraticuleState) {
    this.pause();
    this.stage3d?.cancelInteraction();
    if (this.source) {
      this.input = structuredClone({
        ...this.source,
        state: cloneState(state),
      }) as GeographyGraticuleInput;
      return;
    }
    this.commit("restore", cloneState(state));
  }

  private chooseGridStep(step: GraticuleGridStep) {
    if (this.mode !== "interactive" || this.params.gridStepDeg === step) {
      return;
    }
    this.pause();
    this.stage3d?.cancelInteraction();
    const next = cloneGraticuleParams(this.params);
    next.gridStepDeg = step;
    this.commit("grid-step", { mode: "interactive", frame: 0, params: next });
  }

  private applyPreset(name: GraticulePresetName) {
    if (this.mode !== "interactive") return;
    this.pause();
    this.stage3d?.cancelInteraction();
    const preset = cloneGraticuleParams(PRESETS[name]);
    this.commit("reference-preset", {
      mode: "interactive",
      frame: 0,
      params: preset,
    });
  }

  private updatePoint(
    marker: GraticuleMarker,
    key: "latitude" | "longitude",
    rawValue: number,
  ) {
    if (this.mode !== "interactive" || !Number.isFinite(rawValue)) return;
    const value =
      key === "latitude"
        ? clamp(Math.round(rawValue), -90, 90)
        : clamp(Math.round(rawValue), -180, 180);
    const next = cloneGraticuleParams(this.params);
    next[marker][key] = value;
    if (next[marker][key] === this.params[marker][key]) return;
    this.pause();
    this.stage3d?.cancelInteraction();
    this.commit("point", { mode: "interactive", frame: 0, params: next });
  }

  private previewPoint(marker: GraticuleMarker, point: GeoPoint) {
    if (this.mode !== "interactive") return;
    const next = cloneGraticuleParams(this.params);
    next[marker] = { ...point };
    this.previewParams = next;
    this.requestUpdate();
  }

  private endPoint(marker: GraticuleMarker, point: GeoPoint) {
    if (this.mode !== "interactive") return;
    const next = cloneGraticuleParams(this.params);
    next[marker] = { ...point };
    this.previewParams = null;
    this.pause();
    this.commit("point", { mode: "interactive", frame: 0, params: next });
  }

  private cancelPointPreview() {
    if (!this.previewParams) return;
    this.previewParams = null;
    this.requestUpdate();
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
        this.stage3d = new Graticule3DStage(host, themeFromHost(this), {
          on2D: () => {
            this.view3d = false;
          },
          onPointPreview: (marker, point) =>
            this.previewPoint(marker, point),
          onPointEnd: (marker, point) => this.endPoint(marker, point),
          onPointCancel: () => this.cancelPointPreview(),
        });
      } catch {
        this.webglFailed = true;
        return;
      }
    }
    if (this.lastResult) this.stage3d.setData(this.lastResult);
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
    this.stage3d?.cancelInteraction();
    this.themeObs?.disconnect();
    this.themeObs = undefined;
    this.stage3d?.dispose();
    this.stage3d = undefined;
    super.disconnectedCallback();
  }

  private renderEditor(params: GraticuleParams) {
    const gridStep = params.gridStepDeg ?? 15;
    return html`
      <section class="editor" data-graticule-controls aria-label="经纬度参数">
        <div class="editor-row">
          <span class="editor-label">对照点预设</span>
          <div class="group" role="group" aria-label="对照点预设">
            ${(
              [
                ["antimeridian", "日界线两侧"],
                ["same", "同半球"],
                ["west", "西半球"],
                ["east", "东半球"],
              ] as const
            ).map(
              ([name, label]) => html`
                <button
                  data-graticule-preset=${name}
                  @click=${() => this.applyPreset(name)}
                >
                  ${label}
                </button>
              `,
            )}
          </div>
          <span class="editor-label">经纬网</span>
          <div class="seg" role="group" aria-label="经纬网间隔">
            ${GRATICULE_GRID_STEPS.map(
              (step) => html`
                <button
                  data-graticule-grid=${step}
                  aria-pressed=${String(gridStep === step)}
                  @click=${() => this.chooseGridStep(step)}
                >
                  ${step}°
                </button>
              `,
            )}
          </div>
        </div>
        <div class="slider-grid">
          <label class="slider">
            <span>标记纬度</span>
            <input
              class="edu-range"
              type="range"
              min="-90"
              max="90"
              step="1"
              data-graticule-input="marker-lat"
              .value=${String(params.marker.latitude)}
              @input=${(event: Event) =>
                this.updatePoint(
                  "marker",
                  "latitude",
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output data-graticule-marker-lat-input>${params.marker.latitude}°</output>
          </label>
          <label class="slider">
            <span>标记经度</span>
            <input
              class="edu-range"
              type="range"
              min="-180"
              max="180"
              step="1"
              data-graticule-input="marker-lon"
              .value=${String(params.marker.longitude)}
              @input=${(event: Event) =>
                this.updatePoint(
                  "marker",
                  "longitude",
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output>${params.marker.longitude}°</output>
          </label>
          <label class="slider">
            <span>对照纬度</span>
            <input
              class="edu-range"
              type="range"
              min="-90"
              max="90"
              step="1"
              data-graticule-input="reference-lat"
              .value=${String(params.reference.latitude)}
              @input=${(event: Event) =>
                this.updatePoint(
                  "reference",
                  "latitude",
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output>${params.reference.latitude}°</output>
          </label>
          <label class="slider">
            <span>对照经度</span>
            <input
              class="edu-range"
              type="range"
              min="-180"
              max="180"
              step="1"
              data-graticule-input="reference-lon"
              .value=${String(params.reference.longitude)}
              @input=${(event: Event) =>
                this.updatePoint(
                  "reference",
                  "longitude",
                  Number((event.target as HTMLInputElement).value),
                )}
            />
            <output>${params.reference.longitude}°</output>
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
        data-graticule-demo
        data-graticule-frame=${frame}
        data-graticule-frame-id=${current.id}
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
            data-graticule-step="prev"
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
            data-graticule-step="play"
            @click=${() => (this.playing ? this.pause() : this.play())}
          >
            ${this.playing ? "暂停" : "播放"}
          </button>
          <button
            data-graticule-step="next"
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

  private renderMap(result: GraticuleResult) {
    const step = result.gridStepDeg;
    const longitudes = degreeTicks(-180, 180, step);
    const latitudes = degreeTicks(-90, 90, step);
    return html`
      <svg
        class="map-svg"
        data-graticule-map
        viewBox=${`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        role="img"
        aria-label="经纬网平面图"
      >
        <rect
          class="map-bg"
          x=${MAP_LEFT}
          y=${MAP_TOP}
          width=${MAP_PLOT_WIDTH}
          height=${MAP_PLOT_HEIGHT}
          rx="9"
        ></rect>
        ${longitudes.map(
          (longitude) => svg`
            <line
              class=${longitude === 0 ? "map-major" : "map-grid"}
              x1=${mapX(longitude)}
              x2=${mapX(longitude)}
              y1=${MAP_TOP}
              y2=${MAP_TOP + MAP_PLOT_HEIGHT}
            ></line>
          `,
        )}
        ${latitudes.map(
          (latitude) => svg`
            <line
              class=${latitude === 0 ? "map-major" : "map-grid"}
              x1=${MAP_LEFT}
              x2=${MAP_LEFT + MAP_PLOT_WIDTH}
              y1=${mapY(latitude)}
              y2=${mapY(latitude)}
            ></line>
          `,
        )}
        ${[-180, -90, 0, 90, 180].map(
          (longitude) => svg`
            <text
              class="map-axis-label"
              x=${mapX(longitude)}
              y=${MAP_TOP + MAP_PLOT_HEIGHT + 13}
              text-anchor="middle"
            >
              ${longitude}°
            </text>
          `,
        )}
        ${[-90, -45, 0, 45, 90].map(
          (latitude) => svg`
            <text
              class="map-axis-label"
              x=${MAP_LEFT - 5}
              y=${mapY(latitude) + 3}
              text-anchor="end"
            >
              ${latitude}°
            </text>
          `,
        )}
        <circle
          class="map-marker"
          data-graticule-map-marker
          cx=${mapX(result.marker.longitude)}
          cy=${mapY(result.marker.latitude)}
          r="7"
        ></circle>
        <circle
          class="map-marker reference"
          data-graticule-map-reference
          cx=${mapX(result.reference.longitude)}
          cy=${mapY(result.reference.latitude)}
          r="7"
        ></circle>
        <text
          class="map-axis-label"
          x=${mapX(result.marker.longitude) + 10}
          y=${mapY(result.marker.latitude) - 8}
        >
          标记点
        </text>
        <text
          class="map-axis-label"
          x=${mapX(result.reference.longitude) + 10}
          y=${mapY(result.reference.latitude) + 14}
        >
          对照点
        </text>
      </svg>
    `;
  }

  private renderPointCard(
    kind: GraticuleMarker,
    title: string,
    result: GraticuleResult,
  ) {
    const point = kind === "marker" ? result.marker : result.reference;
    return html`
      <section class="point-card ${kind === "marker" ? "marker" : "reference"}">
        <div class="point-head">
          <span class="point-title">${title}</span>
          <span class="point-chip">${point.hemisphereLabel}</span>
        </div>
        <div class="point-readings">
          <div class="reading">
            <small>纬度读法</small>
            <output
              data-graticule-marker-lat=${kind === "marker"
                ? point.latitudeReading
                : undefined}
              data-graticule-reference-lat=${kind === "reference"
                ? point.latitudeReading
                : undefined}
            >
              ${point.latitudeReading}
            </output>
          </div>
          <div class="reading">
            <small>经度读法</small>
            <output
              data-graticule-marker-lon=${kind === "marker"
                ? point.longitudeReading
                : undefined}
              data-graticule-reference-lon=${kind === "reference"
                ? point.longitudeReading
                : undefined}
            >
              ${point.longitudeReading}
            </output>
          </div>
        </div>
        <div
          class="point-hemisphere"
          data-graticule-marker-hemisphere=${kind === "marker"
            ? point.hemisphereLabel
            : undefined}
          data-graticule-reference-hemisphere=${kind === "reference"
            ? point.hemisphereLabel
            : undefined}
        >
          ${point.hemisphereLabel}
        </div>
      </section>
    `;
  }

  render() {
    const viewParams = this.previewParams ?? this.params;
    const result = evaluateGraticule(viewParams);
    this.lastResult = result;
    const interactive = this.mode === "interactive";
    const direct = result.directLongitudeDifferenceDeg;
    const minimum = result.longitudeDifferenceDeg;
    const formula = result.longitudeWrapped
      ? `经度绝对差 |${result.marker.longitude}° − (${result.reference.longitude}°)| = ${direct.toFixed(1)}°；跨 180° 取 360° − ${direct.toFixed(1)}° = ${minimum.toFixed(1)}°。`
      : direct === 0
        ? "两点位于同一条经线上，最小经度差为 0°。"
        : `|${result.marker.longitude}° − (${result.reference.longitude}°)| = ${direct.toFixed(1)}°，未跨 180°。`;
    const nsLabel =
      result.marker.northSouthHemisphere === "north"
        ? "北半球"
        : result.marker.northSouthHemisphere === "south"
          ? "南半球"
          : "赤道";
    const ewLabel =
      result.marker.eastWestHemisphere === "east"
        ? "东半球"
        : result.marker.eastWestHemisphere === "west"
          ? "西半球"
          : "东西半球分界";

    return html`
      <div class="panel" data-graticule-panel>
        <div class="panel-head">
          <div class="title-group">
            <h2 class="scene-title">经纬网定位</h2>
            <div class="scene-note">
              拖动球面标记点或调节滑杆，对照经纬度读法与跨日界线最小经度差。
            </div>
          </div>
          <div class="group">
            <div class="seg" role="group" aria-label="显示模式">
              <button
                data-graticule-mode="interactive"
                aria-pressed=${String(this.mode === "interactive")}
                @click=${() => this.setMode("interactive")}
              >
                交互
              </button>
              <button
                data-graticule-mode="demo"
                aria-pressed=${String(this.mode === "demo")}
                @click=${() => this.setMode("demo")}
              >
                演示
              </button>
            </div>
            <button data-graticule-reset @click=${() => this.reset()}>
              重置
            </button>
          </div>
        </div>

        ${interactive
          ? this.renderEditor(viewParams)
          : this.renderDemoStrip(this.frame)}

        <div class="workspace">
          <div class="left-stack">
            <section class="stage-card">
              <div class="stage-head">
                <span class="stage-title">
                  地球球体 · ${result.gridStepDeg}° 经纬网
                </span>
                <div class="seg" role="group" aria-label="视图切换">
                  <button
                    data-graticule-view="3d"
                    aria-pressed=${String(this.view3d && !this.webglFailed)}
                    @click=${() => {
                      this.view3d = true;
                    }}
                  >
                    3D 地球
                  </button>
                  <button
                    data-graticule-view="2d"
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
                : this.renderMap(result)}
            </section>
          </div>

          <div class="right-stack">
            ${this.renderPointCard("marker", "标记点", result)}
            ${this.renderPointCard("reference", "对照点", result)}
            <section
              class="difference-card ${result.longitudeWrapped ? "wrapped" : ""}"
              data-graticule-longitude-diff=${result.longitudeDifferenceDeg}
            >
              <div class="difference-head">
                <span class="difference-title">最小经度差</span>
                <span
                  class="point-chip"
                  data-graticule-direct-diff=${result.directLongitudeDifferenceDeg}
                >
                  直接差 ${direct.toFixed(1)}°
                </span>
              </div>
              <output class="difference-value">
                ${minimum.toFixed(1)}°
              </output>
              <span class="difference-formula">${formula}</span>
            </section>
            <section
              class="hemisphere-card"
              data-graticule-same-hemisphere=${String(result.sameHemisphere)}
            >
              <div class="difference-head">
                <span class="difference-title">半球判定</span>
                <span class="point-chip">
                  ${result.sameHemisphere ? "同一完整半球" : "不在同一完整半球"}
                </span>
              </div>
              <div class="hemisphere-row">
                <span
                  class="hemisphere-tag ${result.sameNorthSouthHemisphere ? "same" : ""}"
                >
                  南北：${result.sameNorthSouthHemisphere ? `同${nsLabel}` : "不同或含赤道"}
                </span>
                <span
                  class="hemisphere-tag ${result.sameEastWestHemisphere ? "same" : ""}"
                >
                  东西：${result.sameEastWestHemisphere ? `同${ewLabel}` : "不同或位于分界"}
                </span>
              </div>
            </section>
          </div>
        </div>

        <div class="summary-strip" data-graticule-summary aria-live="polite">
          <strong>${result.summary}</strong>
        </div>
      </div>
    `;
  }
}

export function registerGeographyGraticule() {
  registerGeographyElement("edu-geo-graticule", GraticulePanel);
}
