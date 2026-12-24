import { html, svg } from "lit";
import { CONTOUR_GRID_SIZE, type ContourResult } from "./contour.ts";

export const GRID_MAX = CONTOUR_GRID_SIZE - 1;
export const MAP_SIZE = 240;
export const MAP_PAD = 12;
export const MAP_PLOT = MAP_SIZE - MAP_PAD * 2;
export const PROFILE_WIDTH = 520;
export const PROFILE_HEIGHT = 276;
export const PROFILE_LEFT = 52;
export const PROFILE_RIGHT = 16;
export const PROFILE_TOP = 20;
export const PROFILE_BOTTOM = 40;
export const PROFILE_PLOT_WIDTH = PROFILE_WIDTH - PROFILE_LEFT - PROFILE_RIGHT;
export const PROFILE_PLOT_HEIGHT = PROFILE_HEIGHT - PROFILE_TOP - PROFILE_BOTTOM;

export interface ContourMapCallbacks {
  onPointerDown: (event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerUp: (event: PointerEvent) => void;
  onPointerCancel: () => void;
  onFocusOut: (event: FocusEvent) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export interface ContourDemoCallbacks {
  onSeek: (frame: number) => void;
  onTogglePlay: () => void;
}

export function mapCoordinate(index: number) {
  return MAP_PAD + (index / GRID_MAX) * MAP_PLOT;
}

function profilePath(result: ContourResult) {
  return result.profile.samples
    .map((sample, index) => {
      const x = PROFILE_LEFT + sample.t * PROFILE_PLOT_WIDTH;
      const y =
        PROFILE_TOP + (1 - sample.elevationM / 1000) * PROFILE_PLOT_HEIGHT;
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function profileAreaPath(result: ContourResult) {
  const bottom = PROFILE_TOP + PROFILE_PLOT_HEIGHT;
  return `${profilePath(result)} L${(
    PROFILE_LEFT + PROFILE_PLOT_WIDTH
  ).toFixed(2)} ${bottom.toFixed(2)} L${PROFILE_LEFT.toFixed(2)} ${bottom.toFixed(2)} Z`;
}

function contourPath(result: ContourResult, levelIndex: number) {
  return result.contourLevels[levelIndex].segments
    .map(
      (segment) =>
        `M${mapCoordinate(segment.start[0]).toFixed(2)} ${mapCoordinate(
          segment.start[1],
        ).toFixed(2)} L${mapCoordinate(segment.end[0]).toFixed(2)} ${mapCoordinate(
          segment.end[1],
        ).toFixed(2)}`,
    )
    .join(" ");
}

export function renderContourDemoStrip(
  current: { id: string; label: string; question: string },
  frame: number,
  totalFrames: number,
  playing: boolean,
  cb: ContourDemoCallbacks,
) {
  return html`
    <div
      class="demo-strip"
      data-contour-demo
      data-contour-frame=${frame}
      data-contour-frame-id=${current.id}
    >
      <div class="demo-copy">
        <div class="group">
          <span class="step-counter">
            步骤 ${frame + 1} / ${totalFrames}
          </span>
          <strong>${current.label}</strong>
        </div>
        <span class="demo-question">${current.question}</span>
      </div>
      <div class="demo-controls" role="group" aria-label="演示播放控制">
        <button
          data-contour-step="prev"
          ?disabled=${frame <= 0}
          @click=${() => cb.onSeek(frame - 1)}
        >
          上一步
        </button>
        <button
          class="primary"
          data-contour-step="play"
          @click=${() => cb.onTogglePlay()}
        >
          ${playing ? "暂停" : "播放"}
        </button>
        <button
          data-contour-step="next"
          ?disabled=${frame >= totalFrames - 1}
          @click=${() => cb.onSeek(frame + 1)}
        >
          下一步
        </button>
      </div>
    </div>
  `;
}

export function renderContourMap(
  result: ContourResult,
  mode: "interactive" | "demo",
  cb: ContourMapCallbacks,
) {
  const { profileStart, profileEnd } = result.params;
  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  return html`
    <svg
      class="map-svg"
      data-contour-map
      viewBox=${`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
      role="img"
      aria-label="等高线平面图，可拖动 A、B 端点"
      tabindex=${mode === "interactive" ? "0" : "-1"}
      @pointerdown=${cb.onPointerDown}
      @pointermove=${cb.onPointerMove}
      @pointerup=${cb.onPointerUp}
      @pointercancel=${cb.onPointerCancel}
      @focusout=${cb.onFocusOut}
      @keydown=${cb.onKeyDown}
    >
      <rect
        class="map-bg"
        x="0"
        y="0"
        width=${MAP_SIZE}
        height=${MAP_SIZE}
        rx="10"
      ></rect>
      ${gridTicks.map((tick) => {
        const p = MAP_PAD + tick * MAP_PLOT;
        return svg`
          <line
            class="map-grid"
            x1=${p}
            x2=${p}
            y1=${MAP_PAD}
            y2=${MAP_SIZE - MAP_PAD}
          ></line>
          <line
            class="map-grid"
            x1=${MAP_PAD}
            x2=${MAP_SIZE - MAP_PAD}
            y1=${p}
            y2=${p}
          ></line>
        `;
      })}
      ${result.contourLevels.map(
        (level, index) => svg`
          <path
            class="contour-level"
            data-contour-level=${level.levelM}
            d=${contourPath(result, index)}
          ></path>
        `,
      )}
      <line
        class="map-profile"
        x1=${mapCoordinate(profileStart[0])}
        y1=${mapCoordinate(profileStart[1])}
        x2=${mapCoordinate(profileEnd[0])}
        y2=${mapCoordinate(profileEnd[1])}
      ></line>
      <circle
        class="map-handle"
        cx=${mapCoordinate(profileStart[0])}
        cy=${mapCoordinate(profileStart[1])}
        r="6"
      ></circle>
      <circle
        class="map-handle end"
        cx=${mapCoordinate(profileEnd[0])}
        cy=${mapCoordinate(profileEnd[1])}
        r="6"
      ></circle>
      <text
        class="point-label"
        x=${mapCoordinate(profileStart[0]) + 9}
        y=${mapCoordinate(profileStart[1]) - 8}
      >
        A
      </text>
      <text
        class="point-label"
        x=${mapCoordinate(profileEnd[0]) + 9}
        y=${mapCoordinate(profileEnd[1]) - 8}
      >
        B
      </text>
    </svg>
  `;
}

export function renderContourProfile(result: ContourResult) {
  const profile = result.profile;
  const yTicks = [0, 250, 500, 750, 1000];
  const xTicks = [0, 0.5, 1];
  const bottom = PROFILE_TOP + PROFILE_PLOT_HEIGHT;
  const startY =
    PROFILE_TOP + (1 - profile.startElevationM / 1000) * PROFILE_PLOT_HEIGHT;
  const endY =
    PROFILE_TOP + (1 - profile.endElevationM / 1000) * PROFILE_PLOT_HEIGHT;
  return html`
    <section class="profile-shell" aria-label="地形剖面曲线">
      <div class="profile-head">
        <span class="profile-title">剖面曲线 · 同屏 2D 对照</span>
        <span class="profile-slope" data-contour-profile-slope>
          ${profile.slopePercent.toFixed(1)}% · ${profile.angleDeg.toFixed(1)}°
        </span>
      </div>
      <svg
        class="profile-svg"
        data-contour-profile
        viewBox=${`0 0 ${PROFILE_WIDTH} ${PROFILE_HEIGHT}`}
        role="img"
        aria-label="A 到 B 的地形剖面曲线"
      >
        <rect
          class="plot-bg"
          x=${PROFILE_LEFT}
          y=${PROFILE_TOP}
          width=${PROFILE_PLOT_WIDTH}
          height=${PROFILE_PLOT_HEIGHT}
          rx="8"
        ></rect>
        ${yTicks.map((elevation) => {
          const y =
            PROFILE_TOP + (1 - elevation / 1000) * PROFILE_PLOT_HEIGHT;
          return svg`
            <line
              class="grid-line"
              x1=${PROFILE_LEFT}
              x2=${PROFILE_LEFT + PROFILE_PLOT_WIDTH}
              y1=${y}
              y2=${y}
            ></line>
            <text
              class="axis-label"
              x=${PROFILE_LEFT - 7}
              y=${y + 3.5}
              text-anchor="end"
            >
              ${elevation}
            </text>
          `;
        })}
        ${xTicks.map((tick) => {
          const x = PROFILE_LEFT + tick * PROFILE_PLOT_WIDTH;
          const distance = Math.round(tick * profile.horizontalDistanceM);
          const label =
            distance >= 1000
              ? `${(distance / 1000).toFixed(2)} km`
              : `${distance} m`;
          return svg`
            <line
              class="grid-line"
              x1=${x}
              x2=${x}
              y1=${PROFILE_TOP}
              y2=${bottom}
            ></line>
            <text
              class="axis-label"
              x=${x}
              y=${bottom + 17}
              text-anchor="middle"
            >
              ${label}
            </text>
          `;
        })}
        <line
          class="axis-line"
          x1=${PROFILE_LEFT}
          x2=${PROFILE_LEFT}
          y1=${PROFILE_TOP}
          y2=${bottom}
        ></line>
        <line
          class="axis-line"
          x1=${PROFILE_LEFT}
          x2=${PROFILE_LEFT + PROFILE_PLOT_WIDTH}
          y1=${bottom}
          y2=${bottom}
        ></line>
        <path class="curve-area" d=${profileAreaPath(result)}></path>
        <path class="curve" d=${profilePath(result)}></path>
        <circle
          class="end-dot"
          data-contour-profile-start
          cx=${PROFILE_LEFT}
          cy=${startY}
          r="5.5"
        ></circle>
        <circle
          class="end-dot end"
          data-contour-profile-end
          cx=${PROFILE_LEFT + PROFILE_PLOT_WIDTH}
          cy=${endY}
          r="5.5"
        ></circle>
        <text
          class="point-label"
          x=${PROFILE_LEFT + 9}
          y=${Math.max(PROFILE_TOP + 13, startY - 8)}
        >
          A
        </text>
        <text
          class="point-label"
          x=${PROFILE_LEFT + PROFILE_PLOT_WIDTH - 9}
          y=${Math.max(PROFILE_TOP + 13, endY - 8)}
          text-anchor="end"
        >
          B
        </text>
        <text
          class="axis-title"
          x=${PROFILE_LEFT + PROFILE_PLOT_WIDTH / 2}
          y=${PROFILE_HEIGHT - 8}
          text-anchor="middle"
        >
          水平距离
        </text>
        <text
          class="axis-title"
          x="14"
          y=${PROFILE_TOP + PROFILE_PLOT_HEIGHT / 2}
          text-anchor="middle"
          transform=${`rotate(-90 14 ${PROFILE_TOP + PROFILE_PLOT_HEIGHT / 2})`}
        >
          海拔 / m
        </text>
      </svg>
    </section>
  `;
}
