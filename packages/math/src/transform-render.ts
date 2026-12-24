import { html, svg } from "lit";
import {
  TRANSFORM_GRID_MAX,
  TRANSFORM_GRID_SIZE,
  type TransformGridPoint,
  type TransformResult,
} from "./transform.ts";

export const VIEW = 640;
export const GRID_STEP = 48;
export const GRID_ORIGIN = (VIEW - (TRANSFORM_GRID_SIZE - 1) * GRID_STEP) / 2;
export const GRID_COORDINATES = Array.from(
  { length: TRANSFORM_GRID_SIZE },
  (_, index) => index,
);

export function toSvgX(value: number): number {
  return GRID_ORIGIN + value * GRID_STEP;
}

export function toSvgY(value: number): number {
  return GRID_ORIGIN + (TRANSFORM_GRID_MAX - value) * GRID_STEP;
}

export function renderTransformGrid() {
  const gridStart = GRID_ORIGIN;
  const gridEnd = GRID_ORIGIN + (TRANSFORM_GRID_SIZE - 1) * GRID_STEP;
  const axisStart = gridStart - 28;
  const axisEnd = gridEnd + 26;
  return svg`
    <rect
      x="0"
      y="0"
      width=${VIEW}
      height=${VIEW}
      fill="var(--_edu-stage)"
    />
    ${GRID_COORDINATES.map(
      (index) => svg`
        <line
          class="grid-line"
          x1=${toSvgX(index)}
          y1=${gridStart}
          x2=${toSvgX(index)}
          y2=${gridEnd}
        />
        <line
          class="grid-line"
          x1=${gridStart}
          y1=${toSvgY(index)}
          x2=${gridEnd}
          y2=${toSvgY(index)}
        />
        <text
          class="grid-tick"
          x=${toSvgX(index)}
          y=${axisEnd}
          text-anchor="middle"
        >${index}</text>
        <text
          class="grid-tick"
          x=${axisStart}
          y=${toSvgY(index) + 3}
          text-anchor="end"
        >${index}</text>
      `,
    )}
    <rect
      class="grid-border"
      x=${gridStart}
      y=${gridStart}
      width=${(TRANSFORM_GRID_SIZE - 1) * GRID_STEP}
      height=${(TRANSFORM_GRID_SIZE - 1) * GRID_STEP}
      rx="2"
    />
  `;
}

export function renderTransformCenterTargets(
  result: TransformResult,
  onSelectCenter: (point: TransformGridPoint) => void,
) {
  return svg`
    ${GRID_COORDINATES.flatMap((y) =>
      GRID_COORDINATES.map(
        (x) => svg`
          <circle
            class="center-target"
            data-transform-center="${x}:${y}"
            cx=${toSvgX(x)}
            cy=${toSvgY(y)}
            r="14"
            aria-label=${`旋转中心 (${x}, ${y})`}
            @click=${() => onSelectCenter({ x, y })}
          />
        `,
      ),
    )}
    <g data-transform-center-marker>
      <circle
        class="center-ring"
        cx=${toSvgX(result.rotationCenter.x)}
        cy=${toSvgY(result.rotationCenter.y)}
        r="9"
      />
      <line
        class="center-cross"
        x1=${toSvgX(result.rotationCenter.x) - 13}
        y1=${toSvgY(result.rotationCenter.y)}
        x2=${toSvgX(result.rotationCenter.x) + 13}
        y2=${toSvgY(result.rotationCenter.y)}
      />
      <line
        class="center-cross"
        x1=${toSvgX(result.rotationCenter.x)}
        y1=${toSvgY(result.rotationCenter.y) - 13}
        x2=${toSvgX(result.rotationCenter.x)}
        y2=${toSvgY(result.rotationCenter.y) + 13}
      />
      <text
        class="center-label"
        x=${toSvgX(result.rotationCenter.x) + 15}
        y=${toSvgY(result.rotationCenter.y) - 11}
      >O (${result.rotationCenter.x}, ${result.rotationCenter.y})</text>
    </g>
  `;
}

export function renderTransformVertices(
  points: readonly TransformGridPoint[],
  kind: "original" | "image",
) {
  const labelSuffix = kind === "image" ? "′" : "";
  const offsetX = kind === "image" ? 7 : -7;
  const offsetY = kind === "image" ? 10 : -8;
  const anchor = kind === "image" ? "start" : "end";
  return svg`
    ${points.map(
      (current, index) => svg`
        <circle
          class=${`vertex-${kind}`}
          cx=${toSvgX(current.x)}
          cy=${toSvgY(current.y)}
          r="4.2"
        />
        <text
          class=${`vertex-label ${kind}`}
          x=${toSvgX(current.x) + offsetX}
          y=${toSvgY(current.y) + offsetY}
          text-anchor=${anchor}
        >${String.fromCharCode(65 + index)}${labelSuffix}</text>
      `,
    )}
  `;
}

export function renderTransformMappingLinks(
  result: TransformResult,
  targets: readonly TransformGridPoint[],
) {
  return svg`
    ${result.correspondences.map(
      (item, index) => svg`
        <line
          class="mapping-link"
          data-transform-link=${index}
          x1=${toSvgX(item.original.x)}
          y1=${toSvgY(item.original.y)}
          x2=${toSvgX(targets[index].x)}
          y2=${toSvgY(targets[index].y)}
        />
      `,
    )}
  `;
}

export function renderTransformButtonStepper(
  kind: "center-axis" | "translate",
  mode: "interactive" | "demo",
  value: number,
  min: number,
  max: number,
  onStep: (delta: number) => void,
  labels: { decrement: string; increment: string; value: string },
) {
  const decrementButton =
    kind === "center-axis"
      ? html`
          <button
            class="icon-btn"
            data-transform-center-axis="${labels.value}:dec"
            aria-label=${labels.decrement}
            title=${labels.decrement}
            ?disabled=${mode !== "interactive" || value <= min}
            @click=${() => onStep(-1)}
          >
            −
          </button>
        `
      : html`
          <button
            class="icon-btn"
            data-transform-translate="${labels.value}:dec"
            aria-label=${labels.decrement}
            title=${labels.decrement}
            ?disabled=${mode !== "interactive" || value <= min}
            @click=${() => onStep(-1)}
          >
            −
          </button>
        `;
  const incrementButton =
    kind === "center-axis"
      ? html`
          <button
            class="icon-btn"
            data-transform-center-axis="${labels.value}:inc"
            aria-label=${labels.increment}
            title=${labels.increment}
            ?disabled=${mode !== "interactive" || value >= max}
            @click=${() => onStep(1)}
          >
            +
          </button>
        `
      : html`
          <button
            class="icon-btn"
            data-transform-translate="${labels.value}:inc"
            aria-label=${labels.increment}
            title=${labels.increment}
            ?disabled=${mode !== "interactive" || value >= max}
            @click=${() => onStep(1)}
          >
            +
          </button>
        `;
  return html`
    <div class="stepper-row">
      <span class="axis-label">${labels.value}</span>
      <div class="stepper" role="group" aria-label=${labels.value}>
        ${decrementButton}
        <output data-transform-value=${kind}>${value}</output>
        ${incrementButton}
      </div>
    </div>
  `;
}
