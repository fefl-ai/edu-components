import { html, svg } from "lit";
import type { SeasonsParams, SeasonsResult } from "./seasons.ts";
import {
  DAYBAR_HEIGHT,
  DAYBAR_WIDTH,
  DAYBAR_X,
  DAYBAR_Y,
  DAY_PRESETS,
  DEMO_FRAMES,
  LAST_DEMO_FRAME,
  MAP_HEIGHT,
  MAP_WIDTH,
  ORBIT_EARTH_RADIUS,
  ORBIT_RADIUS_X,
  ORBIT_RADIUS_Y,
  ORBIT_SUN_X,
  ORBIT_SUN_Y,
  SKY_CENTER_X,
  SKY_HORIZON_Y,
  SKY_RADIUS,
  SOLSTICE_DAY,
  clamp,
  dayLabel,
  formatHour,
  formatLatitude,
  radians,
} from "./seasons-presets.ts";

export interface SeasonsEditorCallbacks {
  onChooseDay: (dayOfYear: number) => void;
  onChooseLatitude: (latitudeDeg: number) => void;
  onChooseHour: (hour: number) => void;
  onChooseTiltMode: (tiltMode: SeasonsParams["tiltMode"]) => void;
}

export interface SeasonsDemoCallbacks {
  onSeek: (frame: number) => void;
  onTogglePlay: () => void;
}

export function renderSeasonsEditor(
  params: SeasonsParams,
  cb: SeasonsEditorCallbacks,
) {
  return html`
    <section class="editor" data-seasons-controls aria-label="昼夜季节参数">
      <div class="editor-row">
        <span class="editor-label">日期快捷</span>
        <div class="group" role="group" aria-label="日期快捷预设">
          ${DAY_PRESETS.map(
            (preset) => html`
              <button
                data-seasons-preset=${preset.dayOfYear}
                aria-pressed=${String(params.dayOfYear === preset.dayOfYear)}
                @click=${() => cb.onChooseDay(preset.dayOfYear)}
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
            @click=${() => cb.onChooseTiltMode("earth")}
          >
            真实地轴
          </button>
          <button
            data-seasons-tilt="upright"
            aria-pressed=${String(params.tiltMode === "upright")}
            @click=${() => cb.onChooseTiltMode("upright")}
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
              cb.onChooseDay(Number((event.target as HTMLInputElement).value))}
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
              cb.onChooseLatitude(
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
              cb.onChooseHour(Number((event.target as HTMLInputElement).value))}
          />
          <output data-seasons-hour-output>
            ${formatHour(params.hour)}
          </output>
        </label>
      </div>
    </section>
  `;
}

export function renderSeasonsDemoStrip(
  frame: number,
  playing: boolean,
  cb: SeasonsDemoCallbacks,
) {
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
          @click=${() => cb.onSeek(frame - 1)}
        >
          上一步
        </button>
        <button
          class="primary"
          data-seasons-step="play"
          @click=${() => cb.onTogglePlay()}
        >
          ${playing ? "暂停" : "播放"}
        </button>
        <button
          data-seasons-step="next"
          ?disabled=${frame >= LAST_DEMO_FRAME}
          @click=${() => cb.onSeek(frame + 1)}
        >
          下一步
        </button>
      </div>
    </div>
  `;
}

export function renderSeasons2D(result: SeasonsResult) {
  const { dayOfYear, latitudeDeg, hour, tiltMode } = result.params;
  const phase = (Math.PI * 2 * (dayOfYear - SOLSTICE_DAY)) / 365;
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
  const bandOffset = Math.sin(latitudeRad) * ORBIT_EARTH_RADIUS;
  const bandHalf = Math.cos(latitudeRad) * ORBIT_EARTH_RADIUS;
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
      : (result.sunriseHour ?? 0);
  const daylightEnd = result.polarDay
    ? 24
    : result.polarNight
      ? hour
      : (result.sunsetHour ?? 0);
  const rangeX = DAYBAR_X + (daylightStart / 24) * DAYBAR_WIDTH;
  const rangeWidth = ((daylightEnd - daylightStart) / 24) * DAYBAR_WIDTH;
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
      <text class="diagram-mono strong" x="454" y="205">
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
      <text class="diagram-mono strong" x=${DAYBAR_X} y=${DAYBAR_Y + 52}>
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
