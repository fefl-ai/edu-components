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
  evaluateSeasons,
  type SeasonsParams,
  type SeasonsResult,
} from "./seasons.ts";
import { Seasons3DStage } from "./seasons-3d.ts";
import {
  geographyTokensStyles,
  registerGeographyElement,
} from "./tokens.ts";
import { seasonsStyles } from "./seasons-styles.ts";
import {
  DEFAULT_STATE,
  DEMO_FRAMES,
  LAST_DEMO_FRAME,
  clamp,
  cloneSeasonsParams,
  cloneState,
  dayLabel,
  daylightHoursLabel,
  errorFromKernel,
  formatDeclination,
  formatHour,
  formatLatitude,
  sunriseLabel,
  sunsetLabel,
  type GeographySeasonsState,
} from "./seasons-presets.ts";
import {
  renderSeasons2D,
  renderSeasonsDemoStrip,
  renderSeasonsEditor,
} from "./seasons-render.ts";

export type { GeographySeasonsState };
export type GeographySeasonsInput =
  GeographyComponentInput<"edu-geo-seasons">;

export class SeasonsPanel extends withErrorCard(LitElement) {
  static styles = [geographyTokensStyles, seasonsStyles];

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
    const daylightDifference = north.daylightHours - south.daylightHours;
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
          ? renderSeasonsEditor(this.params, {
              onChooseDay: (day) => this.chooseDay(day),
              onChooseLatitude: (lat) => this.chooseLatitude(lat),
              onChooseHour: (hour) => this.chooseHour(hour),
              onChooseTiltMode: (tilt) => this.chooseTiltMode(tilt),
            })
          : renderSeasonsDemoStrip(this.frame, this.playing, {
              onSeek: (frame) => {
                this.pause();
                this.seek(frame);
              },
              onTogglePlay: () => (this.playing ? this.pause() : this.play()),
            })}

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
                  aria-pressed=${String(this.view3d && !this.webglFailed)}
                  @click=${() => {
                    this.view3d = true;
                  }}
                >
                  3D 公转
                </button>
                <button
                  data-seasons-view="2d"
                  aria-pressed=${String(!this.view3d || this.webglFailed)}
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
              : renderSeasons2D(result)}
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
