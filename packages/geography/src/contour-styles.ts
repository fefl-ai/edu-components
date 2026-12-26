import { css } from "lit";

export const contourStyles = css`
  * {
    box-sizing: border-box;
  }
  .panel {
    padding: 12px;
    gap: 10px;
  }
  .panel-head,
  .stage-head,
  .toolbar,
  .editor-row,
  .demo-strip,
  .profile-head,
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
  .profile-shell,
  .readout-card,
  .insight-strip {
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
  .coord-group {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .coord-field {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 7px;
    border: 1px solid var(--_edu-border);
    border-radius: 8px;
    background: var(--_edu-surface);
    color: var(--_edu-muted);
    font-family: var(--_edu-mono);
    font-size: 12px;
  }
  .coord-field input {
    width: 48px;
    min-height: 28px;
    padding: 2px 4px;
    border: 1px solid var(--_edu-border);
    border-radius: 6px;
    background: var(--_edu-control-bg);
    color: var(--_edu-text);
    font: inherit;
    text-align: center;
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1.18fr) minmax(330px, 0.82fr);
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
  .map-svg,
  .profile-svg {
    display: block;
    width: 100%;
    height: auto;
    touch-action: none;
    user-select: none;
  }
  .map-svg {
    max-height: 350px;
    aspect-ratio: 1;
    margin: 0 auto;
    cursor: crosshair;
  }
  :host([mode="demo"]) .map-svg {
    cursor: default;
  }
  .map-bg,
  .plot-bg {
    fill: var(--_edu-control-bg);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .map-grid,
  .grid-line {
    stroke: var(--_edu-border);
    stroke-width: 1;
    opacity: 0.55;
  }
  .contour-level {
    fill: none;
    stroke: var(--_edu-compare);
    stroke-width: 1.7;
    stroke-linecap: round;
    vector-effect: non-scaling-stroke;
  }
  .map-profile {
    stroke: var(--_edu-accent-bright);
    stroke-width: 3;
    stroke-linecap: round;
  }
  .map-handle {
    fill: var(--_edu-accent-bright);
    stroke: var(--_edu-stage-fg);
    stroke-width: 2;
    vector-effect: non-scaling-stroke;
  }
  .map-handle.end {
    fill: var(--_edu-compare);
  }
  .profile-shell {
    display: grid;
    gap: 6px;
    padding: 9px;
    min-width: 0;
  }
  .profile-title {
    font-size: 14px;
    font-weight: 700;
  }
  .profile-slope {
    color: var(--_edu-accent-text);
    font-family: var(--_edu-mono);
    font-size: 12px;
    font-weight: 700;
  }
  .profile-svg {
    max-height: 245px;
    aspect-ratio: 520 / 276;
  }
  .axis-line {
    stroke: var(--_edu-muted);
    stroke-width: 1.2;
  }
  .curve-area {
    fill: var(--_edu-accent-soft);
    opacity: 0.72;
  }
  .curve {
    fill: none;
    stroke: var(--_edu-accent-bright);
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
  .end-dot {
    fill: var(--_edu-accent-bright);
    stroke: var(--_edu-stage);
    stroke-width: 3;
  }
  .end-dot.end {
    fill: var(--_edu-compare);
  }
  .axis-label {
    fill: var(--_edu-muted);
    font-family: var(--_edu-mono);
    font-size: 10.5px;
  }
  .axis-title {
    fill: var(--_edu-muted);
    font-size: 11.5px;
    font-weight: 700;
  }
  .point-label {
    fill: var(--_edu-stage-fg);
    font-size: 11px;
    font-weight: 700;
  }
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }
  .metric {
    min-width: 0;
    padding: 7px 9px;
  }
  .metric output {
    font-size: 16px;
    line-height: 1.2;
  }
  .insight-strip {
    padding: 8px 10px;
    border-left: 4px solid var(--_edu-compare);
    font-size: 12.5px;
    line-height: 1.45;
  }
  .insight-strip strong {
    color: var(--_edu-text);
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
  :host([data-classroom]) .right-stack {
    gap: 5px;
  }
  :host([data-classroom]) .profile-shell {
    padding: 6px 9px;
  }
  :host([data-classroom]) .metric {
    padding: 5px 9px;
  }
  :host([data-classroom]) .scene-title {
    font-size: 21px;
  }
  :host([data-classroom]) .scene-note,
  :host([data-classroom]) .demo-question,
  :host([data-classroom]) .insight-strip,
  :host([data-classroom]) .summary-strip {
    font-size: 16px;
  }
  :host([data-classroom]) .stage-3d {
    height: clamp(240px, 25vw, 300px);
  }
  :host([data-classroom]) .profile-svg {
    max-height: 195px;
  }
  :host([data-classroom]) .profile-title,
  :host([data-classroom]) .stage-title {
    font-size: 17px;
  }
  :host([data-classroom]) .profile-slope,
  :host([data-classroom]) .coord-field {
    font-size: 15px;
  }
  :host([data-classroom]) .metric output {
    font-size: 19px;
  }
  :host([data-classroom]) .metric small {
    font-size: 14px;
  }
  @container (max-width: 900px) {
    .workspace {
      grid-template-columns: 1fr;
    }
  }
`;
