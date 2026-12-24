import { css } from "lit";

export const seasonsStyles = css`
  * {
    box-sizing: border-box;
  }
  .panel {
    padding: 12px;
    gap: 10px;
  }
  .panel-head,
  .stage-head,
  .metric-head,
  .editor-row,
  .summary-strip,
  .demo-strip {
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
    font-size: 19px;
    line-height: 1.3;
    letter-spacing: 0;
  }
  .scene-note {
    color: var(--_edu-muted);
    font-size: 13px;
    line-height: 1.42;
  }
  .editor {
    display: grid;
    gap: 8px;
    padding: 9px 10px;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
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
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px;
    width: 100%;
  }
  .slider-grid .slider {
    display: grid;
    grid-template-columns: minmax(86px, auto) minmax(76px, 1fr) 72px;
    gap: 7px;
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
    grid-template-columns: minmax(0, 1.2fr) minmax(350px, 0.8fr);
    gap: 10px;
    align-items: start;
    min-width: 0;
  }
  .stage-card {
    display: grid;
    gap: 7px;
    min-width: 0;
    padding: 8px;
    border: 1px solid var(--_edu-border);
    border-radius: 14px;
    background:
      radial-gradient(
        circle at 20% 16%,
        var(--_edu-stage-glow),
        transparent 52%
      ),
      var(--_edu-stage);
    color: var(--_edu-stage-fg);
    overflow: hidden;
  }
  .stage-title {
    color: var(--_edu-stage-fg);
    font-size: 14px;
    font-weight: 700;
  }
  .stage-3d {
    position: relative;
    height: clamp(282px, 29vw, 352px);
    overflow: hidden;
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-stage);
  }
  .stage-3d > div {
    width: 100%;
    height: 100%;
  }
  .season-svg {
    display: block;
    width: 100%;
    height: clamp(282px, 29vw, 352px);
    border: 1px solid var(--_edu-border);
    border-radius: 12px;
    background: var(--_edu-control-bg);
  }
  .diagram-card {
    fill: var(--_edu-control-bg);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .diagram-caption {
    fill: var(--_edu-stage-fg);
    font-family: var(--_edu-font);
    font-size: 13px;
    font-weight: 700;
  }
  .diagram-label {
    fill: var(--_edu-muted);
    font-family: var(--_edu-font);
    font-size: 11.5px;
  }
  .diagram-mono {
    fill: var(--_edu-muted);
    font-family: var(--_edu-mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  .diagram-mono.strong {
    fill: var(--_edu-accent-text);
    font-size: 13px;
    font-weight: 700;
  }
  .orbit-track {
    fill: none;
    stroke: var(--_edu-border);
    stroke-width: 1.5;
    stroke-dasharray: 4 5;
  }
  .orbit-month {
    fill: var(--_edu-muted);
    opacity: 0.62;
  }
  .diagram-sun-halo {
    fill: var(--_edu-compare-soft);
  }
  .diagram-sun-core {
    fill: var(--_edu-compare);
    stroke: var(--_edu-stage);
    stroke-width: 1.5;
  }
  .diagram-sun-ray {
    stroke: var(--_edu-compare);
    stroke-width: 1.2;
    opacity: 0.32;
    stroke-dasharray: 4 4;
  }
  .diagram-earth-night {
    fill: var(--_edu-surface-alt);
    stroke: var(--_edu-border);
    stroke-width: 1.2;
  }
  .diagram-earth-day {
    fill: var(--_edu-range);
    opacity: 0.7;
  }
  .diagram-earth-outline {
    fill: none;
    stroke: var(--_edu-border);
    stroke-width: 1.2;
  }
  .diagram-terminator {
    stroke: var(--_edu-stage-fg);
    stroke-width: 1.4;
    opacity: 0.62;
  }
  .diagram-axis-reference {
    stroke: var(--_edu-muted);
    stroke-width: 1;
    stroke-dasharray: 4 5;
    opacity: 0.55;
  }
  .diagram-axis {
    stroke: var(--_edu-compare);
    stroke-width: 2.5;
    stroke-linecap: round;
  }
  .diagram-axis-cap {
    fill: var(--_edu-compare);
  }
  .diagram-latitude-band {
    stroke: var(--_edu-accent-bright);
    stroke-width: 2.6;
    stroke-linecap: round;
  }
  .diagram-observer {
    fill: var(--_edu-stage-fg);
  }
  .sky-dome {
    fill: var(--_edu-surface-alt);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .sky-ground {
    fill: var(--_edu-control-bg);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .sky-horizon {
    stroke: var(--_edu-accent-text);
    stroke-width: 1.5;
    opacity: 0.76;
  }
  .sky-ray {
    stroke: var(--_edu-compare);
    stroke-width: 1.7;
    opacity: 0.85;
  }
  .sky-ray.night {
    stroke: var(--_edu-muted);
    opacity: 0.6;
    stroke-dasharray: 4 4;
  }
  .sky-arc {
    fill: none;
    stroke: var(--_edu-compare);
    stroke-width: 1.6;
    opacity: 0.8;
  }
  .sky-sun {
    fill: var(--_edu-compare);
    stroke: var(--_edu-stage);
    stroke-width: 2;
  }
  .sky-observer {
    fill: var(--_edu-accent-bright);
    stroke: var(--_edu-stage);
    stroke-width: 2;
  }
  .daylight-track {
    fill: var(--_edu-control-bg);
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .daylight-range {
    fill: var(--_edu-accent-bright);
    opacity: 0.76;
  }
  .daylight-range.polar-day {
    fill: var(--_edu-done);
    opacity: 0.86;
  }
  .daylight-marker {
    stroke: var(--_edu-compare);
    stroke-width: 2.4;
    stroke-linecap: round;
  }
  .daylight-tick {
    stroke: var(--_edu-border);
    stroke-width: 1;
  }
  .right-stack {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
  .metrics-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }
  .metric-card,
  .hemisphere-card {
    display: grid;
    gap: 5px;
    min-width: 0;
    padding: 8px 9px;
    border: 1px solid var(--_edu-border);
    border-radius: 11px;
    background: var(--_edu-control-bg);
  }
  .metric-card.declination {
    border-left: 4px solid var(--_edu-compare);
  }
  .metric-card.altitude {
    border-left: 4px solid var(--_edu-range);
  }
  .metric-card.daylight {
    border-left: 4px solid var(--_edu-accent-bright);
  }
  .metric-card.sun-times {
    border-left: 4px solid var(--_edu-done);
  }
  .metric-title {
    color: var(--_edu-muted);
    font-size: 11.5px;
    font-weight: 700;
  }
  .metric-chip {
    color: var(--_edu-accent-text);
    font-size: 11px;
    font-weight: 700;
    text-align: right;
  }
  .metric-value {
    color: var(--_edu-text);
    font-family: var(--_edu-mono);
    font-size: 24px;
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .metric-note {
    color: var(--_edu-muted);
    font-size: 11.5px;
    line-height: 1.35;
  }
  .sun-time-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .sun-time {
    display: grid;
    gap: 1px;
  }
  .sun-time small {
    color: var(--_edu-muted);
    font-size: 10.5px;
  }
  .sun-time output {
    font-size: 16px;
    line-height: 1.2;
  }
  .hemisphere-card {
    gap: 7px;
  }
  .hemisphere-title {
    font-size: 13px;
    font-weight: 700;
  }
  .hemisphere-rows {
    display: grid;
    gap: 6px;
  }
  .compare-row {
    display: grid;
    grid-template-columns: 68px minmax(0, 1fr) 54px;
    gap: 7px;
    align-items: center;
    font-size: 11.5px;
    color: var(--_edu-muted);
  }
  .compare-row output {
    text-align: right;
    font-size: 12px;
    color: var(--_edu-text);
  }
  .compare-track {
    height: 8px;
    border-radius: 999px;
    border: 1px solid var(--_edu-border);
    background: var(--_edu-surface);
    overflow: hidden;
  }
  .compare-fill {
    display: block;
    height: 100%;
    border-radius: inherit;
  }
  .compare-fill.north {
    background: var(--_edu-range);
  }
  .compare-fill.south {
    background: var(--_edu-compare);
  }
  .hemisphere-difference {
    color: var(--_edu-accent-text);
    font-size: 12px;
    font-weight: 700;
  }
  .summary-strip {
    align-items: flex-start;
    padding: 9px 12px;
    border: 1px solid var(--_edu-border);
    border-left: 4px solid var(--_edu-done);
    border-radius: 10px;
    background: var(--_edu-control-bg);
    font-size: 13px;
    line-height: 1.48;
  }
  .model-note {
    color: var(--_edu-muted);
    font-size: 11.5px;
    line-height: 1.4;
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
    line-height: 1.44;
  }
  .demo-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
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
  :host([data-classroom]) .model-note {
    font-size: 16px;
  }
  :host([data-classroom]) .editor {
    gap: 5px;
    padding: 6px 8px;
  }
  :host([data-classroom]) .slider-grid .slider {
    min-height: 40px;
    font-size: 15px;
  }
  :host([data-classroom]) .stage-3d,
  :host([data-classroom]) .season-svg {
    height: clamp(238px, 23vw, 286px);
  }
  :host([data-classroom]) .stage-title,
  :host([data-classroom]) .metric-title,
  :host([data-classroom]) .hemisphere-title {
    font-size: 16px;
  }
  :host([data-classroom]) .metric-value {
    font-size: 27px;
  }
  :host([data-classroom]) .metric-note,
  :host([data-classroom]) .metric-chip,
  :host([data-classroom]) .hemisphere-difference,
  :host([data-classroom]) .compare-row {
    font-size: 15px;
  }
  :host([data-classroom]) .sun-time output {
    font-size: 20px;
  }
  :host([data-classroom]) .metric-card,
  :host([data-classroom]) .hemisphere-card {
    padding: 6px 8px;
    gap: 4px;
  }
  :host([data-classroom]) .metrics-grid {
    gap: 6px;
  }
  :host([data-classroom]) .right-stack {
    gap: 6px;
  }
  :host([data-classroom]) .workspace {
    grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
  }
  :host([data-classroom]) .diagram-caption {
    font-size: 17px;
  }
  :host([data-classroom]) .diagram-label,
  :host([data-classroom]) .diagram-mono {
    font-size: 16px;
  }
  :host([data-classroom]) .diagram-mono.strong {
    font-size: 18px;
  }
  @container (max-width: 980px) {
    .workspace {
      grid-template-columns: 1fr;
    }
  }
  @container (max-width: 700px) {
    .slider-grid {
      grid-template-columns: 1fr;
    }
    :host([data-classroom]) .workspace {
      grid-template-columns: 1fr;
    }
  }
`;
