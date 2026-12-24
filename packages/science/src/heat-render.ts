import { html, svg } from "lit";
import {
  HEAT_DEFAULT_TOLERANCE_C,
  HEAT_LIMITS,
  HEAT_MATERIALS,
  HEAT_MATERIAL_ORDER,
  type HeatParams,
  type HeatResult,
} from "./heat.ts";

export const TIME_STEP_MIN = 0.25;
export const CHART = {
  width: 760,
  height: 320,
  left: 58,
  right: 18,
  top: 22,
  bottom: 46,
  minTemperatureC: 0,
  maxTemperatureC: 100,
} as const;
export const PLOT_WIDTH = CHART.width - CHART.left - CHART.right;
export const PLOT_HEIGHT = CHART.height - CHART.top - CHART.bottom;

export interface HeatControlsCallbacks {
  onUpdateMaterial: (index: number, rawValue: string) => void;
  onUpdateInitialTemp: (value: number) => void;
  onUpdateEnvironmentTemp: (value: number) => void;
  onUpdateDuration: (value: number) => void;
  onSeekTime: (value: number) => void;
}

export interface HeatChartCallbacks {
  onPointerDown: (event: PointerEvent) => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerUp: (event: PointerEvent) => void;
  onPointerCancel: () => void;
  onFocusOut: (event: FocusEvent) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export interface HeatDemoCallbacks {
  onSeek: (frame: number) => void;
  onTogglePlay: () => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function chartX(timeMin: number, durationMin: number): number {
  return CHART.left + (timeMin / durationMin) * PLOT_WIDTH;
}

function chartY(temperatureC: number): number {
  const ratio =
    (temperatureC - CHART.minTemperatureC) /
    (CHART.maxTemperatureC - CHART.minTemperatureC);
  return CHART.top + (1 - clamp(ratio, 0, 1)) * PLOT_HEIGHT;
}

function curvePath(result: HeatResult, blockIndex: number): string {
  return result.series
    .map((point, index) => {
      const temperatureC = point.temperatures[blockIndex].temperatureC;
      const x = chartX(point.timeMin, result.params.durationMin).toFixed(2);
      const y = chartY(temperatureC).toFixed(2);
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

export function renderHeatControls(
  params: HeatParams,
  cb: HeatControlsCallbacks,
) {
  const environmentMin = Math.max(
    HEAT_LIMITS.environmentTemperatureC.min,
    params.initialTemperatureC + 1,
  );
  return html`
    <section class="control-panel" data-heat-controls aria-label="热传递参数">
      <div class="material-selects" role="group" aria-label="材料组合">
        ${params.materials.map(
          (material, index) => html`
            <label class="material-field">
              <span>第 ${index + 1} 块材料</span>
              <select
                class="material-select"
                data-heat-material=${index}
                .value=${material}
                aria-label=${`第 ${index + 1} 块材料`}
                @change=${(event: Event) =>
                  cb.onUpdateMaterial(
                    index,
                    (event.target as HTMLSelectElement).value,
                  )}
              >
                ${HEAT_MATERIAL_ORDER.map(
                  (item) => html`
                    <option value=${item} ?selected=${item === material}>
                      ${HEAT_MATERIALS[item].label}
                    </option>
                  `,
                )}
              </select>
            </label>
          `,
        )}
      </div>

      <div class="slider-grid">
        <label class="slider">
          <span>初温</span>
          <input
            class="edu-range"
            type="range"
            data-heat-control="initial-temperature"
            min=${HEAT_LIMITS.initialTemperatureC.min}
            max=${HEAT_LIMITS.initialTemperatureC.max}
            step="1"
            .value=${String(params.initialTemperatureC)}
            @input=${(event: Event) =>
              cb.onUpdateInitialTemp(
                Number((event.target as HTMLInputElement).value),
              )}
          />
          <output data-heat-initial-output
            >${params.initialTemperatureC} ℃</output
          >
        </label>
        <label class="slider">
          <span>环境</span>
          <input
            class="edu-range"
            type="range"
            data-heat-control="environment-temperature"
            min=${environmentMin}
            max=${HEAT_LIMITS.environmentTemperatureC.max}
            step="1"
            .value=${String(params.environmentTemperatureC)}
            @input=${(event: Event) =>
              cb.onUpdateEnvironmentTemp(
                Number((event.target as HTMLInputElement).value),
              )}
          />
          <output data-heat-environment-output
            >${params.environmentTemperatureC} ℃</output
          >
        </label>
        <label class="slider">
          <span>时长</span>
          <input
            class="edu-range"
            type="range"
            data-heat-control="duration"
            min=${HEAT_LIMITS.durationMin.min}
            max=${HEAT_LIMITS.durationMin.max}
            step="1"
            .value=${String(params.durationMin)}
            @input=${(event: Event) =>
              cb.onUpdateDuration(
                Number((event.target as HTMLInputElement).value),
              )}
          />
          <output data-heat-duration-output>${params.durationMin} min</output>
        </label>
        <label class="slider">
          <span>时刻</span>
          <input
            class="edu-range"
            type="range"
            data-heat-control="time"
            min="0"
            max=${params.durationMin}
            step=${TIME_STEP_MIN}
            .value=${String(params.timeMin)}
            @input=${(event: Event) =>
              cb.onSeekTime(Number((event.target as HTMLInputElement).value))}
          />
          <output data-heat-time-output
            >${params.timeMin.toFixed(2)} min</output
          >
        </label>
      </div>
    </section>
  `;
}

export function renderHeatDemoConditions(params: HeatParams) {
  const names = params.materials
    .map((material) => HEAT_MATERIALS[material].label)
    .join(" · ");
  return html`
    <section class="demo-conditions" data-heat-demo-conditions>
      <div class="condition-row">
        <span>材料组合</span>
        <strong>${names}</strong>
      </div>
      <div class="condition-row">
        <span>初温 → 环境温度</span>
        <strong
          >${params.initialTemperatureC} ℃ →
          ${params.environmentTemperatureC} ℃</strong
        >
      </div>
      <div class="condition-row">
        <span>观察时长</span>
        <strong>${params.durationMin} min</strong>
      </div>
      <div class="condition-row">
        <span>平衡容差</span>
        <strong>${HEAT_DEFAULT_TOLERANCE_C} ℃</strong>
      </div>
    </section>
  `;
}

export function renderHeatMetrics(result: HeatResult) {
  return html`
    <div class="metrics" aria-label="三块材料实时温度">
      ${result.blocks.map(
        (block) => html`
          <article
            class="metric metric-card material-${block.material}"
            data-heat-block=${block.material}
          >
            <div class="metric-head">
              <span class="material-name">
                <span class="material-dot" aria-hidden="true"></span>
                ${block.label}块
              </span>
              <span class="k-value">k=${block.k.toFixed(2)}/min</span>
            </div>
            <output
              class="temperature-value"
              data-heat-temperature=${block.material}
              >${block.temperatureC.toFixed(2)} ℃</output
            >
            <div class="metric-meta">
              <span>升 ${block.temperatureRiseC.toFixed(2)} ℃</span>
              <span>距环境 ${block.gapToEnvironmentC.toFixed(2)} ℃</span>
            </div>
          </article>
        `,
      )}
    </div>
  `;
}

export function renderHeatDifferences(result: HeatResult) {
  return html`
    <div
      class="difference-strip"
      data-heat-difference
      aria-label="三块材料实时温差"
    >
      <strong>最大温差 ${result.maxDifferenceC.toFixed(2)} ℃</strong>
      <div class="difference-list">
        ${result.differences.map(
          (pair) => html`
            <span class="difference-chip">
              ${pair.hotterLabel}−${pair.coolerLabel}
              <output>${pair.differenceC.toFixed(2)} ℃</output>
            </span>
          `,
        )}
      </div>
    </div>
  `;
}

export function renderHeatChart(
  result: HeatResult,
  activeTime: number,
  mode: "interactive" | "demo",
  cb: HeatChartCallbacks,
) {
  const params = result.params;
  const cursorX = chartX(activeTime, params.durationMin);
  const xTicks = [0, 0.25, 0.5, 0.75, 1];
  const yTicks = [0, 20, 40, 60, 80, 100];

  return html`
    <section class="chart-shell" aria-label="温度-时间曲线">
      <div class="chart-head">
        <span class="chart-title">温度—时间曲线</span>
        <span class="chart-hint" data-heat-cursor-readout>
          当前时刻 ${activeTime.toFixed(2)} min · 环境
          ${params.environmentTemperatureC} ℃
        </span>
      </div>
      <svg
        class="chart-svg"
        data-heat-chart
        viewBox=${`0 0 ${CHART.width} ${CHART.height}`}
        role="slider"
        tabindex=${mode === "interactive" ? "0" : "-1"}
        aria-label="时间游标，可拖动或使用方向键步进"
        aria-valuemin="0"
        aria-valuemax=${String(params.durationMin)}
        aria-valuenow=${String(activeTime)}
        aria-valuetext=${`${activeTime.toFixed(2)} min`}
        @pointerdown=${cb.onPointerDown}
        @pointermove=${cb.onPointerMove}
        @pointerup=${cb.onPointerUp}
        @pointercancel=${cb.onPointerCancel}
        @focusout=${cb.onFocusOut}
        @keydown=${cb.onKeyDown}
      >
        <rect
          class="plot-bg"
          x=${CHART.left}
          y=${CHART.top}
          width=${PLOT_WIDTH}
          height=${PLOT_HEIGHT}
          rx="8"
        ></rect>
        ${yTicks.map((temperature) => {
          const y = chartY(temperature);
          return svg`
            <line
              class="grid-line"
              x1=${CHART.left}
              x2=${CHART.width - CHART.right}
              y1=${y}
              y2=${y}
            ></line>
            <text
              class="axis-label"
              x=${CHART.left - 9}
              y=${y + 4}
              text-anchor="end"
            >
              ${temperature}
            </text>
          `;
        })}
        ${xTicks.map((ratio) => {
          const time = ratio * params.durationMin;
          const x = chartX(time, params.durationMin);
          return svg`
            <line
              class="grid-line"
              x1=${x}
              x2=${x}
              y1=${CHART.top}
              y2=${CHART.top + PLOT_HEIGHT}
            ></line>
            <text
              class="axis-label"
              x=${x}
              y=${CHART.top + PLOT_HEIGHT + 19}
              text-anchor="middle"
            >
              ${time.toFixed(ratio === 0 ? 0 : 1)}
            </text>
          `;
        })}
        <line
          class="axis-line"
          x1=${CHART.left}
          x2=${CHART.left}
          y1=${CHART.top}
          y2=${CHART.top + PLOT_HEIGHT}
        ></line>
        <line
          class="axis-line"
          x1=${CHART.left}
          x2=${CHART.width - CHART.right}
          y1=${CHART.top + PLOT_HEIGHT}
          y2=${CHART.top + PLOT_HEIGHT}
        ></line>
        <text
          class="axis-title"
          x=${CHART.left + PLOT_WIDTH / 2}
          y=${CHART.height - 8}
          text-anchor="middle"
        >
          时间 / min
        </text>
        <text
          class="axis-title"
          x="15"
          y=${CHART.top + PLOT_HEIGHT / 2}
          text-anchor="middle"
          transform=${`rotate(-90 15 ${CHART.top + PLOT_HEIGHT / 2})`}
        >
          温度 / ℃
        </text>

        <line
          class="environment-line"
          x1=${CHART.left}
          x2=${CHART.width - CHART.right}
          y1=${chartY(params.environmentTemperatureC)}
          y2=${chartY(params.environmentTemperatureC)}
        ></line>
        <text
          class="environment-label"
          x=${CHART.width - CHART.right - 4}
          y=${chartY(params.environmentTemperatureC) - 7}
          text-anchor="end"
        >
          环境 ${params.environmentTemperatureC} ℃
        </text>

        ${result.blocks.map(
          (block, index) => svg`
            <path
              class="curve material-${block.material}"
              data-heat-curve="${index}:${block.material}"
              d=${curvePath(result, index)}
            ></path>
          `,
        )}

        <line
          class="cursor-line"
          data-heat-cursor
          x1=${cursorX}
          x2=${cursorX}
          y1=${CHART.top}
          y2=${CHART.top + PLOT_HEIGHT}
        ></line>
        <path
          class="cursor-cap"
          d=${`M${cursorX - 6} ${CHART.top - 2} L${cursorX + 6} ${CHART.top - 2} L${cursorX} ${CHART.top + 8} Z`}
        ></path>
        ${result.blocks.map(
          (block) => svg`
            <circle
              class="point-dot material-${block.material}"
              data-heat-point=${block.material}
              cx=${cursorX}
              cy=${chartY(block.temperatureC)}
              r="6"
            ></circle>
          `,
        )}
      </svg>
      <div class="legend-row" aria-label="材料曲线图例">
        ${result.blocks.map(
          (block) => html`
            <span class="legend-item material-${block.material}">
              <span class="legend-line" aria-hidden="true"></span>
              ${block.label} k=${block.k.toFixed(2)}/min
            </span>
          `,
        )}
      </div>
    </section>
  `;
}

export function renderHeatDemoStrip(
  current: { id: string; label: string; question: string },
  frame: number,
  totalFrames: number,
  playing: boolean,
  cb: HeatDemoCallbacks,
) {
  return html`
    <div
      class="demo-strip"
      data-heat-demo
      data-heat-frame=${frame}
      data-heat-frame-id=${current.id}
    >
      <div class="demo-copy">
        <div class="group">
          <span class="step-counter" data-heat-step-counter>
            步骤 ${frame + 1} / ${totalFrames}
          </span>
          <strong>${current.label}</strong>
        </div>
        <span class="demo-question">${current.question}</span>
      </div>
      <div class="demo-controls" role="group" aria-label="演示播放控制">
        <button
          data-heat-step="prev"
          ?disabled=${frame <= 0}
          @click=${() => cb.onSeek(frame - 1)}
        >
          上一步
        </button>
        <button
          class="primary"
          data-heat-step="play"
          @click=${() => cb.onTogglePlay()}
        >
          ${playing ? "暂停" : "播放"}
        </button>
        <button
          data-heat-step="next"
          ?disabled=${frame >= totalFrames - 1}
          @click=${() => cb.onSeek(frame + 1)}
        >
          下一步
        </button>
      </div>
    </div>
  `;
}
