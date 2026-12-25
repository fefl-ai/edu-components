import { css } from "lit";
import { rangeError, type EduError } from "@cleverfengliang/core/errors";
import { GraticuleInputError, cloneGraticuleParams } from "./graticule.ts";
import type { GeographyGraticuleState } from "./graticule-panel.ts";

const MAP_LEFT = 42;
const MAP_TOP = 24;
const MAP_PLOT_WIDTH = 560;
const MAP_PLOT_HEIGHT = 280;

export function cloneState(state: GeographyGraticuleState): GeographyGraticuleState {
  return {
    mode: state.mode,
    frame: state.frame,
    params: cloneGraticuleParams(state.params),
  };
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function errorFromKernel(error: unknown): EduError {
  if (error instanceof GraticuleInputError) return error.eduError;
  return rangeError(
    "params",
    error instanceof Error ? error.message : "经纬网参数无法计算",
    {
      received: error instanceof Error ? error.name : error,
      hint: "按 manifest.json 中 edu-geo-graticule 的参数范围修正输入",
    },
  );
}

export function degreeTicks(min: number, max: number, step: number) {
  const values: number[] = [];
  for (let value = min; value <= max; value += step) values.push(value);
  return values;
}

export function mapX(longitude: number) {
  return MAP_LEFT + ((longitude + 180) / 360) * MAP_PLOT_WIDTH;
}

export function mapY(latitude: number) {
  return MAP_TOP + ((90 - latitude) / 180) * MAP_PLOT_HEIGHT;
}

export const graticulePanelStyles = css`
      * {
        box-sizing: border-box;
      }
      .panel {
        padding: 12px;
        gap: 10px;
      }
      .panel-head,
      .stage-head,
      .editor-row,
      .demo-strip,
      .point-head,
      .difference-head,
      .summary-strip {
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
        font-size: 18px;
        line-height: 1.3;
        letter-spacing: 0;
      }
      .scene-note {
        color: var(--_edu-muted);
        font-size: 13px;
        line-height: 1.45;
      }
      .editor,
      .point-card,
      .difference-card,
      .hemisphere-card {
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-control-bg);
      }
      .editor {
        display: grid;
        gap: 8px;
        padding: 9px 10px;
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
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 8px;
        width: 100%;
      }
      .slider-grid .slider {
        display: grid;
        grid-template-columns: minmax(72px, auto) minmax(76px, 1fr) 56px;
        gap: 6px;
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
        grid-template-columns: minmax(0, 1.16fr) minmax(350px, 0.84fr);
        gap: 10px;
        align-items: start;
        min-width: 0;
      }
      .left-stack,
      .right-stack {
        display: grid;
        gap: 9px;
        min-width: 0;
      }
      .stage-card {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 14px;
        background: var(--_edu-stage);
        color: var(--_edu-stage-fg);
      }
      .stage-title {
        font-size: 14px;
        font-weight: 700;
      }
      .stage-3d {
        position: relative;
        height: clamp(280px, 31vw, 360px);
        overflow: hidden;
        border: 1px solid var(--_edu-border);
        border-radius: 12px;
        background: var(--_edu-stage);
      }
      .stage-3d > div {
        width: 100%;
        height: 100%;
      }
      .map-svg {
        display: block;
        width: 100%;
        height: auto;
        max-height: 360px;
        aspect-ratio: 2 / 1;
        touch-action: none;
        user-select: none;
      }
      .map-bg {
        fill: var(--_edu-control-bg);
        stroke: var(--_edu-border);
        stroke-width: 1;
      }
      .map-grid {
        stroke: var(--_edu-border);
        stroke-width: 1;
        opacity: 0.62;
      }
      .map-major {
        stroke: var(--_edu-compare);
        stroke-width: 1.7;
        opacity: 0.78;
      }
      .map-axis-label {
        fill: var(--_edu-muted);
        font-family: var(--_edu-mono);
        font-size: 10px;
      }
      .map-marker {
        fill: var(--_edu-accent-bright);
        stroke: var(--_edu-stage);
        stroke-width: 2.5;
      }
      .map-marker.reference {
        fill: var(--_edu-compare);
      }
      .point-card,
      .difference-card,
      .hemisphere-card {
        display: grid;
        gap: 6px;
        padding: 9px 10px;
        min-width: 0;
      }
      .point-card.marker {
        border-left: 4px solid var(--_edu-accent-bright);
      }
      .point-card.reference {
        border-left: 4px solid var(--_edu-compare);
      }
      .point-title {
        font-size: 13px;
        font-weight: 700;
      }
      .point-chip {
        color: var(--_edu-muted);
        font-size: 11.5px;
        font-weight: 700;
      }
      .point-readings {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 5px 8px;
      }
      .reading {
        display: grid;
        gap: 1px;
        min-width: 0;
      }
      .reading small {
        color: var(--_edu-muted);
        font-size: 11px;
      }
      .reading output {
        font-size: 16px;
        line-height: 1.2;
      }
      .point-hemisphere {
        color: var(--_edu-accent-text);
        font-size: 12.5px;
        font-weight: 700;
      }
      .difference-card {
        border-left: 4px solid var(--_edu-range);
      }
      .difference-card.wrapped {
        border-left-color: var(--_edu-done);
        background: var(--_edu-accent-soft);
      }
      .difference-title {
        font-size: 13px;
        font-weight: 700;
      }
      .difference-value {
        color: var(--_edu-text);
        font-family: var(--_edu-mono);
        font-size: 26px;
        font-weight: 800;
        line-height: 1;
      }
      .difference-formula {
        color: var(--_edu-muted);
        font-size: 12px;
        line-height: 1.4;
      }
      .hemisphere-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .hemisphere-tag {
        display: inline-flex;
        align-items: center;
        padding: 3px 8px;
        border: 1px solid var(--_edu-border);
        border-radius: 999px;
        background: var(--_edu-surface);
        color: var(--_edu-muted);
        font-size: 12px;
        font-weight: 700;
      }
      .hemisphere-tag.same {
        border-color: var(--_edu-done);
        background: var(--_edu-done-soft);
        color: var(--_edu-done);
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
        line-height: 1.45;
      }
      .demo-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
      }
      .summary-strip {
        align-items: flex-start;
        padding: 9px 12px;
        border: 1px solid var(--_edu-border);
        border-left: 4px solid var(--_edu-done);
        border-radius: 10px;
        background: var(--_edu-control-bg);
        font-size: 13px;
        line-height: 1.5;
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
      :host([data-classroom]) .difference-formula {
        font-size: 16px;
      }
      :host([data-classroom]) .stage-3d {
        height: clamp(240px, 25vw, 300px);
      }
      :host([data-classroom]) .map-svg {
        max-height: 245px;
      }
      :host([data-classroom]) .stage-title,
      :host([data-classroom]) .point-title,
      :host([data-classroom]) .difference-title {
        font-size: 17px;
      }
      :host([data-classroom]) .slider-grid .slider {
        min-height: 40px;
        font-size: 15px;
      }
      :host([data-classroom]) .reading output {
        font-size: 19px;
      }
      :host([data-classroom]) .point-hemisphere,
      :host([data-classroom]) .hemisphere-tag {
        font-size: 15px;
      }
      :host([data-classroom]) .difference-value {
        font-size: 31px;
      }
      :host([data-classroom]) .right-stack {
        gap: 6px;
      }
      :host([data-classroom]) .point-card,
      :host([data-classroom]) .difference-card,
      :host([data-classroom]) .hemisphere-card {
        padding: 6px 9px;
        gap: 5px;
      }
      :host([data-classroom]) .difference-value {
        font-size: 26px;
      }
      @container (max-width: 920px) {
        .workspace {
          grid-template-columns: 1fr;
        }
      }
      @container (max-width: 680px) {
        .slider-grid {
          grid-template-columns: 1fr;
        }
      }
`;
