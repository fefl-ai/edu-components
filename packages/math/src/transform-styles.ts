import { css } from "lit";

export const transformStyles = css`
  * {
    box-sizing: border-box;
  }
  .panel-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 14px;
  }
  .title-copy {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .scene-title {
    font-size: 17px;
    line-height: 1.25;
  }
  .subtitle {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
    line-height: 1.4;
  }
  .demo-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid var(--_edu-border);
    background: var(--_edu-accent-soft);
  }
  .demo-copy {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    min-width: 0;
  }
  .demo-copy strong {
    color: var(--_edu-text);
  }
  .demo-copy span {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(280px, 0.85fr);
    gap: 12px;
    align-items: start;
  }
  .stage-column,
  .control-column {
    display: grid;
    gap: 10px;
    min-width: 0;
  }
  .transform-stage {
    padding: 8px;
  }
  .transform-svg {
    width: 100%;
    height: auto;
    max-height: 560px;
    aspect-ratio: 1 / 1;
    touch-action: none;
    user-select: none;
    outline: none;
  }
  .transform-svg text {
    font-family: var(--_edu-mono);
    pointer-events: none;
  }
  .grid-line {
    stroke: var(--_edu-stage-grid);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .grid-border {
    fill: none;
    stroke: var(--_edu-border);
    stroke-width: 1.5;
    vector-effect: non-scaling-stroke;
  }
  .grid-tick {
    fill: var(--_edu-muted);
    font-size: 10px;
  }
  .shape {
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .shape.original {
    fill: var(--_edu-accent-soft);
    stroke: var(--_edu-accent-bright);
    stroke-width: 3;
  }
  .shape.rotated {
    fill: var(--_edu-range-soft);
    stroke: var(--_edu-range);
    stroke-width: 2.4;
    stroke-dasharray: 8 6;
  }
  .shape.image {
    fill: var(--_edu-compare-soft);
    stroke: var(--_edu-compare);
    stroke-width: 3.2;
  }
  :host([mode="interactive"]) .shape.image {
    cursor: grab;
  }
  :host([mode="interactive"]) .shape.image:active {
    cursor: grabbing;
  }
  .mapping-link {
    stroke: var(--_edu-muted);
    stroke-width: 1.5;
    stroke-dasharray: 4 5;
    stroke-opacity: 0.86;
    pointer-events: none;
    vector-effect: non-scaling-stroke;
  }
  .vertex-original {
    fill: var(--_edu-accent-bright);
    stroke: var(--_edu-stage);
    stroke-width: 2;
  }
  .vertex-image {
    fill: var(--_edu-compare);
    stroke: var(--_edu-stage);
    stroke-width: 2;
  }
  .vertex-label {
    font-size: 13px;
    font-weight: 800;
    paint-order: stroke;
    stroke: var(--_edu-stage);
    stroke-width: 4px;
  }
  .vertex-label.original {
    fill: var(--_edu-accent-bright);
  }
  .vertex-label.image {
    fill: var(--_edu-compare);
  }
  .center-target {
    fill: var(--_edu-stage);
    fill-opacity: 0;
    pointer-events: all;
    cursor: crosshair;
  }
  :host([mode="demo"]) .center-target {
    pointer-events: none;
    cursor: default;
  }
  .center-ring {
    fill: var(--_edu-stage);
    stroke: var(--_edu-warn);
    stroke-width: 3;
    pointer-events: none;
  }
  .center-cross {
    stroke: var(--_edu-warn);
    stroke-width: 2;
    pointer-events: none;
  }
  .center-label {
    fill: var(--_edu-warn);
    font-size: 13px;
    font-weight: 800;
    paint-order: stroke;
    stroke: var(--_edu-stage);
    stroke-width: 5px;
  }
  .translation-line {
    stroke: var(--_edu-range);
    stroke-width: 2.6;
    fill: none;
    pointer-events: none;
  }
  .drag-handle {
    cursor: grab;
    outline: none;
  }
  .drag-handle:active {
    cursor: grabbing;
  }
  .drag-handle:focus-visible .drag-handle-ring {
    stroke-width: 4.5;
  }
  :host([mode="demo"]) .drag-handle {
    cursor: default;
    pointer-events: none;
  }
  .drag-handle-ring {
    fill: var(--_edu-surface-alt);
    stroke: var(--_edu-compare);
    stroke-width: 2.6;
  }
  .drag-handle-mark {
    fill: none;
    stroke: var(--_edu-compare);
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .control-card {
    display: grid;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 12px;
    border: 1px solid var(--_edu-border);
    background: var(--_edu-control-bg);
  }
  .control-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .control-head strong {
    color: var(--_edu-text);
  }
  .angle-options button {
    min-width: 62px;
  }
  .stepper-row {
    display: grid;
    grid-template-columns: 54px minmax(0, 1fr);
    gap: 8px;
    align-items: center;
  }
  .axis-label {
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
    font-weight: 700;
  }
  .stepper {
    display: grid;
    grid-template-columns: 36px minmax(44px, 1fr) 36px;
    gap: 4px;
    align-items: center;
  }
  .stepper output {
    text-align: center;
  }
  .icon-btn {
    min-width: 36px;
    min-height: 36px;
    padding: 0;
    line-height: 1;
    font-size: 18px;
  }
  .vector-readout {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .vector-readout output {
    color: var(--_edu-text);
    font-weight: 800;
  }
  .mapping-list {
    display: grid;
    gap: 4px;
    max-height: 150px;
    overflow: auto;
    padding-right: 2px;
  }
  .mapping-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: center;
    padding: 4px 7px;
    border-radius: 7px;
    background: var(--_edu-surface);
    border: 1px solid var(--_edu-border);
    font-family: var(--_edu-mono);
    font-size: 11px;
    color: var(--_edu-text);
    font-variant-numeric: tabular-nums;
  }
  .mapping-row small {
    color: var(--_edu-muted);
    font-size: 10px;
  }
  .area-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .preserve-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
    color: var(--_edu-muted);
    font-size: var(--_edu-fs-sm);
  }
  .badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid var(--_edu-done);
    background: var(--_edu-done-soft);
    color: var(--_edu-done);
    font-size: var(--_edu-fs-sm);
    font-weight: 800;
  }
  .badge.warn {
    border-color: var(--_edu-warn);
    background: var(--_edu-warn-soft);
    color: var(--_edu-text);
  }
  .status .tag {
    flex: none;
    padding: 2px 9px;
    border-radius: 999px;
    border: 1px solid currentColor;
    font-size: var(--_edu-fs-sm);
    font-weight: 800;
    color: var(--_edu-accent-text);
  }
  .status strong {
    flex: 1 1 260px;
    line-height: 1.5;
  }
  .control-note {
    color: var(--_edu-muted);
    font-size: 11px;
    line-height: 1.45;
  }
  :host([data-classroom]) .panel {
    padding: 10px 12px;
    gap: 8px;
  }
  :host([data-classroom]) .scene-title {
    font-size: 22px;
  }
  :host([data-classroom]) .subtitle,
  :host([data-classroom]) .control-note,
  :host([data-classroom]) .demo-copy span {
    display: none;
  }
  :host([data-classroom]) .workspace {
    grid-template-columns: minmax(0, 1.5fr) minmax(310px, 0.8fr);
    gap: 10px;
  }
  :host([data-classroom]) .control-card .seg,
  :host([data-classroom]) .control-card .stepper-row,
  :host([data-classroom]) .vector-readout span {
    display: none;
  }
  :host([data-classroom]) .transform-svg {
    max-height: 58vh;
  }
  :host([data-classroom]) .control-card {
    padding: 7px 9px;
    gap: 6px;
  }
  :host([data-classroom]) .mapping-list {
    max-height: 118px;
  }
  :host([data-classroom]) .status {
    padding: 7px 10px;
  }
  @container (max-width: 880px) {
    .workspace {
      grid-template-columns: 1fr;
    }
  }
`;
