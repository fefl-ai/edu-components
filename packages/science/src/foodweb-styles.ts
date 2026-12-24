import { css } from "lit";

export const foodwebStyles = css`
  * {
    box-sizing: border-box;
  }
  .panel-head,
  .toolbar,
  .graph-head,
  .demo-strip,
  .section-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 7px 12px;
  }
  .head-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .scene-title {
    margin: 0;
    font-size: 18px;
    line-height: 1.25;
    letter-spacing: 0;
  }
  .scene-note {
    color: var(--_edu-muted);
    font-size: 12px;
    line-height: 1.4;
  }
  .toolbar {
    min-width: 0;
  }
  .legend-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px 11px;
    min-width: 0;
    color: var(--_edu-muted);
    font-size: 11px;
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }
  .legend-line {
    width: 20px;
    height: 0;
    border-top: 2px solid var(--_edu-accent-bright);
  }
  .legend-line.candidate {
    border-top: 2px dashed var(--_edu-muted);
  }
  .legend-line.tracked {
    border-top: 4px solid var(--_edu-compare);
  }
  .legend-line.removed {
    border-top: 2px dashed var(--_edu-swap);
    opacity: 0.58;
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(286px, 336px);
    gap: 10px;
    align-items: stretch;
    min-width: 0;
  }
  .stage-card,
  .side-card {
    min-width: 0;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
  }
  .stage-card {
    display: grid;
    gap: 7px;
    padding: 9px 10px 8px;
    background: var(--_edu-stage);
    color: var(--_edu-stage-fg);
  }
  .graph-head {
    min-width: 0;
    padding: 0 3px;
  }
  .graph-title {
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
  }
  .graph-svg {
    width: 100%;
    height: auto;
    aspect-ratio: 920 / 440;
    max-height: 382px;
    user-select: none;
    touch-action: manipulation;
  }
  .graph-bg {
    fill: var(--_edu-control-bg);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .graph-caption {
    fill: var(--_edu-muted);
    font-size: 11px;
    font-weight: 600;
  }
  .edge-group {
    cursor: pointer;
  }
  .edge-hit {
    fill: none;
    stroke: var(--_edu-stage);
    stroke-opacity: 0;
    stroke-width: 18;
    vector-effect: non-scaling-stroke;
  }
  .edge-line {
    fill: none;
    stroke: var(--_edu-muted);
    stroke-width: 1.9;
    stroke-linecap: round;
    pointer-events: none;
    vector-effect: non-scaling-stroke;
  }
  .edge-group.candidate .edge-line {
    stroke-dasharray: 7 6;
    opacity: 0.68;
  }
  .edge-group.confirmed .edge-line {
    stroke: var(--_edu-accent-bright);
    stroke-width: 2.8;
  }
  .edge-group.removed .edge-line {
    stroke: var(--_edu-swap);
    opacity: 0.28;
  }
  .edge-group.preview .edge-line {
    stroke: var(--_edu-compare);
    stroke-width: 4.2;
    opacity: 1;
  }
  .edge-group:focus-visible .edge-line {
    stroke: var(--_edu-focus);
    stroke-width: 4.4;
    opacity: 1;
  }
  .edge-tracked-line {
    fill: none;
    stroke: var(--_edu-compare);
    stroke-width: 5;
    stroke-linecap: round;
    opacity: 0.94;
    pointer-events: none;
    vector-effect: non-scaling-stroke;
  }
  .arrow-base {
    fill: var(--_edu-muted);
  }
  .arrow-confirmed {
    fill: var(--_edu-accent-bright);
  }
  .arrow-preview {
    fill: var(--_edu-compare);
  }
  .node {
    pointer-events: none;
  }
  .node-box {
    fill: var(--_edu-control-bg);
    stroke: var(--_edu-border);
    stroke-width: 1.6;
  }
  .node.producer .node-box {
    fill: var(--_edu-done-soft);
    stroke: var(--_edu-done);
  }
  .node.consumer .node-box {
    fill: var(--_edu-range-soft);
    stroke: var(--_edu-range);
  }
  .node.on-path .node-box {
    stroke: var(--_edu-compare);
    stroke-width: 2.8;
  }
  .node.target .node-box {
    stroke: var(--_edu-accent-bright);
    stroke-width: 3.2;
  }
  .node.removed .node-box {
    fill: var(--_edu-swap-soft);
    stroke: var(--_edu-swap);
    stroke-dasharray: 6 5;
    opacity: 0.72;
  }
  .node-target-ring {
    fill: none;
    stroke: var(--_edu-accent-bright);
    stroke-width: 2;
    opacity: 0.72;
  }
  .node-role-bg {
    fill: var(--_edu-surface);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .node.producer .node-role-bg {
    stroke: var(--_edu-done);
  }
  .node.consumer .node-role-bg {
    stroke: var(--_edu-range);
  }
  .node-role-text {
    fill: var(--_edu-text);
    font-size: 10px;
    font-weight: 800;
    text-anchor: middle;
  }
  .node-label {
    fill: var(--_edu-stage-fg);
    font-size: 14px;
    font-weight: 700;
    text-anchor: middle;
  }
  .path-ribbon {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: 5px;
    min-width: 0;
    max-height: 54px;
    overflow: auto;
    padding: 0 2px 1px;
  }
  .path-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    padding: 2px 7px 2px 3px;
    border: 1px solid var(--_edu-border);
    border-radius: 999px;
    background: var(--_edu-control-bg);
    color: var(--_edu-stage-fg);
    font-size: 11px;
    line-height: 1.35;
  }
  .path-chip b {
    display: inline-grid;
    place-items: center;
    flex: none;
    min-width: 18px;
    height: 18px;
    border-radius: 999px;
    background: var(--_edu-compare-soft);
    color: var(--_edu-compare);
    font-family: var(--_edu-mono);
    font-size: 10px;
  }
  .path-chip span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .path-empty {
    color: var(--_edu-muted);
    font-size: 12px;
  }
  .side-card {
    display: grid;
    gap: 8px;
    align-content: start;
    padding: 10px;
  }
  .control-field {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .control-field > span,
  .section-head > span {
    color: var(--_edu-muted);
    font-size: 12px;
    font-weight: 700;
  }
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
    opacity: 0.56;
  }
  .readouts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .metric {
    min-width: 0;
    padding: 6px 8px;
    border-radius: 9px;
  }
  .metric small {
    font-size: 11px;
  }
  .metric output {
    font-size: 20px;
    line-height: 1.1;
  }
  .readout-row {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 78px minmax(0, 1fr);
    align-items: start;
    gap: 6px;
    min-width: 0;
    padding: 5px 8px;
    border: 1px solid var(--_edu-border);
    border-radius: 9px;
    background: var(--_edu-control-bg);
    color: var(--_edu-muted);
    font-size: 11px;
  }
  .readout-row output {
    min-width: 0;
    color: var(--_edu-text);
    font-family: var(--_edu-font);
    font-size: 12px;
    font-weight: 700;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .section {
    display: grid;
    gap: 5px;
    min-width: 0;
  }
  .section-head strong {
    font-size: 12px;
  }
  .edge-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    min-width: 0;
    max-height: 112px;
    overflow: auto;
    padding: 1px 2px 2px 1px;
  }
  .edge-button {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    min-height: 30px;
    padding: 3px 7px;
    overflow: hidden;
    border-radius: 8px;
    font-size: 11px;
    text-align: left;
  }
  .edge-button-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .edge-button-dot {
    width: 7px;
    height: 7px;
    flex: none;
    border-radius: 50%;
    border: 1px solid var(--_edu-muted);
    background: var(--_edu-control-bg);
  }
  .edge-button[aria-pressed="true"] .edge-button-dot {
    border-color: var(--_edu-on-accent);
    background: var(--_edu-on-accent);
  }
  .species-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    min-width: 0;
  }
  .species-toggle {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    min-height: 28px;
    padding: 3px 6px;
    border: 1px solid var(--_edu-border);
    border-radius: 8px;
    background: var(--_edu-control-bg);
    color: var(--_edu-text);
    font-size: 11px;
    cursor: pointer;
  }
  .species-toggle.removed {
    border-color: var(--_edu-swap);
    background: var(--_edu-swap-soft);
    color: var(--_edu-danger-fg);
    text-decoration: line-through;
  }
  .species-toggle input {
    flex: none;
    margin: 0;
    accent-color: var(--_edu-swap);
  }
  .species-toggle span:last-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .species-toggle:has(input:disabled) {
    cursor: default;
    opacity: 0.62;
  }
  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px 11px;
    min-width: 0;
    padding: 8px 11px;
    border-left: 4px solid var(--_edu-accent-bright);
  }
  .status-copy {
    flex: 1 1 330px;
    min-width: 0;
    line-height: 1.45;
  }
  .alternative-tag {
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
  .alternative-tag.alternative {
    border-color: var(--_edu-done);
    background: var(--_edu-done-soft);
    color: var(--_edu-done);
  }
  .alternative-tag.broken {
    border-color: var(--_edu-swap);
    background: var(--_edu-swap-soft);
    color: var(--_edu-danger-fg);
  }
  .demo-strip {
    padding: 8px 10px;
    border: 1px solid var(--_edu-border);
    border-radius: 11px;
    background: var(--_edu-accent-soft);
  }
  .demo-copy {
    display: grid;
    gap: 2px;
    flex: 1 1 420px;
    min-width: 0;
  }
  .demo-copy strong {
    font-size: 14px;
  }
  .demo-question {
    color: var(--_edu-muted);
    font-size: 12px;
    line-height: 1.4;
  }
  .demo-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
  }
  :host([mode="demo"]) .edge-group {
    cursor: default;
  }
  :host([data-classroom]) .panel {
    padding: 8px 11px;
    gap: 6px;
  }
  :host([data-classroom]) .scene-title {
    font-size: 21px;
  }
  :host([data-classroom]) .scene-note,
  :host([data-classroom]) .graph-title,
  :host([data-classroom]) .section-head strong {
    font-size: 16px;
  }
  :host([data-classroom]) .toolbar {
    display: none;
  }
  :host([data-classroom]) .workspace {
    grid-template-columns: minmax(0, 1fr) minmax(308px, 340px);
    gap: 8px;
  }
  :host([data-classroom]) .stage-card,
  :host([data-classroom]) .side-card {
    padding: 7px 8px;
  }
  :host([data-classroom]) .graph-svg {
    max-height: 334px;
  }
  :host([data-classroom]) .node-label {
    font-size: 15px;
  }
  :host([data-classroom]) .path-ribbon {
    max-height: 38px;
  }
  :host([data-classroom]) .side-card {
    gap: 6px;
  }
  :host([data-classroom]) .control-field > span,
  :host([data-classroom]) .section-head > span,
  :host([data-classroom]) .readout-row,
  :host([data-classroom]) .species-toggle {
    font-size: 14px;
  }
  :host([data-classroom]) select {
    min-height: 38px;
    font-size: 15px;
  }
  :host([data-classroom]) .metric output {
    font-size: 23px;
  }
  :host([data-classroom]) .readout-row {
    grid-template-columns: 88px minmax(0, 1fr);
  }
  :host([data-classroom]) .readout-row output {
    font-size: 14px;
  }
  :host([data-classroom]) .edge-list {
    max-height: 52px;
  }
  :host([data-classroom]) .edge-button {
    min-height: 44px;
    font-size: 13px;
  }
  :host([data-classroom]) .species-grid {
    gap: 3px;
  }
  :host([data-classroom]) .species-toggle {
    min-height: 32px;
    padding: 2px 5px;
  }
  :host([data-classroom]) .demo-copy strong {
    font-size: 17px;
  }
  :host([data-classroom]) .demo-question,
  :host([data-classroom]) .status-copy {
    font-size: 15px;
  }
  :host([data-classroom]) .alternative-tag {
    font-size: 15px;
  }
  @container (max-width: 880px) {
    .workspace {
      grid-template-columns: minmax(0, 1fr);
    }
    .side-card {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
    }
    .control-field,
    .readouts {
      grid-column: 1 / -1;
    }
  }
  @container (max-width: 620px) {
    .side-card {
      grid-template-columns: minmax(0, 1fr);
    }
    .edge-list,
    .species-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
