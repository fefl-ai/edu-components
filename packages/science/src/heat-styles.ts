import { css } from "lit";

export const heatStyles = css`
  * {
    box-sizing: border-box;
  }
  .panel-head,
  .toolbar,
  .chart-head,
  .metric-head,
  .difference-strip,
  .demo-strip,
  .review {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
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
  .workspace {
    display: grid;
    grid-template-columns: minmax(330px, 0.76fr) minmax(480px, 1.24fr);
    gap: 12px;
    align-items: stretch;
    min-width: 0;
  }
  .left-stack,
  .right-stack {
    display: grid;
    gap: 10px;
    align-content: start;
    min-width: 0;
  }
  .control-panel,
  .demo-conditions,
  .metric-card,
  .difference-strip,
  .review {
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
  }
  .control-panel {
    display: grid;
    gap: 9px;
    padding: 11px 12px;
  }
  .material-selects {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .material-field {
    display: grid;
    gap: 4px;
    min-width: 0;
    color: var(--_edu-muted);
    font-size: 12px;
    font-weight: 700;
  }
  .material-select,
  select {
    width: 100%;
    min-width: 0;
    min-height: 34px;
    padding: 4px 8px;
    border: 1px solid var(--_edu-border);
    border-radius: 8px;
    background: var(--_edu-surface);
    color: var(--_edu-text);
    font: inherit;
  }
  select:disabled {
    opacity: 0.58;
  }
  .slider-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px 8px;
  }
  .slider-grid .slider {
    display: grid;
    grid-template-columns: minmax(58px, auto) minmax(54px, 1fr) 54px;
    gap: 6px;
    min-height: 34px;
    padding: 4px 8px;
  }
  .slider-grid .slider input {
    width: 100%;
    min-width: 0;
    margin: 0;
  }
  .slider-grid output {
    min-width: 0;
    text-align: right;
    white-space: nowrap;
  }
  .metrics {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .metric-card {
    --_edu-material: var(--_edu-accent-bright);
    min-width: 0;
    display: grid;
    gap: 4px;
    padding: 9px 10px 10px;
    border-top: 4px solid var(--_edu-material);
  }
  .metric-card.material-copper,
  .material-copper {
    --_edu-material: var(--_edu-compare);
  }
  .metric-card.material-aluminum,
  .material-aluminum {
    --_edu-material: var(--_edu-range);
  }
  .metric-card.material-glass,
  .material-glass {
    --_edu-material: var(--_edu-done);
  }
  .metric-card.material-wood,
  .material-wood {
    --_edu-material: var(--_edu-accent-bright);
  }
  .material-name {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: 13px;
    font-weight: 700;
  }
  .material-dot {
    width: 10px;
    height: 10px;
    flex: none;
    border-radius: 50%;
    background: var(--_edu-material);
  }
  .k-value {
    color: var(--_edu-muted);
    font-size: 11px;
    font-family: var(--_edu-mono);
    white-space: nowrap;
  }
  .temperature-value {
    color: var(--_edu-text);
    font-size: 24px;
    font-weight: 800;
    line-height: 1.1;
    letter-spacing: 0;
  }
  .metric-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 7px;
    color: var(--_edu-muted);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .difference-strip {
    padding: 8px 10px;
    border-left: 4px solid var(--_edu-compare);
    font-size: 13px;
  }
  .difference-strip strong {
    white-space: nowrap;
  }
  .difference-list {
    display: flex;
    flex-wrap: wrap;
    gap: 5px 7px;
  }
  .difference-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border: 1px solid var(--_edu-border);
    border-radius: 999px;
    background: var(--_edu-surface);
    color: var(--_edu-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .difference-chip output {
    color: var(--_edu-text);
    font-size: 12px;
  }
  .chart-shell {
    display: grid;
    gap: 8px;
    min-width: 0;
    padding: 10px 10px 8px;
    border: 1px solid var(--_edu-border);
    border-radius: 14px;
    background: var(--_edu-stage);
    color: var(--_edu-stage-fg);
  }
  .chart-head {
    padding: 0 4px;
  }
  .chart-title {
    font-size: 14px;
    font-weight: 700;
  }
  .chart-hint {
    color: var(--_edu-muted);
    font-size: 12px;
  }
  .chart-svg {
    width: 100%;
    height: auto;
    aspect-ratio: 760 / 320;
    max-height: 330px;
    touch-action: none;
    user-select: none;
    cursor: ew-resize;
  }
  :host([mode="demo"]) .chart-svg {
    cursor: default;
  }
  .plot-bg {
    fill: var(--_edu-control-bg);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .grid-line {
    stroke: var(--_edu-border);
    stroke-width: 1;
    opacity: 0.58;
  }
  .axis-line {
    stroke: var(--_edu-muted);
    stroke-width: 1.25;
  }
  .axis-label {
    fill: var(--_edu-muted);
    font-family: var(--_edu-mono);
    font-size: 11px;
  }
  .axis-title {
    fill: var(--_edu-muted);
    font-size: 12px;
    font-weight: 700;
  }
  .environment-line {
    stroke: var(--_edu-compare);
    stroke-width: 1.5;
    stroke-dasharray: 7 5;
  }
  .environment-label {
    fill: var(--_edu-compare);
    font-size: 11px;
    font-weight: 700;
  }
  .curve {
    fill: none;
    stroke: var(--_edu-material);
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .cursor-line {
    stroke: var(--_edu-stage-fg);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .cursor-cap {
    fill: var(--_edu-stage-fg);
  }
  .point-dot {
    fill: var(--_edu-material);
    stroke: var(--_edu-stage);
    stroke-width: 3;
    vector-effect: non-scaling-stroke;
  }
  .legend-row {
    display: flex;
    flex-wrap: wrap;
    gap: 7px 12px;
    padding: 0 4px 2px;
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--_edu-muted);
    font-size: 12px;
  }
  .legend-line {
    width: 18px;
    height: 4px;
    border-radius: 999px;
    background: var(--_edu-material);
  }
  .status {
    min-width: 0;
  }
  .status-copy {
    flex: 1 1 320px;
    line-height: 1.45;
  }
  .equilibrium-tag {
    flex: none;
    padding: 2px 9px;
    border: 1px solid var(--_edu-border);
    border-radius: 999px;
    background: var(--_edu-accent-soft);
    color: var(--_edu-accent-text);
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }
  .equilibrium-tag.reached {
    background: var(--_edu-done-soft);
    color: var(--_edu-done);
    border-color: var(--_edu-done);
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
    min-width: 0;
    flex: 1 1 420px;
  }
  .demo-copy strong {
    font-size: 14px;
  }
  .demo-question {
    color: var(--_edu-muted);
    font-size: 12px;
    line-height: 1.45;
  }
  .demo-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .demo-conditions {
    display: grid;
    gap: 8px;
    padding: 12px;
    font-size: 13px;
  }
  .condition-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 10px;
    padding-bottom: 7px;
    border-bottom: 1px solid var(--_edu-border);
  }
  .condition-row:last-child {
    padding-bottom: 0;
    border-bottom: 0;
  }
  .condition-row span {
    color: var(--_edu-muted);
  }
  .review {
    align-items: flex-start;
    padding: 10px 12px;
    border-left: 4px solid var(--_edu-done);
  }
  .review-label {
    flex: none;
    padding: 2px 9px;
    border: 1px solid var(--_edu-done);
    border-radius: 999px;
    background: var(--_edu-done-soft);
    color: var(--_edu-done);
    font-size: 12px;
    font-weight: 700;
  }
  .review-copy {
    flex: 1 1 520px;
    min-width: 0;
    font-size: 13px;
    line-height: 1.5;
  }
  .review-copy strong {
    color: var(--_edu-text);
  }
  :host([data-classroom]) .panel {
    padding: 8px 12px;
    gap: 5px;
  }
  :host([data-classroom]) .scene-title {
    font-size: 21px;
  }
  :host([data-classroom]) .scene-note,
  :host([data-classroom]) .chart-hint {
    font-size: 16px;
  }
  :host([data-classroom]) .workspace {
    grid-template-columns: minmax(300px, 0.7fr) minmax(520px, 1.3fr);
    gap: 9px;
  }
  :host([data-classroom]) .control-panel {
    padding: 8px 10px;
    gap: 6px;
  }
  :host([data-classroom]) .material-field,
  :host([data-classroom]) .difference-strip,
  :host([data-classroom]) .review-copy {
    font-size: 16px;
  }
  :host([data-classroom]) .material-select,
  :host([data-classroom]) select {
    min-height: 42px;
    font-size: 17px;
  }
  :host([data-classroom]) .slider-grid .slider {
    min-height: 42px;
    font-size: 16px;
  }
  :host([data-classroom]) .temperature-value {
    font-size: 30px;
  }
  :host([data-classroom]) .metric-card {
    padding: 7px 8px 8px;
  }
  :host([data-classroom]) .metric-meta {
    display: none;
  }
  :host([data-classroom]) .chart-svg {
    max-height: 36vh;
  }
  :host([data-classroom]) .chart-title {
    font-size: 18px;
  }
  :host([data-classroom]) .axis-label,
  :host([data-classroom]) .axis-title,
  :host([data-classroom]) .environment-label,
  :host([data-classroom]) .legend-item {
    font-size: 15px;
  }
  :host([data-classroom]) .demo-question,
  :host([data-classroom]) .demo-conditions {
    font-size: 16px;
  }
  :host([data-classroom]) .review-copy {
    font-size: 17px;
  }
  @container (max-width: 880px) {
    .workspace {
      grid-template-columns: 1fr;
    }
  }
  @container (max-width: 680px) {
    .slider-grid {
      grid-template-columns: 1fr;
    }
    .slider-grid .slider {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .slider-grid .slider > span {
      grid-column: 1 / -1;
    }
  }
`;
